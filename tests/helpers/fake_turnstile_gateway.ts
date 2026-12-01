import { errors } from '@vinejs/vine'
import env from '#start/env'

export const TEST_TURNSTILE_TOKEN = 'test-turnstile-token'

export class FakeTurnstileGateway {
  isEnabled(): boolean {
    return env.get('TURNSTILE_ENABLED', true) !== false
  }

  async verifyToken(token: unknown, _ip?: string): Promise<boolean> {
    if (!this.isEnabled()) {
      return true
    }
    return token === TEST_TURNSTILE_TOKEN
  }

  async assertToken(token: unknown, _ip?: string): Promise<void> {
    const isValid = await this.verifyToken(token)
    if (!isValid) {
      throw new errors.E_VALIDATION_ERROR([
        {
          field: 'turnstile',
          message: 'Selesaikan verifikasi keamanan, lalu coba lagi.',
          rule: 'turnstile',
        },
      ])
    }
  }
}

export const fakeTurnstile = new FakeTurnstileGateway()
