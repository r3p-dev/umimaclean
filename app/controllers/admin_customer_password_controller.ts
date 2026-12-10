import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { maskPhone } from '#helpers/phone'
import AccountService from '#services/account_service'
import { adminResetCustomerPasswordValidator } from '#validators/admin_password_reset_validator'

@inject()
export default class AdminCustomerPasswordController {
  constructor(protected accountService: AccountService) {}

  async store({ auth, request, response, session }: HttpContext) {
    const actor = auth.getUserOrFail()
    const payload = await request.validateUsing(adminResetCustomerPasswordValidator)
    const { user, temporaryPassword } = await this.accountService.adminResetCustomerPassword(
      actor,
      payload.phone
    )

    session.flash('customerPasswordReset', {
      customerName: user.fullName,
      maskedPhone: maskPhone(user.phone),
      temporaryPassword,
    })
    session.flash('success', `Kata sandi sementara untuk ${user.fullName} berhasil dibuat.`)
    return response.redirect().toRoute('admin.customers.index')
  }
}
