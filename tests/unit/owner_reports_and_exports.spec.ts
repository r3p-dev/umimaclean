import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { CostCategory } from '#enums/cost_category_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import ActivityLog from '#models/activity_log'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import ExportService from '#services/export_service'
import OwnerReportService from '#services/owner_report_service'

test.group('Owner Reports, Operating Costs & Excel Exports Unit (OWN-11, OWN-12)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('OWN-11: getReport matches getSummary revenue for today, excludes refunded/refund_due, and computes profit', async ({
    assert,
  }) => {
    const now = DateTime.fromISO('2026-12-10T14:00:00', { zone: 'Asia/Jakarta' })
    const todayStr = now.toISODate()!
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const customer = await User.findByOrFail('role', Role.CUSTOMER)

    const orderPaidQris = await Order.create({
      userId: customer.id,
      status: OrderStatus.COMPLETED,
      source: OrderSource.ONLINE,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: 'rep-paid-qris',
    })
    await Payment.create({
      orderId: orderPaidQris.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.PAID,
      amount: 100000,
      paidAt: now.minus({ hours: 1 }),
    })

    const orderPaidCash = await Order.create({
      userId: customer.id,
      status: OrderStatus.COMPLETED,
      source: OrderSource.WALK_IN,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'rep-paid-cash',
    })
    await Payment.create({
      orderId: orderPaidCash.id,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      amount: 50000,
      paidAt: now.minus({ minutes: 30 }),
    })

    const orderRefunded = await Order.create({
      userId: customer.id,
      status: OrderStatus.CANCELLED,
      source: OrderSource.ONLINE,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: 'rep-refunded',
    })
    await Payment.create({
      orderId: orderRefunded.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.REFUND_DUE,
      amount: 75000,
      paidAt: now.minus({ minutes: 15 }),
    })

    const reportService = await app.container.make(OwnerReportService)
    await reportService.createOperatingCost(owner, {
      category: CostCategory.MATERIALS,
      note: 'Sabun khusus',
      amount: 30000,
      costDate: todayStr,
    })

    const summary = await reportService.getSummary(now)
    const report = await reportService.getReport({ startDate: todayStr, endDate: todayStr, now })

    assert.equal(report.totals.revenue, summary.today.revenue)
    assert.equal(report.totals.revenue, 150000)
    assert.equal(report.totals.operatingCosts, 30000)
    assert.equal(report.totals.profit, 120000)

    const qrisMix = report.paymentMix.find((m) => m.method === PaymentMethod.QRIS)!
    const cashMix = report.paymentMix.find((m) => m.method === PaymentMethod.CASH)!
    assert.equal(qrisMix.amount, 100000)
    assert.equal(cashMix.amount, 50000)
  })

  test('OWN-11: operating costs CRUD logs ActivityCategory.COST and marks delete sensitive', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const reportService = await app.container.make(OwnerReportService)

    const cost = await reportService.createOperatingCost(owner, {
      category: CostCategory.UTILITIES,
      note: 'Token listrik',
      amount: 200000,
      costDate: '2026-12-10',
    })
    await reportService.updateOperatingCost(owner, cost.id, {
      category: CostCategory.UTILITIES,
      note: 'Token listrik + air',
      amount: 250000,
      costDate: '2026-12-10',
    })
    await reportService.deleteOperatingCost(owner, cost.id)

    const logs = await ActivityLog.query()
      .where('user_id', owner.id)
      .where('category', ActivityCategory.COST)
    assert.isTrue(logs.some((l) => l.action === 'cost.create' && !l.isSensitive))
    assert.isTrue(logs.some((l) => l.action === 'cost.update' && !l.isSensitive))
    assert.isTrue(logs.some((l) => l.action === 'cost.delete' && l.isSensitive))
  })

  test('OWN-12: ExportService generates valid xlsx buffers with masked phone numbers', async ({
    assert,
  }) => {
    const customer = await User.create({
      fullName: 'Pelanggan Ekspor',
      phone: '6281912345678',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      source: OrderSource.ONLINE,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: 'export-check-1',
    })

    const exportService = await app.container.make(ExportService)
    const ordersBuf = await exportService.exportOrders({})
    const customersBuf = await exportService.exportCustomers({})
    const reportBuf = await exportService.exportReport({})
    const activityBuf = await exportService.exportActivityLogs({})

    for (const buf of [ordersBuf, customersBuf, reportBuf, activityBuf]) {
      assert.isTrue(Buffer.isBuffer(buf))
      assert.equal(buf.subarray(0, 2).toString('utf8'), 'PK')
    }

    assert.notInclude(customersBuf.toString('utf8'), '6281912345678')
    assert.notInclude(ordersBuf.toString('utf8'), '6281912345678')
  })
})
