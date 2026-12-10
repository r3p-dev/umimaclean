export const ActivityCategory = {
  AUTH: 'auth',
  ORDER: 'order',
  PAYMENT: 'payment',
  SERVICE: 'service',
  SETTING: 'setting',
  AREA: 'area',
  ACCOUNT: 'account',
  COST: 'cost',
} as const

export type ActivityCategory = (typeof ActivityCategory)[keyof typeof ActivityCategory]

export const ActivityCategoryLabel: Record<ActivityCategory, string> = {
  [ActivityCategory.AUTH]: 'Autentikasi',
  [ActivityCategory.ORDER]: 'Pesanan',
  [ActivityCategory.PAYMENT]: 'Pembayaran',
  [ActivityCategory.SERVICE]: 'Layanan',
  [ActivityCategory.SETTING]: 'Pengaturan',
  [ActivityCategory.AREA]: 'Area Layanan',
  [ActivityCategory.ACCOUNT]: 'Akun',
  [ActivityCategory.COST]: 'Biaya Operasional',
}
