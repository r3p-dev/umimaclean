import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as vineErrors } from '@vinejs/vine'
import { profileArea, profileRoute } from '#helpers/profile_route'
import AccountService from '#services/account_service'
import AddressService from '#services/address_service'
import OtpService from '#services/otp_service'
import WhatsAppService from '#services/whatsapp_service'
import { changePhoneValidator } from '#validators/profile_validator'

const PAGES = {
  customer: 'customer/profile/phone',
  staff: 'staff/profile_phone',
  admin: 'admin/profile_phone',
} as const

// Changing the number changes the sign-in identity: the current password first, then an OTP to
// the new number when WhatsApp is enabled (CUST-13, D108).
@inject()
export default class PhoneChangeController {
  constructor(
    protected otpService: OtpService,
    protected accountService: AccountService,
    protected whatsapp: WhatsAppService,
    protected addressService: AddressService
  ) {}

  async edit(ctx: HttpContext) {
    const area = profileArea(ctx)
    if (area === 'customer') {
      return ctx.inertia.render(PAGES.customer, {
        addressCount: await this.addressService.countAddresses(ctx.auth.getUserOrFail()),
      })
    }
    return ctx.inertia.render(PAGES[area], {})
  }

  async store(ctx: HttpContext) {
    const { auth, request, response, session } = ctx
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(changePhoneValidator)
    await this.accountService.verifyCurrentPassword(user, payload.currentPassword)

    if (!this.whatsapp.isEnabled()) {
      if (payload.phone === user.phone) {
        throw new vineErrors.E_VALIDATION_ERROR([
          { field: 'phone', message: 'Ini nomor Anda saat ini.', rule: 'phone' },
        ])
      }

      const updatedUser = await db.transaction(async (transaction) => {
        return this.accountService.changePhone(user.id, payload.phone, transaction, 'phone')
      })

      await this.accountService.signOutOtherDevices(updatedUser, {
        sessionId: session.sessionId,
        rememberMeToken: request.encryptedCookie(auth.use('web').rememberMeKeyName),
      })
      session.flash('success', 'Nomor WhatsApp diganti. Perangkat lain sudah dikeluarkan.')
      return response.redirect().toRoute(profileRoute(profileArea(ctx)))
    }

    await this.otpService.startPhoneChange(
      session,
      user,
      payload.phone,
      request.ip(),
      profileArea(ctx)
    )

    return response.redirect().toRoute('otp.show')
  }
}
