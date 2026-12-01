// Distinguishes customer-declared items (CUST-5) from staff-inspected items (STAFF-9).
export const OrderItemPhase = {
  DECLARED: 'declared',
  INSPECTED: 'inspected',
} as const

export type OrderItemPhase = (typeof OrderItemPhase)[keyof typeof OrderItemPhase]
