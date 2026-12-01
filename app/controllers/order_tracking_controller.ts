import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { Role } from '#enums/role_enum'
import Order from '#models/order'
import OrderService from '#services/order_service'
import OrderDetailTransformer from '#transformers/order_detail_transformer'
import { unlockOrderValidator } from '#validators/order_validator'

const UNLOCKED_SESSION_KEY = 'unlocked_orders'

// GUEST-4, GUEST-5, GUEST-6, CUST-7: public order tracking with 4-digit phone unlock.
@inject()
export default class OrderTrackingController {
  constructor(protected orderService: OrderService) {}

  async show({ auth, params, session, inertia }: HttpContext) {
    const orderId = Number(params.id)
    const order = await Order.query()
      .where('id', orderId)
      .preload('addresses')
      .preload('items')
      .preload('events', (events) => events.orderBy('created_at', 'asc').orderBy('id', 'asc'))
      .first()

    if (order && auth.user?.role === Role.CUSTOMER && order.userId === auth.user.id) {
      return inertia.render('customer/orders/show', {
        order: OrderDetailTransformer.transform(order),
        isOwner: true,
      })
    }

    const unlocked = (session.get(UNLOCKED_SESSION_KEY) as number[] | undefined) ?? []
    if (order && unlocked.includes(orderId)) {
      return inertia.render('customer/orders/show', {
        order: OrderDetailTransformer.transform(order),
        isOwner: false,
      })
    }

    return inertia.render('customer/orders/unlock', {
      id: orderId,
      number: `UMC-${String(orderId).padStart(5, '0')}`,
    })
  }

  async unlock({ params, request, response, session }: HttpContext) {
    const orderId = Number(params.id)
    const { digits } = await request.validateUsing(unlockOrderValidator)
    await this.orderService.verifyUnlockDigits(orderId, digits, request.ip())

    const unlocked = (session.get(UNLOCKED_SESSION_KEY) as number[] | undefined) ?? []
    if (!unlocked.includes(orderId)) {
      session.put(UNLOCKED_SESSION_KEY, [...unlocked, orderId])
    }

    return response.redirect().toRoute('customer.orders.show', { id: orderId })
  }
}
