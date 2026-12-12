import crypto from 'node:crypto'
import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { Role } from '#enums/role_enum'
import Bill from '#models/bill'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import PaymentService, { placeholderEmailForPhone } from '#services/payment_service'
import env from '#start/env'

const TEST_API_KEY = 'byr_test_unit_key'
const TEST_SECRET = 'unit_test_secret_key'
const TEST_WEBHOOK_SECRET = 'unit_test_webhook_secret'

let seq = 0

async function seedOrderAwaitingPayment(status: OrderStatus = OrderStatus.AWAITING_PAYMENT) {
  seq += 1
  const customer = await User.create({
    fullName: 'Pelanggan Uji',
    phone: `628120001${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const staff = await User.create({
    fullName: 'Staf Uji',
    phone: `628130001${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.STAFF,
    isActive: true,
  })
  const order = await Order.create({
    userId: customer.id,
    source: OrderSource.ONLINE,
    status,
    pickupDate: DateTime.fromISO('2030-01-08'),
    pickupStartsAt: '09:00',
    pickupEndsAt: '12:00',
    requestKey: `pay-svc-test-${seq}`,
  })
  const bill = await Bill.create({
    orderId: order.id,
    total: 65_000,
    createdById: staff.id,
  })
  return { customer, staff, order, bill }
}

test.group('PaymentService & Belibayar HTTP integration (PAY-1..PAY-7, D120)', (group) => {
  const originalFetch = globalThis.fetch
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.teardown(() => {
    globalThis.fetch = originalFetch
    env.set('BELIBAYAR_API_KEY', '')
    env.set('BELIBAYAR_SECRET', '')
    env.set('BELIBAYAR_WEBHOOK_SECRET', '')
    env.set('BELIBAYAR_SANDBOX', true)
  })

  test('isQrisConfigured, placeholderEmailForPhone, and verifyWebhookSignature', async ({
    assert,
  }) => {
    const service = await app.container.make(PaymentService)
    env.set('BELIBAYAR_API_KEY', '')
    env.set('BELIBAYAR_SECRET', '')
    assert.isFalse(service.isQrisConfigured())

    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    assert.isTrue(service.isQrisConfigured())

    // Same customer, same email; the number itself never reaches Belibayar (shared.md §11, D137).
    const email = placeholderEmailForPhone('08123456789')
    assert.match(email, /^pelanggan-[0-9a-f]{16}@pelanggan\.umimaclean\.id$/)
    assert.equal(placeholderEmailForPhone('628123456789'), email)
    assert.notInclude(email, '8123456789')
    assert.notEqual(placeholderEmailForPhone('08123456780'), email)

    // Known payload shape from https://docs.belibayar.id/docs/webhooks
    const docsPayload = JSON.stringify({
      reference: 'INV-2026-001',
      transaction_id: 'QROJC0TDJIKS0R5W2X',
      merchant_id: 'BYR670455',
      method_api: 'direct',
      payment_method: 'virtual_account',
      payment_channel: 'BCA',
      amount: 200000,
      base_amount: 200000,
      merchant_fee: 2000,
      fee_bearer: 'merchant',
      net_credit: 198000,
      status: 'paid',
      paid_at: 1783279088,
    })
    const sig = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(docsPayload).digest('hex')
    assert.isTrue(service.verifyWebhookSignature(docsPayload, sig))
    // API secret must not verify webhook signature when BELIBAYAR_WEBHOOK_SECRET differs
    const wrongKeySig = crypto.createHmac('sha256', TEST_SECRET).update(docsPayload).digest('hex')
    assert.isFalse(service.verifyWebhookSignature(docsPayload, wrongKeySig))
    assert.isFalse(service.verifyWebhookSignature(docsPayload, '0'.repeat(64)))
    assert.isFalse(service.verifyWebhookSignature(docsPayload, undefined))
  })

  test('chargeQris and inquiryStatus sign Belibayar v2 raw body and v1 X-Timestamp', async ({
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_SANDBOX', true)

    const calls: Array<{ url: string; headers: Record<string, string>; body: string }> = []
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = String(input)
      const headers = (init?.headers ?? {}) as Record<string, string>
      const body = String(init?.body ?? '')
      calls.push({ url, headers, body })

      if (url.endsWith('/payment/charge')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              reference: 'UMC-00001-Q1',
              transaction_id: 'QR123',
              qr_content: '000201010212MOCK',
              qr_url: 'https://link.belibayar.id/v1/qris/QR123.png',
              status: 'pending',
              expired_at: 1800000900,
            },
          }),
          { status: 200 }
        )
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: 'UMC-00001-Q1',
            transaction_id: 'QR123',
            status: 'paid',
            amount: 65000,
            paid_at: 1800000100,
          },
        }),
        { status: 200 }
      )
    }) as typeof fetch

    const service = await app.container.make(PaymentService)
    const charge = await service.chargeQris({
      reference: 'UMC-00001-Q1',
      amount: 65000,
      customerName: 'Budi',
      customerPhone: '08123456789',
      expiredTimeSeconds: 1800000900,
    })

    assert.equal(calls[0].url, 'https://api.belibayar.id/direct/v1/sandbox/payment/charge')
    assert.equal(
      calls[0].headers['X-Signature'],
      crypto.createHmac('sha256', TEST_SECRET).update(calls[0].body).digest('hex')
    )
    assert.equal(charge.transactionId, 'QR123')

    const status = await service.inquiryStatus('UMC-00001-Q1')
    assert.equal(
      calls[1].url,
      'https://api.belibayar.id/direct/v1/sandbox/payment/status/UMC-00001-Q1'
    )
    const ts = calls[1].headers['X-Timestamp']
    assert.equal(
      calls[1].headers['X-Signature'],
      crypto.createHmac('sha256', TEST_SECRET).update(`:${ts}`).digest('hex')
    )
    assert.equal(status.status, 'paid')
    assert.equal(status.amount, 65000)
  })

  test('startQrisPayment reuses live QR, rate limits at 5 per 15 minutes, and respects PAY-5', async ({
    assert,
  }) => {
    const service = await app.container.make(PaymentService)
    const { order } = await seedOrderAwaitingPayment()

    // PAY-5: unconfigured Belibayar throws 503
    await assert.rejects(() => service.startQrisPayment(order.id), /tidak tersedia/)

    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    let chargeCount = 0
    globalThis.fetch = (async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      chargeCount += 1
      const parsed = JSON.parse(String(init?.body ?? '{}'))
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: parsed.reference,
            transaction_id: `QR-${chargeCount}`,
            qr_content: `000201010212MOCK-${chargeCount}`,
            qr_url: `https://link.belibayar.id/v1/qris/${chargeCount}.png`,
            status: 'pending',
            expired_at: Math.floor(DateTime.now().plus({ minutes: 15 }).toSeconds()),
          },
        }),
        { status: 200 }
      )
    }) as typeof fetch

    const first = await service.startQrisPayment(order.id)
    const second = await service.startQrisPayment(order.id)
    assert.equal(first.id, second.id)
    assert.equal(chargeCount, 1)

    // Expire previous charges and hit the 5-charge rate limit
    for (let i = 0; i < 4; i += 1) {
      await db.transaction((trx) =>
        service
          .transitionPayment(first, PaymentStatus.EXPIRED, { actor: null }, trx)
          .catch(() => {})
      )
      await Payment.query().where('order_id', order.id).update({ status: PaymentStatus.EXPIRED })
      await service.startQrisPayment(order.id)
    }
    await Payment.query().where('order_id', order.id).update({ status: PaymentStatus.EXPIRED })
    await assert.rejects(() => service.startQrisPayment(order.id), /Terlalu banyak permintaan/)
  })

  test('applyQrisStatus handles paid, amount_mismatch, refund_due, and idempotency', async ({
    assert,
  }) => {
    const service = await app.container.make(PaymentService)
    const { order, bill } = await seedOrderAwaitingPayment()

    const p1 = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q1`,
      transactionId: 'QR1',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })

    // Mismatch amount -> amount_mismatch
    const mismatchRes = await service.applyQrisStatus(p1.reference!, {
      reference: p1.reference!,
      transactionId: 'QR1',
      status: 'paid',
      amount: 60_000,
      paidAt: DateTime.now(),
      expiresAt: null,
    })
    assert.equal(mismatchRes.payment?.status, PaymentStatus.AMOUNT_MISMATCH)

    // Idempotent repeat -> unchanged
    const repeatRes = await service.applyQrisStatus(p1.reference!, {
      reference: p1.reference!,
      transactionId: 'QR1',
      status: 'paid',
      amount: 65_000,
      paidAt: DateTime.now(),
      expiresAt: null,
    })
    assert.isFalse(repeatRes.changed)

    // Valid paid QRIS -> paid and order moves to in_cleaning
    const p2 = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q2`,
      transactionId: 'QR2',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })
    const paidRes = await service.applyQrisStatus(p2.reference!, {
      reference: p2.reference!,
      transactionId: 'QR2',
      status: 'paid',
      amount: 65_000,
      paidAt: DateTime.now(),
      expiresAt: null,
    })
    assert.equal(paidRes.payment?.status, PaymentStatus.PAID)
    await order.refresh()
    assert.equal(order.status, OrderStatus.IN_CLEANING)

    // Second QRIS settled after already paid -> refund_due
    const p3 = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q3`,
      transactionId: 'QR3',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })
    const refundRes = await service.applyQrisStatus(p3.reference!, {
      reference: p3.reference!,
      transactionId: 'QR3',
      status: 'paid',
      amount: 65_000,
      paidAt: DateTime.now(),
      expiresAt: null,
    })
    assert.equal(refundRes.payment?.status, PaymentStatus.REFUND_DUE)
  })

  test('recordCashPayment works without Belibayar and cancels live QRIS (PAY-4)', async ({
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    const service = await app.container.make(PaymentService)
    const { staff, order, bill } = await seedOrderAwaitingPayment()

    const liveQris = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q1`,
      transactionId: 'QR1',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })

    let cancelCalled = false
    globalThis.fetch = (async () => {
      cancelCalled = true
      return new Response(JSON.stringify({ success: true, data: { status: 'cancelled' } }), {
        status: 200,
      })
    }) as typeof fetch

    const cash = await service.recordCashPayment(order.id, 100_000, staff)
    assert.equal(cash.method, PaymentMethod.CASH)
    assert.equal(cash.status, PaymentStatus.PAID)
    assert.equal(cash.cashReceived, 100_000)
    assert.equal(cash.changeAmount, 35_000)
    assert.isTrue(cancelCalled)

    await liveQris.refresh()
    assert.equal(liveQris.status, PaymentStatus.CANCELLED)
    await order.refresh()
    assert.equal(order.status, OrderStatus.IN_CLEANING)
  })
})
