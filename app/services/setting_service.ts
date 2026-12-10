import { inject } from '@adonisjs/core'
import { ActivityCategory } from '#enums/activity_category_enum'
import ActivityLog from '#models/activity_log'
import Setting from '#models/setting'
import type User from '#models/user'
import {
  inactiveCustomerDaysValidator,
  openingHoursValidator,
  paymentMethodsValidator,
  storeSettingValidator,
} from '#validators/setting_validator'

export interface StoreInfoSetting {
  [key: string]: string | number
  name: string
  whatsapp: string
  address: string
  lat: number
  lng: number
}

export type OpeningHoursSetting = {
  days: { day: number; isOpen: boolean; opens: string; closes: string }[]
  // Local Asia/Jakarta date and time, "2026-11-19T20:00" (D103).
  closure: {
    isClosed: boolean
    startsAt: string | null
    endsAt: string | null
    note: string | null
  }
}

export interface PaymentMethodsSetting {
  [key: string]: boolean
  qris: boolean
  cash: boolean
}

export interface SettingValues {
  store: StoreInfoSetting
  opening_hours: OpeningHoursSetting
  payment_methods: PaymentMethodsSetting
}

export type SettingKey = keyof SettingValues

export const DEFAULT_STORE_SETTING: StoreInfoSetting = {
  name: 'Umima Clean',
  whatsapp: '6285157900974',
  address: 'Jl. Margacinta No. 132, Margasari, Buahbatu, Kota Bandung 40286',
  lat: -6.955556443884507,
  lng: 107.65394261018174,
}

