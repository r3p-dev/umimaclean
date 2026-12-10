import vine from '@vinejs/vine'
import { CostCategory } from '#enums/cost_category_enum'

export const operatingCostValidator = vine.create({
  category: vine.enum(Object.values(CostCategory)),
  note: vine.string().trim().minLength(2).maxLength(200),
  amount: vine.number().withoutDecimals().positive().max(1_000_000_000),
  costDate: vine.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/),
})
