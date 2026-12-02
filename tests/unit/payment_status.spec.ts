import { test } from '@japa/runner'
import { PaymentMethod, PaymentMethodLabel } from '#enums/payment_method_enum'
import { PAYMENT_TRANSITIONS, PaymentStatus, PaymentStatusLabel } from '#enums/payment_status_enum'
import Payment from '#models/payment'

const STATUSES = Object.values(PaymentStatus)

test.group('Payment status machine (PAY-3, PAY-7)', () => {
  test('every payment status and method has an Indonesian label', ({ assert }) => {
    for (const status of STATUSES) {
      assert.isString(PaymentStatusLabel[status])
      assert.isAbove(PaymentStatusLabel[status].length, 0)
    }
    for (const method of Object.values(PaymentMethod)) {
      assert.isString(PaymentMethodLabel[method])
      assert.isAbove(PaymentMethodLabel[method].length, 0)
    }
  })

  test('canTransitionTo matches PAYMENT_TRANSITIONS for every status pair', ({ assert }) => {
    const results: string[] = []

    for (const from of STATUSES) {
      for (const to of STATUSES) {
        const payment = new Payment()
        payment.status = from
        const expected = PAYMENT_TRANSITIONS[from].includes(to)
        const actual = payment.canTransitionTo(to)
        assert.equal(actual, expected, `${from} → ${to}`)
        results.push(`${from}→${to}:${actual ? 'ok' : 'refused'}`)
      }
    }

    assert.lengthOf(results, STATUSES.length * STATUSES.length)
    assert.lengthOf(
      results.filter((r) => r.endsWith(':ok')),
      Object.values(PAYMENT_TRANSITIONS).flat().length
    )
  })
})
