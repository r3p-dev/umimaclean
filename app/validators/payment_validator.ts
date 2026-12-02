import vine from '@vinejs/vine'

export const cashPaymentValidator = vine.create(
  vine.object({
    cashReceived: vine.number().min(0),
  })
)
