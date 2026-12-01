/*
 * order_photos: proof photos taken by staff at pickup, intake, washing or delivery (PHOTO-1).
 *
 * - order_id: the order this photo proves.
 * - uploaded_by_id: the staff/owner user who took the photo.
 * - kind: `PhotoKind` (`pickup`, `intake`, `washing`, `delivery`).
 * - disk_path: relative path inside `UPLOAD_DIR`, outside `public/` (PHOTO-2).
 * - mime_type: validated image MIME type (`image/jpeg`, `image/png`, `image/webp`).
 * - size_bytes: validated file size in bytes (<= 8 MB).
 * - pruned_at: set by `photos:prune` after 90 days when the file is deleted (PHOTO-3); the row
 *   stays so the timeline still shows a photo was taken.
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'order_photos'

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
        .integer('uploaded_by_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')
      table.string('kind', 20).notNullable()
      table.string('disk_path', 255).notNullable()
      table.string('mime_type', 50).notNullable()
      table.integer('size_bytes').notNullable().unsigned()
      table.timestamp('pruned_at').nullable()
      table.timestamp('created_at').notNullable()

      table.index(['order_id'])
      table.index(['created_at'])
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
