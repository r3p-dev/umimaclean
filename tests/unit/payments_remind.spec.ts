import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import env from '#start/env'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import Bill from '#models/bill'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import PaymentService, { nextPaymentReminderAt } from '#services/payment_service'
import WhatsAppService, { type SendMessageResult } from '#services/whatsapp_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

let seq = 0

async function seedReminderOrder(options: {
  source?: OrderSource
  billCreatedAt: DateTime
  lastPaymentRemindedAt?: DateTime | null
  paymentStatus?: PaymentStatus
}) {
  seq += 1
  const customer = await User.create({
    fullName: 'Pelanggan Pengingat',
    phone: `628120005${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const order = await Order.create({
    userId: customer.id,
    source: options.source ?? OrderSource.ONLINE,
    status: OrderStatus.AWAITING_PAYMENT,
    pickupDate: DateTime.fromISO('2030-01-08'),
    pickupStartsAt: '09:00',
    pickupEndsAt: '12:00',
    requestKey: `remind-test-${seq}`,
    lastPaymentRemindedAt: options.lastPaymentRemindedAt ?? null,
  })
  const bill = await Bill.create({
    orderId: order.id,
    total: 55_000,
    createdAt: options.billCreatedAt,
    updatedAt: options.billCreatedAt,
  })
  if (options.paymentStatus) {
    await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: options.paymentStatus,
      amount: bill.total,
      reference: `${order.number()}-R1`,
    })
  }
  return { customer, order, bill }
}

test.group('Payment reminders PAY-6 (fixed clock)', (group) => {
  const originalFetch = globalThis.fetch
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.teardown(() => {
    globalThis.fetch = originalFetch
    app.container.swap(WhatsAppService, () => fakeWhatsApp)
  })

  test('nextPaymentReminderAt follows 24h, 2-day repeat, and 10:00–15:00 Jakarta window', ({
    assert,
  }) => {
    // Bill at 17:00 -> +24h is 17:00 next day (outside window) -> 10:00 two days later
    const billAt17 = DateTime.fromISO('2026-12-01T17:00:00', { zone: ZONE })
    const due17 = nextPaymentReminderAt(billAt17, null)
    assert.equal(due17.toISO(), DateTime.fromISO('2026-12-03T10:00:00', { zone: ZONE }).toISO())

    // Bill at 09:00 -> +24h is 09:00 next day -> 10:00 next day
    const billAt09 = DateTime.fromISO('2026-12-01T09:00:00', { zone: ZONE })
    const due09 = nextPaymentReminderAt(billAt09, null)
    assert.equal(due09.toISO(), DateTime.fromISO('2026-12-02T10:00:00', { zone: ZONE }).toISO())

    // Bill at 12:00 -> +24h is 12:00 next day (inside window)
    const billAt12 = DateTime.fromISO('2026-12-01T12:00:00', { zone: ZONE })
    const due12 = nextPaymentReminderAt(billAt12, null)
    assert.equal(due12.toISO(), DateTime.fromISO('2026-12-02T12:00:00', { zone: ZONE }).toISO())

    // Repeat after last sent at 12:00 -> +2 days at 12:00
    const repeat = nextPaymentReminderAt(billAt12, due12)
    assert.equal(repeat.toISO(), DateTime.fromISO('2026-12-04T12:00:00', { zone: ZONE }).toISO())
  })

  test('sendDuePaymentReminders enforces window, online-only, mismatch skip, and failed-send retry', async ({
    assert,
  }) => {
    let belibayarCalled = false
    globalThis.fetch = (async () => {
      belibayarCalled = true
      throw new Error('Must not call Belibayar')
    }) as typeof fetch

    const sentPhones: string[] = []
    let shouldSucceed = true
    app.container.swap(WhatsAppService, () => {
      return {
        isEnabled: () => true,
        async sendMessage(phone: string): Promise<SendMessageResult> {
          if (!shouldSucceed) {
            return { sent: false, phone, reason: 'provider_rejected' }
          }
          sentPhones.push(phone)
          return { sent: true, phone, reason: 'delivered' }
        },
      } as unknown as WhatsAppService
    })

    const billTime = DateTime.fromISO('2026-12-01T11:00:00', { zone: ZONE })
    const dueOnline = await seedReminderOrder({ billCreatedAt: billTime })
    const walkIn = await seedReminderOrder({
      source: OrderSource.WALK_IN,
      billCreatedAt: billTime,
    })
    const mismatch = await seedReminderOrder({
      billCreatedAt: billTime,
      paymentStatus: PaymentStatus.AMOUNT_MISMATCH,
    })

    const service = await app.container.make(PaymentService)

    // Outside window (09:30 Jakarta) -> sends nothing
    const early = await service.sendDuePaymentReminders(
      DateTime.fromISO('2026-12-02T09:30:00', { zone: ZONE })
    )
    assert.isTrue(early.skippedOutsideWindow)
    assert.equal(early.sent, 0)

    // Failed send inside window -> does not mark lastPaymentRemindedAt
    shouldSucceed = false
    const failedRun = await service.sendDuePaymentReminders(
      DateTime.fromISO('2026-12-02T11:30:00', { zone: ZONE })
    )
    assert.equal(failedRun.sent, 0)
    await dueOnline.order.refresh()
    assert.isNull(dueOnline.order.lastPaymentRemindedAt)

    // Successful send inside window -> sends only to dueOnline
    shouldSucceed = true
    const okRun = await service.sendDuePaymentReminders(
      DateTime.fromISO('2026-12-02T11:35:00', { zone: ZONE })
    )
    assert.equal(okRun.sent, 1)
    assert.deepEqual(sentPhones, [dueOnline.customer.phone])
    await dueOnline.order.refresh()
    assert.isNotNull(dueOnline.order.lastPaymentRemindedAt)

    // Next day (only +1 day, < 2 days) -> does not resend
    const nextDay = await service.sendDuePaymentReminders(
      DateTime.fromISO('2026-12-03T11:35:00', { zone: ZONE })
    )
    assert.equal(nextDay.sent, 0)

    // +2 days -> resends
    const twoDaysLater = await service.sendDuePaymentReminders(
      DateTime.fromISO('2026-12-04T11:36:00', { zone: ZONE })
    )
    assert.equal(twoDaysLater.sent, 1)

    await walkIn.order.refresh()
    await mismatch.order.refresh()
    assert.isNull(walkIn.order.lastPaymentRemindedAt)
    assert.isNull(mismatch.order.lastPaymentRemindedAt)
    assert.isFalse(belibayarCalled)
  })

  test('skips and does not call WhatsApp/Belibayar when WHATSAPP_ENABLED=false', async ({
    assert,
  }) => {
    const prev = env.get('WHATSAPP_ENABLED')
    env.set('WHATSAPP_ENABLED', false)
    let sendCalled = false
    const wa = new WhatsAppService()
    wa.sendMessage = async () => {
      sendCalled = true
      return { sent: false, phone: '', reason: 'disabled' }
    }
    app.container.swap(WhatsAppService, () => wa)

    try {
      const service = await app.container.make(PaymentService)
      const res = await service.sendDuePaymentReminders(
        DateTime.fromISO('2026-12-02T11:30:00', { zone: ZONE })
      )
      assert.deepEqual(res, {
        checked: 0,
        sent: 0,
        skippedOutsideWindow: false,
        skippedDisabled: true,
      })
      assert.isFalse(sendCalled)
    } finally {
      app.container.swap(WhatsAppService, () => fakeWhatsApp)
      if (prev === undefined) env.set('WHATSAPP_ENABLED', true)
      else env.set('WHATSAPP_ENABLED', prev)
    }
  })
})
