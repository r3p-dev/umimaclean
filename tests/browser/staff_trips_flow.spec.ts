import { AxeBuilder } from '@axe-core/playwright'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ZONE } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import TripService from '#services/trip_service'
import { saveScreenshot } from '../helpers/screenshots.js'

const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '1440', width: 1440, height: 900 },
] as const

async function axeViolations(page: ConstructorParameters<typeof AxeBuilder>[0]['page']) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return axe.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(' | ')}`
  )
}

async function createTripOrder(user: User, status: OrderStatus, requestKey: string) {
  const slot = await PickupSlot.query().where('is_active', true).firstOrFail()
  const order = await Order.create({
    userId: user.id,
    status,
    pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
    pickupSlotId: slot.id,
    pickupStartsAt: slot.startsAt,
    pickupEndsAt: slot.endsAt,
    note: 'Hubungi sebelum tiba',
    requestKey,
  })
  await OrderAddress.createMany(
    [OrderAddressKind.PICKUP, OrderAddressKind.DELIVERY].map((kind) => ({
      orderId: order.id,
      kind,
      label: 'Rumah',
      recipientName: user.fullName,
      recipientPhone: user.phone,
      addressText: 'Jalan Dipatiukur No. 35',
      details: 'Dekat gerbang',
      lat: -6.8891,
      lng: 107.6142,
      street: 'Jalan Dipatiukur',
      kelurahan: 'Lebakgede',
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
    }))
  )
  await OrderItem.create({
    orderId: order.id,
    itemKind: ItemKind.SHOE,
    brand: 'Nike',
    type: 'Air Force 1',
    size: '42',
  })
  await OrderEvent.create({
    orderId: order.id,
    status,
    actorId: user.id,
  })
  return order
}

test.group('Staff trips browser flow (M6 stop 2)', (group) => {
  const createdOrderIds: number[] = []

  group.each.setup(async () => {
    await testUtils.db().seed()
    TripService.clearPlanCache()
  })

  group.each.teardown(async () => {
    TripService.clearPlanCache()
    if (createdOrderIds.length > 0) {
      await Order.query().whereIn('id', createdOrderIds).delete()
      createdOrderIds.length = 0
    }
  })

  test('staff home, pickup & delivery queues, and active tasks render cleanly at 360 and 1440 px', async ({
    assert,
    visit,
  }) => {
    const customer = await User.findByOrFail('phone', normalizePhone('082111223344'))
    const pickup1 = await createTripOrder(customer, OrderStatus.AWAITING_PICKUP, 'm6-b-p1')
    const pickup2 = await createTripOrder(customer, OrderStatus.AWAITING_PICKUP, 'm6-b-p2')
    const delivery1 = await createTripOrder(customer, OrderStatus.READY_FOR_DELIVERY, 'm6-b-d1')
    createdOrderIds.push(pickup1.id, pickup2.id, delivery1.id)

    const page = await visit('/staf/masuk')

    // Simulate GPS permission denied in browser so shop origin fallback is exercised (STAFF-6).
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (_success: unknown, error?: (err: { code: number }) => void) => {
            error?.({ code: 1 })
          },
        },
        configurable: true,
      })
    })

    await page.getByLabel('Nomor WhatsApp').fill('081312345678')
    await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.waitForURL('**/staf')

    // 1. Staff home (/staf)
    await page.getByText('Tugas Berikutnya').waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `staff-home-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])

    // 2. Pickup queue (/staf/jemput) with GPS denied and OSRM unconfigured
    await page.goto('/staf/jemput')
    await page.getByText('Toko (tanpa GPS)').waitFor({ state: 'visible' })
    await page.getByText('Urutan belum dioptimasi').waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `staff-pickup-queue-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])

    // 3. Start pickup -> active pickup (/staf/jemput/tugas)
    await page.getByRole('button', { name: 'Mulai' }).first().click()
    await page.waitForURL('**/staf/jemput/tugas')
    await page.getByText('Buka di Google Maps').waitFor({ state: 'visible' })
    await page.getByText('perkiraan garis lurus').waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `staff-pickup-active-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])

    // 4. Delivery queue (/staf/antar)
    await page.goto('/staf/antar')
    await page.getByText('Toko (tanpa GPS)').waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `staff-delivery-queue-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])

    // 5. Start delivery -> active delivery (/staf/antar/tugas)
    await page.getByRole('button', { name: 'Mulai' }).first().click()
    await page.waitForURL('**/staf/antar/tugas')
    await page.getByLabel('Nama penerima').waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `staff-delivery-active-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])
  })
})
