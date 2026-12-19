import app from '@adonisjs/core/services/app'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import { BagSize } from '#enums/bag_size_enum'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethod } from '#enums/payment_method_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { ServiceType } from '#enums/service_type_enum'
import { ZONE } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'
import Bill from '#models/bill'
import BillLine from '#models/bill_line'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import OrderPhoto from '#models/order_photo'
import Payment from '#models/payment'
import PickupSlot from '#models/pickup_slot'
import Service from '#models/service'
import User from '#models/user'

const S = OrderStatus

// One demo order of Rina's in every ORD-2 status, each with the timeline that led there along ORD-3:
// no trips, a bill from `awaiting_payment` on and a paid QRIS payment after it. The rows are written
// directly, as a development fixture, without `OrderService` and its message.
const DEMO_ORDERS = [
  { label: 'Rumah', path: [S.AWAITING_PICKUP] },
  { label: 'Rumah', path: [S.AWAITING_PICKUP, S.COURIER_EN_ROUTE] },
  {
    label: 'Kantor',
    path: [S.AWAITING_PICKUP, S.COURIER_EN_ROUTE, S.PICKED_UP],
  },
  {
    label: 'Rumah',
    path: [S.AWAITING_PICKUP, S.COURIER_EN_ROUTE, S.PICKED_UP, S.IN_INSPECTION],
  },
  {
    label: 'Rumah',
    path: [S.AWAITING_PICKUP, S.COURIER_EN_ROUTE, S.PICKED_UP, S.IN_INSPECTION, S.AWAITING_PAYMENT],
  },
  {
    label: 'Rumah',
    path: [
      S.AWAITING_PICKUP,
      S.COURIER_EN_ROUTE,
      S.PICKED_UP,
      S.IN_INSPECTION,
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
    ],
  },
  {
    label: 'Kantor',
    path: [
      S.AWAITING_PICKUP,
      S.COURIER_EN_ROUTE,
      S.PICKED_UP,
      S.IN_INSPECTION,
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
      S.READY_FOR_DELIVERY,
    ],
  },
  {
    label: 'Rumah',
    path: [
      S.AWAITING_PICKUP,
      S.COURIER_EN_ROUTE,
      S.PICKED_UP,
      S.IN_INSPECTION,
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
      S.READY_FOR_DELIVERY,
      S.IN_DELIVERY,
    ],
  },
  {
    label: 'Rumah',
    path: [
      S.AWAITING_PICKUP,
      S.COURIER_EN_ROUTE,
      S.PICKED_UP,
      S.IN_INSPECTION,
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
      S.READY_FOR_COLLECTION,
    ],
  },
  {
    label: 'Rumah',
    path: [
      S.AWAITING_PICKUP,
      S.COURIER_EN_ROUTE,
      S.PICKED_UP,
      S.IN_INSPECTION,
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
      S.READY_FOR_DELIVERY,
      S.IN_DELIVERY,
      S.COMPLETED,
    ],
  },
  { label: 'Rumah', path: [S.AWAITING_PICKUP, S.CANCELLED] },
]

const DEMO_ITEMS = [
  { itemKind: ItemKind.SHOE, brand: 'Nike', type: 'Air Force 1', size: '42' },
  { itemKind: ItemKind.SHOE, brand: null, type: 'Boots kulit', size: '40.5' },
  { itemKind: ItemKind.BAG, brand: 'Eiger', type: 'Ransel kanvas', size: BagSize.MEDIUM },
]

// Not picked up yet: tomorrow, or today when the courier is already on the way. Picked up: in the
// past, further back the further the order got. Sundays have no slots (SLOT-2) and are skipped.
function pickupDateFor(index: number, status: OrderStatus) {
  const today = DateTime.now().setZone(ZONE).startOf('day')
  const isPending = status === S.AWAITING_PICKUP || status === S.COURIER_EN_ROUTE
  let date = isPending
    ? today.plus({ days: status === S.AWAITING_PICKUP ? 1 : 0 })
    : today.minus({ days: 2 * index })
  while (date.weekday === 7) {
    date = date.plus({ days: isPending ? 1 : -1 })
  }
  return date
}

// The customer places the order the evening before; staff work on it from 09.00 on the pickup day,
// an hour a step. Nothing is dated after now.
function eventTimeFor(pickupDate: DateTime, step: number) {
  const time =
    step === 0
      ? pickupDate.minus({ days: 1 }).set({ hour: 19 })
      : pickupDate.set({ hour: 9 }).plus({ hours: step - 1 })
  return DateTime.min(time, DateTime.now().minus({ minutes: 30 - step }))
}

