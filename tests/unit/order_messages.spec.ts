import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import env from '#start/env'
import { orderReceivedText } from '#helpers/order_messages'

test.group('Order messages (MSG-1.1)', () => {
  test('"order received" names the order, pickup day and slot, and order link', ({ assert }) => {
    const baseUrl = env.get('APP_URL').replace(/\/$/, '')
    assert.equal(
      orderReceivedText('Rina Wulandari', {
        id: 42,
        number: 'UMC-00042',
        pickupDate: DateTime.fromISO('2026-11-26'),
        pickupStartsAt: '09:00',
        pickupEndsAt: '12:00',
      }),
      `Halo Rina Wulandari, pesanan UMC-00042 sudah kami terima. Penjemputan: Kamis, 26 Nov 2026, 09.00–12.00. Ikuti pesanan: ${baseUrl}/pesanan/42`
    )
  })
})
