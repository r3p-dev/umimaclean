export const CostCategory = {
  RENT: 'rent',
  SALARY: 'salary',
  MATERIALS: 'materials',
  UTILITIES: 'utilities',
  OTHER: 'other',
} as const

export type CostCategory = (typeof CostCategory)[keyof typeof CostCategory]

export const CostCategoryLabel: Record<CostCategory, string> = {
  [CostCategory.RENT]: 'Sewa',
  [CostCategory.SALARY]: 'Gaji',
  [CostCategory.MATERIALS]: 'Bahan',
  [CostCategory.UTILITIES]: 'Listrik & air',
  [CostCategory.OTHER]: 'Lainnya',
}
