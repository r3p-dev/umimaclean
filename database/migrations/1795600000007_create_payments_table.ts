/*
 * payments: QRIS charges (via Belibayar) and counter cash payments (PAY-1..PAY-7).
 *
 * - order_id: the order being paid.
 * - bill_id: the active bill snapshot when this payment was created.
 * - reference: unique merchant reference sent to Belibayar (nullable for cash).
 * - transaction_id: Belibayar transaction_id stored verbatim (max 64 chars).
 * - Partial unique index `payments_one_paid_per_order_unique` guarantees at most one `paid`
 *   payment per order (PAY-3).
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'payments'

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
      table
        .integer('bill_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('bills')
        .onDelete('SET NULL')
      table.string('method', 20).notNullable()
      table.string('channel', 40).nullable()
      table.string('status', 30).notNullable()
      table.integer('amount').notNullable()
      table.integer('settled_amount').nullable()
      table.integer('cash_received').nullable()
      table.integer('change_amount').nullable()
      table.string('reference', 100).nullable().unique()
      table.string('transaction_id', 64).nullable()
      table.text('qr_content').nullable()
      table.text('qr_url').nullable()
      table.timestamp('expires_at').nullable()
      table.timestamp('paid_at').nullable()
      table
        .integer('recorded_by_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.text('note').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index(['order_id'])
      table.index(['status'])
    })

    this.defer(async (db) => {
      await db.rawQuery(
        "CREATE UNIQUE INDEX payments_one_paid_per_order_unique ON payments (order_id) WHERE status = 'paid'"
      )
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
