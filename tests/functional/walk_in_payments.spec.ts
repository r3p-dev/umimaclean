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
import Setting from '#models/setting'
import User from '#models/user'
import env from '#start/env'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

const TEST_API_KEY = 'byr_test_walkin_key'
const TEST_SECRET = 'walkin_test_secret_key'
const TEST_WEBHOOK_SECRET = 'walkin_test_webhook_secret'

let seq = 0

async function seedWalkInAwaitingPayment(source: OrderSource = OrderSource.WALK_IN) {
  seq += 1
  const customer = await User.create({
    fullName: `Tamu Bayar ${seq}`,
    phone: `628120090${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: source !== OrderSource.WALK_IN,
  })
  const staff = await User.create({
    fullName: `Staf Bayar ${seq}`,
    phone: `628130090${String(seq).padStart(4, '0')}`,
    password: 'password123',
    role: Role.STAFF,
    isActive: true,
  })
  const service = await Service.create({
    name: `Cuci Walk-in ${seq}`,
    description: 'Layanan uji walk-in',
    type: ServiceType.MAIN,
    itemKinds: [ItemKind.SHOE],
    price: 55_000,
    isStartingFrom: false,
    estimatedDays: 3,
    isActive: true,
    displayOrder: 100 + seq,
  })
  const order = await Order.create({
    userId: customer.id,
    status: OrderStatus.AWAITING_PAYMENT,
    source,
    returnMethod: ReturnMethod.STORE,
    requestKey: `walkin-pay-func-${seq}`,
  })
  const item = await OrderItem.create({
    orderId: order.id,
    phase: OrderItemPhase.INSPECTED,
    itemKind: ItemKind.SHOE,
    brand: 'Converse',
    type: 'Canvas',
    name: 'Converse Canvas',
    size: '41',
  })
  const bill = await Bill.create({
    orderId: order.id,
    total: 55_000,
    createdById: staff.id,
    replacedAt: null,
  })
  await BillLine.create({
    billId: bill.id,
    orderItemId: item.id,
    serviceId: service.id,
    serviceName: service.name,
    serviceType: service.type,
    listedPrice: 55_000,
    chargedPrice: 55_000,
  })

  return { customer, staff, order, bill }
}

function signWebhook(body: string): string {
  return crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(body).digest('hex')
}

test.group(
  'Walk-in counter payments (STAFF-14, GUEST-8, GUEST-9, PAY-4, PAY-5, MSG-1.1)',
  (group) => {
    const originalFetch = globalThis.fetch
    const prevApiKey = env.get('BELIBAYAR_API_KEY')
    const prevSecret = env.get('BELIBAYAR_SECRET')
    const prevWebhookSecret = env.get('BELIBAYAR_WEBHOOK_SECRET')
    const prevSandbox = env.get('BELIBAYAR_SANDBOX')

    group.each.setup(() => {
      fakeWhatsApp.clear()
      env.set('BELIBAYAR_API_KEY', TEST_API_KEY)
      env.set('BELIBAYAR_SECRET', TEST_SECRET)
      env.set('BELIBAYAR_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
      env.set('BELIBAYAR_SANDBOX', true)
      return testUtils.db().wrapInGlobalTransaction()
    })

    group.each.teardown(() => {
      globalThis.fetch = originalFetch
      env.set('BELIBAYAR_API_KEY', prevApiKey ?? '')
      env.set('BELIBAYAR_SECRET', prevSecret ?? '')
      env.set('BELIBAYAR_WEBHOOK_SECRET', prevWebhookSecret ?? '')
      env.set('BELIBAYAR_SANDBOX', prevSandbox ?? true)
    })

    test('authorizes only staff/owner on GET /staf/transaksi/:id/bayar and redirects online orders (STAFF-14)', async ({
      client,
    }) => {
      const { customer, staff, order } = await seedWalkInAwaitingPayment(OrderSource.WALK_IN)
      const { order: onlineOrder } = await seedWalkInAwaitingPayment(OrderSource.ONLINE)

      const guestRes = await client.get(`/staf/transaksi/${order.id}/bayar`).redirects(0)
      guestRes.assertStatus(302)
      guestRes.assertHeader('location', '/staf/masuk')

      const customerRes = await client
        .get(`/staf/transaksi/${order.id}/bayar`)
        .loginAs(customer)
        .redirects(0)
      customerRes.assertStatus(403)

      const staffRes = await client
        .get(`/staf/transaksi/${order.id}/bayar`)
        .loginAs(staff)
        .withInertia()
      staffRes.assertStatus(200)
      staffRes.assertInertiaComponent('staff/walk_in_pay')

      const onlineRes = await client
        .get(`/staf/transaksi/${onlineOrder.id}/bayar`)
        .loginAs(staff)
        .redirects(0)
      onlineRes.assertStatus(302)
      onlineRes.assertHeader('location', '/staf/proses')
    })

    test('hides disabled payment methods and marks unconfigured QRIS unavailable (PAY-5)', async ({
      client,
      assert,
    }) => {
      const { staff, order } = await seedWalkInAwaitingPayment()

      await Setting.updateOrCreate(
        { key: 'payment_methods' },
        { value: JSON.stringify({ qris: true, cash: false }) }
      )
      env.set('BELIBAYAR_API_KEY', '')

      const res = await client.get(`/staf/transaksi/${order.id}/bayar`).loginAs(staff).withInertia()
      res.assertStatus(200)
      const props = res.inertiaProps as {
        cashAvailable: boolean
        qrisAvailable: boolean
        qrisEnabledByStore: boolean
        qrisConfigured: boolean
      }
      assert.isFalse(props.cashAvailable)
      assert.isTrue(props.qrisEnabledByStore)
      assert.isFalse(props.qrisConfigured)
      assert.isFalse(props.qrisAvailable)
    })

    test('refuses short cash and accepts full cash, cancelling live QRIS and sending MSG-1.1 once (STAFF-14, PAY-4, GUEST-9)', async ({
      client,
      assert,
    }) => {
      const { customer, staff, order, bill } = await seedWalkInAwaitingPayment()

      const liveQris = await Payment.create({
        orderId: order.id,
        billId: bill.id,
        method: PaymentMethod.QRIS,
        channel: 'QRIS',
        status: PaymentStatus.PENDING,
        amount: bill.total,
        reference: `${order.number()}-Q1-cancel`,
        transactionId: 'trx-cancel-1',
        qrContent: '000201010212',
        expiresAt: DateTime.now().plus({ minutes: 10 }),
      })

      let cancelCalls = 0
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input.toString()
        if (url.includes('/payment/cancel')) {
          cancelCalls += 1
          return new Response(JSON.stringify({ success: true, data: { status: 'cancelled' } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        throw new Error(`Unexpected fetch URL: ${url}`)
      }) as typeof fetch

      // Sent by the page (Inertia), a refusal goes back to it with the reason as a toast (D138).
      const shortRes = await client
        .post(`/staf/transaksi/${order.id}/bayar/tunai`)
        .withInertia()
        .header('Referer', `/staf/transaksi/${order.id}/bayar`)
        .loginAs(staff)
        .withCsrfToken()
        .redirects(0)
        .form({ cashReceived: 20_000 })
      shortRes.assertStatus(302)
      shortRes.assertHeader('location', `/staf/transaksi/${order.id}/bayar`)
      shortRes.assertFlashMessage('error', 'Uang tunai yang diterima kurang dari total tagihan.')
      await order.refresh()
      assert.equal(order.status, OrderStatus.AWAITING_PAYMENT)
      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

      const okRes = await client
        .post(`/staf/transaksi/${order.id}/bayar/tunai`)
        .loginAs(staff)
        .withCsrfToken()
        .redirects(0)
        .form({ cashReceived: 60_000 })
      okRes.assertStatus(302)
      okRes.assertHeader('location', `/staf/transaksi/${order.id}/bayar`)

      await order.refresh()
      await liveQris.refresh()
      assert.equal(order.status, OrderStatus.IN_CLEANING)
      assert.equal(cancelCalls, 1)
      assert.equal(liveQris.status, PaymentStatus.CANCELLED)

      const paid = await Payment.query()
        .where('order_id', order.id)
        .where('status', PaymentStatus.PAID)
        .firstOrFail()
      assert.equal(paid.cashReceived, 60_000)
      assert.equal(paid.changeAmount, 5_000)

      const messages = fakeWhatsApp.getDispatchedMessages()
      assert.lengthOf(messages, 1)
      assert.equal(messages[0].phone, customer.phone)
      assert.equal(messages[0].kind, 'order_received')
      assert.include(messages[0].text, order.number())
      assert.include(messages[0].text, 'Rp55.000')
      assert.include(messages[0].text, `/pesanan/${order.id}`)
    })

    test('QRIS charge for walk-in and webhook payment sends MSG-1.1 once; duplicate webhook sends nothing (PAY-1, GUEST-9)', async ({
      client,
      assert,
    }) => {
      const { customer, staff, order } = await seedWalkInAwaitingPayment()

      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString()
        if (url.includes('/payment/charge')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as { reference: string }
          return new Response(
            JSON.stringify({
              success: true,
              data: {
                reference: body.reference,
                transaction_id: 'trx-walkin-qris-1',
                qr_content: '000201010212WALKINQR',
                qr_url: 'https://cdn.belibayar.id/qr/walkin.png',
                status: 'pending',
                expired_at: Math.floor(DateTime.now().plus({ minutes: 15 }).toSeconds()),
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/payment/status/')) {
          const reference = url.split('/').pop()!
          return new Response(
            JSON.stringify({
              success: true,
              data: {
                reference,
                transaction_id: 'trx-walkin-qris-1',
                status: 'paid',
                amount: 55_000,
                paid_at: Math.floor(DateTime.now().toSeconds()),
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        throw new Error(`Unexpected fetch URL: ${url}`)
      }) as typeof fetch

      const qrisRes = await client
        .post(`/staf/transaksi/${order.id}/bayar/qris`)
        .loginAs(staff)
        .withCsrfToken()
        .redirects(0)
      qrisRes.assertStatus(302)
      qrisRes.assertHeader('location', `/staf/transaksi/${order.id}/bayar`)

      const qrisPayment = await Payment.query()
        .where('order_id', order.id)
        .where('method', PaymentMethod.QRIS)
        .firstOrFail()
      assert.equal(qrisPayment.status, PaymentStatus.PENDING)
      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

      const webhookBody = JSON.stringify({
        reference: qrisPayment.reference,
        status: 'paid',
        amount: 55_000,
      })
      const sig = signWebhook(webhookBody)

      const hook1 = await client
        .post('/webhooks/payment')
        .header('X-Belibayar-Signature', sig)
        .header('Content-Type', 'application/json')
        .json(JSON.parse(webhookBody))
      hook1.assertStatus(200)

      await order.refresh()
      assert.equal(order.status, OrderStatus.IN_CLEANING)
      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 1)
      assert.equal(fakeWhatsApp.getDispatchedMessages()[0].phone, customer.phone)
      assert.equal(fakeWhatsApp.getDispatchedMessages()[0].kind, 'order_received')

      // Duplicate webhook must not send a second message.
      const hook2 = await client
        .post('/webhooks/payment')
        .header('X-Belibayar-Signature', sig)
        .header('Content-Type', 'application/json')
        .json(JSON.parse(webhookBody))
      hook2.assertStatus(200)
      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 1)
    })

    test('sends no MSG-1.1 when WHATSAPP_ENABLED=false and sends no walk-in message for online orders (D123, GUEST-9)', async ({
      client,
      assert,
    }) => {
      const previousWa = env.get('WHATSAPP_ENABLED', true)
      try {
        env.set('WHATSAPP_ENABLED', false)
        const { staff, order } = await seedWalkInAwaitingPayment(OrderSource.WALK_IN)

        const res = await client
          .post(`/staf/transaksi/${order.id}/bayar/tunai`)
          .loginAs(staff)
          .withCsrfToken()
          .redirects(0)
          .form({ cashReceived: 55_000 })
        res.assertStatus(302)
        assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

        env.set('WHATSAPP_ENABLED', true)
        const { staff: staffOnline, order: onlineOrder } = await seedWalkInAwaitingPayment(
          OrderSource.ONLINE
        )
        const onlineRes = await client
          .post(`/staf/proses/${onlineOrder.id}/tunai`)
          .loginAs(staffOnline)
          .withCsrfToken()
          .redirects(0)
          .form({ cashReceived: 55_000 })
        onlineRes.assertStatus(302)
        assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)
      } finally {
        env.set('WHATSAPP_ENABLED', previousWa)
      }
    })
  }
)
