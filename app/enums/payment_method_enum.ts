// Payment methods supported by Umima.Clean (PAY-5).
export const PaymentMethod = {
  QRIS: 'qris',
  CASH: 'cash',
} as const

export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod]

export const PaymentMethodLabel: Record<PaymentMethod, string> = {
  [PaymentMethod.QRIS]: 'QRIS',
  [PaymentMethod.CASH]: 'Tunai',
}
