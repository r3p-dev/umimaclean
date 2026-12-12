import { randomInt } from 'node:crypto'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { comeBackReminderText, whatsappMessageUrl } from '#helpers/order_messages'
import { maskPhone } from '#helpers/phone'
import ActivityLog from '#models/activity_log'
import User from '#models/user'
import SettingService from '#services/setting_service'
import WhatsAppService from '#services/whatsapp_service'

export type ComeBackReminderPreview = {
  id: number
  fullName: string
  phoneMasked: string
  text: string
  whatsappUrl: string
  lastRemindedAtLabel: string | null
}

@inject()
export default class ReminderService {
  // Serializes background batches so a second send waits behind an active batch (D131).
  #queuePromise: Promise<void> = Promise.resolve()

  constructor(
    protected whatsapp: WhatsAppService,
    protected settingService: SettingService
  ) {}

  async previewComeBackReminders(customerIds: number[]): Promise<ComeBackReminderPreview[]> {
    const uniqueIds = [...new Set(customerIds)]
    if (uniqueIds.length === 0) {
      return []
    }

    const store = await this.settingService.getStoreSettings()
    const customers = await User.query()
      .where('role', Role.CUSTOMER)
      .whereIn('id', uniqueIds)
      .orderBy('id', 'asc')

    return customers.map((customer) => {
      const text = comeBackReminderText(customer.fullName, store.name)
      const lastReminded = customer.lastRemindedAt
        ? customer.lastRemindedAt.setZone(ZONE).setLocale('id').toFormat('d LLL yyyy, HH.mm')
        : null

      return {
        id: customer.id,
        fullName: customer.fullName,
        phoneMasked: maskPhone(customer.phone),
        text,
        whatsappUrl: whatsappMessageUrl(customer.phone, text),
        lastRemindedAtLabel: lastReminded,
      }
    })
  }

  /**
   * Queues a come-back reminder batch in the background with 5–15 s random spacing (OWN-14, MSG-1.6, D131).
   */
  async enqueueComeBackReminders(
    actor: User,
    customerIds: number[],
    options?: { delayFn?: (ms: number) => Promise<void> }
  ): Promise<number> {
    if (!this.whatsapp.isEnabled()) {
      throw new Exception('Pengiriman otomatis WhatsApp sedang dimatikan.', { status: 400 })
    }

    const uniqueIds = [...new Set(customerIds)]
    const customers = await User.query()
      .where('role', Role.CUSTOMER)
      .whereIn('id', uniqueIds)
      .select('id')

    if (customers.length === 0) {
      throw new Exception('Pilih minimal satu pelanggan.', { status: 422 })
    }

    const validIds = customers.map((customer) => customer.id)
    const delayFn =
      options?.delayFn ??
      ((ms: number) =>
        app.inTest ? Promise.resolve() : new Promise<void>((resolve) => setTimeout(resolve, ms)))

    this.#queuePromise = this.#queuePromise
      .then(() => this.#processBatch(actor.id, validIds, delayFn))
      .catch((error) => {
        logger.error({ err: error }, 'Come-back reminder batch failed unexpectedly')
      })

    return validIds.length
  }

  async waitForBackgroundBatches(): Promise<void> {
    await this.#queuePromise
  }

  async #processBatch(
    actorId: number,
    customerIds: number[],
    delayFn: (ms: number) => Promise<void>
  ): Promise<void> {
    const store = await this.settingService.getStoreSettings()
    const customers = await User.query()
      .where('role', Role.CUSTOMER)
      .whereIn('id', customerIds)
      .orderBy('id', 'asc')

    for (const [index, customer] of customers.entries()) {
      if (index > 0) {
        const delayMs = randomInt(5000, 15001)
        await delayFn(delayMs)
      }

      const text = comeBackReminderText(customer.fullName, store.name)
      const masked = maskPhone(customer.phone)

      try {
        const result = await this.whatsapp.sendMessage(customer.phone, text, 'come_back_reminder')
        if (result.sent) {
          customer.lastRemindedAt = DateTime.now()
          await customer.save()

          await ActivityLog.create({
            userId: actorId,
            category: ActivityCategory.ACCOUNT,
            action: 'customer.come_back_reminder',
            description: `Mengirim pengingat kembali ke ${customer.fullName} (${masked})`,
            isSensitive: false,
          })
        } else {
          logger.warn(
            { customerId: customer.id, phone: masked, reason: result.reason },
            'Come-back reminder not delivered'
          )
          await ActivityLog.create({
            userId: actorId,
            category: ActivityCategory.ACCOUNT,
            action: 'customer.come_back_reminder_failed',
            description: `Gagal mengirim pengingat kembali ke ${customer.fullName} (${masked}): ${result.reason}`,
            isSensitive: false,
          })
        }
      } catch (error) {
        logger.warn(
          { err: error, customerId: customer.id, phone: masked },
          'Come-back reminder send crashed'
        )
        await ActivityLog.create({
          userId: actorId,
          category: ActivityCategory.ACCOUNT,
          action: 'customer.come_back_reminder_failed',
          description: `Gagal mengirim pengingat kembali ke ${customer.fullName} (${masked})`,
          isSensitive: false,
        })
      }
    }
  }

  /**
   * Records a manual wa.me come-back reminder when WHATSAPP_ENABLED=false (OWN-14, D118 (4)).
   */
  async recordManualComeBackReminder(actor: User, customerId: number): Promise<void> {
    const customer = await User.query().where('id', customerId).where('role', Role.CUSTOMER).first()
    if (!customer) {
      throw new Exception('Pelanggan tidak ditemukan.', { status: 404 })
    }

    customer.lastRemindedAt = DateTime.now()
    await customer.save()

    await ActivityLog.create({
      userId: actor.id,
      category: ActivityCategory.ACCOUNT,
      action: 'customer.come_back_reminder',
      description: `Mengirim pengingat kembali (WhatsApp manual) ke ${customer.fullName} (${maskPhone(customer.phone)})`,
      isSensitive: false,
    })
  }
}
