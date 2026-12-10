import { test } from '@japa/runner'
import { AxeBuilder } from '@axe-core/playwright'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import { saveScreenshot, saveScreenshotLog } from '../helpers/screenshots.js'

const VIEWPORTS = [
  { name: '360', width: 360, height: 780 },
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

async function createFixtures(suffix: string) {
  const customer = await User.create({
    fullName: 'Rina Pelanggan',
    phone: normalizePhone(`08211122${suffix}`),
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const staff = await User.create({
    fullName: 'Budi Staf',
    phone: normalizePhone(`08120000${suffix}`),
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
    status: OrderStatus.PICKED_UP,
    pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
    pickupSlotId: slot.id,
    pickupStartsAt: slot.startsAt,
    pickupEndsAt: slot.endsAt,
    requestKey: `live-${suffix}-${Date.now()}`,
  })
  await OrderAddress.createMany([
    {
      orderId: order.id,
      kind: OrderAddressKind.PICKUP,
      label: 'Rumah',
      recipientName: customer.fullName,
      recipientPhone: customer.phone,
      addressText: 'Jalan Dipatiukur No. 35, Coblong',
      lat: -6.8915,
      lng: 107.6107,
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
    },
    {
      orderId: order.id,
      kind: OrderAddressKind.DELIVERY,
      label: 'Rumah',
      recipientName: customer.fullName,
      recipientPhone: customer.phone,
      addressText: 'Jalan Dipatiukur No. 35, Coblong',
      lat: -6.8915,
      lng: 107.6107,
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
    },
  ])
  await OrderItem.create({
    orderId: order.id,
    itemKind: ItemKind.SHOE,
    brand: 'Nike',
    type: 'Sneakers',
    size: '42',
  })
  await OrderEvent.create({
    orderId: order.id,
    status: OrderStatus.PICKED_UP,
    actorId: customer.id,
  })
  return { customer, staff, order }
}

test.group('Live updates flow (ORD-4)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('customer order page updates live when staff starts inspection in another context', async ({
    assert,
    browser,
    browserContext,
    visit,
  }) => {
    const { customer, staff, order } = await createFixtures('4401')

    await browserContext.loginAs(customer)
    const customerPage = await visit(`/pesanan/${order.id}`)
    await customerPage.waitForSelector(`text=${order.number()}`)
    await customerPage.waitForSelector('text=Barang Kami Terima')

    // Give EventSource + subscription a moment to establish.
    await customerPage.waitForTimeout(400)

    const baseURL = new URL(customerPage.url()).origin
    const staffCtx = await browser.newContext({ baseURL })
    try {
      const staffPage = await staffCtx.newPage()
      await staffPage.goto('/staf/masuk')
      await staffPage.locator('input[name="phone"]').fill(staff.phone)
      await staffPage.locator('input[name="password"]').fill('password123')
      await staffPage.locator('button[type="submit"]').click()
      await staffPage.waitForURL('**/staf')

      await staffPage.goto('/staf/proses')
      await staffPage.waitForSelector(`text=${order.number()}`)

      // Staff clicks "Mulai periksa" for the order, moving picked_up -> in_inspection.
      const row = staffPage.locator('li', { hasText: order.number() })
      await row.getByRole('button', { name: 'Mulai periksa' }).click()
      await staffPage.waitForURL(`**/staf/proses/${order.id}/periksa`)

      // Customer page must update automatically without manual reload.
      await customerPage.waitForSelector('text=Sedang Diperiksa', { timeout: 5000 })
      const bodyText = await customerPage.locator('body').innerText()
      assert.include(bodyText, 'Sedang Diperiksa')
    } finally {
      await staffCtx.close()
    }
  })

  test('disconnected notice appears when SSE fails, passes axe, and clears on recovery', async ({
    assert,
    browserContext,
    visit,
  }) => {
    const { customer, order } = await createFixtures('4402')

    await browserContext.loginAs(customer)

    // Block Transmit SSE endpoint before visiting so EventSource enters reconnect/disconnected state.
    await browserContext.route('**/__transmit/events*', (route) => route.abort())

    const page = await visit(`/pesanan/${order.id}`)
    await page.waitForSelector('text=Pembaruan langsung terputus, mencoba lagi…', {
      timeout: 5000,
    })

    const logLines: string[] = []
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(150)
      const violations = await axeViolations(page)
      assert.deepEqual(violations, [], `axe violations at ${vp.name}px`)

      const hasOverflow = await page.evaluate<boolean>(
        'document.documentElement.scrollWidth > window.innerWidth'
      )
      assert.isFalse(hasOverflow, `horizontal overflow at ${vp.name}px`)

      const saved = await saveScreenshot(page, `live-disconnected-${vp.name}.png`)
      logLines.push(`live-disconnected-${vp.name}.png (${vp.width}x${vp.height}): ${saved}`)
    }
    await saveScreenshotLog('live-updates.log', logLines)

    // Unblock SSE and verify the notice clears automatically after recovery.
    await browserContext.unroute('**/__transmit/events*')
    await page.getByText('Pembaruan langsung terputus, mencoba lagi…').waitFor({
      state: 'detached',
      timeout: 10000,
    })
  })
})
