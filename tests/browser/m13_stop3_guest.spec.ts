import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { normalizePhone } from '#helpers/phone'
import User from '#models/user'
import { saveScreenshot } from '#tests/helpers/screenshots'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'
import { axeViolations, placeOrderFor, seedShopWithoutOrders } from './journeys/journey_helpers.js'

const WIDTHS = [360, 1440] as const

test.group('M13 stop 3: legal, auth, and error pages', (group) => {
  group.each.setup(async () => {
    fakeWhatsApp.clear()
    await limiter.clear(['memory'])
    await (
      await testUtils.db().truncate()
    )()
    await seedShopWithoutOrders()
  })

  group.each.teardown(async () => {
    fakeWhatsApp.clear()
    await (
      await testUtils.db().truncate()
    )()
  })

  test('legal, auth (including /verifikasi and /kata-sandi-baru via flow), unlock, and error pages render cleanly at 360 and 1440', async ({
    visit,
    browserContext,
    assert,
  }) => {
    const phase = process.env.M13_PHASE || 'after'
    const recordScreenshots = process.env.M13_CAPTURE === '1'
    const customer = await User.findByOrFail('phone', normalizePhone('082111223344'))
    const order = await placeOrderFor(customer, 'm13-stop3-unlock')

    async function checkAndCapture(page: Parameters<typeof axeViolations>[0], name: string) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        await page.waitForLoadState('load')
        await page.waitForTimeout(200)
        if (width === 360) {
          const overflow = await page.evaluate(
            'document.documentElement.scrollWidth > window.innerWidth'
          )
          assert.isFalse(overflow, `${name} should not overflow horizontally at 360px`)
        }
        if (recordScreenshots) {
          await saveScreenshot(page, `m13-stop3-${phase}-${name}-${width}.png`)
        }
      }
      if (phase !== 'before') {
        assert.deepEqual(await axeViolations(page), [], `${name} axe`)
      }
    }

    const page = await visit('/syarat')
    await checkAndCapture(page, 'syarat')

    await page.goto('/privasi')
    await checkAndCapture(page, 'privasi')

    await page.goto('/masuk')
    await checkAndCapture(page, 'masuk')

    await page.goto('/staf/masuk')
    await checkAndCapture(page, 'staf-masuk')

    await page.goto('/daftar')
    await checkAndCapture(page, 'daftar')

    // Reach /verifikasi through the register flow with fakeWhatsApp
    await page
      .locator('input[name="cf-turnstile-response"], input[name="turnstile"]')
      .first()
      .waitFor({ state: 'attached', timeout: 10000 })
      .catch(() => {})
    await page.getByLabel('Nama lengkap').fill('Budi Santoso')
    await page.getByLabel('Nomor WhatsApp').fill('081234567901')
    await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await page.getByLabel('Ulangi kata sandi').fill('password123')
    await page.locator('label[data-slot="checkbox-button"]').click()
    await page.getByRole('button', { name: 'Daftar' }).click()
    await page.waitForURL('**/verifikasi')
    await checkAndCapture(page, 'verifikasi')

    await browserContext.clearCookies()
    await page.goto('/lupa-kata-sandi')
    await checkAndCapture(page, 'lupa-kata-sandi')

    // Reach /kata-sandi-baru through the forgot-password flow with fakeWhatsApp
    await page.getByLabel('Nomor WhatsApp').fill('082111223344')
    await page.getByRole('button', { name: 'Kirim kode' }).click()
    await page.waitForURL('**/verifikasi')
    const otpCode = fakeWhatsApp.getLatestOtpCode(normalizePhone('082111223344'))
    assert.isString(otpCode)
    const otpDigits = otpCode!.split('')
    for (const [index, digit] of otpDigits.entries()) {
      await page.getByLabel(`Digit ${index + 1} dari 6`).fill(digit)
    }
    await page.getByRole('button', { name: 'Verifikasi' }).click()
    await page.waitForURL('**/kata-sandi-baru')
    await checkAndCapture(page, 'kata-sandi-baru')

    await browserContext.clearCookies()
    await page.goto(`/pesanan/${order.id}`)
    await checkAndCapture(page, 'pesanan-unlock')

    await page.goto('/_preview/404')
    await checkAndCapture(page, '404')

    await page.goto('/_preview/500')
    await checkAndCapture(page, '500')
  })
})
