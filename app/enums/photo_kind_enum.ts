// Proof photo kinds (PHOTO-1).
export const PhotoKind = {
  PICKUP: 'pickup',
  INTAKE: 'intake',
  WASHING: 'washing',
  DELIVERY: 'delivery',
} as const

export type PhotoKind = (typeof PhotoKind)[keyof typeof PhotoKind]

export const PhotoKindLabel: Record<PhotoKind, string> = {
  [PhotoKind.PICKUP]: 'Penjemputan',
  [PhotoKind.INTAKE]: 'Penerimaan toko',
  [PhotoKind.WASHING]: 'Pencucian',
  [PhotoKind.DELIVERY]: 'Pengantaran',
}
