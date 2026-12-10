import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import Order from '#models/order'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'
import { TEST_CAPTCHA_TOKEN } from '../helpers/fake_captcha_service.js'
import OtpCode from '#models/otp_code'
import { visitRedirect } from '../helpers/inertia.js'

test.group('Registration (GUEST-10)', (group) => {
  group.each.setup(() => {
    fakeWhatsApp.clear()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('GET /daftar renders registration form', async ({ client }) => {
    const response = await client.get('/daftar').withInertia()
    response.assertStatus(200)
    response.assertInertiaComponent('auth/register')
  })

  test('POST /daftar refuses registration if phone number is already registered', async ({
    client,
  }) => {
    await User.create({
      fullName: 'Pelanggan Lama',
      phone: '6281211112222',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const response = await client
      .post('/daftar')
      .header('referer', '/daftar')
      .redirects(0)
      .withCsrfToken()
      .form({
        name: 'Pelanggan Baru',
        phone: '081211112222',
        password: 'password123',
        passwordConfirmation: 'password123',
        terms: true,
        captcha: TEST_CAPTCHA_TOKEN,
      })

    response.assertStatus(302)
    response.assertHeader('location', '/daftar')
    const page = await visitRedirect(client, response)
    page.assertInertiaPropsContains({
      errors: {
        phone: 'Nomor WhatsApp ini sudah terdaftar. Silakan masuk atau gunakan lupa kata sandi.',
      },
    })
  })

  test('POST /daftar refuses registration if Turnstile token is invalid', async ({ client }) => {
    const response = await client
      .post('/daftar')
      .header('referer', '/daftar')
      .redirects(0)
      .withCsrfToken()
      .form({
        name: 'Pelanggan Baru',
        phone: '081233334444',
        password: 'password123',
        passwordConfirmation: 'password123',
        terms: true,
        captcha: 'invalid_token',
      })

    response.assertStatus(302)
    response.assertHeader('location', '/daftar')
    const page = await visitRedirect(client, response)
    page.assertInertiaPropsContains({
      errors: { captcha: 'Selesaikan verifikasi keamanan, lalu coba lagi.' },
    })
  })

  test('POST /daftar refuses registration if terms and conditions are not accepted', async ({
    client,
  }) => {
    const response = await client
      .post('/daftar')
      .header('referer', '/daftar')
      .redirects(0)
      .withCsrfToken()
      .form({
        name: 'Pelanggan Baru',
        phone: '081233334444',
        password: 'password123',
        passwordConfirmation: 'password123',
        terms: false,
        captcha: TEST_CAPTCHA_TOKEN,
      })

    response.assertStatus(302)
    response.assertHeader('location', '/daftar')
    const page = await visitRedirect(client, response)
    page.assertInertiaPropsContains({
      errors: { terms: 'Setujui syarat & ketentuan untuk mendaftar.' },
    })
  })

  test('POST /daftar refuses registration if password confirmation does not match', async ({
    client,
  }) => {
    const response = await client
      .post('/daftar')
      .header('referer', '/daftar')
      .redirects(0)
      .withCsrfToken()
      .form({
        name: 'Pelanggan Baru',
        phone: '081233334444',
        password: 'password123',
        passwordConfirmation: 'differentpassword',
        terms: true,
        captcha: TEST_CAPTCHA_TOKEN,
      })

    response.assertStatus(302)
    response.assertHeader('location', '/daftar')
    const page = await visitRedirect(client, response)
    page.assertInertiaPropsContains({
      errors: { passwordConfirmation: 'Kata sandi tidak sama.' },
    })
  })

  test('Full registration flow: /daftar -> /verifikasi -> account created & signed in on /beranda', async ({
    client,
    assert,
  }) => {
    const phone = '081255556666'
    const normalizedPhone = '6281255556666'

    // 1. Submit registration form
    const regResponse = await client.post('/daftar').redirects(0).withCsrfToken().form({
      name: 'Budi Pelanggan',
      phone,
      password: 'securepassword123',
      passwordConfirmation: 'securepassword123',
      terms: true,
      captcha: TEST_CAPTCHA_TOKEN,
    })

    regResponse.assertStatus(302)
    regResponse.assertHeader('location', '/verifikasi')

    // Verify user is NOT yet created in database
    const userBeforeOtp = await User.findBy('phone', normalizedPhone)
    assert.isNull(userBeforeOtp)

    // Retrieve OTP code from WhatsApp fake
    const otpCode = fakeWhatsApp.getLatestOtpCode(normalizedPhone)
    assert.isDefined(otpCode)

    // 2. Submit OTP verification using the same session
    const otpResponse = await client
      .post('/verifikasi')
      .withSession(regResponse.session())
      .redirects(0)
      .withCsrfToken()
      .form({ code: otpCode })

    otpResponse.assertStatus(302)
    otpResponse.assertHeader('location', '/beranda')

    // Verify account is now created in database with Role.CUSTOMER
    const userAfterOtp = await User.findBy('phone', normalizedPhone)
    assert.isNotNull(userAfterOtp)
    assert.equal(userAfterOtp!.fullName, 'Budi Pelanggan')
    assert.equal(userAfterOtp!.role, Role.CUSTOMER)
    assert.isTrue(userAfterOtp!.isActive)

    // Verify OTP record is marked consumed
    const codeRecord = await OtpCode.query().where('phone', normalizedPhone).firstOrFail()
    assert.isNotNull(codeRecord.consumedAt)
  })

  test('registering with a walk-in phone completes that account and shows earlier walk-in orders (GUEST-13)', async ({
    client,
    assert,
  }) => {
    const phone = '081255557777'
    const normalizedPhone = '6281255557777'

    const walkInUser = await User.create({
      fullName: 'Tamu Sebelum Daftar',
      phone: normalizedPhone,
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const walkInOrder = await Order.create({
      userId: walkInUser.id,
      status: OrderStatus.IN_INSPECTION,
      source: OrderSource.WALK_IN,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'guest13-func-1',
    })

    const regResponse = await client.post('/daftar').redirects(0).withCsrfToken().form({
      name: 'Tamu Resmi',
      phone,
      password: 'securepassword123',
      passwordConfirmation: 'securepassword123',
      terms: true,
      captcha: TEST_CAPTCHA_TOKEN,
    })

    regResponse.assertStatus(302)
    regResponse.assertHeader('location', '/verifikasi')

    const otpCode = fakeWhatsApp.getLatestOtpCode(normalizedPhone)
    assert.isDefined(otpCode)

    const otpResponse = await client
      .post('/verifikasi')
      .withSession(regResponse.session())
      .redirects(0)
      .withCsrfToken()
      .form({ code: otpCode })

    otpResponse.assertStatus(302)
    otpResponse.assertHeader('location', '/beranda')

    await walkInUser.refresh()
    assert.equal(walkInUser.fullName, 'Tamu Resmi')
    assert.isTrue(walkInUser.isRegistered())

    const historyResponse = await client
      .get('/pesanan')
      .withSession(otpResponse.session())
      .withInertia()

    historyResponse.assertStatus(200)
    const props = historyResponse.inertiaProps as {
      orders?: Array<{ id: number; number: string }>
    }
    assert.isTrue(props.orders?.some((o) => o.id === walkInOrder.id))
  })
})
