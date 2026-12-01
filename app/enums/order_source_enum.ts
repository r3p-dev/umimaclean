// Where an order was created (CUST-6, STAFF-12, MSG-1.3).
export const OrderSource = {
  ONLINE: 'online',
  WALK_IN: 'walk_in',
} as const

export type OrderSource = (typeof OrderSource)[keyof typeof OrderSource]

export const OrderSourceLabel: Record<OrderSource, string> = {
  [OrderSource.ONLINE]: 'Online',
  [OrderSource.WALK_IN]: 'Walk-in',
}
