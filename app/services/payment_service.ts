import crypto from 'node:crypto'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import transmit from '@adonisjs/transmit/services/main'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus, PaymentStatusLabel } from '#enums/payment_status_enum'
import { ZONE } from '#helpers/opening_hours'
import { paymentReminderText, walkInReceivedText } from '#helpers/order_messages'
import { normalizePhone } from '#helpers/phone'
import ActivityLog from '#models/activity_log'
import Bill from '#models/bill'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import OrderService from '#services/order_service'
import SettingService from '#services/setting_service'
import WhatsAppService from '#services/whatsapp_service'
import env from '#start/env'

const BELIBAYAR_BASE_URL = 'https://api.belibayar.id'
const REQUEST_TIMEOUT_MS = 10_000
const QRIS_EXPIRY_MINUTES = 15
const QRIS_MAX_CHARGES_PER_WINDOW = 5
const QRIS_RATE_WINDOW_MINUTES = 15
const REMINDER_WINDOW_START_HOUR = 10
const REMINDER_WINDOW_END_HOUR = 15

// PAY-6: first reminder 24h after bill, then every 2 days; clamped to 10:00–15:00 Asia/Jakarta.
export function nextPaymentReminderAt(
  billCreatedAt: DateTime,
  lastRemindedAt: DateTime | null
): DateTime {
  const rawDue = lastRemindedAt
    ? lastRemindedAt.plus({ days: 2 })
    : billCreatedAt.plus({ hours: 24 })
  const jakarta = rawDue.setZone(ZONE)

  if (jakarta.hour < REMINDER_WINDOW_START_HOUR) {
    return jakarta.set({ hour: REMINDER_WINDOW_START_HOUR, minute: 0, second: 0, millisecond: 0 })
  }
  if (jakarta.hour >= REMINDER_WINDOW_END_HOUR) {
    return jakarta
      .plus({ days: 1 })
      .set({ hour: REMINDER_WINDOW_START_HOUR, minute: 0, second: 0, millisecond: 0 })
  }
  return jakarta
}

export type QrisPaymentStatus = 'pending' | 'paid' | 'expired' | 'cancelled' | 'failed'

export interface QrisChargeResult {
  reference: string
  transactionId: string
  qrContent: string | null
  qrUrl: string | null
  status: QrisPaymentStatus
  expiresAt: DateTime
}

export interface PaymentStatusResult {
  reference: string
  transactionId: string | null
  status: QrisPaymentStatus
  amount: number
  paidAt: DateTime | null
  expiresAt: DateTime | null
}

interface PaymentApiResponse<T> {
  success?: boolean
  messages?: string
  data?: T
}

interface QrisChargeData {
  reference?: string
  transaction_id?: string
  qr_content?: string
  qr_url?: string
  qr_code?: string
  status?: string
  expired_at?: number
}

interface PaymentStatusData {
  reference?: string
  transaction_id?: string
  status?: string
  amount?: number
  paid_at?: number
  expired_at?: number
}

interface TransitionOptions {
  actor: User | null
  note?: string | null
  settledAmount?: number | null
  transactionId?: string | null
  paidAt?: DateTime | null
}

export function placeholderEmailForPhone(phone: string): string {
  const normalized = normalizePhone(phone) || 'pelanggan'
  return `${normalized}@pelanggan.umimaclean.id`
}

function mapQrisStatus(raw: string | undefined): QrisPaymentStatus {
  switch (raw?.toLowerCase()) {
    case 'paid':
    case 'settlement':
    case 'success':
      return 'paid'
    case 'expired':
    case 'expire':
      return 'expired'
    case 'cancelled':
    case 'canceled':
    case 'cancel':
      return 'cancelled'
    case 'failed':
    case 'deny':
    case 'failure':
      return 'failed'
    default:
      return 'pending'
  }
}

@inject()
export default class PaymentService {
  constructor(
    protected orderService: OrderService,
    protected settings: SettingService,
    protected whatsapp: WhatsAppService
  ) {}

