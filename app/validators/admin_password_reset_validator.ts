import vine from '@vinejs/vine'
import { phoneRule } from '#validators/rules'

export const adminResetCustomerPasswordValidator = vine.create({
  phone: phoneRule(),
})
