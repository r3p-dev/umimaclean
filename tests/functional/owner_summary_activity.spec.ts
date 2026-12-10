import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { ActivityCategory } from '#enums/activity_category_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import ActivityLog from '#models/activity_log'
import Order from '#models/order'
import User from '#models/user'
import OrderService from '#services/order_service'
import TripService from '#services/trip_service'
import { DateTime } from 'luxon'

let seq = 0

function nextPhone(prefix: string): string {
  seq += 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

test.group('Owner summary & activity log routes (OWN-1, OWN-2)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('guest, customer, and staff are refused on /admin and /admin/aktivitas (OWN-1, OWN-2)', async ({
    client,
  }) => {
    const customer = await User.create({
      fullName: 'Pelanggan',
      phone: nextPhone('628121000'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf',
      phone: nextPhone('628131000'),
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })

    for (const path of ['/admin', '/admin/aktivitas']) {
      const guestRes = await client.get(path).redirects(0)
      guestRes.assertStatus(302)
      guestRes.assertHeader('location', '/staf/masuk')

      const customerRes = await client.get(path).loginAs(customer)
      customerRes.assertStatus(403)

      const staffRes = await client.get(path).loginAs(staff)
      staffRes.assertStatus(403)
    }
  })

  test('owner gets summary metrics on /admin and filtered/paginated staff logs on /admin/aktivitas (OWN-1, OWN-2)', async ({
    client,
    assert,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik Toko',
      phone: nextPhone('628111000'),
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf Kurir',
      phone: nextPhone('628131001'),
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Order',
      phone: nextPhone('628121001'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const order = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.COURIER_EN_ROUTE,
      pickupDate: DateTime.now(),
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      returnMethod: ReturnMethod.DELIVERY,
      tripStaffId: staff.id,
      requestKey: `req-${nextPhone('k')}`,
    })

    // TripService.arrived and OrderService.transitionOrder both record orderId on activity_logs.
    const tripService = await app.container.make(TripService)
    await tripService.markArrived(staff, 'pickup', order.id)

    const orderService = await app.container.make(OrderService)
    await Order.query().where('id', order.id).update({ status: OrderStatus.PICKED_UP })
    order.status = OrderStatus.PICKED_UP
    await db.transaction(async (transaction) => {
      await orderService.transitionOrder(
        order,
        OrderStatus.IN_INSPECTION,
        { actor: staff },
        transaction
      )
    })

    const logsForOrder = await ActivityLog.query().where('orderId', order.id)
    assert.isAtLeast(logsForOrder.length, 2)

    const dashboardRes = await client.get('/admin').loginAs(owner).withInertia()
    dashboardRes.assertStatus(200)
    dashboardRes.assertInertiaComponent('admin/dashboard')
    const dashboardProps = dashboardRes.inertiaProps as {
      summary: {
        today: { revenue: number; paidTransactions: number; ordersCreated: number }
        latestActivity: Array<{ orderId: number | null; category: string }>
      }
    }
    assert.equal(dashboardProps.summary.today.ordersCreated, 1)
    assert.isAtLeast(dashboardProps.summary.latestActivity.length, 2)
    assert.equal(dashboardProps.summary.latestActivity[0].orderId, order.id)
    assert.equal(dashboardProps.summary.latestActivity[0].category, ActivityCategory.ORDER)

    const activityRes = await client
      .get('/admin/aktivitas?category=order')
      .loginAs(owner)
      .withInertia()
    activityRes.assertStatus(200)
    activityRes.assertInertiaComponent('admin/activity')
    const activityProps = activityRes.inertiaProps as {
      logs: { items: Array<{ category: string; orderNumber: string | null }> }
      filters: { category: string }
    }
    assert.equal(activityProps.filters.category, ActivityCategory.ORDER)
    assert.isAtLeast(activityProps.logs.items.length, 2)
    for (const item of activityProps.logs.items) {
      assert.equal(item.category, ActivityCategory.ORDER)
      assert.equal(item.orderNumber, order.number())
    }
  })
})
