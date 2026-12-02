import { errors } from '@vinejs/vine'
import env from '#start/env'

export const TEST_CAPTCHA_TOKEN = 'test-turnstile-token'

export class FakeCaptchaService {
  isEnabled(): boolean {
    return env.get('TURNSTILE_ENABLED', true) !== false
  }

  async verifyToken(token: unknown, _ip?: string): Promise<boolean> {
    if (!this.isEnabled()) {
      return true
    }
    return token === TEST_CAPTCHA_TOKEN
  }

  async assertToken(token: unknown, _ip?: string): Promise<void> {
    const isValid = await this.verifyToken(token)
    if (!isValid) {
      throw new errors.E_VALIDATION_ERROR([
        {
          field: 'captcha',
          message: 'Selesaikan verifikasi keamanan, lalu coba lagi.',
          rule: 'captcha',
        },
      ])
    }
  }
}

export const fakeCaptcha = new FakeCaptchaService()
