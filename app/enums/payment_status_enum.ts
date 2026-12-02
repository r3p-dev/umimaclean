// Payment statuses, their Indonesian labels (PAY-3) and the allowed transitions (PAY-7).
export const PaymentStatus = {
  PENDING: 'pending',
  PAID: 'paid',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
  CANCEL_FAILED: 'cancel_failed',
  REFUND_DUE: 'refund_due',
  AMOUNT_MISMATCH: 'amount_mismatch',
  REFUNDED: 'refunded',
} as const

export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus]

export const PaymentStatusLabel: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: 'Menunggu',
  [PaymentStatus.PAID]: 'Lunas',
  [PaymentStatus.EXPIRED]: 'Kedaluwarsa',
  [PaymentStatus.CANCELLED]: 'Dibatalkan',
  [PaymentStatus.FAILED]: 'Gagal',
  [PaymentStatus.CANCEL_FAILED]: 'Gagal dibatalkan',
  [PaymentStatus.REFUND_DUE]: 'Perlu refund',
  [PaymentStatus.AMOUNT_MISMATCH]: 'Nominal tidak cocok',
  [PaymentStatus.REFUNDED]: 'Sudah dikembalikan',
}

// PAY-7: nothing else is possible. `expired`, `failed`, `cancelled`, and `refunded` are final
// except for an owner correction (`-> paid`).
export const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  [PaymentStatus.PENDING]: [
    PaymentStatus.PAID,
    PaymentStatus.AMOUNT_MISMATCH,
    PaymentStatus.REFUND_DUE,
    PaymentStatus.EXPIRED,
    PaymentStatus.FAILED,
    PaymentStatus.CANCELLED,
    PaymentStatus.CANCEL_FAILED,
  ],
  [PaymentStatus.PAID]: [PaymentStatus.REFUND_DUE],
  [PaymentStatus.EXPIRED]: [PaymentStatus.PAID],
  [PaymentStatus.FAILED]: [PaymentStatus.PAID],
  [PaymentStatus.CANCELLED]: [PaymentStatus.PAID],
  [PaymentStatus.CANCEL_FAILED]: [
    PaymentStatus.CANCELLED,
    PaymentStatus.REFUND_DUE,
    PaymentStatus.PAID,
  ],
  [PaymentStatus.AMOUNT_MISMATCH]: [PaymentStatus.PAID, PaymentStatus.REFUNDED],
  [PaymentStatus.REFUND_DUE]: [PaymentStatus.REFUNDED],
  [PaymentStatus.REFUNDED]: [],
}
