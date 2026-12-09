import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { accessStaff } from '#abilities/main'
import { OrderSource } from '#enums/order_source_enum'
import { formatRupiah } from '#helpers/money'
import Order from '#models/order'
import PaymentService from '#services/payment_service'
import { cashPaymentValidator } from '#validators/payment_validator'

// STAFF-14, PAY-1, PAY-4, PAY-5: counter cash & walk-in QRIS payments.
@inject()
export default class CounterPaymentsController {
  constructor(protected paymentService: PaymentService) {}

  async show({ bouncer, inertia, params, response, session }: HttpContext) {
    await bouncer.authorize(accessStaff)
    const context = await this.paymentService.getPayPageContext(Number(params.id))

    if (context.order.source !== OrderSource.WALK_IN) {
      session.flash('error', 'Halaman pembayaran kasir hanya untuk pesanan walk-in.')
      return response.redirect().toRoute('staff.process.index')
    }

    const bill = context.activeBill
    const payment = context.paidPayment ?? context.latestQris

    return inertia.render('staff/walk_in_pay', {
      order: {
        id: context.order.id,
        number: context.order.number(),
        status: context.order.status,
        customerName: context.order.customerName(),
      },
      bill: bill
        ? {
            id: bill.id,
            total: bill.total,
            lines: bill.lines.map((line) => ({
              id: line.id,
              orderItemId: line.orderItemId,
              serviceName: line.serviceName,
              serviceType: line.serviceType,
              chargedPrice: line.chargedPrice,
            })),
          }
        : null,
      payment: payment
        ? {
            id: payment.id,
            status: payment.status,
            method: payment.method,
            amount: payment.amount,
            cashReceived: payment.cashReceived,
            changeAmount: payment.changeAmount,
            qrContent: context.paidPayment ? null : payment.qrContent,
            qrUrl: context.paidPayment ? null : payment.qrUrl,
            expiresAt: context.paidPayment ? null : (payment.expiresAt?.toISO() ?? null),
            paidAt: payment.paidAt?.toISO() ?? null,
          }
        : null,
      cashAvailable: context.cashAvailable,
      qrisAvailable: context.qrisAvailable,
      qrisEnabledByStore: context.qrisEnabledByStore,
      qrisConfigured: context.qrisConfigured,
    })
  }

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

  async storeWalkInCash({ auth, bouncer, params, request, response, session }: HttpContext) {
    await bouncer.authorize(accessStaff)
    const order = await Order.findOrFail(Number(params.id))
    if (order.source !== OrderSource.WALK_IN) {
      return response.redirect().toRoute('staff.process.index')
    }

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

    return response.redirect().toRoute('staff.walkin.pay', { id: order.id })
  }

  async createQris({ bouncer, params, response, session }: HttpContext) {
    await bouncer.authorize(accessStaff)
    const order = await Order.findOrFail(Number(params.id))
    if (order.source !== OrderSource.WALK_IN) {
      return response.redirect().toRoute('staff.process.index')
    }

    try {
      await this.paymentService.startQrisPayment(order.id)
      session.flash('success', 'Kode QRIS siap dipindai.')
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal membuat kode QRIS. Silakan coba lagi.'
      session.flash('error', message)
    }

    return response.redirect().toRoute('staff.walkin.pay', { id: order.id })
  }
}
