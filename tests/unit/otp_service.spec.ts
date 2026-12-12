import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import OtpService from '#services/otp_service'
import OtpCode from '#models/otp_code'
import { OtpPurpose } from '#enums/otp_purpose_enum'
import WhatsAppService from '#services/whatsapp_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import type { Session } from '@adonisjs/session'
import logger from '@adonisjs/core/services/logger'
import AccountService from '#services/account_service'
import { maskPhone } from '#helpers/phone'

function makeMockSession(): Session {
  const data = new Map<string, any>()
  return {
    get: (key: string) => data.get(key),
    put: (key: string, value: any) => data.set(key, value),
    forget: (key: string) => data.delete(key),
  } as unknown as Session
}

test.group('OTP rules (ACC-2)', (group) => {
  group.each.setup(() => {
    fakeWhatsApp.clear()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('OTP is generated as 6 digits, stored only as keyed hash, and dispatched via WhatsApp', async ({
    assert,
  }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000050'

    await service.startRegistration(
      session,
      { name: 'Test User', phone, password: 'password123' },
      '127.0.0.1'
    )

    const codeRecord = await OtpCode.query()
      .where('phone', phone)
      .where('purpose', OtpPurpose.REGISTER)
      .firstOrFail()

    // Stored code is 64 hex characters (SHA-256 HMAC), never 6 plaintext digits
    assert.equal(codeRecord.codeHash.length, 64)
    assert.match(codeRecord.codeHash, /^[0-9a-f]{64}$/)

    // Dispatched message contains 6 digits
    const code = fakeWhatsApp.getLatestOtpCode(phone)
    assert.isDefined(code)
    assert.match(code!, /^\d{6}$/)
  })

  test('wrong code increments attempts and locks after 5 wrong attempts', async ({ assert }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000051'

    await service.startRegistration(
      session,
      { name: 'Wrong Code User', phone, password: 'password123' },
      '127.0.0.1'
    )

    const flow = service.currentOtpFlow(session)!
    assert.isNotNull(flow)

    // 4 wrong attempts
    for (let i = 1; i <= 4; i++) {
      const { result } = await service.verifyOtp(flow, '000000')
      assert.equal(result, 'invalid')
      const msg = service.recordOtpFailure(session, flow, false)
      assert.include(msg, 'Kode verifikasi salah')
    }

    const codeRecord = await OtpCode.query().where('phone', phone).firstOrFail()
    assert.equal(codeRecord.attempts, 4)

    // 5th wrong attempt locks the code
    const { result: fifthResult } = await service.verifyOtp(flow, '000000')
    assert.equal(fifthResult, 'locked')
    const lockedMsg = service.recordOtpFailure(session, flow, true)
    assert.include(lockedMsg, 'Kode salah 5 kali')

    // Any subsequent attempt is rejected as locked
    const { result: sixthResult } = await service.verifyOtp(flow, '000000')
    assert.equal(sixthResult, 'locked')
  })

  test('expired OTP cannot be verified (validity 5 minutes)', async ({ assert }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000052'

    await service.startRegistration(
      session,
      { name: 'Expired User', phone, password: 'password123' },
      '127.0.0.1'
    )

    const flow = service.currentOtpFlow(session)!
    const validCode = fakeWhatsApp.getLatestOtpCode(phone)!

    // Manually expire the code
    await OtpCode.query()
      .where('phone', phone)
      .update({ expires_at: DateTime.now().minus({ minutes: 6 }).toJSDate() })

    const { result, user } = await service.verifyOtp(flow, validCode)
    assert.equal(result, 'invalid')
    assert.isNull(user)
  })

  test('resend cooldown prevents requesting code within 60 seconds', async ({ assert }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000053'

    await service.startRegistration(
      session,
      { name: 'Cooldown User', phone, password: 'password123' },
      '127.0.0.1'
    )

    const flow = service.currentOtpFlow(session)!

    // Immediate resend should be refused due to 60s cooldown
    try {
      await service.resendOtp(session, flow, '127.0.0.1')
      assert.fail('Should have thrown cooldown error')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'code')
      assert.include(error.messages?.[0]?.message, 'Tunggu')
      assert.include(error.messages?.[0]?.message, 'detik sebelum meminta kode baru.')
    }
  })

  test('purpose isolation: code issued for register cannot be verified for reset_password', async ({
    assert,
  }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000054'

    await service.startRegistration(
      session,
      { name: 'Purpose User', phone, password: 'password123' },
      '127.0.0.1'
    )

    const code = fakeWhatsApp.getLatestOtpCode(phone)!

    // Attempt to verify with a reset_password flow
    const fakeResetFlow = {
      purpose: OtpPurpose.RESET_PASSWORD,
      phone,
      failures: 0,
    }

    const { result, user } = await service.verifyOtp(fakeResetFlow, code)
    assert.equal(result, 'invalid')
    assert.isNull(user)
  })

  test('send limits: max 20 sends per IP per hour (ACC-2)', async ({ assert }) => {
    const service = await app.container.make(OtpService)
    const ip = '192.168.77.1'

    for (let send = 1; send <= 20; send++) {
      await service.startRegistration(
        makeMockSession(),
        {
          name: 'IP Limit',
          phone: `62812077000${String(send).padStart(2, '0')}`,
          password: 'password123',
        },
        ip
      )
    }

    try {
      await service.startRegistration(
        makeMockSession(),
        { name: 'IP Limit', phone: '6281207700099', password: 'password123' },
        ip
      )
      assert.fail('Should have failed due to the IP hourly limit')
    } catch (error: any) {
      assert.include(error.messages?.[0]?.message, 'Terlalu banyak permintaan kode.')
    }
  })

  test('send limits: max 5 sends per number per hour', async ({ assert }) => {
    const service = await app.container.make(OtpService)
    const session = makeMockSession()
    const phone = '6281200000055'

    for (let i = 1; i <= 5; i++) {
      await service.startRegistration(
        session,
        { name: 'Limit User', phone, password: 'password123' },
        `192.168.10.${i}`
      )
      // Clear cooldown so next attempt tests the hourly phone limiter
      const l = await import('@adonisjs/limiter/services/main').then((m) => m.default)
      await l
        .use({ requests: 1, duration: '60 s', blockDuration: '60 s' })
        .delete(`otp_cooldown_${phone}`)
    }

    // 6th send should fail with rate limit error
    try {
      await service.startRegistration(
        session,
        { name: 'Limit User', phone, password: 'password123' },
        '192.168.10.99'
      )
      assert.fail('Should have failed due to phone hourly limit')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'phone')
      assert.include(error.messages?.[0]?.message, 'Terlalu banyak permintaan kode.')
    }
  })

  test('OTP flow outside development never logs OTP code or unmasked phone number', async ({
    assert,
  }) => {
    // Instantiate OtpService with the REAL WhatsAppService to test real logging behavior
    const realWhatsApp = new WhatsAppService()
    const service = new OtpService(realWhatsApp, (await app.container.make(AccountService)) as any)
    const session = makeMockSession()
    const phone = '081299990000'
    const normalizedPhone = '6281299990000'

    const loggedMessages: string[] = []
    const originalInfo = logger.info.bind(logger)
    const originalWarn = logger.warn.bind(logger)
    const originalError = logger.error.bind(logger)

    logger.info = ((data: any, msg?: any) => {
      loggedMessages.push(JSON.stringify(data) + ' ' + String(msg || ''))
      return originalInfo(data, msg)
    }) as any
    logger.warn = ((data: any, msg?: any) => {
      loggedMessages.push(JSON.stringify(data) + ' ' + String(msg || ''))
      return originalWarn(data, msg)
    }) as any
    logger.error = ((data: any, msg?: any) => {
      loggedMessages.push(JSON.stringify(data) + ' ' + String(msg || ''))
      return originalError(data, msg)
    }) as any

    try {
      await service.startRegistration(
        session,
        { name: 'Logging Check', phone: normalizedPhone, password: 'password123' },
        '127.0.0.1'
      )

      assert.isTrue(loggedMessages.length > 0)
      for (const logLine of loggedMessages) {
        // Assert unmasked phone is NEVER logged
        assert.notInclude(logLine, phone)
        assert.notInclude(logLine, normalizedPhone)
        // Assert masked phone IS logged
        assert.include(logLine, maskPhone(normalizedPhone))
        // Assert OTP message text is never logged outside development
        assert.notInclude(logLine, 'Berlaku selama 5 menit')
      }
    } finally {
      logger.info = originalInfo
      logger.warn = originalWarn
      logger.error = originalError
    }
  })
})
