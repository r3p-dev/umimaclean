import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { PaymentSchema } from '#database/schema'
import { PAYMENT_TRANSITIONS, PaymentStatus } from '#enums/payment_status_enum'
import Bill from '#models/bill'
import Order from '#models/order'
import User from '#models/user'

export default class Payment extends PaymentSchema {
  @belongsTo(() => Order)
  declare order: BelongsTo<typeof Order>

  @belongsTo(() => Bill)
  declare bill: BelongsTo<typeof Bill>

  @belongsTo(() => User, { foreignKey: 'recordedById' })
  declare recordedBy: BelongsTo<typeof User>

  canTransitionTo(next: PaymentStatus): boolean {
    const current = this.status as PaymentStatus
    return PAYMENT_TRANSITIONS[current].includes(next)
  }
}
