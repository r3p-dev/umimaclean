import type { HttpContext } from '@adonisjs/core/http'
import transmit from '@adonisjs/transmit/services/main'
import { canAccessOrderWithSession } from '#helpers/unlocked_orders'
import Order from '#models/order'

async function authorizeOrderChannel(ctx: HttpContext, id: string): Promise<boolean> {
  const orderId = Number(id)
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return false
  }

  const order = await Order.find(orderId)
  if (!order) {
    return false
  }

  return canAccessOrderWithSession(ctx.auth.user, ctx.session, order)
}

// PAY-2, D122: live payment status updates on /pesanan/:id/bayar and /staf/transaksi/:id/bayar.
transmit.authorize<{ id: string }>('orders/:id/payment', (ctx, { id }) =>
  authorizeOrderChannel(ctx, id)
)

// ORD-4: live order updates on customer, unlocked guest, and owner order detail pages.
transmit.authorize<{ id: string }>('orders/:id', (ctx, { id }) => authorizeOrderChannel(ctx, id))

// ORD-4: live queue updates on staff home and pickup/workshop/delivery queues.
transmit.authorize('staff/queues', (ctx: HttpContext) => {
  return Boolean(ctx.auth.user?.canAccessStaff())
})

// ORD-4: live order list updates for the owner.
transmit.authorize('admin/orders', (ctx: HttpContext) => {
  return Boolean(ctx.auth.user?.canAccessAdmin())
})
