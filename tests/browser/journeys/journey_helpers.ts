import crypto from 'node:crypto'
import { AxeBuilder } from '@axe-core/playwright'
import db from '@adonisjs/lucid/services/db'
import type { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ServiceType } from '#enums/service_type_enum'
import app from '@adonisjs/core/services/app'
import Bill from '#models/bill'
import BillLine from '#models/bill_line'
import CustomerAddress from '#models/customer_address'
import type Order from '#models/order'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import Service from '#models/service'
import type User from '#models/user'
import OrderService from '#services/order_service'
import WhatsAppService, { type MessageKind } from '#services/whatsapp_service'

type Page = ConstructorParameters<typeof AxeBuilder>[0]['page']

export const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
export const WEBHOOK_SECRET = 'journey_webhook_secret'
export const COBLONG = { latitude: -6.881768, longitude: 107.61421 }

// Everything the shop needs to take an order, without the demo orders, so a queue holds only
// the journey's own order.
export async function seedShopWithoutOrders() {
  const seeders = [
    'user_seeder',
    'setting_seeder',
    'pickup_slot_seeder',
    'service_seeder',
    'service_area_seeder',
    'customer_address_seeder',
  ]
  for (const name of seeders) {
    const seeder = (await import(`#database/seeders/${name}`)) as { default: typeof BaseSeeder }
    await new seeder.default(db.connection()).run()
  }
}

export async function axeViolations(page: Page) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return axe.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(' | ')}`
  )
}

export async function signInAsStaff(page: Page, phone: string) {
  await page.goto('/staf/masuk')
  await page.getByLabel('Nomor WhatsApp').fill(phone)
  await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
  await page.getByRole('button', { name: 'Masuk' }).click()
}

// An online order of a seeded customer for tomorrow, placed through the real service (CUST-6).
export async function placeOrderFor(customer: User, requestKey: string) {
  const address = await CustomerAddress.query().where('user_id', customer.id).firstOrFail()
  const tomorrow = DateTime.now().plus({ days: 1 })
  const slot = await PickupSlot.query()
    .where('weekday', tomorrow.weekday)
    .where('is_active', true)
    .firstOrFail()
  const orderService = await app.container.make(OrderService)
  return orderService.placeOnlineOrder(
    customer,
    {
      items: [{ itemKind: ItemKind.SHOE, type: 'Air Force 1', size: '42', brand: 'Nike' }],
      pickupAddressId: address.id,
      deliveryAddressId: address.id,
      pickupDate: tomorrow,
      pickupSlotId: slot.id,
    },
    requestKey
  )
}

// Stands in for the steps of the staff journey (pickup, inspection, bill) when a journey of
// another role needs an order that waits for payment.
export async function billOrder(order: Order, staff: User, price = 65_000) {
  const service = await Service.query().where('type', ServiceType.MAIN).firstOrFail()
  const item = await OrderItem.create({
    orderId: order.id,
    phase: OrderItemPhase.INSPECTED,
    itemKind: ItemKind.SHOE,
    name: 'Nike Air Force 1',
    type: 'Sneakers',
    size: '42',
  })
  const bill = await Bill.create({ orderId: order.id, total: price, createdById: staff.id })
  await BillLine.create({
    billId: bill.id,
    orderItemId: item.id,
    serviceId: service.id,
    serviceName: service.name,
    serviceType: ServiceType.MAIN,
    listedPrice: price,
    chargedPrice: price,
  })
  await moveOrder(order, OrderStatus.AWAITING_PAYMENT, staff)
  return bill
}

export async function moveOrder(order: Order, status: OrderStatus, actor: User) {
  order.status = status
  await order.save()
  await OrderEvent.create({ orderId: order.id, status, actorId: actor.id })
}

export function signedWebhook(body: Record<string, unknown>) {
  const raw = JSON.stringify(body)
  const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex')
  return { raw, signature }
}

// Belibayar sandbox answers for a charge and a status inquiry, so no test reaches the real API.
export function fakeBelibayar(amount: number) {
  let reference = ''
  return (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = String(input)
    if (url.includes('/payment/charge')) {
      reference = JSON.parse(String(init?.body)).reference
      return Response.json({
        success: true,
        data: {
          reference,
          transaction_id: 'QR-JOURNEY-1',
          qr_content: '00020101021226580016ID.CO.QRIS.WWW0118936000000000000000',
          status: 'pending',
          amount,
          // The server's clock is the test clock (D136), so the expiry follows it.
          expired_at: Math.floor(DateTime.now().toSeconds()) + 15 * 60,
        },
      })
    }
    if (url.includes('/payment/status/')) {
      return Response.json({
        success: true,
        data: { reference, status: 'paid', amount, transaction_id: 'QR-JOURNEY-1' },
      })
    }
    return Response.json({ success: true })
  }) as typeof fetch
}

// The real WhatsApp service on its log driver (no FONNTE_TOKEN outside production), recording
// each text so a journey can read the code it "sent".
export class RecordingWhatsAppService extends WhatsAppService {
  texts: string[] = []

  override async sendMessage(phone: string, text: string, kind?: MessageKind) {
    this.texts.push(text)
    return super.sendMessage(phone, text, kind)
  }

  latestCode() {
    return this.texts.at(-1)?.match(/\b(\d{6})\b/)?.[1]
  }
}
