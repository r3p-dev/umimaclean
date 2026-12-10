import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { OperatingCostSchema } from '#database/schema'
import User from '#models/user'

export default class OperatingCost extends OperatingCostSchema {
  @belongsTo(() => User, { foreignKey: 'recordedById' })
  declare recordedBy: BelongsTo<typeof User>
}
