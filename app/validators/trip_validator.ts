import vine from '@vinejs/vine'
import { SkipReason } from '#enums/skip_reason_enum'

export const queueLocationQueryValidator = vine.create({
  lat: vine.number().min(-90).max(90).optional(),
  lng: vine.number().min(-180).max(180).optional(),
  refresh: vine.boolean().optional(),
})

export const finishDeliveryValidator = vine.create({
  receiverName: vine.string().trim().minLength(2).maxLength(120),
})

export const skipTripValidator = vine.create({
  reason: vine.enum(Object.values(SkipReason)),
  note: vine.string().trim().maxLength(300).optional(),
})
