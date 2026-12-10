import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import transmit from '@adonisjs/transmit/services/main'
import { DateTime } from 'luxon'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { signalOrderChanged } from '#helpers/order_signals'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import OrderService from '#services/order_service'

async function createFixtures(suffix: string) {
  const customer = await User.create({
    fullName: 'Rina Pelanggan',
    phone: normalizePhone(`08219988${suffix}`),
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const staff = await User.create({
    fullName: 'Budi Staf',
    phone: normalizePhone(`08129988${suffix}`),
    password: 'password123',
    role: Role.STAFF,
    isActive: true,
  })
  const slot = await PickupSlot.create({
    weekday: 1,
    startsAt: '09:00',
    endsAt: '12:00',
    capacity: 6,
    isActive: true,
  })
  const order = await Order.create({
    userId: customer.id,
    status: OrderStatus.AWAITING_PICKUP,
    pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
    pickupSlotId: slot.id,
    pickupStartsAt: slot.startsAt,
    pickupEndsAt: slot.endsAt,
    requestKey: `signal-${suffix}-${Date.now()}`,
  })
  return { customer, staff, order }
}

test.group('OrderService live signals (ORD-4)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('transitionOrder broadcasts on order, staff/queues, and admin/orders only after commit', async ({
    assert,
  }) => {
    const { staff, order } = await createFixtures('3344')

    const calls: Array<{ channel: string; payload: unknown }> = []
    const originalBroadcast = transmit.broadcast.bind(transmit)
    transmit.broadcast = ((channel: string, payload: unknown) => {
      calls.push({ channel, payload })
    }) as typeof transmit.broadcast

    try {
      const orderService = await app.container.make(OrderService)
      const trx = await db.transaction()
      await orderService.transitionOrder(order, OrderStatus.COURIER_EN_ROUTE, { actor: staff }, trx)
      // Must not broadcast before the transaction commits.
      assert.lengthOf(calls, 0)

      await trx.commit()
      assert.deepEqual(calls, [
        {
          channel: `orders/${order.id}`,
          payload: { orderId: order.id, status: OrderStatus.COURIER_EN_ROUTE },
        },
        {
          channel: 'staff/queues',
          payload: { orderId: order.id, status: OrderStatus.COURIER_EN_ROUTE },
        },
        {
          channel: 'admin/orders',
          payload: { orderId: order.id, status: OrderStatus.COURIER_EN_ROUTE },
        },
      ])
    } finally {
      transmit.broadcast = originalBroadcast
    }
  })

  test('transitionOrder broadcasts nothing when the transaction rolls back', async ({ assert }) => {
    const { staff, order } = await createFixtures('3345')

    const calls: Array<{ channel: string; payload: unknown }> = []
    const originalBroadcast = transmit.broadcast.bind(transmit)
    transmit.broadcast = ((channel: string, payload: unknown) => {
      calls.push({ channel, payload })
    }) as typeof transmit.broadcast

    try {
      const orderService = await app.container.make(OrderService)
      const trx = await db.transaction()
      await orderService.transitionOrder(order, OrderStatus.COURIER_EN_ROUTE, { actor: staff }, trx)
      await trx.rollback()
      assert.lengthOf(calls, 0)
    } finally {
      transmit.broadcast = originalBroadcast
    }
  })

  test('signalOrderChanged catches broadcast errors without throwing', async ({ assert }) => {
    const originalBroadcast = transmit.broadcast.bind(transmit)
    transmit.broadcast = (() => {
      throw new Error('simulated transmit failure')
    }) as typeof transmit.broadcast

    try {
      assert.doesNotThrow(() => {
        signalOrderChanged(99, {
          status: OrderStatus.PICKED_UP,
          channels: ['order', 'staff_queues'],
        })
      })
    } finally {
      transmit.broadcast = originalBroadcast
    }
  })
})
