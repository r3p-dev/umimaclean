import vine from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'
import { ItemKind } from '#enums/item_kind_enum'

const MAX_INSPECTED_ITEMS = 60
const MAX_ADDONS_PER_ITEM = 10

const addonSelection = vine.object({
  serviceId: vine.number().withoutDecimals().positive(),
  chargedPrice: vine.number().withoutDecimals().nonNegative().optional(),
})

const inspectedItem = vine.object({
  itemKind: vine.enum(Object.values(ItemKind)),
  name: vine.string().trim().minLength(1).maxLength(140),
  size: vine.string().trim().maxLength(20).optional(),
  conditionNote: vine.string().trim().maxLength(200).optional(),
  mainServiceId: vine.number().withoutDecimals().positive(),
  mainChargedPrice: vine.number().withoutDecimals().nonNegative().optional(),
  addons: vine.array(addonSelection).maxLength(MAX_ADDONS_PER_ITEM).optional(),
})

// STAFF-9: 1–60 items per order, each with 1 main service and 0–10 add-ons matching its kind.
export const saveInspectionValidator = vine.create({
  items: vine.array(inspectedItem).minLength(1).maxLength(MAX_INSPECTED_ITEMS),
})

export type SaveInspectionInput = Infer<typeof saveInspectionValidator>
