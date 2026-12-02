import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import { errors as vineErrors } from '@vinejs/vine'
import User from '#models/user'
import AccountService from '#services/account_service'
import OtpService from '#services/otp_service'
import TurnstileService from '#services/turnstile_service'
import WhatsAppService from '#services/whatsapp_service'
import { createRegistrationValidator } from '#validators/registration_validator'

const PHONE_TAKEN_MESSAGE =
  'Nomor WhatsApp ini sudah terdaftar. Silakan masuk atau gunakan lupa kata sandi.'

@inject()
export default class RegistrationController {
  constructor(
    protected otpService: OtpService,
    protected accountService: AccountService,
    protected turnstile: TurnstileService,
    protected whatsapp: WhatsAppService
  ) {}

  async create({ inertia }: HttpContext) {
    return inertia.render('auth/register', {})
  }

  async store({ auth, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(createRegistrationValidator)
    const turnstileToken = payload.turnstile || request.input('cf-turnstile-response')

    await this.turnstile.assertToken(turnstileToken, request.ip())

    if (!this.whatsapp.isEnabled()) {
      if (await User.isPhoneTaken(payload.phone)) {
        throw new vineErrors.E_VALIDATION_ERROR([
          { field: 'phone', message: PHONE_TAKEN_MESSAGE, rule: 'otp' },
        ])
      }
      const passwordHash = await hash.make(payload.password)
      const user = await this.accountService.createCustomer({
        name: payload.name,
        phone: payload.phone,
        passwordHash,
      })
      await auth.use('web').login(user)
      session.flash('success', 'Akun berhasil dibuat. Selamat datang!')
      return response.redirect().toRoute('customer.home')
    }

    await this.otpService.startRegistration(
      session,
      {
        name: payload.name,
        phone: payload.phone,
        password: payload.password,
      },
      request.ip()
    )

    return response.redirect().toRoute('otp.show')
  }
}
