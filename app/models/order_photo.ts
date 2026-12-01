import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { OrderPhotoSchema } from '#database/schema'
import type { PhotoKind } from '#enums/photo_kind_enum'
import Order from '#models/order'
import User from '#models/user'

export default class OrderPhoto extends OrderPhotoSchema {
  @column()
  declare kind: PhotoKind

  @belongsTo(() => Order)
  declare order: BelongsTo<typeof Order>

  @belongsTo(() => User, { foreignKey: 'uploadedById' })
  declare uploadedBy: BelongsTo<typeof User>
}
