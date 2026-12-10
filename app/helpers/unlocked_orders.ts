import type { Session } from '@adonisjs/session'
import { Role } from '#enums/role_enum'
import type Order from '#models/order'
import type User from '#models/user'

export const UNLOCKED_ORDERS_SESSION_KEY = 'unlocked_orders'

export function getUnlockedOrderIds(session: Session): number[] {
  return (session.get(UNLOCKED_ORDERS_SESSION_KEY) as number[] | undefined) ?? []
}

export function isOrderUnlocked(session: Session, orderId: number): boolean {
  return getUnlockedOrderIds(session).includes(orderId)
}

export function markOrderUnlocked(session: Session, orderId: number): void {
  const unlocked = getUnlockedOrderIds(session)
  if (!unlocked.includes(orderId)) {
    session.put(UNLOCKED_ORDERS_SESSION_KEY, [...unlocked, orderId])
  }
}

// ORD-4, GUEST-4, PAY-2: staff/owner, the owning customer, or a session that unlocked the order.
export function canAccessOrderWithSession(
  user: User | undefined,
  session: Session,
  order: Pick<Order, 'id' | 'userId'>
): boolean {
  if (user) {
    return user.canAccessStaff() || (user.role === Role.CUSTOMER && order.userId === user.id)
  }
  return isOrderUnlocked(session, order.id)
}
