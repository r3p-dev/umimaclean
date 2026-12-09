import vine from '@vinejs/vine'
import { ReturnMethod } from '#enums/return_method_enum'
import { phoneRule } from '#validators/rules'

export const lookupWalkInCustomerValidator = vine.create({
  phone: vine.string().trim().minLength(4).maxLength(20),
})

export const placeWalkInValidator = vine.create({
  phone: phoneRule(),
  name: vine.string().trim().minLength(2).maxLength(80).optional(),
  shoeCount: vine.number().min(0).max(20),
  bagCount: vine.number().min(0).max(20),
  helmetCount: vine.number().min(0).max(20),
  returnMethod: vine.enum(Object.values(ReturnMethod)),
  deliveryAddressMode: vine.enum(['primary', 'typed']).optional(),
  deliveryAddressId: vine.number().positive().optional(),
  deliveryAddressText: vine.string().trim().minLength(3).maxLength(300).optional(),
  deliveryDetails: vine.string().trim().maxLength(160).optional(),
  deliveryLat: vine.number().min(-90).max(90).optional(),
  deliveryLng: vine.number().min(-180).max(180).optional(),
  deliveryStreet: vine.string().trim().maxLength(160).optional(),
  deliveryKelurahan: vine.string().trim().maxLength(80).optional(),
  note: vine.string().trim().maxLength(300).optional(),
  requestKey: vine.string().trim().minLength(8).maxLength(64),
})
