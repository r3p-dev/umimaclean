import { AxeBuilder } from '@axe-core/playwright'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import env from '#start/env'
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

test.group('Workshop browser flow (STAFF-8, STAFF-9, MSG-1.3)', (group) => {
  const createdOrderIds: number[] = []
  const createdUserIds: number[] = []

  group.each.setup(async () => {
    await testUtils.db().seed()
  })

  group.each.teardown(async () => {
    if (createdOrderIds.length > 0) {
      await Order.query().whereIn('id', createdOrderIds).delete()
      createdOrderIds.length = 0
    }
    if (createdUserIds.length > 0) {
      await User.query().whereIn('id', createdUserIds).delete()
      createdUserIds.length = 0
    }
  })

  test('staff starts inspection, saves bill, sees wa.me button when WHATSAPP_ENABLED=false, and passes axe', async ({
    assert,
    visit,
  }) => {
    const previous = env.get('WHATSAPP_ENABLED', true)
    env.set('WHATSAPP_ENABLED', false)
    try {
      const staff = await User.findByOrFail('phone', '6281312345678')
      const customer = await User.create({
        fullName: 'Rina Workshop',
        phone: '6281100000599',
        password: 'password123',
        role: Role.CUSTOMER,
        isActive: true,
      })
      createdUserIds.push(customer.id)
      const slot = await PickupSlot.query().where('is_active', true).firstOrFail()
      const order = await Order.create({
        userId: customer.id,
        status: OrderStatus.PICKED_UP,
        pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }),
        pickupSlotId: slot.id,
        pickupStartsAt: slot.startsAt,
        pickupEndsAt: slot.endsAt,
        note: 'Noda di bagian tumit',
        requestKey: 'browser-wk-1',
      })
      createdOrderIds.push(order.id)
      await OrderItem.create({
        orderId: order.id,
        phase: OrderItemPhase.DECLARED,
        itemKind: ItemKind.SHOE,
        brand: 'Nike',
        type: 'Air Force 1',
        size: '42',
      })

      const page = await visit('/staf/masuk')
      await page.getByLabel('Nomor WhatsApp').fill(staff.phone)
      await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
      await page.getByRole('button', { name: 'Masuk' }).click()
      await page.waitForURL('**/staf')

      await page.goto('/staf/proses')
      await page.getByText(order.number()).waitFor({ state: 'visible' })

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height })
        await saveScreenshot(page, `proses-antrean-${vp.name}.png`)
      }
      assert.deepEqual(await axeViolations(page), [])

      await page.getByRole('button', { name: 'Mulai periksa' }).first().click()
      await page.getByText('Deklarasi pelanggan').waitFor({ state: 'visible' })

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height })
        await saveScreenshot(page, `proses-periksa-${vp.name}.png`)
      }
      assert.deepEqual(await axeViolations(page), [])

      await page.getByRole('button', { name: 'Simpan & buat tagihan' }).click()
      await page
        .getByRole('link', { name: 'Kirim tagihan via WhatsApp' })
        .waitFor({ state: 'visible' })

      await page.goto('/staf/proses')
      await page.getByRole('tab', { name: /Bayar/ }).click()
      await page
        .getByRole('link', { name: 'Kirim tagihan WA' })
        .first()
        .waitFor({ state: 'visible' })
    } finally {
      env.set('WHATSAPP_ENABLED', previous)
    }
  })
})
