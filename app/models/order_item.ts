import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { OrderItemSchema } from '#database/schema'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import BillLine from '#models/bill_line'
import Order from '#models/order'

export default class OrderItem extends OrderItemSchema {
  @belongsTo(() => Order)
  declare order: BelongsTo<typeof Order>

  @hasMany(() => BillLine)
  declare billLines: HasMany<typeof BillLine>

  displayName(): string {
    if (this.name && this.name.trim()) {
      return this.name.trim()
    }
    return [this.brand, this.type].filter(Boolean).join(' ').trim()
  }

  isDeclared(): boolean {
    return this.phase === OrderItemPhase.DECLARED
  }

  isInspected(): boolean {
    return this.phase === OrderItemPhase.INSPECTED
  }
}
