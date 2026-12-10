import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import Bill from '#models/bill'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'

let seq = 0

function nextPhone(prefix: string): string {
  seq += 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

test.group('Owner payment correction & reconciliation routes (OWN-4, OWN-5)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('guest, customer, and staff are refused on /admin/rekonsiliasi* and payment correction', async ({
    client,
  }) => {
    const customer = await User.create({
      fullName: 'Pelanggan',
      phone: nextPhone('628123000'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf',
      phone: nextPhone('628133000'),
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const order = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.AWAITING_PAYMENT,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })
    const bill = await Bill.create({ orderId: order.id, createdById: staff.id, total: 60_000 })
    const payment = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.REFUND_DUE,
      amount: 60_000,
    })

    const guestList = await client.get('/admin/rekonsiliasi').redirects(0)
    guestList.assertStatus(302)
    guestList.assertHeader('location', '/staf/masuk')

    const customerList = await client.get('/admin/rekonsiliasi').loginAs(customer)
    customerList.assertStatus(403)
    const staffList = await client.get('/admin/rekonsiliasi').loginAs(staff)
    staffList.assertStatus(403)

    const staffCorrect = await client
      .post(`/admin/pesanan/${order.id}/pembayaran/${payment.id}/koreksi`)
      .withCsrfToken()
      .loginAs(staff)
      .json({ reason: 'Tidak boleh' })
    staffCorrect.assertStatus(403)

    const staffRefund = await client
      .post(`/admin/rekonsiliasi/${payment.id}/refund`)
      .withCsrfToken()
      .loginAs(staff)
      .json({ note: 'Tidak boleh' })
    staffRefund.assertStatus(403)
  })

  test('owner views reconciliation, resolves refund_due, and corrects order payment (OWN-4, OWN-5)', async ({
    client,
    assert,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik',
      phone: nextPhone('628113000'),
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan',
      phone: nextPhone('628123001'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const order = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.AWAITING_PAYMENT,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })
    const bill = await Bill.create({ orderId: order.id, createdById: owner.id, total: 60_000 })
    const failedPayment = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.CASH,
      status: PaymentStatus.FAILED,
      amount: 60_000,
    })
    const refundPayment = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.REFUND_DUE,
      amount: 60_000,
      reference: 'BYR-FUNC-REFUND',
    })

    const reconRes = await client.get('/admin/rekonsiliasi').loginAs(owner).withInertia()
    reconRes.assertStatus(200)
    reconRes.assertInertiaComponent('admin/reconciliation')

    const refundRes = await client
      .post(`/admin/rekonsiliasi/${refundPayment.id}/refund`)
      .withCsrfToken()
      .loginAs(owner)
      .json({ note: 'Refund manual selesai' })
      .redirects(0)
    refundRes.assertStatus(302)
    const refunded = await Payment.findOrFail(refundPayment.id)
    assert.equal(refunded.status, PaymentStatus.REFUNDED)

    const correctRes = await client
      .post(`/admin/pesanan/${order.id}/pembayaran/${failedPayment.id}/koreksi`)
      .withCsrfToken()
      .loginAs(owner)
      .json({
        method: PaymentMethod.CASH,
        channel: 'Tunai',
        amount: 60_000,
        markAsPaid: true,
        reason: 'Uang tunai diterima',
      })
      .redirects(0)
    correctRes.assertStatus(302)
    const paid = await Payment.findOrFail(failedPayment.id)
    assert.equal(paid.status, PaymentStatus.PAID)
    const updatedOrder = await Order.findOrFail(order.id)
    assert.equal(updatedOrder.status, OrderStatus.IN_CLEANING)
  })
})
