import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethodLabel } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import type BillLine from '#models/bill_line'
import Order from '#models/order'
import OrderPolicy from '#policies/order_policy'
import PaymentService from '#services/payment_service'

const UNLOCKED_SESSION_KEY = 'unlocked_orders'
const ZONE = 'Asia/Jakarta'

@inject()
export default class PaymentsController {
  constructor(protected paymentService: PaymentService) {}

  async #authorizeOrderAccess(ctx: HttpContext, order: Order): Promise<boolean> {
    const { auth, session, bouncer, response } = ctx
    if (auth.user) {
      await bouncer.with(OrderPolicy).authorize('view', order)
      return true
    }

    const unlocked = (session.get(UNLOCKED_SESSION_KEY) as number[] | undefined) ?? []
    if (unlocked.includes(order.id)) {
      return true
    }

    response.redirect().toRoute('customer.orders.show', { id: order.id })
    return false
  }

  // CUST-10, PAY-1, PAY-5: itemized bill and QRIS payment page.
  async show(ctx: HttpContext) {
    const orderId = Number(ctx.params.id)
    const order = await Order.findOrFail(orderId)
    if (!(await this.#authorizeOrderAccess(ctx, order))) {
      return
    }

    const context = await this.paymentService.getPayPageContext(order.id)
    const bill = context.activeBill

    return ctx.inertia.render('customer/orders/pay', {
      order: {
        id: context.order.id,
        number: context.order.number(),
        status: context.order.status,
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
      payment: context.paidPayment
        ? {
            id: context.paidPayment.id,
            status: context.paidPayment.status,
            method: context.paidPayment.method,
            qrContent: null,
            qrUrl: null,
            expiresAt: null,
            paidAt: context.paidPayment.paidAt?.toISO() ?? null,
          }
        : context.latestQris
          ? {
              id: context.latestQris.id,
              status: context.latestQris.status,
              method: context.latestQris.method,
              qrContent: context.latestQris.qrContent,
              qrUrl: context.latestQris.qrUrl,
              expiresAt: context.latestQris.expiresAt?.toISO() ?? null,
              paidAt: context.latestQris.paidAt?.toISO() ?? null,
            }
          : null,
      qrisAvailable: context.qrisAvailable,
    })
  }

  // PAY-1: create or return live QRIS charge.
  async createQris(ctx: HttpContext) {
    const orderId = Number(ctx.params.id)
    const order = await Order.findOrFail(orderId)
    if (!(await this.#authorizeOrderAccess(ctx, order))) {
      return
    }

    try {
      await this.paymentService.startQrisPayment(order.id)
      ctx.session.flash('success', 'Kode QRIS siap dipindai.')
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal membuat kode QRIS. Silakan coba lagi.'
      ctx.session.flash('error', message)
    }

    return ctx.response.redirect().toRoute('customer.orders.pay', { id: order.id })
  }

  // PAY-2: manual "Cek status" inquiry against Belibayar.
  async checkStatus(ctx: HttpContext) {
    const orderId = Number(ctx.params.id)
    const order = await Order.findOrFail(orderId)
    if (!(await this.#authorizeOrderAccess(ctx, order))) {
      return
    }

    try {
      const updated = await this.paymentService.checkQrisStatus(order.id)
      if (updated?.status === PaymentStatus.PAID) {
        ctx.session.flash('success', 'Pembayaran QRIS diterima. Pesanan masuk tahap pencucian.')
      } else if (updated?.status === PaymentStatus.EXPIRED) {
        ctx.session.flash('error', 'Kode QRIS sudah kedaluwarsa. Silakan buat QR baru.')
      } else {
        ctx.session.flash('info', 'Pembayaran belum diterima. Coba cek beberapa saat lagi.')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memeriksa status pembayaran.'
      ctx.session.flash('error', message)
    }

    return ctx.response.redirect().toRoute('customer.orders.pay', { id: order.id })
  }

  // CUST-11: customer receipt page, only for completed orders.
  async receipt(ctx: HttpContext) {
    const orderId = Number(ctx.params.id)
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('items', (items) => items.where('phase', 'inspected').orderBy('id', 'asc'))
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .preload('payments', (payments) =>
        payments.where('status', PaymentStatus.PAID).orderBy('id', 'desc')
      )
      .firstOrFail()

    if (!(await this.#authorizeOrderAccess(ctx, order))) {
      return
    }

    if (order.status !== OrderStatus.COMPLETED) {
      ctx.session.flash('error', 'Struk hanya tersedia untuk pesanan yang sudah selesai.')
      return ctx.response.redirect().toRoute('customer.orders.show', { id: order.id })
    }

    const activeBill = order.bills[0] ?? null
    const paidPayment = order.payments[0] ?? null

    const linesByItem = new Map<number, BillLine[]>()
    for (const line of activeBill?.lines ?? []) {
      const existing = linesByItem.get(line.orderItemId) ?? []
      existing.push(line)
      linesByItem.set(line.orderItemId, existing)
    }

    const items = order.items.map((item) => {
      const lines = linesByItem.get(item.id) ?? []
      const main = lines.find((l) => l.serviceType === 'main') ?? null
      const addons = lines.filter((l) => l.serviceType === 'addon')
      const subtotal = lines.reduce((sum, l) => sum + l.chargedPrice, 0)
      return {
        name: item.displayName(),
        main: main ? { name: main.serviceName, price: main.chargedPrice } : null,
        addons: addons.map((a) => ({ name: a.serviceName, price: a.chargedPrice })),
        subtotal,
      }
    })

    return ctx.inertia.render('customer/orders/receipt', {
      receipt: {
        id: order.id,
        number: order.number(),
        customer: order.user?.fullName ?? 'Pelanggan',
        createdAt: order.createdAt.setZone(ZONE).toFormat('d LLL yyyy HH:mm'),
        items,
        total: activeBill?.total ?? 0,
        payment: paidPayment
          ? {
              method:
                PaymentMethodLabel[paidPayment.method as keyof typeof PaymentMethodLabel] ??
                paidPayment.method,
              paidAt: (paidPayment.paidAt ?? paidPayment.updatedAt)
                .setZone(ZONE)
                .toFormat('d LLL yyyy HH:mm'),
              cashReceived: paidPayment.cashReceived,
              change: paidPayment.changeAmount,
              transactionId: paidPayment.transactionId,
            }
          : null,
      },
    })
  }
}
