import { existsSync } from 'node:fs'
import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import limiter from '@adonisjs/limiter/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { OrderStatus } from '#enums/order_status_enum'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import Payment from '#models/payment'
import User from '#models/user'
import WhatsAppService from '#services/whatsapp_service'
import env from '#start/env'
import { fakeWhatsApp } from '#tests/helpers/fake_whatsapp_service'
import {
  axeViolations,
  billOrder,
  COBLONG,
  fakeBelibayar,
  moveOrder,
  RecordingWhatsAppService,
  seedShopWithoutOrders,
  signedWebhook,
  WEBHOOK_SECRET,
} from './journey_helpers.js'

// The base map file is local data (never committed); when it is here the map journey also
// loads PMTiles through the MapLibre worker under the CSP.
const TILES_FILE = 'bandung-raya-20261112.pmtiles'
const hasTiles = existsSync(app.publicPath('tiles', TILES_FILE))

const JOURNEYS = [
  { label: 'WhatsApp off (thesis production)', isWhatsAppOn: false, phone: '081277770001' },
  { label: 'WhatsApp on, Fonnte log driver', isWhatsAppOn: true, phone: '081277770002' },
]

test.group(
  'Journey: customer, from sign-up to receipt (GUEST-10, CUST-1, CUST-5…CUST-7, CUST-10, CUST-11, CUST-14, PAY-1, PAY-2)',
  (group) => {
    const originalFetch = globalThis.fetch

    group.each.setup(async () => {
      await limiter.clear(['memory'])
      await (
        await testUtils.db().truncate()
      )()
      await seedShopWithoutOrders()
      return testUtils.db().truncate()
    })
    group.each.teardown(() => {
      globalThis.fetch = originalFetch
      app.container.swap(WhatsAppService, () => fakeWhatsApp)
      env.set('WHATSAPP_ENABLED', true)
      env.set('WHATSAPP_ALLOWED_PHONES', '')
      env.set('MAP_TILES_FILE', '')
      env.set('BELIBAYAR_API_KEY', '')
      env.set('BELIBAYAR_SECRET', '')
      env.set('BELIBAYAR_WEBHOOK_SECRET', '')
    })

    test('{label}')
      .with(JOURNEYS)
      .run(async ({ visit, browserContext, client, assert }, journey) => {
        env.set('WHATSAPP_ENABLED', journey.isWhatsAppOn)
        const whatsapp = new RecordingWhatsAppService()
        if (journey.isWhatsAppOn) {
          // The log driver: without a token nothing reaches Fonnte, whatever a local .env holds.
          env.set('FONNTE_TOKEN', '')
          env.set('WHATSAPP_ALLOWED_PHONES', journey.phone)
          app.container.swap(WhatsAppService, () => whatsapp)
        }
        env.set('BELIBAYAR_API_KEY', 'byr_test_journey')
        env.set('BELIBAYAR_SECRET', 'journey_secret')
        env.set('BELIBAYAR_WEBHOOK_SECRET', WEBHOOK_SECRET)
        if (hasTiles) {
          env.set('MAP_TILES_FILE', TILES_FILE)
        }

        // 1. Sign up (GUEST-10); with WhatsApp on, the code comes through the log driver (ACC-2).
        const page = await visit('/daftar')
        // The Turnstile widget (served from Cloudflare's host, in an iframe) fills its token first.
        await page
          .locator('input[name="cf-turnstile-response"]')
          .first()
          .waitFor({ state: 'attached' })
        await page.getByLabel('Nama lengkap').fill('Rina Perjalanan')
        await page.getByLabel('Nomor WhatsApp').fill(journey.phone)
        await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
        await page.getByLabel('Ulangi kata sandi').fill('password123')
        await page.locator('label[data-slot="checkbox-button"]').click()
        await page.getByRole('button', { name: 'Daftar' }).click()
        if (journey.isWhatsAppOn) {
          await page.waitForURL('**/verifikasi')
          const code = whatsapp.latestCode()
          assert.isDefined(code, 'the log driver received the code')
          for (let digit = 0; digit < 6; digit++) {
            await page.locator(`input[aria-label="Digit ${digit + 1} dari 6"]`).fill(code![digit])
          }
          await page.getByRole('button', { name: 'Verifikasi & Buat Akun' }).click()
        }
        await page.waitForURL('**/beranda')
        await page.getByRole('heading', { name: 'Selamat datang, Rina' }).waitFor()
        const customer = await User.findByOrFail('phone', normalizePhone(journey.phone))

        // 2. First address, placed with the device position on the map (CUST-3, CUST-14, AREA-4, MAP-2).
        await browserContext.grantPermissions(['geolocation'])
        await browserContext.setGeolocation(COBLONG)
        const tilesLoaded = page.waitForResponse((response) =>
          response.url().includes(`/tiles/${TILES_FILE}`)
        )
        await page.goto('/profil/alamat/baru')
        await page.locator('.maplibregl-canvas').waitFor()
        if (hasTiles) {
          const tiles = await tilesLoaded
          console.log(`PMTiles ${TILES_FILE}: HTTP ${tiles.status()} (${tiles.request().method()})`)
        } else {
          void tilesLoaded.catch(() => {})
        }
        await page
          .getByRole('textbox', { name: 'Nama jalan, gedung, no. rumah' })
          .fill('Jalan Dipatiukur No. 35')
        await page.getByRole('button', { name: 'Gunakan lokasi saya' }).click()
        await page.getByRole('status').getByText('Masuk area layanan.').waitFor()
        await page.getByRole('button', { name: 'Simpan alamat' }).click()
        // A Sonner toast under the enforced CSP: a Sonner update that changes its <style> breaks
        // the D140 hashes and fails here (the page-problems guard) instead of in production.
        await page.locator('[data-sonner-toast]').getByText('Alamat disimpan.').waitFor()

        // 3. A new order (CUST-5, CUST-6, SLOT-1).
        await page.goto('/beranda')
        await page.getByRole('link', { name: 'Pesan penjemputan' }).click()
        await page.getByRole('heading', { name: 'Pesan Penjemputan' }).waitFor()
        await page.getByLabel('Jenis barang').fill('Air Force 1')
        await page.getByLabel('Ukuran (EU)').selectOption('42')
        await page.getByRole('button', { name: 'Lanjut ke Konfirmasi' }).click()
        await page.getByRole('heading', { name: 'Konfirmasi Pesanan' }).waitFor()
        await page.getByRole('button', { name: 'Buat Pesanan' }).click()
        await page.waitForURL(/\/pesanan\/\d+$/)
        const order = await Order.query().where('user_id', customer.id).firstOrFail()
        assert.equal(order.status, OrderStatus.AWAITING_PICKUP)
        // Axe would measure the toast's text half-transparent while it fades in (400 ms).
        await page.locator('[data-sonner-toast][data-mounted=true]').waitFor()
        await page.waitForTimeout(500)
        assert.deepEqual(await axeViolations(page), [], 'order page')

        // 4. Pickup, inspection and bill happen in the staff journey; here the order gets its bill.
        const staff = await User.findByOrFail('phone', normalizePhone('081312345678'))
        const bill = await billOrder(order, staff)

        // 5. Pay with QRIS; Belibayar's webhook settles it and the page turns paid live (CUST-10,
        // PAY-1, PAY-2).
        globalThis.fetch = fakeBelibayar(bill.total)
        await page.reload()
        await page.getByRole('link', { name: 'Bayar dengan QRIS' }).click()
        await page.getByRole('button', { name: 'Bayar' }).click()
        await page.getByAltText(`Kode QRIS untuk pesanan ${order.number()}`).waitFor()
        assert.deepEqual(await axeViolations(page), [], 'pay page with QR')
        // Let the page's Transmit subscription settle before the webhook arrives.
        await page.waitForTimeout(400)

        const payment = await Payment.query().where('order_id', order.id).firstOrFail()
        const { raw, signature } = signedWebhook({
          reference: payment.reference,
          transaction_id: 'QR-JOURNEY-1',
          status: 'paid',
          amount: bill.total,
        })
        const webhook = await client
          .post('/webhooks/payment')
          .header('Content-Type', 'application/json')
          .header('X-Belibayar-Signature', signature)
          .json(JSON.parse(raw))
        webhook.assertStatus(200)
        await page.getByRole('heading', { name: 'Pembayaran Lunas' }).waitFor({ timeout: 5000 })
        await order.refresh()
        assert.equal(order.status, OrderStatus.IN_CLEANING)

        // 6. Washing and delivery happen in the staff journey; the finished order has a receipt
        // (CUST-11).
        await moveOrder(order, OrderStatus.COMPLETED, staff)
        await page.goto(`/pesanan/${order.id}`)
        await page.getByRole('link', { name: 'Lihat struk' }).click()
        await page.getByRole('heading', { name: new RegExp(`Struk ${order.number()}`) }).waitFor()
        assert.deepEqual(await axeViolations(page), [], 'receipt')
      })
  }
)