  #getApiKey(): string | undefined {
    const key = env.get('BELIBAYAR_API_KEY')?.trim()
    return key || undefined
  }

  #getSecret(): string | undefined {
    const secret = env.get('BELIBAYAR_SECRET')?.trim()
    return secret || undefined
  }

  #getWebhookSecret(): string | undefined {
    const secret = env.get('BELIBAYAR_WEBHOOK_SECRET')?.trim()
    return secret || undefined
  }

  #apiPrefix(): string {
    const sandbox = env.get('BELIBAYAR_SANDBOX') ?? true
    return sandbox ? '/direct/v1/sandbox' : '/direct/v1'
  }

  #signRawBody(rawBody: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  }

  // Belibayar GET /direct/v1/payment/status/:reference uses legacy v1 signature:
  // canonical = ":" + unix_seconds_timestamp with X-Timestamp header.
  #signLegacyGet(timestamp: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(`:${timestamp}`).digest('hex')
  }

  isQrisConfigured(): boolean {
    return Boolean(this.#getApiKey() && this.#getSecret())
  }

  verifyWebhookSignature(rawBody: string | Buffer, signatureHeader: string | undefined): boolean {
    const secret = this.#getWebhookSecret()
    if (!secret) {
      logger.warn({ reason: 'missing_webhook_secret' }, 'Belibayar webhook signature rejected')
      return false
    }
    if (!signatureHeader) {
      logger.warn({ reason: 'missing_signature_header' }, 'Belibayar webhook signature rejected')
      return false
    }

    const trimmed = signatureHeader.trim().toLowerCase()
    if (!/^[0-9a-f]{64}$/.test(trimmed)) {
      logger.warn({ reason: 'invalid_signature_format' }, 'Belibayar webhook signature rejected')
      return false
    }

    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
    const valid = crypto.timingSafeEqual(Buffer.from(trimmed, 'hex'), Buffer.from(expected, 'hex'))
    if (!valid) {
      logger.warn({ reason: 'signature_mismatch' }, 'Belibayar webhook signature rejected')
    }
    return valid
  }

  #broadcastPaymentUpdate(orderId: number, status: string): void {
    try {
      transmit.broadcast(`orders/${orderId}/payment`, { status })
    } catch (error) {
      logger.warn({ err: error, orderId, status }, 'Failed to broadcast payment update')
    }
  }

  async chargeQris(input: {
    reference: string
    amount: number
    customerName: string
    customerPhone: string
    expiredTimeSeconds: number
    callbackUrl?: string
  }): Promise<QrisChargeResult> {
    const apiKey = this.#getApiKey()
    const secret = this.#getSecret()
    if (!apiKey || !secret) {
      throw new Exception('Pembayaran QRIS sedang tidak tersedia.', { status: 503 })
    }

    const payload: Record<string, unknown> = {
      reference: input.reference,
      amount: input.amount,
      pay_method: { method: 'qris' },
      static_qr: false,
      customer_name: input.customerName,
      customer_email: placeholderEmailForPhone(input.customerPhone),
      expired_time: input.expiredTimeSeconds,
    }
    if (input.callbackUrl) {
      payload.callback_url = input.callbackUrl
    }

    const rawBody = JSON.stringify(payload)
    const signature = this.#signRawBody(rawBody, secret)
    const url = `${BELIBAYAR_BASE_URL}${this.#apiPrefix()}/payment/charge`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-Api-Key': apiKey,
        'X-Signature': signature,
        'Content-Type': 'application/json',
      },
      body: rawBody,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    const json = (await response.json()) as PaymentApiResponse<QrisChargeData>
    if (!response.ok || !json.success || !json.data) {
      logger.warn(
        { status: response.status, reference: input.reference, messages: json.messages },
        'Belibayar charge request failed'
      )
      throw new Exception('Gagal membuat kode QRIS. Silakan coba lagi atau bayar di toko.', {
        status: 502,
      })
    }

    const data = json.data
    if (
      !data.transaction_id ||
      !data.expired_at ||
      (!data.qr_content && !data.qr_url && !data.qr_code)
    ) {
      throw new Exception('Respons Belibayar tidak lengkap.', { status: 502 })
    }

    return {
      reference: data.reference ?? input.reference,
      transactionId: data.transaction_id,
      qrContent: data.qr_content ?? null,
      qrUrl: data.qr_url ?? data.qr_code ?? null,
      status: mapQrisStatus(data.status),
      expiresAt: DateTime.fromSeconds(data.expired_at),
    }
  }

  async inquiryStatus(reference: string): Promise<PaymentStatusResult> {
    const apiKey = this.#getApiKey()
    const secret = this.#getSecret()
    if (!apiKey || !secret) {
      throw new Exception('Pembayaran QRIS sedang tidak tersedia.', { status: 503 })
    }

    const timestamp = Math.floor(Date.now() / 1000).toString()
    const signature = this.#signLegacyGet(timestamp, secret)
    const url = `${BELIBAYAR_BASE_URL}${this.#apiPrefix()}/payment/status/${encodeURIComponent(reference)}`

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Api-Key': apiKey,
        'X-Timestamp': timestamp,
        'X-Signature': signature,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    const json = (await response.json()) as PaymentApiResponse<PaymentStatusData>
    if (!response.ok || !json.success || !json.data) {
      logger.warn(
        { status: response.status, reference, messages: json.messages },
        'Belibayar status inquiry failed'
      )
      throw new Exception('Gagal memeriksa status pembayaran. Coba beberapa saat lagi.', {
        status: 502,
      })
    }

    const data = json.data
    return {
      reference: data.reference ?? reference,
      transactionId: data.transaction_id ?? null,
      status: mapQrisStatus(data.status),
      amount: typeof data.amount === 'number' ? data.amount : 0,
      paidAt: typeof data.paid_at === 'number' ? DateTime.fromSeconds(data.paid_at) : null,
      expiresAt: typeof data.expired_at === 'number' ? DateTime.fromSeconds(data.expired_at) : null,
    }
  }

  async cancelCharge(reference: string, reason?: string): Promise<boolean> {
    const apiKey = this.#getApiKey()
    const secret = this.#getSecret()
    if (!apiKey || !secret) {
      return false
    }

    const rawBody = JSON.stringify({
      reference,
      reason: reason ?? 'Dibatalkan oleh sistem merchant',
    })
    const signature = this.#signRawBody(rawBody, secret)
    const url = `${BELIBAYAR_BASE_URL}${this.#apiPrefix()}/payment/cancel`

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'X-Api-Key': apiKey,
          'X-Signature': signature,
          'Content-Type': 'application/json',
        },
        body: rawBody,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })

      const json = (await response.json()) as PaymentApiResponse<{ status?: string }>
      if (!response.ok || !json.success) {
        logger.warn(
          { status: response.status, reference, messages: json.messages },
          'Belibayar cancel request failed'
        )
        return false
      }

      return true
    } catch (error) {
      logger.warn({ error, reference }, 'Belibayar cancel request failed')
      return false
    }
  }

  // PAY-3, PAY-7: the single writer of Payment.status.
  async transitionPayment(
    payment: Payment,
    nextStatus: PaymentStatus,
    options: TransitionOptions,
    transaction: TransactionClientContract
  ): Promise<Payment> {
    const locked = await Payment.query({ client: transaction })
      .where('id', payment.id)
      .forUpdate()
      .firstOrFail()

    const current = locked.status as PaymentStatus
    if (!locked.canTransitionTo(nextStatus)) {
      throw new Exception(
        `Status pembayaran tidak bisa diubah dari "${PaymentStatusLabel[current]}" ke "${PaymentStatusLabel[nextStatus]}".`,
        { status: 409 }
      )
    }

    const updates: Partial<Payment> = { status: nextStatus }
    if (options.note !== undefined) updates.note = options.note
    if (options.settledAmount !== undefined) updates.settledAmount = options.settledAmount
    if (options.transactionId !== undefined) updates.transactionId = options.transactionId
    if (options.paidAt !== undefined) updates.paidAt = options.paidAt

    try {
      await locked.useTransaction(transaction).merge(updates).save()
    } catch (error) {
      const pgCode = (error as { code?: string; constraint?: string })?.code
      const constraint = (error as { constraint?: string })?.constraint
      if (pgCode === '23505' && constraint === 'payments_one_paid_per_order_unique') {
        throw new Exception('Pesanan ini sudah dibayar.', { status: 409 })
      }
      throw error
    }

    if (options.actor?.canAccessStaff()) {
      await ActivityLog.create(
        {
          userId: options.actor.id,
          orderId: locked.orderId,
          category: ActivityCategory.PAYMENT,
          action: 'payments.status',
          description: `Pembayaran #${locked.id}: ${PaymentStatusLabel[nextStatus]}`,
          isSensitive: false,
        },
        { client: transaction }
      )
    }

    return locked
  }

  async getPayPageContext(orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .firstOrFail()

    const activeBill = order.bills[0] ?? null
    const payments = await Payment.query().where('order_id', order.id).orderBy('id', 'desc')
    const paidPayment = payments.find((p) => p.status === PaymentStatus.PAID) ?? null
    const latestQris = payments.find((p) => p.method === PaymentMethod.QRIS) ?? null
    const methods = await this.settings.getPaymentMethodSettings()

    return {
      order,
      activeBill,
      paidPayment,
      latestQris,
      qrisAvailable: methods.qris && this.isQrisConfigured(),
      qrisEnabledByStore: methods.qris,
      qrisConfigured: this.isQrisConfigured(),
      cashAvailable: methods.cash,
    }
  }

  // PAY-1, CUST-10: create or return a live 15-minute QRIS charge (max 5 new charges / 15 min).
  async startQrisPayment(orderId: number): Promise<Payment> {
    const methods = await this.settings.getPaymentMethodSettings()
    if (!methods.qris || !this.isQrisConfigured()) {
      throw new Exception('Pembayaran QRIS sedang tidak tersedia. Silakan bayar di toko.', {
        status: 503,
      })
    }

    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('bills', (bills) => bills.whereNull('replaced_at'))
      .firstOrFail()

    if (order.status !== OrderStatus.AWAITING_PAYMENT) {
      throw new Exception(`Pesanan ${order.number()} tidak sedang menunggu pembayaran.`, {
        status: 409,
      })
    }

    const activeBill = order.bills[0]
    if (!activeBill) {
      throw new Exception(`Tagihan aktif untuk pesanan ${order.number()} belum tersedia.`, {
        status: 409,
      })
    }

    const alreadyPaid = await Payment.query()
      .where('order_id', order.id)
      .where('status', PaymentStatus.PAID)
      .first()
    if (alreadyPaid) {
      throw new Exception('Pesanan ini sudah dibayar.', { status: 409 })
    }

    const now = DateTime.now()
    const liveQris = await Payment.query()
      .where('order_id', order.id)
      .where('bill_id', activeBill.id)
      .where('method', PaymentMethod.QRIS)
      .where('status', PaymentStatus.PENDING)
      .where('expires_at', '>', now.toSQL()!)
      .orderBy('id', 'desc')
      .first()

    if (liveQris) {
      return liveQris
    }

    const windowStart = now.minus({ minutes: QRIS_RATE_WINDOW_MINUTES })
    const recentRow = await Payment.query()
      .where('order_id', order.id)
      .where('method', PaymentMethod.QRIS)
      .where('created_at', '>=', windowStart.toSQL()!)
      .count('* as total')
      .first()

    const recentCount = Number(recentRow?.$extras.total ?? 0)
    if (recentCount >= QRIS_MAX_CHARGES_PER_WINDOW) {
      throw new Exception(
        'Terlalu banyak permintaan kode QRIS. Tunggu beberapa menit sebelum mencoba lagi.',
        { status: 429 }
      )
    }

    const suffix = crypto.randomBytes(3).toString('hex')
    const reference = `${order.number()}-Q${recentCount + 1}-${suffix}`
    const expiredTimeSeconds = Math.floor(now.plus({ minutes: QRIS_EXPIRY_MINUTES }).toSeconds())

    const charge = await this.chargeQris({
      reference,
      amount: activeBill.total,
      customerName: order.user?.fullName ?? 'Pelanggan',
      customerPhone: order.user?.phone ?? '',
      expiredTimeSeconds,
    })

    return Payment.create({
      orderId: order.id,
      billId: activeBill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: activeBill.total,
      reference: charge.reference,
      transactionId: charge.transactionId,
      qrContent: charge.qrContent,
      qrUrl: charge.qrUrl,
      expiresAt: charge.expiresAt,
    })
  }

  // PAY-2, PAY-4, PAY-7: idempotently apply Belibayar status confirmed via inquiry.
  async applyQrisStatus(
    reference: string,
    qrisResult: PaymentStatusResult
  ): Promise<{ payment: Payment | null; changed: boolean }> {
    const outcome = await db.transaction(async (trx) => {
      const payment = await Payment.query({ client: trx })
        .where('reference', reference)
        .forUpdate()
        .first()

      if (!payment) {
        return { payment: null, changed: false }
      }

      const currentStatus = payment.status as PaymentStatus
      if (
        currentStatus !== PaymentStatus.PENDING &&
        currentStatus !== PaymentStatus.CANCEL_FAILED
      ) {
        return { payment, changed: false }
      }

      const order = await Order.query({ client: trx })
        .where('id', payment.orderId)
        .forUpdate()
        .firstOrFail()

      const activeBill = await Bill.query({ client: trx })
        .where('order_id', order.id)
        .whereNull('replaced_at')
        .first()

      const existingPaid = await Payment.query({ client: trx })
        .where('order_id', order.id)
        .where('status', PaymentStatus.PAID)
        .first()

      if (currentStatus === PaymentStatus.CANCEL_FAILED) {
        if (qrisResult.status === 'paid') {
          const updated = await this.transitionPayment(
            payment,
            PaymentStatus.REFUND_DUE,
            {
              actor: null,
              settledAmount: qrisResult.amount,
              transactionId: qrisResult.transactionId ?? payment.transactionId,
              paidAt: qrisResult.paidAt ?? DateTime.now(),
              note: 'Pembayaran masuk setelah pembatalan gagal',
            },
            trx
          )
          return { payment: updated, changed: true }
        }
        if (qrisResult.status === 'cancelled') {
          const updated = await this.transitionPayment(
            payment,
            PaymentStatus.CANCELLED,
            { actor: null, note: 'Dikonfirmasi dibatalkan oleh Belibayar' },
            trx
          )
          return { payment: updated, changed: true }
        }
        return { payment, changed: false }
      }

      // currentStatus === 'pending'
      if (qrisResult.status === 'paid') {
        if (
          existingPaid ||
          order.status === OrderStatus.CANCELLED ||
          !activeBill ||
          payment.billId !== activeBill.id
        ) {
          const updated = await this.transitionPayment(
            payment,
            PaymentStatus.REFUND_DUE,
            {
              actor: null,
              settledAmount: qrisResult.amount,
              transactionId: qrisResult.transactionId ?? payment.transactionId,
              paidAt: qrisResult.paidAt ?? DateTime.now(),
              note: 'Pembayaran QRIS masuk untuk pesanan yang sudah dibayar/dibatalkan/diganti',
            },
            trx
          )
          return { payment: updated, changed: true }
        }

        if (qrisResult.amount !== activeBill.total) {
          const updated = await this.transitionPayment(
            payment,
            PaymentStatus.AMOUNT_MISMATCH,
            {
              actor: null,
              settledAmount: qrisResult.amount,
              transactionId: qrisResult.transactionId ?? payment.transactionId,
              paidAt: qrisResult.paidAt ?? DateTime.now(),
              note: `Nominal Belibayar (${qrisResult.amount}) berbeda dengan tagihan (${activeBill.total})`,
            },
            trx
          )
          return { payment: updated, changed: true }
        }

        const updated = await this.transitionPayment(
          payment,
          PaymentStatus.PAID,
          {
            actor: null,
            settledAmount: qrisResult.amount,
            transactionId: qrisResult.transactionId ?? payment.transactionId,
            paidAt: qrisResult.paidAt ?? DateTime.now(),
          },
          trx
        )

        if (order.status === OrderStatus.AWAITING_PAYMENT) {
          await this.orderService.transitionOrder(
            order,
            OrderStatus.IN_CLEANING,
            { actor: null, note: 'Pembayaran QRIS lunas' },
            trx
          )
        }

        return { payment: updated, changed: true }
      }

      if (qrisResult.status === 'expired') {
        const updated = await this.transitionPayment(
          payment,
          PaymentStatus.EXPIRED,
          { actor: null },
          trx
        )
        return { payment: updated, changed: true }
      }

      if (qrisResult.status === 'failed') {
        const updated = await this.transitionPayment(
          payment,
          PaymentStatus.FAILED,
          { actor: null },
          trx
        )
        return { payment: updated, changed: true }
      }

      if (qrisResult.status === 'cancelled') {
        const updated = await this.transitionPayment(
          payment,
          PaymentStatus.CANCELLED,
          { actor: null },
          trx
        )
        return { payment: updated, changed: true }
      }

      return { payment, changed: false }
    })

    if (outcome.changed && outcome.payment) {
      this.#broadcastPaymentUpdate(outcome.payment.orderId, outcome.payment.status)
      if (outcome.payment.status === PaymentStatus.PAID) {
        await this.#sendWalkInOrderReceived(
          outcome.payment.orderId,
          outcome.payment.settledAmount ?? outcome.payment.amount
        )
      }
    }

    return outcome
  }

  // PAY-2: verify X-Belibayar-Signature, skip withdrawal.* events, confirm via inquiry, apply.
  async handleWebhook(
    rawBody: string,
    signatureHeader: string | undefined
  ): Promise<{ ignored: boolean; changed: boolean }> {
    if (!rawBody) {
      logger.warn({ reason: 'missing_raw_body' }, 'Belibayar webhook rejected')
      throw new Exception('Payload webhook kosong.', { status: 400 })
    }
    if (!this.verifyWebhookSignature(rawBody, signatureHeader)) {
      throw new Exception('Signature webhook tidak valid.', { status: 403 })
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      throw new Exception('Payload webhook tidak valid.', { status: 400 })
    }

    // Belibayar sends withdrawal.* webhooks with an `event` key to the same URL; acknowledge 200.
    if (Object.hasOwn(payload, 'event')) {
      return { ignored: true, changed: false }
    }

    const reference = typeof payload.reference === 'string' ? payload.reference.trim() : ''
    if (!reference) {
      throw new Exception('Referensi webhook tidak ditemukan.', { status: 400 })
    }

    const inquiry = await this.inquiryStatus(reference)
    const result = await this.applyQrisStatus(reference, inquiry)
    return { ignored: false, changed: result.changed }
  }

  // STAFF-14, PAY-4: counter cash payment without calling Belibayar; cancels any live QRIS after commit.
  async recordCashPayment(orderId: number, cashReceived: number, actor: User): Promise<Payment> {
    const methods = await this.settings.getPaymentMethodSettings()
    if (!methods.cash) {
      throw new Exception('Pembayaran tunai sedang dinonaktifkan.', { status: 409 })
    }

    const created = await db.transaction(async (trx) => {
      const order = await Order.query({ client: trx })
        .where('id', orderId)
        .forUpdate()
        .firstOrFail()

      if (order.status !== OrderStatus.AWAITING_PAYMENT) {
        throw new Exception(`Pesanan ${order.number()} tidak sedang menunggu pembayaran.`, {
          status: 409,
        })
      }

      const activeBill = await Bill.query({ client: trx })
        .where('order_id', order.id)
        .whereNull('replaced_at')
        .first()

      if (!activeBill) {
        throw new Exception(`Tagihan aktif untuk pesanan ${order.number()} belum ada.`, {
          status: 409,
        })
      }

      if (cashReceived < activeBill.total) {
        throw new Exception('Uang tunai yang diterima kurang dari total tagihan.', {
          status: 422,
        })
      }

      let payment: Payment
      try {
        payment = await Payment.create(
          {
            orderId: order.id,
            billId: activeBill.id,
            method: PaymentMethod.CASH,
            channel: 'Tunai',
            status: PaymentStatus.PAID,
            amount: activeBill.total,
            settledAmount: activeBill.total,
            cashReceived,
            changeAmount: cashReceived - activeBill.total,
            paidAt: DateTime.now(),
            recordedById: actor.id,
          },
          { client: trx }
        )
      } catch (error) {
        const pgCode = (error as { code?: string; constraint?: string })?.code
        const constraint = (error as { constraint?: string })?.constraint
        if (pgCode === '23505' && constraint === 'payments_one_paid_per_order_unique') {
          throw new Exception('Pesanan ini sudah dibayar.', { status: 409 })
        }
        throw error
      }

      await ActivityLog.create(
        {
          userId: actor.id,
          orderId: order.id,
          category: ActivityCategory.PAYMENT,
          action: 'payments.cash',
          description: `${order.number()}: pembayaran tunai Rp${activeBill.total.toLocaleString('id-ID')} diterima`,
          isSensitive: false,
        },
        { client: trx }
      )

      await this.orderService.transitionOrder(
        order,
        OrderStatus.IN_CLEANING,
        { actor, note: 'Pembayaran tunai diterima' },
        trx
      )

      return payment
    })

    await this.cancelLiveQrisPayments(orderId, 'Pesanan dibayar tunai', actor)
    this.#broadcastPaymentUpdate(orderId, PaymentStatus.PAID)
    await this.#sendWalkInOrderReceived(orderId, created.amount)
    return created
  }

  // MSG-1.1 (GUEST-9, MSG-3): send walk-in order_received after commit when payment becomes paid.
  // When WHATSAPP_ENABLED=false, WhatsAppService.sendMessage returns early without sending (D123).
  async #sendWalkInOrderReceived(orderId: number, amountPaid: number): Promise<void> {
    try {
      const order = await Order.query().where('id', orderId).preload('user').first()
      if (!order || order.source !== OrderSource.WALK_IN || !order.user?.phone) {
        return
      }
      const text = walkInReceivedText({ id: order.id, number: order.number() }, amountPaid)
      await this.whatsapp.sendMessage(order.user.phone, text, 'order_received')
    } catch (error) {
      logger.warn({ err: error, orderId }, 'Walk-in order received message failed')
    }
  }

  // PAY-4: cancel any live pending QRIS charges after commit (never throws to caller).
  async cancelLiveQrisPayments(
    orderId: number,
    reason: string,
    actor: User | null = null
  ): Promise<void> {
    const pendingQris = await Payment.query()
      .where('order_id', orderId)
      .where('method', PaymentMethod.QRIS)
      .where('status', PaymentStatus.PENDING)
      .whereNotNull('reference')

    for (const payment of pendingQris) {
      if (!payment.reference) continue
      const ok = await this.cancelCharge(payment.reference, reason)
      await db.transaction(async (trx) => {
        const locked = await Payment.query({ client: trx })
          .where('id', payment.id)
          .forUpdate()
          .first()
        if (!locked || locked.status !== PaymentStatus.PENDING) {
          return
        }
        await this.transitionPayment(
          locked,
          ok ? PaymentStatus.CANCELLED : PaymentStatus.CANCEL_FAILED,
          { actor, note: reason },
          trx
        )
      })
    }
  }

  // PAY-6: send due payment reminders for online orders in 10:00–15:00 Asia/Jakarta. Never calls Belibayar.
  async sendDuePaymentReminders(now: DateTime = DateTime.now()): Promise<{
    checked: number
    sent: number
    skippedOutsideWindow: boolean
    skippedDisabled: boolean
  }> {
    if (!this.whatsapp.isEnabled()) {
      return { checked: 0, sent: 0, skippedOutsideWindow: false, skippedDisabled: true }
    }

    const jakartaNow = now.setZone(ZONE)
    if (
      jakartaNow.hour < REMINDER_WINDOW_START_HOUR ||
      jakartaNow.hour >= REMINDER_WINDOW_END_HOUR
    ) {
      return { checked: 0, sent: 0, skippedOutsideWindow: true, skippedDisabled: false }
    }

    const candidates = await Order.query()
      .where('source', OrderSource.ONLINE)
      .where('status', OrderStatus.AWAITING_PAYMENT)
      .preload('user')
      .preload('bills', (bills) => bills.whereNull('replaced_at'))
      .preload('payments')

    let sent = 0
    for (const order of candidates) {
      const activeBill = order.bills[0]
      if (!activeBill || !order.user?.phone) {
        continue
      }

      const hasPaid = order.payments.some((p) => p.status === PaymentStatus.PAID)
      const hasMismatch = order.payments.some((p) => p.status === PaymentStatus.AMOUNT_MISMATCH)
      if (hasPaid || hasMismatch) {
        continue
      }

      const dueAt = nextPaymentReminderAt(activeBill.createdAt, order.lastPaymentRemindedAt)
      if (jakartaNow < dueAt) {
        continue
      }

      try {
        const text = paymentReminderText({ id: order.id, number: order.number() }, activeBill.total)
        const result = await this.whatsapp.sendMessage(order.user.phone, text, 'payment_reminder')
        if (result.sent) {
          await order.merge({ lastPaymentRemindedAt: now }).save()
          sent += 1
        }
      } catch (error) {
        logger.warn({ err: error, orderId: order.id }, 'Payment reminder send failed')
      }
    }

    return { checked: candidates.length, sent, skippedOutsideWindow: false, skippedDisabled: false }
  }
}
