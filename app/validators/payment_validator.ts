import vine from '@vinejs/vine'
import { PaymentMethod } from '#enums/payment_method_enum'

export const cashPaymentValidator = vine.create(
  vine.object({
    cashReceived: vine.number().min(0),
  })
)

// OWN-4: owner payment correction with required reason.
export const ownerPaymentCorrectionValidator = vine.create({
  method: vine.enum(Object.values(PaymentMethod)).optional(),
  channel: vine.string().trim().maxLength(60).nullable().optional(),
  amount: vine.number().withoutDecimals().min(1).optional(),
  markAsPaid: vine.boolean().optional(),
  reason: vine.string().trim().minLength(3).maxLength(200),
})

// OWN-5: required note for reconciliation actions.
export const reconciliationNoteValidator = vine.create({
  note: vine.string().trim().minLength(3).maxLength(200),
})

export const reconciliationResolveMismatchValidator = vine.create({
  resolution: vine.enum(['accept', 'refund'] as const),
  note: vine.string().trim().minLength(3).maxLength(200),
})
