// Return methods for an order (STAFF-10, STAFF-12).
export const ReturnMethod = {
  DELIVERY: 'delivery',
  STORE: 'store',
} as const

export type ReturnMethod = (typeof ReturnMethod)[keyof typeof ReturnMethod]

export const ReturnMethodLabel: Record<ReturnMethod, string> = {
  [ReturnMethod.DELIVERY]: 'Antar ke alamat',
  [ReturnMethod.STORE]: 'Ambil di toko',
}
