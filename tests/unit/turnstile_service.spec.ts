import { test } from '@japa/runner'
import TurnstileService from '#services/turnstile_service'
import env from '#start/env'
import { fakeTurnstile, TEST_TURNSTILE_TOKEN } from '../helpers/fake_turnstile_gateway.js'

test.group('TurnstileService', () => {
  test('verifyToken returns true when disabled', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', false)
    const service = new TurnstileService()

    const result = await service.verifyToken(undefined)
    assert.isTrue(result)
    env.set('TURNSTILE_ENABLED', true)
  })

  test('verifyToken returns false when token is missing or empty', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', true)
    const service = new TurnstileService()

    assert.isFalse(await service.verifyToken(undefined))
    assert.isFalse(await service.verifyToken(''))
    assert.isFalse(await service.verifyToken('   '))
  })

  test('verifyToken returns false for invalid_token string', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', true)
    const service = new TurnstileService()

    assert.isFalse(await service.verifyToken('invalid_token'))
    assert.isFalse(await service.verifyToken('invalid'))
  })

  test('assertToken throws validation error when token is invalid', async ({ assert }) => {
    env.set('TURNSTILE_ENABLED', true)
    const service = new TurnstileService()

    try {
      await service.assertToken('invalid_token')
      assert.fail('Should have thrown')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'turnstile')
      assert.equal(error.messages?.[0]?.message, 'Selesaikan verifikasi keamanan, lalu coba lagi.')
    }
  })

  test('FakeTurnstileGateway accepts TEST_TURNSTILE_TOKEN and refuses anything else', async ({
    assert,
  }) => {
    assert.isTrue(await fakeTurnstile.verifyToken(TEST_TURNSTILE_TOKEN))
    assert.isFalse(await fakeTurnstile.verifyToken('invalid_token'))
    assert.isFalse(await fakeTurnstile.verifyToken('other_token'))

    await assert.doesNotReject(() => fakeTurnstile.assertToken(TEST_TURNSTILE_TOKEN))
    try {
      await fakeTurnstile.assertToken('invalid_token')
      assert.fail('Should have thrown')
    } catch (error: any) {
      assert.equal(error.messages?.[0]?.field, 'turnstile')
      assert.equal(error.messages?.[0]?.message, 'Selesaikan verifikasi keamanan, lalu coba lagi.')
    }
  })
})
