import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { comeBackReminderText } from '#helpers/order_messages'
import ActivityLog from '#models/activity_log'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import OwnerReportService from '#services/owner_report_service'
import ReminderService from '#services/reminder_service'
import WhatsAppService, {
  type MessageKind,
  type SendMessageResult,
} from '#services/whatsapp_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

async function createOrderWithPayment(options: {
  userId: number
  key: string
  paymentStatus: PaymentStatus
  amount: number
  paidAt: DateTime | null
}) {
  const order = await Order.create({
    userId: options.userId,
    status: OrderStatus.COMPLETED,
    source: OrderSource.ONLINE,
    returnMethod: ReturnMethod.DELIVERY,
    requestKey: options.key,
  })
  await Payment.create({
    orderId: order.id,
    method: PaymentMethod.QRIS,
    status: options.paymentStatus,
    amount: options.amount,
    paidAt: options.paidAt,
  })
  return order
}

test.group('Owner Customers & Come-Back Reminders Unit (OWN-6, OWN-14, MSG-1.6)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('OWN-6: listCustomers computes segments, aggregates, money held, area, and matches summary inactive count', async ({
    assert,
  }) => {
    const now = DateTime.fromISO('2026-12-10T10:00:00', { zone: 'Asia/Jakarta' })
    const reportService = await app.container.make(OwnerReportService)

    const newCustomer = await User.create({
      fullName: 'Pelanggan Baru',
      phone: '6281110001001',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    await CustomerAddress.create({
      userId: newCustomer.id,
      label: 'Rumah',
      recipientName: 'Pelanggan Baru',
      recipientPhone: '6281110001001',
      addressText: 'Jl. Dago No. 1',
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
      lat: -6.89,
      lng: 107.61,
      isPrimary: true,
    })
    await createOrderWithPayment({
      userId: newCustomer.id,
      key: 'cust-new-1',
      paymentStatus: PaymentStatus.PAID,
      amount: 65000,
      paidAt: now.minus({ days: 5 }),
    })

    const activeCustomer = await User.create({
      fullName: 'Pelanggan Aktif',
      phone: '6281110001002',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    await createOrderWithPayment({
      userId: activeCustomer.id,
      key: 'cust-active-first',
      paymentStatus: PaymentStatus.PAID,
      amount: 60000,
      paidAt: now.minus({ days: 45 }),
    })
    await createOrderWithPayment({
      userId: activeCustomer.id,
      key: 'cust-active-last',
      paymentStatus: PaymentStatus.PAID,
      amount: 70000,
      paidAt: now.minus({ days: 10 }),
    })
    await createOrderWithPayment({
      userId: activeCustomer.id,
      key: 'cust-active-held',
      paymentStatus: PaymentStatus.REFUND_DUE,
      amount: 50000,
      paidAt: null,
    })

    const inactiveWalkIn = await User.create({
      fullName: 'Walk-in Lama',
      phone: '6281110001003',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    await createOrderWithPayment({
      userId: inactiveWalkIn.id,
      key: 'cust-inactive-1',
      paymentStatus: PaymentStatus.PAID,
      amount: 80000,
      paidAt: now.minus({ days: 75 }),
    })

    const unpaidCustomer = await User.create({
      fullName: 'Belum Bayar',
      phone: '6281110001004',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const list = await reportService.listCustomers({ thresholdDays: 60, now })
    const summary = await reportService.getSummary(now)

    assert.equal(list.segmentCounts.inactive, summary.inactiveCustomers.count)

    const newRow = list.items.find((r) => r.id === newCustomer.id)!
    assert.equal(newRow.segment, 'new')
    assert.equal(newRow.area, 'Coblong')
    assert.equal(newRow.paidOrderCount, 1)
    assert.equal(newRow.totalSpent, 65000)

    const activeRow = list.items.find((r) => r.id === activeCustomer.id)!
    assert.equal(activeRow.segment, 'active')
    assert.equal(activeRow.paidOrderCount, 2)
    assert.equal(activeRow.totalSpent, 130000)
    assert.equal(activeRow.moneyHeld, 50000)

    const inactiveRow = list.items.find((r) => r.id === inactiveWalkIn.id)!
    assert.equal(inactiveRow.segment, 'inactive')
    assert.isFalse(inactiveRow.isRegistered)

    const unpaidRow = list.items.find((r) => r.id === unpaidCustomer.id)!
    assert.isNull(unpaidRow.segment)
    assert.equal(unpaidRow.segmentLabel, 'Belum ada pesanan lunas')
  })

  test('OWN-14 / MSG-1.6: comeBackReminderText formats text and enqueueComeBackReminders spaces 5-15s, serializes, and logs failures', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const c1 = await User.create({
      fullName: 'Pelanggan Satu',
      phone: '6281222333441',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const c2 = await User.create({
      fullName: 'Pelanggan Dua',
      phone: '6281222333442',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })

    assert.include(comeBackReminderText('Budi', 'Umima Clean'), 'Halo Budi')
    assert.include(comeBackReminderText('Budi', 'Umima Clean'), 'Umima Clean')

    const delays: number[] = []
    class FakeWhatsAppService extends WhatsAppService {
      override isEnabled(): boolean {
        return true
      }

      override async sendMessage(
        phone: string,
        _text: string,
        _kind: MessageKind = 'otp'
      ): Promise<SendMessageResult> {
        if (phone === c2.phone) {
          return { sent: false, phone, reason: 'provider_rejected' }
        }
        return { sent: true, phone, reason: 'delivered' }
      }
    }

    app.container.swap(WhatsAppService, () => new FakeWhatsAppService())
    try {
      const reminderService = await app.container.make(ReminderService)
      await reminderService.enqueueComeBackReminders(owner, [c1.id, c2.id], {
        delayFn: async (ms) => {
          delays.push(ms)
        },
      })
      await reminderService.waitForBackgroundBatches()
    } finally {
      app.container.swap(WhatsAppService, () => fakeWhatsApp)
    }

    assert.lengthOf(delays, 1)
    assert.isAtLeast(delays[0], 5000)
    assert.isAtMost(delays[0], 15000)

    await c1.refresh()
    await c2.refresh()
    assert.isNotNull(c1.lastRemindedAt)
    assert.isNull(c2.lastRemindedAt)

    const logs = await ActivityLog.query()
      .where('user_id', owner.id)
      .where('category', ActivityCategory.ACCOUNT)
    assert.isTrue(logs.some((l) => l.action === 'customer.come_back_reminder'))
    assert.isTrue(logs.some((l) => l.action === 'customer.come_back_reminder_failed'))
  })
})
