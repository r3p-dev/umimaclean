/*
 * operating_costs: shop operating expenses recorded by the owner (OWN-11).
 * - category is one of CostCategory (rent, salary, materials, utilities, other).
 * - note describes the expense (1–200 chars).
 * - amount is whole rupiah in integer (> 0).
 * - cost_date is the Asia/Jakarta business date (YYYY-MM-DD).
 * - recorded_by_id references the owner who recorded the cost (nullable on user delete).
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'operating_costs'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('category', 30).notNullable()
      table.string('note', 200).notNullable()
      table.integer('amount').notNullable()
      table.date('cost_date').notNullable()
      table
        .integer('recorded_by_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')

      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).nullable()

      table.index(['cost_date'])
      table.index(['category'])
    })

    this.schema.raw(
      'ALTER TABLE operating_costs ADD CONSTRAINT operating_costs_amount_positive CHECK (amount > 0)'
    )
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
