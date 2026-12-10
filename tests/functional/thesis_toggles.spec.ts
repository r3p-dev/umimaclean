import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { courierOnTheWayText, orderReceivedText } from '#helpers/order_messages'
import ActivityLog from '#models/activity_log'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderItem from '#models/order_item'
import OtpCode from '#models/otp_code'
import User from '#models/user'
import env from '#start/env'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'
import { visitRedirect } from '../helpers/inertia.js'

test.group('Thesis toggles (WHATSAPP_ENABLED, TURNSTILE_ENABLED, owner reset)', (group) => {
  group.each.setup(() => {
    fakeWhatsApp.clear()
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(() => {
    env.set('WHATSAPP_ENABLED', true)
    env.set('TURNSTILE_ENABLED', true)
  })

  test('TURNSTILE_ENABLED=false hides siteKey and skips Turnstile checks on register and forgot password', async ({
    client,
    assert,
  }) => {
    env.set('TURNSTILE_ENABLED', false)

    const registerPage = await client.get('/daftar').withInertia()
    registerPage.assertStatus(200)
    assert.isFalse(registerPage.inertiaProps.captchaEnabled)
    assert.isUndefined(registerPage.inertiaProps.captchaSiteKey)

    const forgotPage = await client.get('/lupa-kata-sandi').withInertia()
    forgotPage.assertStatus(200)
    assert.isFalse(forgotPage.inertiaProps.captchaEnabled)
    assert.isUndefined(forgotPage.inertiaProps.captchaSiteKey)

    // Register without Turnstile token succeeds (still goes to OTP when WHATSAPP_ENABLED=true).
    const regResponse = await client.post('/daftar').redirects(0).withCsrfToken().form({
      name: 'Pelanggan Tanpa Turnstile',
      phone: '081233334444',
      password: 'password123',
      passwordConfirmation: 'password123',
      terms: true,
    })
    regResponse.assertStatus(302)
    regResponse.assertHeader('location', '/verifikasi')

    // Forgot password without Turnstile token succeeds (different phone so no 60s cooldown).
    const resetResponse = await client
      .post('/lupa-kata-sandi')
      .header('referer', '/lupa-kata-sandi')
      .redirects(0)
      .withCsrfToken()
      .form({
        phone: '081233335555',
      })
    resetResponse.assertStatus(302)
    resetResponse.assertHeader('location', '/verifikasi')
  })

  test('WHATSAPP_ENABLED=false registers customer directly without OTP and logs in', async ({
    client,
    assert,
  }) => {
    env.set('WHATSAPP_ENABLED', false)
    env.set('TURNSTILE_ENABLED', false)

    const response = await client.post('/daftar').redirects(0).withCsrfToken().form({
      name: 'Rina Tanpa WA',
      phone: '081255556666',
      password: 'password123',
      passwordConfirmation: 'password123',
      terms: true,
    })

    response.assertStatus(302)
    response.assertHeader('location', '/beranda')
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

    const otpCount = await OtpCode.query().count('* as total').first()
    assert.equal(Number(otpCount?.$extras.total ?? 0), 0)

    const user = await User.findBy('phone', '6281255556666')
    assert.isNotNull(user)
    assert.equal(user!.fullName, 'Rina Tanpa WA')
  })

  test('WHATSAPP_ENABLED=false redirects OTP and password reset routes to /lupa-kata-sandi', async ({
    client,
  }) => {
    env.set('WHATSAPP_ENABLED', false)

    for (const getPath of ['/verifikasi', '/kata-sandi-baru']) {
      const res = await client.get(getPath).redirects(0)
      res.assertStatus(302)
      res.assertHeader('location', '/lupa-kata-sandi')
    }

    const postForgot = await client
      .post('/lupa-kata-sandi')
      .redirects(0)
      .withCsrfToken()
      .form({ phone: '081200000001' })
    postForgot.assertStatus(302)
    postForgot.assertHeader('location', '/lupa-kata-sandi')

    const page = await visitRedirect(client, postForgot)
    page.assertInertiaComponent('auth/forgot_password')
    page.assertInertiaPropsContains({ whatsappEnabled: false })
  })

  test('WHATSAPP_ENABLED=false changes phone with current password only (CUST-13)', async ({
    client,
    assert,
  }) => {
    env.set('WHATSAPP_ENABLED', false)

    const customer = await User.create({
      fullName: 'Rina Ganti Nomor',
      phone: '6281200009001',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const response = await client
      .post('/profil/nomor')
      .loginAs(customer)
      .withCsrfToken()
      .redirects(0)
      .form({
        phone: '081200009002',
        currentPassword: 'password123',
      })

    response.assertStatus(302)
    response.assertHeader('location', '/profil')
    await customer.refresh()
    assert.equal(customer.phone, '6281200009002')
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)
  })

  test('/privasi hides Fonnte and Turnstile when their flags are false', async ({
    client,
    assert,
  }) => {
    env.set('WHATSAPP_ENABLED', false)
    env.set('TURNSTILE_ENABLED', false)

    const offRes = await client.get('/privasi').withInertia()
    offRes.assertStatus(200)
    assert.isFalse(offRes.inertiaProps.whatsappEnabled)
    assert.isFalse(offRes.inertiaProps.captchaEnabled)

    env.set('WHATSAPP_ENABLED', true)
    env.set('TURNSTILE_ENABLED', true)

    const onRes = await client.get('/privasi').withInertia()
    onRes.assertStatus(200)
    assert.isTrue(onRes.inertiaProps.whatsappEnabled)
    assert.isTrue(onRes.inertiaProps.captchaEnabled)
  })

  test('owner resets customer password from /admin and logs to activity_logs', async ({
    client,
    assert,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik',
      phone: '6281200000099',
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Lupa',
      phone: '6281288887777',
      password: 'oldpassword123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    await User.rememberMeTokens.create(customer, '180d')

    const denied = await client
      .post('/admin/pelanggan/reset-kata-sandi')
      .loginAs(customer)
      .withCsrfToken()
      .redirects(0)
      .form({ phone: customer.phone })
    denied.assertStatus(403)

    const response = await client
      .post('/admin/pelanggan/reset-kata-sandi')
      .loginAs(owner)
      .withCsrfToken()
      .redirects(0)
      .form({ phone: '081288887777' })

    response.assertStatus(302)
    response.assertHeader('location', '/admin/pelanggan')

    const resetInfo = response.flashMessages().customerPasswordReset as
      { customerName: string; maskedPhone: string; temporaryPassword: string } | undefined
    assert.isDefined(resetInfo)
    assert.equal(resetInfo!.customerName, 'Pelanggan Lupa')
    assert.lengthOf(resetInfo!.temporaryPassword, 10)

    const verified = await User.verifyCredentials(customer.phone, resetInfo!.temporaryPassword)
    assert.equal(verified.id, customer.id)
    assert.lengthOf(await User.rememberMeTokens.all(customer), 0)

    const log = await ActivityLog.query()
      .where('userId', owner.id)
      .where('action', 'customer.password_reset')
      .first()
    assert.isNotNull(log)
    assert.isTrue(log!.isSensitive)
  })

  test('owner temporary customer password reset refuses passwordless walk-in account (D118)', async ({
    client,
    assert,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik Toko',
      phone: '6281200000091',
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    await User.create({
      fullName: 'Tamu Walk-in',
      phone: '6281288887778',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })

    const response = await client
      .post('/admin/pelanggan/reset-kata-sandi')
      .loginAs(owner)
      .withCsrfToken()
      .header('Accept', 'application/json')
      .form({ phone: '081288887778' })

    response.assertStatus(422)
    assert.match(JSON.stringify(response.body()), /belum mendaftar/)
  })

  test('staff pickup queue and active trip include prefilled wa.me URLs only when WHATSAPP_ENABLED=false', async ({
    client,
    assert,
  }) => {
    const staff = await User.create({
      fullName: 'Kurir Satu',
      phone: '6281200000088',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Budi Santoso',
      phone: '6281277776666',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const pickupDate = DateTime.now().setZone(ZONE).plus({ days: 1 }).startOf('day')
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate,
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      requestKey: 'func-toggle-1',
    })
    await OrderAddress.create({
      orderId: order.id,
      kind: OrderAddressKind.PICKUP,
      label: 'Rumah',
      recipientName: 'Budi Santoso',
      recipientPhone: '6281277776666',
      addressText: 'Jl. Dipatiukur No. 1',
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
      lat: -6.89,
      lng: 107.61,
    })
    await OrderItem.create({
      orderId: order.id,
      itemKind: ItemKind.SHOE,
      brand: 'Nike',
      type: 'Sneakers',
      size: '42',
    })

    // WHATSAPP_ENABLED=true -> no prefilled whatsappUrl
    env.set('WHATSAPP_ENABLED', true)
    const enabledQueue = await client.get('/staf/jemput').loginAs(staff).withInertia()
    enabledQueue.assertStatus(200)
    const enabledBlocks = enabledQueue.inertiaProps.blocks as Array<{
      stops: Array<{ whatsappUrl: string | null }>
    }>
    assert.isNull(enabledBlocks[0].stops[0].whatsappUrl)

    // WHATSAPP_ENABLED=false -> prefilled MSG-1.1 whatsappUrl on queue
    env.set('WHATSAPP_ENABLED', false)
    const disabledQueue = await client.get('/staf/jemput').loginAs(staff).withInertia()
    disabledQueue.assertStatus(200)
    const disabledBlocks = disabledQueue.inertiaProps.blocks as Array<{
      stops: Array<{ whatsappUrl: string | null }>
    }>
    const expectedMsg1 = orderReceivedText('Budi Santoso', {
      id: order.id,
      number: order.number(),
      pickupDate: order.pickupDate!,
      pickupStartsAt: order.pickupStartsAt!,
      pickupEndsAt: order.pickupEndsAt!,
    })
    assert.equal(
      disabledBlocks[0].stops[0].whatsappUrl,
      `https://wa.me/6281277776666?text=${encodeURIComponent(expectedMsg1)}`
    )

    // Start pickup -> active trip has prefilled MSG-1.2 whatsappUrl when WHATSAPP_ENABLED=false
    await client.post(`/staf/jemput/${order.id}/mulai`).loginAs(staff).withCsrfToken().redirects(0)

    const activeRes = await client.get('/staf/jemput/tugas').loginAs(staff).withInertia()
    activeRes.assertStatus(200)
    const trip = activeRes.inertiaProps.trip as { whatsappUrl: string | null }
    const expectedMsg2 = courierOnTheWayText({ id: order.id, number: order.number() })
    assert.equal(
      trip.whatsappUrl,
      `https://wa.me/6281277776666?text=${encodeURIComponent(expectedMsg2)}`
    )
  })
})