// Monday to Saturday 09.00–20.00, closed on Sunday.
export const DEFAULT_OPENING_HOURS: OpeningHoursSetting = {
  days: [1, 2, 3, 4, 5, 6, 7].map((day) => ({
    day,
    isOpen: day !== 7,
    opens: '09:00',
    closes: '20:00',
  })),
  closure: { isClosed: false, startsAt: null, endsAt: null, note: null },
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethodsSetting = {
  qris: true,
  cash: true,
}

export const DEFAULT_INACTIVE_CUSTOMER_DAYS = 60

export const DEFAULT_SETTINGS: SettingValues = {
  store: DEFAULT_STORE_SETTING,
  opening_hours: DEFAULT_OPENING_HOURS,
  payment_methods: DEFAULT_PAYMENT_METHODS,
}

@inject()
export default class SettingService {
  async getStoreSettings(): Promise<StoreInfoSetting> {
    const row = await Setting.findBy('key', 'store')
    const raw = {
      ...DEFAULT_STORE_SETTING,
      ...((row?.value as Record<string, unknown> | undefined) ?? {}),
    }
    const validated = await storeSettingValidator.validate(raw)
    return {
      ...validated,
      lat: validated.lat ?? DEFAULT_STORE_SETTING.lat,
      lng: validated.lng ?? DEFAULT_STORE_SETTING.lng,
    }
  }

  async getPaymentMethodSettings(): Promise<PaymentMethodsSetting> {
    const row = await Setting.findBy('key', 'payment_methods')
    return {
      ...DEFAULT_PAYMENT_METHODS,
      ...((row?.value as Record<string, boolean> | undefined) ?? {}),
    }
  }

  async getInactiveCustomerDays(): Promise<number> {
    const row = await Setting.findBy('key', 'inactive_customer_days')
    const raw = (row?.value as { days?: unknown } | undefined)?.days
    return typeof raw === 'number' && Number.isInteger(raw) && raw > 0
      ? raw
      : DEFAULT_INACTIVE_CUSTOMER_DAYS
  }

  async updateStoreSettings(actor: User, payload: unknown): Promise<StoreInfoSetting> {
    const current = await this.getStoreSettings()
    const validated = await storeSettingValidator.validate(payload)
    const next: StoreInfoSetting = {
      name: validated.name,
      whatsapp: validated.whatsapp,
      address: validated.address,
      lat: validated.lat ?? current.lat,
      lng: validated.lng ?? current.lng,
    }

    await Setting.updateOrCreate({ key: 'store' }, { value: next })

    const diffs: string[] = []
    if (current.name !== next.name) {
      diffs.push(`Nama: "${current.name}" → "${next.name}"`)
    }
    if (current.whatsapp !== next.whatsapp) {
      diffs.push(`WhatsApp: ${current.whatsapp} → ${next.whatsapp}`)
    }
    if (current.address !== next.address) {
      diffs.push(`Alamat: "${current.address}" → "${next.address}"`)
    }
    if (current.lat !== next.lat || current.lng !== next.lng) {
      diffs.push(`Koordinat: ${current.lat}, ${current.lng} → ${next.lat}, ${next.lng}`)
    }

    const description =
      diffs.length > 0
        ? `Mengubah pengaturan toko (${diffs.join(', ')})`
        : 'Memperbarui pengaturan toko'

    await ActivityLog.create({
      userId: actor.id,
      category: ActivityCategory.SETTING,
      action: 'settings.store.update',
      description,
      isSensitive: false,
    })

    return next
  }

  async getOpeningHours(): Promise<OpeningHoursSetting> {
    const row = await Setting.findBy('key', 'opening_hours')
    return openingHoursValidator.validate(row?.value ?? DEFAULT_OPENING_HOURS)
  }

  async updateOpeningHours(actor: User, payload: unknown): Promise<OpeningHoursSetting> {
    const validated = await openingHoursValidator.validate(payload)
    validated.days.sort((first, second) => first.day - second.day)

    await Setting.updateOrCreate({ key: 'opening_hours' }, { value: validated })

    const { closure: window } = validated
    const closure = window.isClosed
      ? `tutup sementara ${window.startsAt?.replace('T', ' ')} sampai ${window.endsAt?.replace('T', ' ')}`
      : 'buka seperti jadwal'
    await ActivityLog.create({
      userId: actor.id,
      category: ActivityCategory.SETTING,
      action: 'settings.hours.update',
      description: `Memperbarui jam buka (${closure})`,
      isSensitive: false,
    })

    return validated
  }

  async updatePaymentMethodSettings(actor: User, payload: unknown): Promise<PaymentMethodsSetting> {
    const current = await this.getPaymentMethodSettings()
    const validated = await paymentMethodsValidator.validate(payload)
    const next: PaymentMethodsSetting = {
      qris: validated.qris,
      cash: validated.cash,
    }

    await Setting.updateOrCreate({ key: 'payment_methods' }, { value: next })

    const diffs: string[] = []
    if (current.qris !== next.qris) {
      diffs.push(
        `QRIS: ${current.qris ? 'Aktif' : 'Nonaktif'} → ${next.qris ? 'Aktif' : 'Nonaktif'}`
      )
    }
    if (current.cash !== next.cash) {
      diffs.push(
        `Tunai: ${current.cash ? 'Aktif' : 'Nonaktif'} → ${next.cash ? 'Aktif' : 'Nonaktif'}`
      )
    }

    await ActivityLog.create({
      userId: actor.id,
      category: ActivityCategory.SETTING,
      action: 'settings.payment_methods.update',
      description:
        diffs.length > 0
          ? `Mengubah metode pembayaran (${diffs.join(', ')})`
          : 'Memperbarui metode pembayaran',
      isSensitive: false,
    })

    return next
  }

  async updateInactiveCustomerDays(actor: User, payload: unknown): Promise<number> {
    const current = await this.getInactiveCustomerDays()
    const validated = await inactiveCustomerDaysValidator.validate(payload)

    await Setting.updateOrCreate(
      { key: 'inactive_customer_days' },
      { value: { days: validated.days } }
    )

    const description =
      current !== validated.days
        ? `Mengubah ambang pelanggan tidak aktif (${current} hari → ${validated.days} hari)`
        : `Memperbarui ambang pelanggan tidak aktif (${validated.days} hari)`

    await ActivityLog.create({
      userId: actor.id,
      category: ActivityCategory.SETTING,
      action: 'settings.inactive_customer_days.update',
      description,
      isSensitive: false,
    })

    return validated.days
  }
}
