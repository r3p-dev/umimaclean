import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { RoleLabel } from '#enums/role_enum'
import { maskPhone } from '#helpers/phone'
import AccountService from '#services/account_service'
import {
  changeStaffPhoneValidator,
  createStaffAccountValidator,
  toggleStaffActiveValidator,
  updateStaffAccountValidator,
} from '#validators/staff_account_validator'

@inject()
export default class StaffAccountsController {
  constructor(protected accountService: AccountService) {}

  async index({ auth, inertia, session }: HttpContext) {
    const actor = auth.getUserOrFail()
    const accounts = await this.accountService.listStaffAccounts()

    return inertia.render('admin/settings/staff', {
      accounts: accounts.map((account) => ({
        id: account.id,
        fullName: account.fullName,
        phone: account.phone,
        role: account.role,
        roleLabel: RoleLabel[account.role],
        isActive: account.isActive,
        isSelf: account.id === actor.id,
        lastSeenAt: account.lastSeenAt?.toISO() ?? null,
      })),
      staffPasswordReset:
        (session.flashMessages.get('staffPasswordReset') as
          { staffName: string; maskedPhone: string; temporaryPassword: string } | undefined) ??
        null,
    })
  }

  async store({ auth, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(createStaffAccountValidator)
    const staff = await this.accountService.createStaffAccount(auth.getUserOrFail(), payload)

    session.flash('success', `Akun staf ${staff.fullName} berhasil ditambahkan.`)
    return response.redirect().toRoute('admin.settings.index')
  }

  async update({ auth, params, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(updateStaffAccountValidator)
    const staff = await this.accountService.updateStaffAccount(
      auth.getUserOrFail(),
      Number(params.id),
      payload
    )

    session.flash('success', `Data staf ${staff.fullName} berhasil diperbarui.`)
    return response.redirect().toRoute('admin.settings.index')
  }

  async resetPassword({ auth, params, response, session }: HttpContext) {
    const { user, temporaryPassword } = await this.accountService.resetStaffPassword(
      auth.getUserOrFail(),
      Number(params.id)
    )

    session.flash('staffPasswordReset', {
      staffName: user.fullName,
      maskedPhone: maskPhone(user.phone),
      temporaryPassword,
    })
    session.flash('success', `Kata sandi sementara untuk ${user.fullName} berhasil dibuat.`)
    return response.redirect().toRoute('admin.settings.index')
  }

  async changePhone({ auth, params, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(changeStaffPhoneValidator)
    const staff = await this.accountService.changeStaffPhone(
      auth.getUserOrFail(),
      Number(params.id),
      payload.phone
    )

    session.flash('success', `Nomor HP ${staff.fullName} berhasil diubah.`)
    return response.redirect().toRoute('admin.settings.index')
  }

  async toggleActive({ auth, params, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(toggleStaffActiveValidator)
    const staff = await this.accountService.toggleStaffActive(
      auth.getUserOrFail(),
      Number(params.id),
      payload.isActive
    )

    session.flash(
      'success',
      payload.isActive
        ? `Akun ${staff.fullName} berhasil diaktifkan.`
        : `Akun ${staff.fullName} berhasil dinonaktifkan.`
    )
    return response.redirect().toRoute('admin.settings.index')
  }
}
