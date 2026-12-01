import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import env from '#start/env'
import {
  billReadyText,
  courierOnTheWayText,
  orderReceivedText,
  whatsappMessageUrl,
} from '#helpers/order_messages'

test.group('Order messages (MSG-1.1, MSG-1.2, MSG-1.3)', () => {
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

  test('"courier on the way" names the order and order link without staff name (MSG-1.2)', ({
    assert,
  }) => {
    const baseUrl = env.get('APP_URL').replace(/\/$/, '')
    assert.equal(
      courierOnTheWayText({ id: 42, number: 'UMC-00042' }),
      `Kurir UmimaClean sedang menuju lokasi Anda untuk menjemput pesanan UMC-00042. Ikuti pesanan: ${baseUrl}/pesanan/42`
    )
  })

  test('whatsappMessageUrl normalizes phone and encodes text', ({ assert }) => {
    const url = whatsappMessageUrl('0812-3456-7890', 'Halo UMC-00042!')
    assert.equal(url, 'https://wa.me/6281234567890?text=Halo%20UMC-00042!')
  })

  test('"bill ready" names the order, total, and order link (MSG-1.3)', ({ assert }) => {
    const baseUrl = env.get('APP_URL').replace(/\/$/, '')
    assert.equal(
      billReadyText({ id: 42, number: 'UMC-00042' }, 75000),
      `Tagihan pesanan UMC-00042 sudah siap, total Rp75.000. Rincian dan pembayaran: ${baseUrl}/pesanan/42`
    )
  })
})
