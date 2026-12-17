import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { OrderStatus } from '#enums/order_status_enum'
import { normalizePhone } from '#helpers/phone'
import User from '#models/user'
import { saveScreenshot, saveViewportScreenshot } from '#tests/helpers/screenshots'
import {
  type axeViolations,
  billOrder,
  moveOrder,
  placeOrderFor,
  seedShopWithoutOrders,
  signInAsStaff,
} from './journeys/journey_helpers.js'

type Page = Parameters<typeof axeViolations>[0]

const WIDTHS = [360, 1440] as const

async function seedOrders() {
  const staff = await User.findByOrFail('phone', normalizePhone('081312345678'))
  const customer = await User.findByOrFail('phone', normalizePhone('082111223344'))
  await placeOrderFor(customer, 'm13-stop1-pickup')
  const awaitingPayment = await placeOrderFor(customer, 'm13-stop1-payment')
  await billOrder(awaitingPayment, staff)
  const completed = await placeOrderFor(customer, 'm13-stop1-completed')
  await billOrder(completed, staff)
  await moveOrder(completed, OrderStatus.COMPLETED, staff)
}

test.group('M13 stop 1: ui primitives across roles', (group) => {
  group.each.setup(async () => {
    await limiter.clear(['memory'])
    await (
      await testUtils.db().truncate()
    )()
    await seedShopWithoutOrders()
    await seedOrders()
  })

  group.each.teardown(async () => {
    await (
      await testUtils.db().truncate()
    )()
  })

  test('customer home, staff home (with D130 sheet), and owner orders render without overflow at 360 and 1440', async ({
    visit,
    browserContext,
    assert,
  }) => {
    const phase = process.env.M13_PHASE === 'before' ? 'before' : 'after'
    const recordScreenshots = process.env.M13_CAPTURE === '1'

    async function capture(page: Page, name: string) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(200)
        if (width === 360) {
          const overflow = await page.evaluate(
            'document.documentElement.scrollWidth > window.innerWidth'
          )
          assert.isFalse(overflow, `${name} should not overflow horizontally at 360px`)
        }
        if (recordScreenshots) {
          await saveScreenshot(page, `m13-stop1-${phase}-${name}-${width}.png`)
        }
      }
    }

    // 1. Customer home (/beranda)
    const customerPage = await visit('/masuk')
    await customerPage.getByLabel('Nomor WhatsApp').fill('082111223344')
    await customerPage.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await customerPage.getByRole('button', { name: 'Masuk' }).click()
    await customerPage.waitForURL('**/beranda')
    await capture(customerPage, 'customer-home')

    // 2. Staff home (/staf) + D130 bottom-sheet menu at 360
    await browserContext.clearCookies()
    const staffPage = await visit('/staf/masuk')
    await signInAsStaff(staffPage, '081312345678')
    await staffPage.waitForURL('**/staf')
    await capture(staffPage, 'staff-home')

    await staffPage.setViewportSize({ width: 360, height: 800 })
    const menuTrigger = staffPage.getByRole('button', { name: /Menu/ })
    assert.equal(await menuTrigger.getAttribute('aria-expanded'), 'false')
    await menuTrigger.click()
    assert.equal(await menuTrigger.getAttribute('aria-expanded'), 'true')

    const sheet = staffPage.getByRole('dialog', { name: 'Menu Staf' })
    await sheet.waitFor({ state: 'visible' })
    await staffPage.waitForTimeout(300)
    assert.isTrue(await sheet.getByRole('link', { name: /Riwayat/ }).isVisible())
    assert.isTrue(await sheet.getByRole('link', { name: /Profil/ }).isVisible())
    assert.isTrue(await sheet.getByRole('button', { name: /Keluar/ }).isVisible())
    if (recordScreenshots && phase === 'after') {
      await saveViewportScreenshot(staffPage, 'm13-stop1-after-staff-menu-sheet-360.png')
    }
    await staffPage.keyboard.press('Escape')
    await sheet.waitFor({ state: 'hidden' })

    // 3. Owner orders (/admin/pesanan)
    await browserContext.clearCookies()
    const ownerPage = await visit('/staf/masuk')
    await signInAsStaff(ownerPage, '081298765432')
    await ownerPage.waitForURL('**/admin')
    await ownerPage.goto('/admin/pesanan')
    await capture(ownerPage, 'owner-orders')
  })
})
