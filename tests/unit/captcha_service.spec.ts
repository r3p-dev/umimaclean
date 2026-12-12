import { test } from '@japa/runner'
import CaptchaService from '#services/captcha_service'
import env from '#start/env'
import { fakeCaptcha, TEST_CAPTCHA_TOKEN } from '../helpers/fake_captcha_service.js'

test.group('CaptchaService', () => {
  test('verifyToken returns true when disabled', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', false)
    const service = new CaptchaService()

    const result = await service.verifyToken(undefined)
    assert.isTrue(result)
    env.set('TURNSTILE_ENABLED', true)
  })

  test('verifyToken returns false when token is missing or empty', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', true)
    const service = new CaptchaService()

    assert.isFalse(await service.verifyToken(undefined))
    assert.isFalse(await service.verifyToken(''))
    assert.isFalse(await service.verifyToken('   '))
  })

  test('sends only the token and the client IP, and refuses what Turnstile refuses (shared.md §11)', async ({
    assert,
    cleanup,
  }) => {
    env.set('TURNSTILE_ENABLED', true)
    const realFetch = globalThis.fetch
    cleanup(() => {
      globalThis.fetch = realFetch
    })
    const sentBodies: URLSearchParams[] = []
    globalThis.fetch = async (_url, init) => {
      sentBodies.push(init?.body as URLSearchParams)
      return Response.json({ success: false })
    }

    const service = new CaptchaService()
    assert.isFalse(await service.verifyToken('refused-token', '198.51.100.7'))
    assert.deepEqual([...sentBodies[0].keys()].sort(), ['remoteip', 'response', 'secret'])
    assert.equal(sentBodies[0].get('remoteip'), '198.51.100.7')
  })

  test('Turnstile unreachable refuses the form with an Indonesian message (NFR-4)', async ({
    assert,
    cleanup,
  }) => {
    env.set('TURNSTILE_ENABLED', true)
    const realFetch = globalThis.fetch
    cleanup(() => {
      globalThis.fetch = realFetch
    })
    globalThis.fetch = async () => {
      throw new TypeError('fetch failed')
    }

    const service = new CaptchaService()
    try {
      await service.assertToken('any-token')
      assert.fail('Should have thrown')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'captcha')
      assert.equal(error.messages?.[0]?.message, 'Selesaikan verifikasi keamanan, lalu coba lagi.')
    }
  })

  test('FakeCaptchaService accepts TEST_CAPTCHA_TOKEN and refuses anything else', async ({
    assert,
  }) => {
    assert.isTrue(await fakeCaptcha.verifyToken(TEST_CAPTCHA_TOKEN))
    assert.isFalse(await fakeCaptcha.verifyToken('invalid_token'))
    assert.isFalse(await fakeCaptcha.verifyToken('other_token'))

    await assert.doesNotReject(() => fakeCaptcha.assertToken(TEST_CAPTCHA_TOKEN))
    try {
      await fakeCaptcha.assertToken('invalid_token')
      assert.fail('Should have thrown')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'captcha')
      assert.equal(error.messages?.[0]?.message, 'Selesaikan verifikasi keamanan, lalu coba lagi.')
    }
  })
})
