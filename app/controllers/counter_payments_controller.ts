import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { accessStaff } from '#abilities/main'
import { formatRupiah } from '#helpers/money'
import Order from '#models/order'
import PaymentService from '#services/payment_service'
import { cashPaymentValidator } from '#validators/payment_validator'

// STAFF-14, PAY-4: counter cash payment on awaiting_payment orders.
@inject()
export default class CounterPaymentsController {
  constructor(protected paymentService: PaymentService) {}

  async store({ auth, bouncer, params, request, response, session }: HttpContext) {
    await bouncer.authorize(accessStaff)
    const order = await Order.findOrFail(Number(params.id))
    const { cashReceived } = await request.validateUsing(cashPaymentValidator)

    try {
      const payment = await this.paymentService.recordCashPayment(
        order.id,
        cashReceived,
        auth.user!
      )
      const change = payment.changeAmount ?? 0
      session.flash(
        'success',
        change > 0
          ? `Pembayaran tunai ${order.number()} diterima. Kembalian ${formatRupiah(change)}.`
          : `Pembayaran tunai ${order.number()} diterima.`
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mencatat pembayaran tunai.'
      session.flash('error', message)
    }

    return response.redirect().toRoute('staff.process.index')
  }
}
