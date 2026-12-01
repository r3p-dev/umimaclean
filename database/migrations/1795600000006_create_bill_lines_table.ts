/*
 * bill_lines: one service line on a bill for an inspected item (STAFF-9, SVC-3).
 *
 * Copies service_name, listed_price, and charged_price at inspection time so later price list
 * changes never alter an existing bill (SVC-3).
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'bill_lines'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('bill_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('bills')
        .onDelete('CASCADE')
      table
        .integer('order_item_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('order_items')
        .onDelete('CASCADE')
      table
        .integer('service_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('services')
        .onDelete('SET NULL')
      table.string('service_name', 120).notNullable()
      table.string('service_type', 20).notNullable()
      table.integer('listed_price').notNullable()
      table.integer('charged_price').notNullable()
      table.timestamp('created_at').notNullable()

      table.index(['bill_id'])
      table.index(['order_item_id'])
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
