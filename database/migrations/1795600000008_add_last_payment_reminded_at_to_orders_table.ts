import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'orders'

  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('last_payment_reminded_at').nullable()
    })
  }

  override async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('last_payment_reminded_at')
    })
  }
}
