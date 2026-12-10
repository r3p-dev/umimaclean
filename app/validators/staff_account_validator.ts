import vine from '@vinejs/vine'
import { phoneRule } from '#validators/rules'

export const createStaffAccountValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(100),
  phone: phoneRule(),
  password: vine.string().minLength(8).maxLength(128),
})

export const updateStaffAccountValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(100),
})

export const changeStaffPhoneValidator = vine.create({
  phone: phoneRule(),
})

export const toggleStaffActiveValidator = vine.create({
  isActive: vine.boolean(),
})
