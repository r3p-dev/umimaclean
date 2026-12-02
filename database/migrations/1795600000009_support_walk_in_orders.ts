/*
 * Support walk-in orders (STAFF-12, GUEST-7, GUEST-13, CUST-13):
 * - user_id, pickup_date, pickup_starts_at, pickup_ends_at become nullable (walk-ins without an
 *   account have user_id = null, and no walk-in has a pickup slot).
 * - guest_name and guest_phone hold the typed customer identity for unlinked walk-ins so 4-digit
 *   unlock (GUEST-4) and later account linking (GUEST-13, CUST-13) work.
 * - Partial unique index on request_key where user_id IS NULL keeps unlinked walk-in submits
 *   idempotent.
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'orders'

  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('user_id').nullable().unsigned().alter()
      table.date('pickup_date').nullable().alter()
      table.time('pickup_starts_at').nullable().alter()
      table.time('pickup_ends_at').nullable().alter()
      table.string('guest_name', 80).nullable()
      table.string('guest_phone', 15).nullable()

      table.index(['guest_phone'])
    })

    this.defer(async (db) => {
      await db.rawQuery(
        'CREATE UNIQUE INDEX orders_walk_in_request_key_unique ON orders (request_key) WHERE user_id IS NULL'
      )
    })
  }

  override async down() {
    this.defer(async (db) => {
      await db.rawQuery('DROP INDEX IF EXISTS orders_walk_in_request_key_unique')
    })

    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['guest_phone'])
      table.dropColumn('guest_phone')
      table.dropColumn('guest_name')
      table.time('pickup_ends_at').notNullable().alter()
      table.time('pickup_starts_at').notNullable().alter()
      table.date('pickup_date').notNullable().alter()
      table.integer('user_id').notNullable().unsigned().alter()
    })
  }
}
