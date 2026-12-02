import type { HttpContext } from '@adonisjs/core/http'
import transmit from '@adonisjs/transmit/services/main'
import { Role } from '#enums/role_enum'
import Order from '#models/order'

const UNLOCKED_SESSION_KEY = 'unlocked_orders'

transmit.authorize<{ id: string }>('orders/:id/payment', async (ctx: HttpContext, { id }) => {
  const orderId = Number(id)
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return false
  }

  const order = await Order.find(orderId)
  if (!order) {
    return false
  }

  const user = ctx.auth.user
  if (user) {
    return user.canAccessStaff() || (user.role === Role.CUSTOMER && order.userId === user.id)
  }

  const unlocked = (ctx.session.get(UNLOCKED_SESSION_KEY) as number[] | undefined) ?? []
  return unlocked.includes(order.id)
})
