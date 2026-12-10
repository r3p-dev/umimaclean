import vine from '@vinejs/vine'

export const customerIdsValidator = vine.create({
  customerIds: vine.array(vine.number().positive()).minLength(1).maxLength(100),
})
