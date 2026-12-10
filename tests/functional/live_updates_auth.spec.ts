import { test } from '@japa/runner'
import server from '@adonisjs/core/services/server'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { UNLOCKED_ORDERS_SESSION_KEY } from '#helpers/unlocked_orders'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import env from '#start/env'

function baseUrl() {
  const address = server.getNodeServer()?.address()
  if (address && typeof address === 'object') {
    return `http://127.0.0.1:${address.port}`
  }
  return env.get('APP_URL')
}

async function openEventStream(uid: string) {
  const controller = new AbortController()
  const response = await fetch(`${baseUrl()}/__transmit/events?uid=${encodeURIComponent(uid)}`, {
    signal: controller.signal,
  })
  return {
    status: response.status,
    close: () => controller.abort(),
  }
}

test.group('Transmit channel authorization (ORD-4)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('authorizes orders/:id, staff/queues, and admin/orders by role and unlock session', async ({
    assert,
    client,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik',
      phone: normalizePhone('081200009901'),
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf',
      phone: normalizePhone('081200009902'),
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customerA = await User.create({
      fullName: 'Pelanggan A',
      phone: normalizePhone('082111229903'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const customerB = await User.create({
      fullName: 'Pelanggan Lain',
      phone: normalizePhone('082199998888'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const slot = await PickupSlot.create({
      weekday: 1,
      startsAt: '09:00',
      endsAt: '12:00',
      capacity: 6,
      isActive: true,
    })
    const orderA = await Order.create({
      userId: customerA.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: `auth-transmit-${Date.now()}`,
    })

    const uid = `test-uid-${Date.now()}`
    const stream = await openEventStream(uid)
    assert.equal(stream.status, 200)

    try {
      // Guest without unlock cannot subscribe to orders/:id, staff/queues, or admin/orders.
      const guestDeniedOrder = await client
        .post('/__transmit/subscribe')
        .withCsrfToken()
        .json({ uid, channel: `orders/${orderA.id}` })
      guestDeniedOrder.assertStatus(400)

      const guestDeniedStaff = await client
        .post('/__transmit/subscribe')
        .withCsrfToken()
        .json({ uid, channel: 'staff/queues' })
      guestDeniedStaff.assertStatus(400)

      const guestDeniedAdmin = await client
        .post('/__transmit/subscribe')
        .withCsrfToken()
        .json({ uid, channel: 'admin/orders' })
      guestDeniedAdmin.assertStatus(400)

      // Guest with unlocked session can subscribe to orders/:id.
      const guestUnlocked = await client
        .post('/__transmit/subscribe')
        .withCsrfToken()
        .withSession({ [UNLOCKED_ORDERS_SESSION_KEY]: [orderA.id] })
        .json({ uid, channel: `orders/${orderA.id}` })
      guestUnlocked.assertStatus(204)

      // Customer A can subscribe to own order, but not staff/queues or admin/orders.
      const custAOwn = await client
        .post('/__transmit/subscribe')
        .loginAs(customerA)
        .withCsrfToken()
        .json({ uid, channel: `orders/${orderA.id}` })
      custAOwn.assertStatus(204)

      const custAStaff = await client
        .post('/__transmit/subscribe')
        .loginAs(customerA)
        .withCsrfToken()
        .json({ uid, channel: 'staff/queues' })
      custAStaff.assertStatus(400)

      const custAAdmin = await client
        .post('/__transmit/subscribe')
        .loginAs(customerA)
        .withCsrfToken()
        .json({ uid, channel: 'admin/orders' })
      custAAdmin.assertStatus(400)

      // Customer B cannot subscribe to Customer A's order.
      const custBOther = await client
        .post('/__transmit/subscribe')
        .loginAs(customerB)
        .withCsrfToken()
        .json({ uid, channel: `orders/${orderA.id}` })
      custBOther.assertStatus(400)

      // Staff can subscribe to orders/:id and staff/queues, but not admin/orders.
      const staffOrder = await client
        .post('/__transmit/subscribe')
        .loginAs(staff)
        .withCsrfToken()
        .json({ uid, channel: `orders/${orderA.id}` })
      staffOrder.assertStatus(204)

      const staffQueues = await client
        .post('/__transmit/subscribe')
        .loginAs(staff)
        .withCsrfToken()
        .json({ uid, channel: 'staff/queues' })
      staffQueues.assertStatus(204)

      const staffAdmin = await client
        .post('/__transmit/subscribe')
        .loginAs(staff)
        .withCsrfToken()
        .json({ uid, channel: 'admin/orders' })
      staffAdmin.assertStatus(400)

      // Owner can subscribe to all three channels.
      const ownerOrder = await client
        .post('/__transmit/subscribe')
        .loginAs(owner)
        .withCsrfToken()
        .json({ uid, channel: `orders/${orderA.id}` })
      ownerOrder.assertStatus(204)

      const ownerStaff = await client
        .post('/__transmit/subscribe')
        .loginAs(owner)
        .withCsrfToken()
        .json({ uid, channel: 'staff/queues' })
      ownerStaff.assertStatus(204)

      const ownerAdmin = await client
        .post('/__transmit/subscribe')
        .loginAs(owner)
        .withCsrfToken()
        .json({ uid, channel: 'admin/orders' })
      ownerAdmin.assertStatus(204)
    } finally {
      stream.close()
    }
  })
})
