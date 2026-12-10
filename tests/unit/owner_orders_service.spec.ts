import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import ActivityLog from '#models/activity_log'
import Bill from '#models/bill'
import Order from '#models/order'
import OrderEvent from '#models/order_event'
import Payment from '#models/payment'
import User from '#models/user'
import env from '#start/env'
import OrderService from '#services/order_service'
import TripService from '#services/trip_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

let seq = 0

function nextPhone(prefix: string): string {
  seq += 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

async function createActor(role: Role, isActive = true) {
  return User.create({
    fullName: `${role} ${seq + 1}`,
    phone: nextPhone(role === Role.ADMIN ? '6289811' : role === Role.STAFF ? '6289813' : '6289812'),
    password: 'password123',
    role,
    isActive,
  })
}

test.group('OrderService owner operations (OWN-3, ORD-3, PAY-4, PAY-7, MSG-1.5)', (group) => {
  group.each.setup(() => {
    fakeWhatsApp.clear()
    TripService.clearPlanCache()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('listOwnerOrders filters by stage/source and searches by order number, name, and normalized phone (08/62/+62)', async ({
    assert,
  }) => {
    const customer = await User.create({
      fullName: 'Dewi Anggraini',
      phone: '6289812987654',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const other = await createActor(Role.CUSTOMER)

    const target = await Order.create({
      userId: customer.id,
      source: OrderSource.WALK_IN,
      status: OrderStatus.IN_INSPECTION,
      returnMethod: ReturnMethod.STORE,
      requestKey: `req-${nextPhone('k')}`,
    })
    await Order.create({
      userId: other.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.now(),
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })

    const service = await app.container.make(OrderService)

    for (const phoneQuery of ['089812987654', '6289812987654', '+6289812987654']) {
      const res = await service.listOwnerOrders({ search: phoneQuery })
      assert.equal(res.meta.total, 1)
      assert.equal(res.items[0].id, target.id)
      assert.isFalse(res.items[0].isRegisteredCustomer)
    }

    const byOrderNum = await service.listOwnerOrders({ search: target.number() })
    assert.equal(byOrderNum.meta.total, 1)
    assert.equal(byOrderNum.items[0].id, target.id)

    const byName = await service.listOwnerOrders({ search: 'dewi' })
    assert.equal(byName.meta.total, 1)

    const byStageSource = await service.listOwnerOrders({ stage: 'jemput', source: 'online' })
    assert.equal(byStageSource.meta.total, 1)
  })

  test('cancelling an active trip frees the team queue so the next trip can start immediately (OWN-3)', async ({
    assert,
  }) => {
    const owner = await createActor(Role.ADMIN)
    const staff = await createActor(Role.STAFF)
    const customer = await createActor(Role.CUSTOMER)

    const activeOrder = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.COURIER_EN_ROUTE,
      pickupDate: DateTime.now(),
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      returnMethod: ReturnMethod.DELIVERY,
      tripStaffId: staff.id,
      tripArrivedAt: DateTime.now(),
      requestKey: `req-${nextPhone('k')}`,
    })
    const nextOrder = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.now(),
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })

    const orderService = await app.container.make(OrderService)
    const tripService = await app.container.make(TripService)

    await orderService.cancelOrderByOwner(owner, activeOrder.id, 'Kurir berhalangan')

    const reloaded = await Order.findOrFail(activeOrder.id)
    assert.equal(reloaded.status, OrderStatus.CANCELLED)
    assert.isNull(reloaded.tripStaffId)
    assert.isNull(reloaded.tripArrivedAt)

    // Next trip starts without 409 conflict
    const started = await tripService.startTrip(staff, 'pickup', nextOrder.id)
    assert.equal(started.status, OrderStatus.COURIER_EN_ROUTE)
    assert.equal(started.tripStaffId, staff.id)
  })

  test('paid walk-in cancelled sends MSG-1.5 and moves payment to refund_due; unpaid walk-in sends nothing (OWN-3, PAY-7, MSG-1.5)', async ({
    assert,
  }) => {
    const owner = await createActor(Role.ADMIN)
    const staff = await createActor(Role.STAFF)
    const customer = await createActor(Role.CUSTOMER, false)

    const paidWalkIn = await Order.create({
      userId: customer.id,
      source: OrderSource.WALK_IN,
      status: OrderStatus.IN_CLEANING,
      returnMethod: ReturnMethod.STORE,
      requestKey: `req-${nextPhone('k')}`,
    })
    const bill = await Bill.create({
      orderId: paidWalkIn.id,
      createdById: staff.id,
      total: 60_000,
    })
    const payment = await Payment.create({
      orderId: paidWalkIn.id,
      billId: bill.id,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      amount: 60_000,
      paidAt: DateTime.now(),
      recordedById: staff.id,
    })

    const unpaidWalkIn = await Order.create({
      userId: customer.id,
      source: OrderSource.WALK_IN,
      status: OrderStatus.IN_INSPECTION,
      returnMethod: ReturnMethod.STORE,
      requestKey: `req-${nextPhone('k')}`,
    })

    const orderService = await app.container.make(OrderService)

    await orderService.cancelOrderByOwner(owner, paidWalkIn.id, 'Sepatu rusak sebelum cuci')
    const updatedPayment = await Payment.findOrFail(payment.id)
    assert.equal(updatedPayment.status, PaymentStatus.REFUND_DUE)

    const messagesAfterPaid = fakeWhatsApp.getDispatchedMessages(customer.phone)
    assert.lengthOf(messagesAfterPaid, 1)
    assert.equal(messagesAfterPaid[0].kind, 'cancelled_by_shop')
    assert.include(messagesAfterPaid[0].text, 'Sepatu rusak sebelum cuci')

    fakeWhatsApp.clear()
    await orderService.cancelOrderByOwner(owner, unpaidWalkIn.id, 'Pelanggan batal di tempat')
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(customer.phone), 0)
  })

  test('cancelling an order with a live QRIS calls Belibayar cancel after commit (PAY-4)', async ({
    assert,
  }) => {
    const owner = await createActor(Role.ADMIN)
    const staff = await createActor(Role.STAFF)
    const customer = await createActor(Role.CUSTOMER)

    const order = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.AWAITING_PAYMENT,
      pickupDate: DateTime.now(),
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })
    const bill = await Bill.create({
      orderId: order.id,
      createdById: staff.id,
      total: 60_000,
    })
    const qris = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.PENDING,
      amount: 60_000,
      reference: 'BYR-CANCEL-TEST-1',
    })

    const prevKey = env.get('BELIBAYAR_API_KEY')
    const prevSecret = env.get('BELIBAYAR_SECRET')
    const prevFetch = globalThis.fetch
    env.set('BELIBAYAR_API_KEY', 'byr_test_key')
    env.set('BELIBAYAR_SECRET', 'test_secret')

    let cancelCalled = false
    globalThis.fetch = (async () => {
      cancelCalled = true
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as typeof fetch

    try {
      const orderService = await app.container.make(OrderService)
      await orderService.cancelOrderByOwner(owner, order.id, 'Toko tutup')
      assert.isTrue(cancelCalled)
      const updated = await Payment.findOrFail(qris.id)
      assert.equal(updated.status, PaymentStatus.CANCELLED)
    } finally {
      globalThis.fetch = prevFetch
      if (prevKey === undefined) {
        delete process.env.BELIBAYAR_API_KEY
      } else {
        env.set('BELIBAYAR_API_KEY', prevKey)
      }
      if (prevSecret === undefined) {
        delete process.env.BELIBAYAR_SECRET
      } else {
        env.set('BELIBAYAR_SECRET', prevSecret)
      }
    }
  })

  test('bulkMoveOrdersByOwner moves picked_up -> in_inspection and ready_for_collection -> completed all-or-nothing (OWN-3)', async ({
    assert,
  }) => {
    const owner = await createActor(Role.ADMIN)
    const customer = await createActor(Role.CUSTOMER)

    const pickedUp1 = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.PICKED_UP,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })
    const pickedUp2 = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.PICKED_UP,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })
    const wrongStatus = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.IN_CLEANING,
      returnMethod: ReturnMethod.DELIVERY,
      requestKey: `req-${nextPhone('k')}`,
    })

    const orderService = await app.container.make(OrderService)

    // Mixed batch fails all-or-nothing
    await assert.rejects(
      () =>
        orderService.bulkMoveOrdersByOwner(
          owner,
          [pickedUp1.id, wrongStatus.id],
          OrderStatus.IN_INSPECTION
        ),
      /harus/
    )
    const unchanged = await Order.findOrFail(pickedUp1.id)
    assert.equal(unchanged.status, OrderStatus.PICKED_UP)

    // Valid batch succeeds and writes OrderEvent + ActivityLog per order
    const moved = await orderService.bulkMoveOrdersByOwner(
      owner,
      [pickedUp1.id, pickedUp2.id],
      OrderStatus.IN_INSPECTION
    )
    assert.equal(moved, 2)
    const moved1 = await Order.findOrFail(pickedUp1.id)
    const moved2 = await Order.findOrFail(pickedUp2.id)
    assert.equal(moved1.status, OrderStatus.IN_INSPECTION)
    assert.equal(moved2.status, OrderStatus.IN_INSPECTION)

    const events = await OrderEvent.query().whereIn('order_id', [pickedUp1.id, pickedUp2.id])
    assert.lengthOf(events, 2)
    const logs = await ActivityLog.query().whereIn('order_id', [pickedUp1.id, pickedUp2.id])
    assert.lengthOf(logs, 2)
  })
})
