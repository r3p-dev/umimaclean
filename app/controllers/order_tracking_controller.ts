import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { PaymentStatus } from '#enums/payment_status_enum'
import { Role } from '#enums/role_enum'
import { isOrderUnlocked, markOrderUnlocked } from '#helpers/unlocked_orders'
import Order from '#models/order'

import OrderService from '#services/order_service'
import OrderDetailTransformer from '#transformers/order_detail_transformer'
import { unlockOrderValidator } from '#validators/order_validator'

// GUEST-4, GUEST-5, GUEST-6, CUST-7: public order tracking with 4-digit phone unlock.
@inject()
export default class OrderTrackingController {
  constructor(protected orderService: OrderService) {}

  async show({ auth, params, session, inertia }: HttpContext) {
    const orderId = Number(params.id)
    const order = await Order.query()
      .where('id', orderId)
      .preload('addresses')
      .preload('items', (items) => items.orderBy('id', 'asc'))
      .preload('events', (events) => events.orderBy('created_at', 'asc').orderBy('id', 'asc'))
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .preload('payments', (payments) =>
        payments.where('status', PaymentStatus.PAID).orderBy('id', 'desc')
      )
      .first()

    if (order && auth.user?.role === Role.CUSTOMER && order.userId === auth.user.id) {
      // PHOTO-2: the photo route serves signed-in users only, so a guest gets no photo ids.
      await order.load('photos', (photos) =>
        photos.whereNull('pruned_at').orderBy('created_at', 'asc').orderBy('id', 'asc')
      )
      return inertia.render('customer/orders/show', {
        order: OrderDetailTransformer.transform(order),
        isOwner: true,
      })
    }

    if (order && isOrderUnlocked(session, orderId)) {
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
    markOrderUnlocked(session, orderId)

    return response.redirect().toRoute('customer.orders.show', { id: orderId })
  }
}
