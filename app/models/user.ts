import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { DbRememberMeTokensProvider } from '@adonisjs/auth/session'
import { Role, STAFF_ROLES } from '#enums/role_enum'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

export default class User extends compose(
  UserSchema,
  withAuthFinder(hash, { uids: ['phone'], passwordColumnName: 'password' })
) {
  static rememberMeTokens = DbRememberMeTokensProvider.forModel(User)

  isCustomer() {
    return this.role === Role.CUSTOMER
  }

  isStaff() {
    return this.role === Role.STAFF
  }

  isAdmin() {
    return this.role === Role.ADMIN
  }

  canAccessStaff() {
    return (STAFF_ROLES as readonly Role[]).includes(this.role)
  }

  canAccessAdmin() {
    return this.role === Role.ADMIN
  }

  // Passwordless accounts are created for walk-in customers who have not registered yet (GUEST-7).
  isRegistered() {
    return this.password !== null
  }

  // Passwordless walk-in accounts are not considered registered (GUEST-10, GUEST-12, GUEST-13, CUST-13).
  static async isPhoneTaken(
    phone: string,
    options?: { exceptUserId?: number; client?: TransactionClientContract }
  ): Promise<boolean> {
    const query = this.query({ client: options?.client })
      .where('phone', phone)
      .whereNotNull('password')
    if (options?.exceptUserId) {
      query.whereNot('id', options.exceptUserId)
    }
    const existing = await query.first()
    return existing !== null
  }

  initials() {
    const parts = this.fullName.trim().split(/\s+/).filter(Boolean)

    if (parts.length > 1) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }

    return parts[0]?.slice(0, 2).toUpperCase() ?? ''
  }
}
