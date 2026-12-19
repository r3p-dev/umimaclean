import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { profileArea } from '#helpers/profile_route'
import AccountService from '#services/account_service'
import AddressService from '#services/address_service'
import { changePasswordValidator } from '#validators/profile_validator'

const PAGES = {
  customer: 'customer/profile/password',
  staff: 'staff/profile_password',
  admin: 'admin/profile_password',
} as const

@inject()
export default class AccountSecurityController {
  constructor(
    protected accountService: AccountService,
    protected addressService: AddressService
  ) {}

  async editPassword(ctx: HttpContext) {
    const area = profileArea(ctx)
    if (area === 'customer') {
      return ctx.inertia.render(PAGES.customer, {
        addressCount: await this.addressService.countAddresses(ctx.auth.getUserOrFail()),
      })
    }
    return ctx.inertia.render(PAGES[area], {})
  }

  async updatePassword({ auth, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(changePasswordValidator)
    await this.accountService.changePassword(
      auth.getUserOrFail(),
      payload.currentPassword,
      payload.password,
      {
        sessionId: session.sessionId,
        rememberMeToken: request.encryptedCookie(auth.use('web').rememberMeKeyName),
      }
    )

    session.flash('success', 'Kata sandi diganti. Perangkat lain sudah dikeluarkan.')
    return response.redirect().back()
  }
}
