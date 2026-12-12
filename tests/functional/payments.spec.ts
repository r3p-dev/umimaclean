import crypto from 'node:crypto'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { ServiceType } from '#enums/service_type_enum'
import Bill from '#models/bill'
import BillLine from '#models/bill_line'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import Payment from '#models/payment'
import Service from '#models/service'
import User from '#models/user'
import env from '#start/env'

const TEST_API_KEY = 'byr_test_func_key'
const TEST_SECRET = 'func_test_secret_key'
const TEST_WEBHOOK_SECRET = 'func_test_webhook_secret'

let seq = 0

async function seedPaymentOrder(status: OrderStatus = OrderStatus.AWAITING_PAYMENT) {
  seq += 1
  const customer = await User.create({
    fullName: 'Pelanggan Bayar',
    phone: `628120002${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const otherCustomer = await User.create({
    fullName: 'Pelanggan Lain',
    phone: `628120003${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
  const staff = await User.create({
    fullName: 'Staf Kasir',
    phone: `628130002${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.STAFF,
    isActive: true,
  })
  const service = await Service.create({
    name: `Cuci Uji ${seq}`,
    description: 'Layanan uji pembayaran',
    type: ServiceType.MAIN,
    itemKinds: [ItemKind.SHOE],
    price: 65_000,
    isStartingFrom: false,
    estimatedDays: 3,
    isActive: true,
    displayOrder: 1,
  })
  const order = await Order.create({
    userId: customer.id,
    source: OrderSource.ONLINE,
    status,
    returnMethod: ReturnMethod.DELIVERY,
    pickupDate: DateTime.fromISO('2030-01-08'),
    pickupStartsAt: '09:00',
    pickupEndsAt: '12:00',
    requestKey: `pay-func-${seq}`,
  })
  const item = await OrderItem.create({
    orderId: order.id,
    phase: OrderItemPhase.INSPECTED,
    itemKind: ItemKind.SHOE,
    name: 'Nike Air Force 1',
    type: 'Sneakers',
    size: '42',
  })
  const bill = await Bill.create({
    orderId: order.id,
    total: 65_000,
    createdById: staff.id,
  })
  await BillLine.create({
    billId: bill.id,
    orderItemId: item.id,
    serviceId: service.id,
    serviceName: service.name,
    serviceType: ServiceType.MAIN,
    listedPrice: 65_000,
    chargedPrice: 65_000,
  })

  return { customer, otherCustomer, staff, service, order, item, bill }
}

test.group('Payments functional routes (PAY-1..PAY-7, CUST-10, CUST-11)', (group) => {
  const originalFetch = globalThis.fetch
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.teardown(() => {
    globalThis.fetch = originalFetch
    env.set('BELIBAYAR_API_KEY', '')
    env.set('BELIBAYAR_SECRET', '')
    env.set('BELIBAYAR_WEBHOOK_SECRET', '')
    env.set('BELIBAYAR_SANDBOX', true)
  })

  test('CUST-10, PAY-1: customer creates QRIS charge and authorization blocks others', async ({
    client,
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    const { customer, otherCustomer, order } = await seedPaymentOrder()

    // Guest redirected to unlock
    const guestRes = await client.get(`/pesanan/${order.id}/bayar`).redirects(0)
    guestRes.assertStatus(302)

    // Another customer gets 403
    const otherRes = await client.get(`/pesanan/${order.id}/bayar`).loginAs(otherCustomer)
    otherRes.assertStatus(403)

    // Owner sees pay page
    const ownerRes = await client.get(`/pesanan/${order.id}/bayar`).loginAs(customer)
    ownerRes.assertStatus(200)

    globalThis.fetch = (async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}'))
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: parsed.reference,
            transaction_id: 'QR-FUNC-1',
            qr_content: '000201010212FUNCQR',
            qr_url: 'https://link.belibayar.id/v1/qris/QR-FUNC-1.png',
            status: 'pending',
            expired_at: Math.floor(DateTime.now().plus({ minutes: 15 }).toSeconds()),
          },
        }),
        { status: 200 }
      )
    }) as typeof fetch

    const createRes = await client
      .post(`/pesanan/${order.id}/bayar`)
      .withCsrfToken()
      .loginAs(customer)
      .redirects(0)
    createRes.assertStatus(302)

    const payment = await Payment.query().where('order_id', order.id).firstOrFail()
    assert.equal(payment.status, PaymentStatus.PENDING)
    assert.equal(payment.qrContent, '000201010212FUNCQR')
  })

  test('PAY-2: webhook verifies X-Belibayar-Signature, confirms via inquiry, and is idempotent', async ({
    client,
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    const { order, bill } = await seedPaymentOrder()

    const payment = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q1`,
      transactionId: 'QR-WH-1',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })

    const bodyStr = JSON.stringify({
      reference: payment.reference,
      transaction_id: 'QR-WH-1',
      status: 'paid',
      amount: 65_000,
    })

    // Invalid signature -> 403
    const badRes = await client
      .post('/webhooks/payment')
      .header('Content-Type', 'application/json')
      .header('X-Belibayar-Signature', '0'.repeat(64))
      .json(JSON.parse(bodyStr))
    badRes.assertStatus(403)

    // Withdrawal event -> 200 ignored
    const withdrawalBody = JSON.stringify({ event: 'withdrawal.success', status: 'paid' })
    const withdrawalSig = crypto
      .createHmac('sha256', TEST_WEBHOOK_SECRET)
      .update(withdrawalBody)
      .digest('hex')
    const wRes = await client
      .post('/webhooks/payment')
      .header('Content-Type', 'application/json')
      .header('X-Belibayar-Signature', withdrawalSig)
      .json(JSON.parse(withdrawalBody))
    wRes.assertStatus(200)
    assert.isTrue(wRes.body().ignored)

    // Valid payment webhook -> inquiry confirms paid -> order moves to in_cleaning
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: payment.reference,
            transaction_id: 'QR-WH-1',
            status: 'paid',
            amount: 65_000,
            paid_at: Math.floor(DateTime.now().toSeconds()),
          },
        }),
        { status: 200 }
      )
    }) as typeof fetch

    const validSig = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(bodyStr).digest('hex')
    const okRes = await client
      .post('/webhooks/payment')
      .header('Content-Type', 'application/json')
      .header('X-Belibayar-Signature', validSig)
      .json(JSON.parse(bodyStr))
    okRes.assertStatus(200)
    assert.isTrue(okRes.body().changed)

    await payment.refresh()
    await order.refresh()
    assert.equal(payment.status, PaymentStatus.PAID)
    assert.equal(order.status, OrderStatus.IN_CLEANING)

    // Repeat webhook -> 200 idempotent
    const repeatRes = await client
      .post('/webhooks/payment')
      .header('Content-Type', 'application/json')
      .header('X-Belibayar-Signature', validSig)
      .json(JSON.parse(bodyStr))
    repeatRes.assertStatus(200)
    assert.isFalse(repeatRes.body().changed)
  })

  test('STAFF-14, PAY-4: staff records cash payment, cancels live QRIS, and receipt shows payment', async ({
    client,
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    const { staff, order, bill } = await seedPaymentOrder()

    const qris = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      channel: 'QRIS',
      status: PaymentStatus.PENDING,
      amount: bill.total,
      reference: `${order.number()}-Q1`,
      transactionId: 'QR-CASH-1',
      expiresAt: DateTime.now().plus({ minutes: 15 }),
    })

    globalThis.fetch = (async () => {
      return new Response(JSON.stringify({ success: true, data: { status: 'cancelled' } }), {
        status: 200,
      })
    }) as typeof fetch

    const cashRes = await client
      .post(`/staf/proses/${order.id}/tunai`)
      .withCsrfToken()
      .loginAs(staff)
      .form({ cashReceived: 100_000 })
      .redirects(0)
    cashRes.assertStatus(302)

    await qris.refresh()
    await order.refresh()
    assert.equal(qris.status, PaymentStatus.CANCELLED)
    assert.equal(order.status, OrderStatus.IN_CLEANING)

    // Staff print receipt includes payment details
    const printRes = await client.get(`/staf/cetak/${order.id}/struk`).withInertia().loginAs(staff)
    printRes.assertStatus(200)
    const props = printRes.inertiaProps as {
      receipt: { payment: { method: string; cashReceived: number; change: number } | null }
    }
    assert.equal(props.receipt.payment?.method, 'Tunai')
    assert.equal(props.receipt.payment?.cashReceived, 100_000)
    assert.equal(props.receipt.payment?.change, 35_000)
  })

  test('CUST-11: customer receipt is only available for completed orders', async ({ client }) => {
    const { customer, order, bill } = await seedPaymentOrder(OrderStatus.IN_CLEANING)
    await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.CASH,
      channel: 'Tunai',
      status: PaymentStatus.PAID,
      amount: bill.total,
      settledAmount: bill.total,
      cashReceived: 65_000,
      changeAmount: 0,
      paidAt: DateTime.now(),
    })

    const notCompletedRes = await client
      .get(`/pesanan/${order.id}/struk`)
      .loginAs(customer)
      .redirects(0)
    notCompletedRes.assertStatus(302)

    await order.merge({ status: OrderStatus.COMPLETED }).save()
    const completedRes = await client.get(`/pesanan/${order.id}/struk`).loginAs(customer)
    completedRes.assertStatus(200)
  })

  test('NFR-4: Belibayar unreachable gives an Indonesian message on the button page; other pages work', async ({
    client,
    assert,
  }) => {
    env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
    env.set('BELIBAYAR_SECRET', TEST_SECRET)
    env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    const { customer, order, bill } = await seedPaymentOrder()
    const owner = await User.create({
      fullName: 'Pemilik Uji',
      phone: `628140002${String(seq).padStart(4, '0')}`,
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    globalThis.fetch = async () => {
      throw new TypeError('fetch failed')
    }

    const pay = await client
      .post(`/pesanan/${order.id}/bayar`)
      .withInertia()
      .header('Referer', `/pesanan/${order.id}/bayar`)
      .withCsrfToken()
      .loginAs(customer)
      .redirects(0)
    pay.assertStatus(302)
    pay.assertHeader('location', `/pesanan/${order.id}/bayar`)
    pay.assertFlashMessage(
      'error',
      'Gagal membuat kode QRIS. Silakan coba lagi atau bayar di toko.'
    )
    assert.lengthOf(await Payment.query().where('order_id', order.id), 0)

    const pending = await Payment.create({
      orderId: order.id,
      billId: bill.id,
      method: PaymentMethod.QRIS,
      status: PaymentStatus.PENDING,
      amount: 65_000,
      reference: `BYR-DOWN-${seq}`,
    })
    const recheck = await client
      .post(`/admin/rekonsiliasi/${pending.id}/cek-ulang`)
      .withInertia()
      .header('Referer', '/admin/rekonsiliasi')
      .form({ note: 'Cek saat Belibayar mati' })
      .withCsrfToken()
      .loginAs(owner)
      .redirects(0)
    recheck.assertStatus(302)
    recheck.assertHeader('location', '/admin/rekonsiliasi')
    recheck.assertFlashMessage(
      'error',
      'Gagal memeriksa status pembayaran. Coba beberapa saat lagi.'
    )

    const landing = await client.get('/')
    landing.assertStatus(200)
    const orderPage = await client.get(`/pesanan/${order.id}`).loginAs(customer)
    orderPage.assertStatus(200)
  })
})