export default class OrderSeeder extends BaseSeeder {
  override async run() {
    // Tests create the orders they need: these would stay in the test database (seeded outside the
    // tests' transactions) and their pending pickups would hold slots the slot tests change.
    if (app.inTest || (await Order.query().first())) {
      return
    }
    const staff = await User.findByOrFail('phone', normalizePhone('081312345678'))
    const customer = await User.findByOrFail('phone', normalizePhone('082111223344'))
    const mainServices = await Service.query()
      .whereNull('deleted_at')
      .where('is_active', true)
      .where('type', ServiceType.MAIN)
      .orderBy('display_order', 'asc')

    const billedStatuses: readonly OrderStatus[] = [
      S.AWAITING_PAYMENT,
      S.IN_CLEANING,
      S.READY_FOR_DELIVERY,
      S.IN_DELIVERY,
      S.READY_FOR_COLLECTION,
      S.COMPLETED,
    ]
    const washedStatuses: readonly OrderStatus[] = [
      S.READY_FOR_DELIVERY,
      S.IN_DELIVERY,
      S.READY_FOR_COLLECTION,
      S.COMPLETED,
    ]

    for (const [index, demo] of DEMO_ORDERS.entries()) {
      const address = await CustomerAddress.query()
        .where('user_id', customer.id)
        .where('label', demo.label)
        .firstOrFail()
      const status = demo.path.at(-1)!
      const pickupDate = pickupDateFor(index, status)
      const slot = await PickupSlot.query()
        .where('weekday', pickupDate.weekday)
        .orderBy('starts_at')
        .firstOrFail()
      const order = await Order.create({
        userId: customer.id,
        status,
        returnMethod:
          status === S.READY_FOR_COLLECTION ? ReturnMethod.STORE : ReturnMethod.DELIVERY,
        pickupDate,
        pickupSlotId: slot.id,
        pickupStartsAt: slot.startsAt,
        pickupEndsAt: slot.endsAt,
        note: index === 0 ? 'Tolong telepon dulu sebelum datang.' : null,
        requestKey: `seed-${index}`,
        tripStaffId: status === S.COURIER_EN_ROUTE || status === S.IN_DELIVERY ? staff.id : null,
        deliveredToName: status === S.COMPLETED ? address.recipientName : null,
        createdAt: eventTimeFor(pickupDate, 0),
      })
      await OrderAddress.createMany(
        [OrderAddressKind.PICKUP, OrderAddressKind.DELIVERY].map((kind) => ({
          orderId: order.id,
          kind,
          label: address.label,
          recipientName: address.recipientName,
          recipientPhone: address.recipientPhone,
          addressText: address.addressText,
          details: address.details,
          lat: address.lat,
          lng: address.lng,
          street: address.street,
          kelurahan: address.kelurahan,
          kecamatan: address.kecamatan,
          city: address.city,
        }))
      )
      const demoItems = DEMO_ITEMS.slice(0, 1 + (index % 3))
      await OrderItem.createMany(
        demoItems.map((item) => ({
          ...item,
          orderId: order.id,
          phase: OrderItemPhase.DECLARED,
        }))
      )

      if (billedStatuses.includes(status)) {
        const washedAt = washedStatuses.includes(status) ? eventTimeFor(pickupDate, 5) : null
        const inspectedItems = await OrderItem.createMany(
          demoItems.map((item) => ({
            ...item,
            orderId: order.id,
            phase: OrderItemPhase.INSPECTED,
            name: [item.brand, item.type].filter(Boolean).join(' ').trim(),
            washedAt,
          }))
        )
        const linesPayload = inspectedItems
          .map((item) => {
            const service = mainServices.find((s) => s.itemKinds.includes(item.itemKind))
            if (!service) {
              return null
            }
            return {
              orderItemId: item.id,
              serviceId: service.id,
              serviceName: service.name,
              serviceType: service.type,
              listedPrice: service.price,
              chargedPrice: service.price,
            }
          })
          .filter((line): line is NonNullable<typeof line> => line !== null)
        const total = linesPayload.reduce((sum, line) => sum + line.chargedPrice, 0)
        const bill = await Bill.create({
          orderId: order.id,
          total,
          createdById: staff.id,
          replacedAt: null,
        })
        await BillLine.createMany(linesPayload.map((line) => ({ ...line, billId: bill.id })))
        // The payment is what moves an order to `in_cleaning` (PAY-2).
        const paidStep = demo.path.findIndex((step) => step === S.IN_CLEANING)
        if (paidStep !== -1) {
          await Payment.create({
            orderId: order.id,
            billId: bill.id,
            method: PaymentMethod.QRIS,
            channel: 'QRIS',
            status: PaymentStatus.PAID,
            amount: total,
            settledAmount: total,
            reference: `BYR-SEED-DEMO-${index}`,
            paidAt: eventTimeFor(pickupDate, paidStep),
          })
        }
      }

      await OrderEvent.createMany(
        demo.path.map((eventStatus, step) => ({
          orderId: order.id,
          status: eventStatus,
          // The customer places and cancels; staff move the order on.
          actorId: step === 0 || eventStatus === S.CANCELLED ? customer.id : staff.id,
          note: eventStatus === S.CANCELLED ? 'Jadwal saya berubah.' : null,
          createdAt: eventTimeFor(pickupDate, step),
        }))
      )
    }

    const walkInCustomer = await User.findBy('phone', normalizePhone('081234567890'))
    if (walkInCustomer) {
      const existingWalkIn = await Order.query()
        .where('user_id', walkInCustomer.id)
        .where('request_key', 'seed-walk-in-1')
        .first()
      if (!existingWalkIn) {
        const walkInOrder = await Order.create({
          userId: walkInCustomer.id,
          status: S.IN_INSPECTION,
          source: OrderSource.WALK_IN,
          returnMethod: ReturnMethod.STORE,
          pickupDate: null,
          pickupSlotId: null,
          pickupStartsAt: null,
          pickupEndsAt: null,
          note: 'Order walk-in contoh (belum daftar).',
          requestKey: 'seed-walk-in-1',
        })
        await OrderItem.create({
          orderId: walkInOrder.id,
          phase: OrderItemPhase.DECLARED,
          itemKind: ItemKind.SHOE,
          type: 'Sepatu',
        })
        await OrderEvent.create({
          orderId: walkInOrder.id,
          status: S.IN_INSPECTION,
          actorId: staff.id,
          note: null,
        })
      }

      const existingWalkInPay = await Order.query()
        .where('user_id', walkInCustomer.id)
        .where('request_key', 'seed-walk-in-2')
        .first()
      if (!existingWalkInPay) {
        const walkInPayOrder = await Order.create({
          userId: walkInCustomer.id,
          status: S.AWAITING_PAYMENT,
          source: OrderSource.WALK_IN,
          returnMethod: ReturnMethod.STORE,
          pickupDate: null,
          pickupSlotId: null,
          pickupStartsAt: null,
          pickupEndsAt: null,
          note: 'Order walk-in siap bayar.',
          requestKey: 'seed-walk-in-2',
        })
        await OrderItem.create({
          orderId: walkInPayOrder.id,
          phase: OrderItemPhase.DECLARED,
          itemKind: ItemKind.SHOE,
          type: 'Sepatu',
        })
        const inspected = await OrderItem.create({
          orderId: walkInPayOrder.id,
          phase: OrderItemPhase.INSPECTED,
          itemKind: ItemKind.SHOE,
          brand: 'Vans',
          type: 'Old Skool',
          name: 'Vans Old Skool',
          size: '41',
        })
        const service = mainServices.find((s) => s.itemKinds.includes(ItemKind.SHOE))
        if (service) {
          const bill = await Bill.create({
            orderId: walkInPayOrder.id,
            total: service.price,
            createdById: staff.id,
            replacedAt: null,
          })
          await BillLine.create({
            billId: bill.id,
            orderItemId: inspected.id,
            serviceId: service.id,
            serviceName: service.name,
            serviceType: service.type,
            listedPrice: service.price,
            chargedPrice: service.price,
          })
        }
        await OrderEvent.createMany([
          {
            orderId: walkInPayOrder.id,
            status: S.IN_INSPECTION,
            actorId: staff.id,
            note: null,
          },
          {
            orderId: walkInPayOrder.id,
            status: S.AWAITING_PAYMENT,
            actorId: staff.id,
            note: null,
          },
        ])
      }

      // M10a: seed QRIS orders covering every reconciliation flag on /admin/rekonsiliasi.
      const reconFixtures: Array<{
        requestKey: string
        orderStatus: OrderStatus
        paymentStatus: PaymentStatus
        settledAmount?: number
        expiresAt?: DateTime
        paidAt?: DateTime
        note: string
      }> = [
        {
          requestKey: 'seed-recon-refund-due',
          orderStatus: S.CANCELLED,
          paymentStatus: PaymentStatus.REFUND_DUE,
          settledAmount: 60_000,
          paidAt: DateTime.now().minus({ days: 2 }),
          note: 'Pesanan dibatalkan setelah pembayaran QRIS masuk.',
        },
        {
          requestKey: 'seed-recon-mismatch',
          orderStatus: S.AWAITING_PAYMENT,
          paymentStatus: PaymentStatus.AMOUNT_MISMATCH,
          settledAmount: 55_000,
          paidAt: DateTime.now().minus({ days: 1 }),
          note: 'Nominal Belibayar (55000) berbeda dengan tagihan (60000).',
        },
        {
          requestKey: 'seed-recon-cancel-failed',
          orderStatus: S.CANCELLED,
          paymentStatus: PaymentStatus.CANCEL_FAILED,
          note: 'Pembatalan QRIS gagal saat pesanan dibatalkan.',
        },
        {
          requestKey: 'seed-recon-paid-waiting',
          orderStatus: S.AWAITING_PAYMENT,
          paymentStatus: PaymentStatus.PAID,
          settledAmount: 60_000,
          paidAt: DateTime.now().minus({ hours: 3 }),
          note: 'Pembayaran lunas namun pesanan masih menunggu.',
        },
        {
          requestKey: 'seed-recon-expired-pending',
          orderStatus: S.AWAITING_PAYMENT,
          paymentStatus: PaymentStatus.PENDING,
          expiresAt: DateTime.now().minus({ hours: 2 }),
          note: 'QRIS melewati batas kedaluwarsa.',
        },
      ]

      const firstShoeService = mainServices.find((s) => s.itemKinds.includes(ItemKind.SHOE))
      if (firstShoeService) {
        for (const fixture of reconFixtures) {
          const existing = await Order.findBy('requestKey', fixture.requestKey)
          if (existing) {
            continue
          }
          const reconOrder = await Order.create({
            userId: customer.id,
            source: OrderSource.ONLINE,
            status: fixture.orderStatus,
            returnMethod: ReturnMethod.DELIVERY,
            note: 'Sampel rekonsiliasi QRIS.',
            requestKey: fixture.requestKey,
          })
          const reconItem = await OrderItem.create({
            orderId: reconOrder.id,
            phase: OrderItemPhase.INSPECTED,
            itemKind: ItemKind.SHOE,
            brand: 'Adidas',
            type: 'Samba',
            name: 'Adidas Samba',
            size: '42',
          })
          const reconBill = await Bill.create({
            orderId: reconOrder.id,
            total: 60_000,
            createdById: staff.id,
            replacedAt: null,
          })
          await BillLine.create({
            billId: reconBill.id,
            orderItemId: reconItem.id,
            serviceId: firstShoeService.id,
            serviceName: firstShoeService.name,
            serviceType: firstShoeService.type,
            listedPrice: firstShoeService.price,
            chargedPrice: 60_000,
          })
          await OrderEvent.create({
            orderId: reconOrder.id,
            status: fixture.orderStatus,
            actorId: staff.id,
            note: fixture.note,
          })
          await Payment.create({
            orderId: reconOrder.id,
            billId: reconBill.id,
            method: PaymentMethod.QRIS,
            channel: 'QRIS',
            status: fixture.paymentStatus,
            amount: 60_000,
            settledAmount: fixture.settledAmount ?? null,
            reference: `BYR-${fixture.requestKey.toUpperCase()}`,
            expiresAt: fixture.expiresAt ?? null,
            paidAt: fixture.paidAt ?? null,
            note: fixture.note,
          })
        }
      }

      // PHOTO-3: one seeded photo older than 90 days so `node ace photos:prune` and its placeholder can be seen.
      const completedOrder = await Order.query()
        .where('status', S.COMPLETED)
        .orderBy('id', 'asc')
        .first()
      if (completedOrder) {
        const existingPhoto = await OrderPhoto.query().where('order_id', completedOrder.id).first()
        if (!existingPhoto) {
          await OrderPhoto.create({
            orderId: completedOrder.id,
            uploadedById: staff.id,
            kind: PhotoKind.PICKUP,
            diskPath: `orders/${completedOrder.id}/seed-old-pickup.jpg`,
            mimeType: 'image/jpeg',
            sizeBytes: 1024,
            createdAt: DateTime.now().minus({ days: 95 }),
          })
        }
      }
    }
  }
}
