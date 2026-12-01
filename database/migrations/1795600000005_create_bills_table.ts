/*
 * bills: the itemized bill produced when staff save an inspection (STAFF-9, SVC-3).
 *
 * - order_id: the order being billed. Re-inspecting before payment replaces the active bill by
 *   setting replaced_at on the previous row and inserting a new active bill.
 * - total: sum of all bill_lines.charged_price in whole rupiah.
 * - replaced_at: null for the active bill; partial unique index guarantees at most one active bill
 *   per order.
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'bills'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('order_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('orders')
        .onDelete('CASCADE')
      table.integer('total').notNullable()
      table
        .integer('created_by_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('replaced_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index(['order_id'])
    })

    this.defer(async (db) => {
      await db.rawQuery(
        'CREATE UNIQUE INDEX bills_one_active_per_order_unique ON bills (order_id) WHERE replaced_at IS NULL'
      )
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
