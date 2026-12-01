import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { BillLineSchema } from '#database/schema'
import Bill from '#models/bill'
import OrderItem from '#models/order_item'
import Service from '#models/service'

export default class BillLine extends BillLineSchema {
  @belongsTo(() => Bill)
  declare bill: BelongsTo<typeof Bill>

  @belongsTo(() => OrderItem)
  declare orderItem: BelongsTo<typeof OrderItem>

  @belongsTo(() => Service)
  declare service: BelongsTo<typeof Service>
}
