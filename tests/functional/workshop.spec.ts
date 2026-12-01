import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ServiceType } from '#enums/service_type_enum'
import { ZONE } from '#helpers/opening_hours'
import ActivityLog from '#models/activity_log'
import Bill from '#models/bill'
import Order from '#models/order'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import Service from '#models/service'
import User from '#models/user'
import env from '#start/env'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

test.group('Workshop queue & inspection (STAFF-8, STAFF-9, SVC-3, MSG-1.3)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    fakeWhatsApp.clear()
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(() => {
    fakeWhatsApp.clear()
  })

  async function createActors() {
    const customer = await User.create({
      fullName: 'Pelanggan Workshop',
      phone: '6281100000501',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf Workshop',
      phone: '6281100000502',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    return { customer, staff }
  }

  async function createPickedUpOrder(
    customer: User,
    key: string,
    status: OrderStatus = OrderStatus.PICKED_UP
  ) {
    const slot = await PickupSlot.query().where('is_active', true).firstOrFail()
    const order = await Order.create({
      userId: customer.id,
      status,
      pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      note: 'Sol agak menguning',
      requestKey: key,
    })
    await OrderItem.create({
      orderId: order.id,
      phase: OrderItemPhase.DECLARED,
      itemKind: ItemKind.SHOE,
      brand: 'Nike',
      type: 'Air Force 1',
      size: '42',
    })
    return order
  }

  test('guests and customers cannot access workshop routes', async ({ client }) => {
    const { customer } = await createActors()
    const order = await createPickedUpOrder(customer, 'wk-auth-1')

    const guestRes = await client.get('/staf/proses').redirects(0)
    guestRes.assertStatus(302)

    const custQueueRes = await client.get('/staf/proses').loginAs(customer)
    custQueueRes.assertStatus(403)

    const custInspectRes = await client.get(`/staf/proses/${order.id}/periksa`).loginAs(customer)
    custInspectRes.assertStatus(403)
  })

  test('STAFF-8: workshop queue returns orders in workshop statuses oldest first', async ({
    assert,
    client,
  }) => {
    const { customer, staff } = await createActors()
    const older = await createPickedUpOrder(customer, 'wk-old', OrderStatus.PICKED_UP)
    const newer = await createPickedUpOrder(customer, 'wk-new', OrderStatus.PICKED_UP)

    const response = await client.get('/staf/proses').withInertia().loginAs(staff)

    response.assertStatus(200)
    const periksa = response.inertiaProps.periksa as Array<{ id: number }>
    const olderIdx = periksa.findIndex((row) => row.id === older.id)
    const newerIdx = periksa.findIndex((row) => row.id === newer.id)
    assert.isAbove(olderIdx, -1)
    assert.isAbove(newerIdx, olderIdx)
  })

  test('STAFF-9, SVC-3, MSG-1.3: start, inspect with raised mulai-dari price, replace bill on re-inspect, and keep declared items', async ({
    assert,
    client,
  }) => {
    const previous = env.get('WHATSAPP_ENABLED', true)
    env.set('WHATSAPP_ENABLED', true)
    try {
      const { customer, staff } = await createActors()
      const order = await createPickedUpOrder(customer, 'wk-inspect-1')

      const startingMain = await Service.query()
        .whereNull('deleted_at')
        .where('is_active', true)
        .where('type', ServiceType.MAIN)
        .where('is_starting_from', true)
        .firstOrFail()

      const addon = await Service.query()
        .whereNull('deleted_at')
        .where('is_active', true)
        .where('type', ServiceType.ADDON)
        .firstOrFail()

      const startRes = await client
        .post(`/staf/proses/${order.id}/periksa/mulai`)
        .withCsrfToken()
        .loginAs(staff)
        .redirects(0)
      startRes.assertStatus(302)

      await order.refresh()
      assert.equal(order.status, OrderStatus.IN_INSPECTION)

      const raisedMainPrice = startingMain.price + 15000
      const saveRes = await client
        .post(`/staf/proses/${order.id}/periksa`)
        .withCsrfToken()
        .loginAs(staff)
        .json({
          items: [
            {
              itemKind: ItemKind.SHOE,
              name: 'Nike Air Force 1 putih',
              size: '42',
              conditionNote: 'Kotor berat di midsole',
              mainServiceId: startingMain.id,
              mainChargedPrice: raisedMainPrice,
              addons: [{ serviceId: addon.id }],
            },
          ],
        })
        .redirects(0)
      saveRes.assertStatus(302)

      await order.refresh()
      assert.equal(order.status, OrderStatus.AWAITING_PAYMENT)

      const items = await OrderItem.query().where('order_id', order.id).orderBy('id', 'asc')
      assert.lengthOf(
        items.filter((i) => i.phase === OrderItemPhase.DECLARED),
        1
      )
      const inspected = items.filter((i) => i.phase === OrderItemPhase.INSPECTED)
      assert.lengthOf(inspected, 1)
      assert.equal(inspected[0].name, 'Nike Air Force 1 putih')

      const activeBill = await Bill.query()
        .where('order_id', order.id)
        .whereNull('replaced_at')
        .preload('lines')
        .firstOrFail()
      assert.equal(activeBill.total, raisedMainPrice + addon.price)
      assert.lengthOf(activeBill.lines, 2)

      // SVC-3: changing catalog price later does not alter the existing bill line.
      const originalCatalogPrice = startingMain.price
      await startingMain.merge({ price: originalCatalogPrice + 50000 }).save()
      await activeBill.load('lines')
      const mainLine = activeBill.lines.find((l) => l.serviceType === ServiceType.MAIN)!
      assert.equal(mainLine.listedPrice, originalCatalogPrice)
      assert.equal(mainLine.chargedPrice, raisedMainPrice)

      // Activity log recorded the price raise.
      const inspectLog = await ActivityLog.query()
        .where('order_id', order.id)
        .where('action', 'workshop.inspect')
        .firstOrFail()
      assert.include(inspectLog.description, 'Kenaikan harga')

      // MSG-1.3 sent once.
      const sent = fakeWhatsApp.getDispatchedMessages()
      assert.lengthOf(sent, 1)
      assert.equal(sent[0].kind, 'bill')
      assert.include(sent[0].text, order.number())

      // Re-inspection while awaiting_payment replaces the bill and keeps status awaiting_payment.
      const reinspectRes = await client
        .post(`/staf/proses/${order.id}/periksa`)
        .withCsrfToken()
        .loginAs(staff)
        .json({
          items: [
            {
              itemKind: ItemKind.SHOE,
              name: 'Nike Air Force 1 putih',
              size: '42',
              mainServiceId: startingMain.id,
              mainChargedPrice: startingMain.price,
              addons: [],
            },
          ],
        })
        .redirects(0)
      reinspectRes.assertStatus(302)

      await order.refresh()
      assert.equal(order.status, OrderStatus.AWAITING_PAYMENT)

      const allBills = await Bill.query().where('order_id', order.id).orderBy('id', 'asc')
      assert.lengthOf(allBills, 2)
      assert.isNotNull(allBills[0].replacedAt)
      assert.isNull(allBills[1].replacedAt)
      assert.equal(allBills[1].total, startingMain.price)

      const events = await OrderEvent.query().where('order_id', order.id).orderBy('id', 'asc')
      assert.isTrue(events.some((e) => e.note?.includes('tagihan diganti')))
    } finally {
      env.set('WHATSAPP_ENABLED', previous)
    }
  })

  test('STAFF-9 refuses lowering a mulai-dari service below its listed price', async ({
    client,
  }) => {
    const { customer, staff } = await createActors()
    const order = await createPickedUpOrder(customer, 'wk-min-price', OrderStatus.IN_INSPECTION)
    const startingMain = await Service.query()
      .whereNull('deleted_at')
      .where('is_active', true)
      .where('type', ServiceType.MAIN)
      .where('is_starting_from', true)
      .firstOrFail()

    const res = await client
      .post(`/staf/proses/${order.id}/periksa`)
      .withCsrfToken()
      .loginAs(staff)
      .header('Accept', 'application/json')
      .json({
        items: [
          {
            itemKind: ItemKind.SHOE,
            name: 'Sepatu kulit',
            size: '41',
            mainServiceId: startingMain.id,
            mainChargedPrice: startingMain.price - 1000,
          },
        ],
      })
    res.assertStatus(422)
  })

  test('D118: when WHATSAPP_ENABLED=false, MSG-1.3 does not call Fonnte and exposes wa.me links', async ({
    assert,
    client,
  }) => {
    const previous = env.get('WHATSAPP_ENABLED', true)
    env.set('WHATSAPP_ENABLED', false)
    try {
      const { customer, staff } = await createActors()
      const order = await createPickedUpOrder(customer, 'wk-d118', OrderStatus.IN_INSPECTION)
      const main = await Service.query()
        .whereNull('deleted_at')
        .where('is_active', true)
        .where('type', ServiceType.MAIN)
        .firstOrFail()

      await client
        .post(`/staf/proses/${order.id}/periksa`)
        .withCsrfToken()
        .loginAs(staff)
        .json({
          items: [
            {
              itemKind: ItemKind.SHOE,
              name: 'Nike Air Force 1',
              size: '42',
              mainServiceId: main.id,
              mainChargedPrice: main.price,
            },
          ],
        })
        .redirects(0)

      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

      const inspectPage = await client
        .get(`/staf/proses/${order.id}/periksa`)
        .withInertia()
        .loginAs(staff)
      inspectPage.assertStatus(200)
      assert.include(String(inspectPage.inertiaProps.whatsappUrl), 'https://wa.me/')

      const queuePage = await client.get('/staf/proses').withInertia().loginAs(staff)
      queuePage.assertStatus(200)
      const bayar = queuePage.inertiaProps.bayar as Array<{
        id: number
        whatsappUrl: string | null
      }>
      const row = bayar.find((r) => r.id === order.id)
      assert.isNotNull(row?.whatsappUrl)
      assert.include(String(row?.whatsappUrl), 'https://wa.me/')
    } finally {
      env.set('WHATSAPP_ENABLED', previous)
    }
  })
})
