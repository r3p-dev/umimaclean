import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import ActivityLog from '#models/activity_log'
import Bill from '#models/bill'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import PaymentService from '#services/payment_service'
import env from '#start/env'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

let seq = 0

function nextPhone(prefix: string): string {
  seq += 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

async function createActor(role: Role, password: string | null = 'password123') {
  return User.create({
    fullName: `${role} ${seq + 1}`,
    phone: nextPhone(role === Role.ADMIN ? '6289911' : role === Role.STAFF ? '6289913' : '6289912'),
    password,
    role,
    isActive: true,
  })
}

test.group(
  'PaymentService owner correction & reconciliation (OWN-4, OWN-5, PAY-4, PAY-7)',
  (group) => {
    group.each.setup(() => {
      fakeWhatsApp.clear()
      return testUtils.db().wrapInGlobalTransaction()
    })

    test('correctPayment edits method/channel/amount without changing status, and sets unpaid -> paid with side effects (OWN-4)', async ({
      assert,
    }) => {
      const owner = await createActor(Role.ADMIN)
      const staff = await createActor(Role.STAFF)
      const walkInCustomer = await createActor(Role.CUSTOMER, null)

      const order = await Order.create({
        userId: walkInCustomer.id,
        source: OrderSource.WALK_IN,
        status: OrderStatus.AWAITING_PAYMENT,
        returnMethod: ReturnMethod.STORE,
        requestKey: `req-${nextPhone('k')}`,
      })
      const bill = await Bill.create({
        orderId: order.id,
        createdById: staff.id,
        total: 65_000,
      })
      const failedCash = await Payment.create({
        orderId: order.id,
        billId: bill.id,
        method: PaymentMethod.CASH,
        channel: 'Tunai',
        status: PaymentStatus.FAILED,
        amount: 60_000,
        recordedById: staff.id,
      })
      const liveQris = await Payment.create({
        orderId: order.id,
        billId: bill.id,
        method: PaymentMethod.QRIS,
        channel: 'QRIS',
        status: PaymentStatus.PENDING,
        amount: 65_000,
        reference: 'BYR-LIVE-OWN4',
      })
      const otherOrder = await Order.create({
        userId: walkInCustomer.id,
        source: OrderSource.ONLINE,
        status: OrderStatus.CANCELLED,
        returnMethod: ReturnMethod.DELIVERY,
        requestKey: `req-${nextPhone('k')}`,
      })
      const cancelledOrderPayment = await Payment.create({
        orderId: otherOrder.id,
        billId: bill.id,
        method: PaymentMethod.QRIS,
        status: PaymentStatus.EXPIRED,
        amount: 65_000,
      })

      const prevKey = env.get('BELIBAYAR_API_KEY')
      const prevSecret = env.get('BELIBAYAR_SECRET')
      const prevFetch = globalThis.fetch
      env.set('BELIBAYAR_API_KEY', 'byr_test_key')
      env.set('BELIBAYAR_SECRET', 'test_secret')
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch

      try {
        const paymentService = await app.container.make(PaymentService)

        // Payment belonging to another order is refused (404)
        await assert.rejects(
          () =>
            paymentService.correctPayment(
              order.id,
              cancelledOrderPayment.id,
              { markAsPaid: true, reason: 'Salah pesanan' },
              owner
            ),
          /Row not found/
        )

        // Cancelled order cannot be marked paid (409)
        await assert.rejects(
          () =>
            paymentService.correctPayment(
              otherOrder.id,
              cancelledOrderPayment.id,
              { markAsPaid: true, reason: 'Sudah batal' },
              owner
            ),
          /dibatalkan/
        )

        // Correct method, channel, amount AND mark as paid
        const corrected = await paymentService.correctPayment(
          order.id,
          failedCash.id,
          {
            method: PaymentMethod.CASH,
            channel: 'Transfer BCA',
            amount: 65_000,
            markAsPaid: true,
            reason: 'Pelanggan transfer BCA di toko',
          },
          owner
        )
        assert.equal(corrected.status, PaymentStatus.PAID)
        assert.equal(corrected.channel, 'Transfer BCA')
        assert.equal(corrected.amount, 65_000)

        // Order moved to in_cleaning and live QRIS was cancelled
        const updatedOrder = await Order.findOrFail(order.id)
        assert.equal(updatedOrder.status, OrderStatus.IN_CLEANING)
        const updatedQris = await Payment.findOrFail(liveQris.id)
        assert.equal(updatedQris.status, PaymentStatus.CANCELLED)

        // Walk-in MSG-1.1 sent once
        assert.lengthOf(fakeWhatsApp.getDispatchedMessages(walkInCustomer.phone), 1)

        // Changing method/channel/amount on an already paid payment keeps status = paid
        const editedPaid = await paymentService.correctPayment(
          order.id,
          failedCash.id,
          {
            channel: 'Transfer Mandiri',
            reason: 'Koreksi nama bank',
          },
          owner
        )
        assert.equal(editedPaid.status, PaymentStatus.PAID)
        assert.equal(editedPaid.channel, 'Transfer Mandiri')

        const sensitiveLogs = await ActivityLog.query()
          .where('order_id', order.id)
          .where('action', 'payments.correct')
          .where('is_sensitive', true)
        assert.lengthOf(sensitiveLogs, 2)
      } finally {
        globalThis.fetch = prevFetch
        if (prevKey === undefined) {
          delete process.env.BELIBAYAR_API_KEY
        } else {
          env.set('BELIBAYAR_API_KEY', prevKey)
        }
        if (prevSecret === undefined) {
          delete process.env.BELIBAYAR_SECRET
        } else {
          env.set('BELIBAYAR_SECRET', prevSecret)
        }
      }
    })

    test('reconciliation lists all 5 flags and executes recheck, advance, refund, mismatch, retry cancel, and mark handled (OWN-5)', async ({
      assert,
    }) => {
      const owner = await createActor(Role.ADMIN)
      const staff = await createActor(Role.STAFF)
      const customer = await createActor(Role.CUSTOMER)

      async function createOrderAndPayment(
        orderStatus: OrderStatus,
        paymentStatus: PaymentStatus,
        extra: Partial<Payment> = {}
      ) {
        const order = await Order.create({
          userId: customer.id,
          source: OrderSource.ONLINE,
          status: orderStatus,
          returnMethod: ReturnMethod.DELIVERY,
          requestKey: `req-${nextPhone('k')}`,
        })
        const bill = await Bill.create({
          orderId: order.id,
          createdById: staff.id,
          total: 60_000,
        })
        const payment = await Payment.create({
          orderId: order.id,
          billId: bill.id,
          method: PaymentMethod.QRIS,
          status: paymentStatus,
          amount: 60_000,
          reference: `BYR-REC-${nextPhone('R')}`,
          ...extra,
        })
        return { order, payment }
      }

      const { payment: refundDue } = await createOrderAndPayment(
        OrderStatus.CANCELLED,
        PaymentStatus.REFUND_DUE
      )
      const { order: mismatchOrder, payment: mismatch } = await createOrderAndPayment(
        OrderStatus.AWAITING_PAYMENT,
        PaymentStatus.AMOUNT_MISMATCH,
        { settledAmount: 55_000 }
      )
      const { payment: cancelFailed } = await createOrderAndPayment(
        OrderStatus.CANCELLED,
        PaymentStatus.CANCEL_FAILED
      )
      const { payment: cancelFailedManual } = await createOrderAndPayment(
        OrderStatus.CANCELLED,
        PaymentStatus.CANCEL_FAILED
      )
      const { order: paidWaitingOrder, payment: paidWaiting } = await createOrderAndPayment(
        OrderStatus.AWAITING_PAYMENT,
        PaymentStatus.PAID,
        { settledAmount: 60_000, paidAt: DateTime.now() }
      )
      const { payment: expiredPending } = await createOrderAndPayment(
        OrderStatus.AWAITING_PAYMENT,
        PaymentStatus.PENDING,
        { expiresAt: DateTime.now().minus({ hours: 1 }) }
      )

      const prevKey = env.get('BELIBAYAR_API_KEY')
      const prevSecret = env.get('BELIBAYAR_SECRET')
      const prevFetch = globalThis.fetch
      env.set('BELIBAYAR_API_KEY', 'byr_test_key')
      env.set('BELIBAYAR_SECRET', 'test_secret')

      globalThis.fetch = (async (url: string | URL | Request) => {
        const urlStr = String(url)
        if (urlStr.includes('/payment/status/')) {
          return new Response(
            JSON.stringify({
              success: true,
              data: { reference: expiredPending.reference, status: 'expired', amount: 60_000 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }) as typeof fetch

      try {
        const paymentService = await app.container.make(PaymentService)

        const page = await paymentService.listReconciliationPayments()
        const byId = new Map(page.items.map((item) => [item.id, item]))

        assert.include(byId.get(refundDue.id)!.flags, 'refund_due')
        assert.include(byId.get(mismatch.id)!.flags, 'amount_mismatch')
        assert.include(byId.get(cancelFailed.id)!.flags, 'cancel_failed')
        assert.include(byId.get(paidWaiting.id)!.flags, 'paid_order_waiting')
        assert.include(byId.get(expiredPending.id)!.flags, 'pending_expired')

        // 1. Re-check expired pending -> expired
        const rechecked = await paymentService.recheckQrisPayment(
          expiredPending.id,
          'Cek status kadaluarsa',
          owner
        )
        assert.equal(rechecked.status, PaymentStatus.EXPIRED)

        // 2. Advance paid_order_waiting -> order in_cleaning
        await paymentService.advancePaidOrder(paidWaiting.id, 'Lanjutkan manual', owner)
        const advancedOrder = await Order.findOrFail(paidWaitingOrder.id)
        assert.equal(advancedOrder.status, OrderStatus.IN_CLEANING)

        // 3. Mark refund_due -> refunded
        const refunded = await paymentService.markPaymentRefunded(
          refundDue.id,
          'Transfer refund BCA',
          owner
        )
        assert.equal(refunded.status, PaymentStatus.REFUNDED)

        // 4. Resolve amount_mismatch -> accept -> paid + order in_cleaning
        const accepted = await paymentService.resolveAmountMismatch(
          mismatch.id,
          'accept',
          'Selisih diterima',
          owner
        )
        assert.equal(accepted.status, PaymentStatus.PAID)
        const acceptedOrder = await Order.findOrFail(mismatchOrder.id)
        assert.equal(acceptedOrder.status, OrderStatus.IN_CLEANING)

        // 5. Retry cancel_failed -> cancelled
        const retried = await paymentService.retryFailedCancel(
          cancelFailed.id,
          'Coba batal ulang',
          owner
        )
        assert.equal(retried.status, PaymentStatus.CANCELLED)

        // 6. Mark cancel_failed handled -> cancelled
        const handled = await paymentService.markCancelFailedHandled(
          cancelFailedManual.id,
          'Sudah batal di dashboard Belibayar',
          owner
        )
        assert.equal(handled.status, PaymentStatus.CANCELLED)
      } finally {
        globalThis.fetch = prevFetch
        if (prevKey === undefined) {
          delete process.env.BELIBAYAR_API_KEY
        } else {
          env.set('BELIBAYAR_API_KEY', prevKey)
        }
        if (prevSecret === undefined) {
          delete process.env.BELIBAYAR_SECRET
        } else {
          env.set('BELIBAYAR_SECRET', prevSecret)
        }
      }
    })

    test('correctPayment on pending QRIS cancels at provider first; refuses 409 if keys missing or cancel fails (OWN-4, PAY-4)', async ({
      assert,
    }) => {
      const owner = await createActor(Role.ADMIN)
      const staff = await createActor(Role.STAFF)
      const customer = await createActor(Role.CUSTOMER)

      const order = await Order.create({
        userId: customer.id,
        source: OrderSource.ONLINE,
        status: OrderStatus.AWAITING_PAYMENT,
        returnMethod: ReturnMethod.DELIVERY,
        requestKey: `req-${nextPhone('k')}`,
      })
      const bill = await Bill.create({
        orderId: order.id,
        createdById: staff.id,
        total: 60_000,
      })
      const pendingQris = await Payment.create({
        orderId: order.id,
        billId: bill.id,
        method: PaymentMethod.QRIS,
        channel: 'QRIS',
        status: PaymentStatus.PENDING,
        amount: 60_000,
        reference: 'BYR-PENDING-FIX1',
      })

      const prevKey = env.get('BELIBAYAR_API_KEY')
      const prevSecret = env.get('BELIBAYAR_SECRET')
      const prevFetch = globalThis.fetch

      try {
        const paymentService = await app.container.make(PaymentService)

        // 1. Without provider keys -> 409 and nothing changes
        env.set('BELIBAYAR_API_KEY', '')
        env.set('BELIBAYAR_SECRET', '')
        globalThis.fetch = (async () => {
          throw new Error('fetch should not be called when Belibayar keys are missing')
        }) as typeof fetch
        await assert.rejects(
          () =>
            paymentService.correctPayment(
              order.id,
              pendingQris.id,
              { method: PaymentMethod.CASH, markAsPaid: true, reason: 'Bayar tunai' },
              owner
            ),
          /QRIS masih aktif di penyedia pembayaran/
        )
        const p1 = await Payment.findOrFail(pendingQris.id)
        const o1 = await Order.findOrFail(order.id)
        assert.equal(p1.status, PaymentStatus.PENDING)
        assert.equal(o1.status, OrderStatus.AWAITING_PAYMENT)

        // 2. With keys but provider cancel fails -> 409 and nothing changes
        env.set('BELIBAYAR_API_KEY', 'byr_test_key')
        env.set('BELIBAYAR_SECRET', 'test_secret')
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ success: false }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })) as typeof fetch

        await assert.rejects(
          () =>
            paymentService.correctPayment(
              order.id,
              pendingQris.id,
              { method: PaymentMethod.CASH, markAsPaid: true, reason: 'Bayar tunai' },
              owner
            ),
          /QRIS masih aktif di penyedia pembayaran/
        )
        const p2 = await Payment.findOrFail(pendingQris.id)
        const o2 = await Order.findOrFail(order.id)
        assert.equal(p2.status, PaymentStatus.PENDING)
        assert.equal(o2.status, OrderStatus.AWAITING_PAYMENT)
        const correctLogs = await ActivityLog.query()
          .where('order_id', order.id)
          .where('action', 'payments.correct')
        assert.lengthOf(correctLogs, 0)

        // 3. With keys and cancel succeeds -> paid + order in_cleaning
        let cancelCalled = false
        globalThis.fetch = (async () => {
          cancelCalled = true
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }) as typeof fetch

        const corrected = await paymentService.correctPayment(
          order.id,
          pendingQris.id,
          { method: PaymentMethod.CASH, channel: 'Tunai', markAsPaid: true, reason: 'Bayar tunai' },
          owner
        )
        assert.isTrue(cancelCalled)
        assert.equal(corrected.status, PaymentStatus.PAID)
        assert.equal(corrected.method, PaymentMethod.CASH)
        const o3 = await Order.findOrFail(order.id)
        assert.equal(o3.status, OrderStatus.IN_CLEANING)

        // 4. Late webhook saying paid for a payment corrected to cash remains idempotent
        const lateOutcome = await paymentService.applyQrisStatus('BYR-PENDING-FIX1', {
          reference: 'BYR-PENDING-FIX1',
          transactionId: 'TX-LATE-1',
          status: 'paid',
          amount: 60_000,
          paidAt: DateTime.now(),
          expiresAt: null,
        })
        assert.isFalse(lateOutcome.changed)
        assert.equal(lateOutcome.payment?.status, PaymentStatus.PAID)
      } finally {
        globalThis.fetch = prevFetch
        if (prevKey === undefined) {
          delete process.env.BELIBAYAR_API_KEY
        } else {
          env.set('BELIBAYAR_API_KEY', prevKey)
        }
        if (prevSecret === undefined) {
          delete process.env.BELIBAYAR_SECRET
        } else {
          env.set('BELIBAYAR_SECRET', prevSecret)
        }
      }
    })
  }
)
