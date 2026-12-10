import { AxeBuilder } from '@axe-core/playwright'
import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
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

test.group('Thesis toggles browser journeys (0.6.1)', (group) => {
  group.each.setup(async () => {
    await limiter.clear(['memory'])
    return testUtils.db().truncate()
  })
  group.each.teardown(() => {
    env.set('WHATSAPP_ENABLED', true)
    env.set('TURNSTILE_ENABLED', true)
  })

  test('register without OTP/Turnstile, forgot password wa.me, and privacy hiding', async ({
    visit,
    assert,
  }) => {
    env.set('WHATSAPP_ENABLED', false)
    env.set('TURNSTILE_ENABLED', false)

    const page = await visit('/daftar')
    await page.waitForLoadState('networkidle')
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(page, `register-no-whatsapp-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(page), [])
    assert.equal(await page.locator('[data-captcha-widget]').count(), 0)

    await page.getByLabel('Nama lengkap').fill('Rina Skripsi')
    await page.getByLabel('Nomor WhatsApp').fill('081234560001')
    await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await page.getByLabel('Ulangi kata sandi').fill('password123')
    await page.getByRole('checkbox').check({ force: true })
    await page.getByRole('button', { name: 'Daftar' }).click()
    await page.waitForURL('**/beranda', { waitUntil: 'commit' })

    // Forgot password shows Hubungi admin wa.me link without form
    await page.context().clearCookies()
    const forgotPage = await visit('/lupa-kata-sandi')
    const adminLink = forgotPage.getByRole('link', { name: 'Hubungi admin' })
    await adminLink.waitFor({ state: 'visible' })
    const href = await adminLink.getAttribute('href')
    assert.include(href ?? '', 'https://wa.me/')
    assert.include(href ?? '', 'UmimaClean')
    for (const vp of VIEWPORTS) {
      await forgotPage.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(forgotPage, `forgot-password-no-whatsapp-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(forgotPage), [])

    // Privacy page hides Fonnte and Turnstile when disabled
    const privacyPage = await visit('/privasi')
    const bodyText = await privacyPage.locator('main').innerText()
    assert.notInclude(bodyText, 'Fonnte')
    assert.notInclude(bodyText, 'Cloudflare Turnstile')
  })

  test('owner resets customer password on /admin and staff sees wa.me MSG buttons', async ({
    visit,
    assert,
  }) => {
    env.set('WHATSAPP_ENABLED', false)
    env.set('TURNSTILE_ENABLED', false)

    await testUtils.db().seed()
    await User.create({
      fullName: 'Pemilik Uji',
      phone: '6281200007777',
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    await User.create({
      fullName: 'Staf Uji',
      phone: '6281200008888',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Uji',
      phone: '6281299991111',
      password: 'oldpassword123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const slot = await PickupSlot.query().where('is_active', true).firstOrFail()
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.now().setZone(ZONE).plus({ days: 1 }).startOf('day'),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'thesis-toggle-order-1',
    })
    await OrderAddress.createMany(
      [OrderAddressKind.PICKUP, OrderAddressKind.DELIVERY].map((kind) => ({
        orderId: order.id,
        kind,
        label: 'Rumah',
        recipientName: customer.fullName,
        recipientPhone: customer.phone,
        addressText: 'Jl. Dipatiukur No. 10',
        kecamatan: 'Coblong',
        city: 'Kota Bandung',
        lat: -6.891,
        lng: 107.613,
      }))
    )
    await OrderItem.create({
      orderId: order.id,
      itemKind: ItemKind.SHOE,
      brand: 'Vans',
      type: 'Sneakers',
      size: '42',
    })

    // Owner signs in and resets customer password on /admin
    const adminPage = await visit('/staf/masuk')
    await adminPage.waitForLoadState('networkidle')
    await adminPage.locator('input[name="phone"]').fill('081200007777')
    await adminPage.locator('input[name="password"]').fill('password123')
    await adminPage.getByRole('button', { name: 'Masuk' }).click()
    await adminPage.waitForURL('**/admin', { waitUntil: 'commit' })
    await adminPage.goto('/admin/pelanggan')
    await adminPage.locator('input[name="phone"]').waitFor({ state: 'visible' })

    await adminPage.locator('input[name="phone"]').fill('081299991111')
    await adminPage.getByRole('button', { name: 'Buat Kata Sandi Sementara' }).click()
    await adminPage
      .getByText('Kata sandi sementara untuk Pelanggan Uji (62812****1111)')
      .waitFor({ state: 'visible' })
    for (const vp of VIEWPORTS) {
      await adminPage.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(adminPage, `admin-dashboard-reset-${vp.name}.png`)
    }
    assert.deepEqual(await axeViolations(adminPage), [])

    // Staff signs in and sees MSG-1.1 button on /staf/jemput and MSG-1.2 on /staf/jemput/tugas
    await adminPage.context().clearCookies()
    const staffPage = await visit('/staf/masuk')
    await staffPage.waitForLoadState('networkidle')
    await staffPage.locator('input[name="phone"]').fill('081200008888')
    await staffPage.locator('input[name="password"]').fill('password123')
    await staffPage.getByRole('button', { name: 'Masuk' }).click()
    await staffPage.waitForURL('**/staf', { waitUntil: 'commit' })

    await staffPage.goto('/staf/jemput')
    const queueWa = staffPage.getByRole('link', { name: 'Kirim via WhatsApp' }).first()
    await queueWa.waitFor({ state: 'visible' })
    assert.include((await queueWa.getAttribute('href')) ?? '', encodeURIComponent(order.number()))
    for (const vp of VIEWPORTS) {
      await staffPage.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(staffPage, `staff-pickup-queue-wa-${vp.name}.png`)
    }

    await staffPage.getByRole('button', { name: 'Mulai' }).first().click()
    await staffPage.waitForURL('**/staf/jemput/tugas', { waitUntil: 'commit' })
    const activeWa = staffPage.getByRole('link', { name: 'WhatsApp' })
    await activeWa.waitFor({ state: 'visible' })
    assert.include(
      (await activeWa.getAttribute('href')) ?? '',
      encodeURIComponent('Kurir UmimaClean')
    )
    for (const vp of VIEWPORTS) {
      await staffPage.setViewportSize({ width: vp.width, height: vp.height })
      await saveScreenshot(staffPage, `staff-pickup-active-wa-${vp.name}.png`)
    }
  })
})
