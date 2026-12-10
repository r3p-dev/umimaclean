import { inject } from '@adonisjs/core'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { Exception } from '@adonisjs/core/exceptions'
import logger from '@adonisjs/core/services/logger'
import limiter from '@adonisjs/limiter/services/main'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus, OrderStatusLabel } from '#enums/order_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { orderReceivedText } from '#helpers/order_messages'
import { normalizePhone } from '#helpers/phone'
import { fieldError } from '#helpers/validation'
import ActivityLog from '#models/activity_log'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import AccountService from '#services/account_service'
import AddressService from '#services/address_service'
import AreaService from '#services/area_service'
import PickupSlotService from '#services/pickup_slot_service'
import ProofPhotoService from '#services/proof_photo_service'
import WhatsAppService from '#services/whatsapp_service'
import type { OrderDraft } from '#validators/order_validator'

export const SLOT_FULL_MESSAGE = 'Slot ini sudah penuh. Pilih slot lain.'
const SLOT_UNAVAILABLE_MESSAGE = 'Slot ini tidak tersedia. Pilih slot lain.'
const DATE_UNAVAILABLE_MESSAGE = 'Tanggal ini tidak bisa dipilih. Pilih tanggal lain.'
const UNLOCK_FAILED_MESSAGE = '4 digit terakhir nomor tidak cocok.'

const UNLOCK_MAX_IP_FAILURES = 5
const UNLOCK_MAX_ORDER_15M_FAILURES = 5
const UNLOCK_MAX_ORDER_24H_FAILURES = 20

function unlockWaitMessage(seconds: number) {
  return `Coba lagi dalam ${Math.max(1, Math.ceil(seconds / 60))} menit.`
}

type Transition = { actor: User | null; note?: string }

export interface WalkInDeliveryAddressInput {
  addressText: string
  details?: string | null
  lat: number
  lng: number
  street?: string | null
  kelurahan?: string | null
}

export interface WalkInOrderInput {
  phone: string
  name?: string | null
  shoeCount: number
  bagCount: number
  helmetCount: number
  returnMethod: ReturnMethod
  deliveryAddressId?: number | null
  deliveryAddress?: WalkInDeliveryAddressInput | null
  note?: string | null
  photos: MultipartFile[]
  requestKey: string
}

// Orders (ORD-1…ORD-3, CUST-4, CUST-6, STAFF-12, STAFF-13). `transitionOrder` is the only writer
// of an order's status after it is placed (docs/ARCHITECTURE.md §5).
@inject()
export default class OrderService {
  constructor(
    protected accountService: AccountService,
    protected addressService: AddressService,
    protected areaService: AreaService,
    protected pickupSlotService: PickupSlotService,
    protected proofPhotos: ProofPhotoService,
    protected whatsapp: WhatsAppService
  ) {}

  // ORD-3, ORD-4: locks the order, refuses a change the table does not allow (409), writes the
  // status and appends the timeline event; a change by staff or the owner also goes to the
  // activity log. Called inside the transaction of the flow that makes the change.
  async transitionOrder(
    order: Order,
    status: OrderStatus,
    { actor, note }: Transition,
    transaction: TransactionClientContract
  ) {
    const locked = await Order.query({ client: transaction })
      .where('id', order.id)
      .forUpdate()
      .firstOrFail()
    if (!locked.canTransitionTo(status)) {
      throw new Exception(
        `Pesanan ${locked.number()} tidak bisa diubah dari "${OrderStatusLabel[locked.status]}" ke "${OrderStatusLabel[status]}".`,
        { status: 409 }
      )
    }
    const updates: Partial<Order> = { status }
    if (status === OrderStatus.CANCELLED) {
      updates.tripStaffId = null
      updates.tripArrivedAt = null
    }
    await locked.useTransaction(transaction).merge(updates).save()
    await OrderEvent.create(
      { orderId: locked.id, status, actorId: actor?.id ?? null, note: note ?? null },
      { client: transaction }
    )
    if (actor?.canAccessStaff()) {
      await ActivityLog.create(
        {
          userId: actor.id,
          orderId: locked.id,
          category: ActivityCategory.ORDER,
          action: 'orders.status',
          description: `${locked.number()}: ${OrderStatusLabel[status]}`,
          isSensitive: false,
        },
        { client: transaction }
      )
    }
    order.status = status
    return locked
  }

  // CUST-5: checks a draft before saving it to the session; `placeOnlineOrder` re-checks under a
  // lock when the customer confirms.
  async validateDraft(user: User, draft: OrderDraft, now: DateTime = DateTime.now()) {
    const pickupAddress = await this.addressService.findAddressOf(user, draft.pickupAddressId)
    const deliveryAddress = await this.addressService.findAddressOf(user, draft.deliveryAddressId)
    await this.#refuseOutsideArea(pickupAddress, 'pickupAddressId', 'penjemputan')
    await this.#refuseOutsideArea(deliveryAddress, 'deliveryAddressId', 'pengantaran')

    const date = draft.pickupDate.toISODate()!
    const dates = await this.pickupSlotService.listPickupDates(now)
    if (!dates.includes(date)) {
      fieldError('pickupDate', DATE_UNAVAILABLE_MESSAGE, 'dateUnavailable')
    }

    const slots = await this.pickupSlotService.listSlotsForDate(date)
    const chosen = slots.find((entry) => entry.slot.id === draft.pickupSlotId)
    if (!chosen || !chosen.slot.isActive) {
      fieldError('pickupSlotId', SLOT_UNAVAILABLE_MESSAGE, 'slotUnavailable')
    }
    if (!chosen.isAvailable) {
      fieldError('pickupSlotId', SLOT_FULL_MESSAGE, 'slotFull')
    }
  }

  // CUST-5: declared items from an order owned by the customer, for "Pesan lagi" (`/pesan?ulang=:id`).
  async listRepeatItems(user: User, orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .where('user_id', user.id)
      .preload('items')
      .firstOrFail()
    return order.items
      .filter(
        (item) =>
          item.phase === OrderItemPhase.DECLARED &&
          (item.itemKind === ItemKind.SHOE || item.itemKind === ItemKind.BAG)
      )
      .map((item) => ({
        itemKind: item.itemKind,
        brand: item.brand ?? '',
        type: item.type ?? '',
        size: item.size ?? '',
      }))
  }

  // CUST-6: places an online order from a checked draft. Re-checks both addresses against the
  // active areas (AREA-4), the date (SLOT-1) and, with the slot row locked, its capacity (SLOT-3),
  // then creates the order at `awaiting_pickup` with copies of the addresses (CUST-4), the declared
  // items and the first timeline event. A second submit with the same `requestKey` returns the
  // first order. The "order received" message goes after the commit (MSG-1.1).
  async placeOnlineOrder(
    user: User,
    draft: OrderDraft,
    requestKey: string,
    now: DateTime = DateTime.now()
  ) {
    const repeated = await Order.findBy({ userId: user.id, requestKey })
    if (repeated) {
      return repeated
    }

    const pickupAddress = await this.addressService.findAddressOf(user, draft.pickupAddressId)
    const deliveryAddress = await this.addressService.findAddressOf(user, draft.deliveryAddressId)
    await this.#refuseOutsideArea(pickupAddress, 'pickupAddressId', 'penjemputan')
    await this.#refuseOutsideArea(deliveryAddress, 'deliveryAddressId', 'pengantaran')

    const date = draft.pickupDate.toISODate()!
    const dates = await this.pickupSlotService.listPickupDates(now)
    if (!dates.includes(date)) {
      fieldError('pickupDate', DATE_UNAVAILABLE_MESSAGE, 'dateUnavailable')
    }

    const placed = await db.transaction(async (transaction) => {
      // Two customers taking the last place wait for each other here (SLOT-3), and so do two
      // submits of the same form.
      const slot = await PickupSlot.query({ client: transaction })
        .where('id', draft.pickupSlotId)
        .forUpdate()
        .first()
      const sameSubmit = await Order.query({ client: transaction })
        .where('user_id', user.id)
        .where('request_key', requestKey)
        .first()
      if (sameSubmit) {
        return { order: sameSubmit, isNew: false }
      }
      if (
        !slot ||
        !slot.isActive ||
        slot.weekday !== DateTime.fromISO(date, { zone: ZONE }).weekday
      ) {
        fieldError('pickupSlotId', SLOT_UNAVAILABLE_MESSAGE, 'slotUnavailable')
      }
      const taken = await this.pickupSlotService.countTakenPlaces(slot.id, date, transaction)
      if (taken >= slot.capacity) {
        fieldError('pickupSlotId', SLOT_FULL_MESSAGE, 'slotFull')
      }

      const order = await Order.create(
        {
          userId: user.id,
          status: OrderStatus.AWAITING_PICKUP,
          pickupDate: DateTime.fromISO(date),
          pickupSlotId: slot.id,
          pickupStartsAt: slot.startsAt,
          pickupEndsAt: slot.endsAt,
          note: draft.note ?? null,
          requestKey,
        },
        { client: transaction }
      )
      await OrderAddress.createMany(
        [
          this.#copyAddress(order, pickupAddress, OrderAddressKind.PICKUP),
          this.#copyAddress(order, deliveryAddress, OrderAddressKind.DELIVERY),
        ],
        { client: transaction }
      )
      await OrderItem.createMany(
        draft.items.map((item) => ({
          orderId: order.id,
          itemKind: item.itemKind,
          brand: item.brand ?? null,
          type: item.type,
          size: item.size,
        })),
        { client: transaction }
      )
      // The first status is written with the order; every change after it goes through
      // `transitionOrder`.
      await OrderEvent.create(
        { orderId: order.id, status: OrderStatus.AWAITING_PICKUP, actorId: user.id },
        { client: transaction }
      )
      return { order, isNew: true }
    })

    if (placed.isNew) {
      await this.#sendOrderReceived(user, placed.order)
    }
    return placed.order
  }

  // CUST-8: customer cancels while `awaiting_pickup`, with a 3–200 char reason; sends no message.
  async cancelOrderByCustomer(user: User, orderId: number, reason: string) {
    return db.transaction(async (transaction) => {
      const locked = await Order.query({ client: transaction })
        .where('id', orderId)
        .forUpdate()
        .firstOrFail()
      if (locked.userId !== user.id) {
        throw new Exception('Akses ditolak.', { status: 403 })
      }
      if (locked.status !== OrderStatus.AWAITING_PICKUP) {
        throw new Exception('Pesanan hanya bisa dibatalkan sebelum kurir berangkat.', {
          status: 409,
        })
      }
      return this.transitionOrder(
        locked,
        OrderStatus.CANCELLED,
        { actor: user, note: reason },
        transaction
      )
    })
  }

  // GUEST-4, GUEST-5: verifies the 4 last digits of the order's phone number.
  // Limits: 5 wrong tries per 15 minutes per IP and per order, 20 per order per 24 hours.
  // Refusals never reveal whether an order exists.
  async verifyUnlockDigits(orderId: number, digits: string, ip: string) {
    const ipLimiter = limiter.use({ requests: UNLOCK_MAX_IP_FAILURES, duration: '15 mins' })
    const order15mLimiter = limiter.use({
      requests: UNLOCK_MAX_ORDER_15M_FAILURES,
      duration: '15 mins',
    })
    const order24hLimiter = limiter.use({
      requests: UNLOCK_MAX_ORDER_24H_FAILURES,
      duration: '24 hours',
    })

    const ipKey = `unlock_ip_${ip}`
    const order15mKey = `unlock_order_15m_${orderId}`
    const order24hKey = `unlock_order_24h_${orderId}`

    const ipState = await ipLimiter.get(ipKey)
    if (ipState && ipState.remaining <= 0) {
      fieldError(
        'digits',
        `Terlalu banyak percobaan. ${unlockWaitMessage(ipState.availableIn)}`,
        'throttle'
      )
    }
    const order15mState = await order15mLimiter.get(order15mKey)
    if (order15mState && order15mState.remaining <= 0) {
      fieldError(
        'digits',
        `Terlalu banyak percobaan. ${unlockWaitMessage(order15mState.availableIn)}`,
        'throttle'
      )
    }
    const order24hState = await order24hLimiter.get(order24hKey)
    if (order24hState && order24hState.remaining <= 0) {
      fieldError(
        'digits',
        `Terlalu banyak percobaan. ${unlockWaitMessage(order24hState.availableIn)}`,
        'throttle'
      )
    }

    const order = await Order.query().where('id', orderId).preload('user').first()
    const phone = order?.customerPhone()
    if (!order || !phone || phone.slice(-4) !== digits) {
      await ipLimiter.increment(ipKey)
      await order15mLimiter.increment(order15mKey)
      await order24hLimiter.increment(order24hKey)
      fieldError('digits', UNLOCK_FAILED_MESSAGE, 'invalidDigits')
    }

    return order
  }

  // STAFF-12, GUEST-7: lookup existing customer by phone for walk-in auto-fill.
  async lookupWalkInCustomerByPhone(rawPhone: string) {
    const phone = normalizePhone(rawPhone)
    if (!phone) {
      return { found: false as const, phone: '' }
    }

    const user = await User.query().where('phone', phone).where('role', Role.CUSTOMER).first()

    if (!user) {
      return { found: false as const, phone }
    }

    const addresses = await CustomerAddress.query()
      .where('user_id', user.id)
      .orderBy('is_primary', 'desc')
      .orderBy('id', 'desc')
    const primary = addresses.find((a) => a.isPrimary) ?? addresses[0] ?? null
    return {
      found: true as const,
      userId: user.id,
      name: user.fullName,
      phone: user.phone,
      primaryAddress: primary
        ? {
            id: primary.id,
            label: primary.label,
            recipientName: primary.recipientName,
            recipientPhone: primary.recipientPhone,
            addressText: primary.addressText,
            details: primary.details,
            lat: primary.lat,
            lng: primary.lng,
            street: primary.street,
            kelurahan: primary.kelurahan,
            kecamatan: primary.kecamatan,
            city: primary.city,
          }
        : null,
    }
  }

  // STAFF-12, STAFF-13, GUEST-7: create a walk-in order at `in_inspection` with 1–3 intake photos.
  // Sends no WhatsApp message (MSG-1.1 walk-in goes only after counter payment).
  async placeWalkInOrder(
    actor: User,
    input: WalkInOrderInput
  ): Promise<{ order: Order; created: boolean }> {
    const totalItems = input.shoeCount + input.bagCount + input.helmetCount
    if (totalItems < 1 || totalItems > 60) {
      fieldError('shoeCount', 'Total barang walk-in harus antara 1 sampai 60.', 'items.range')
    }
    if (input.photos.length < 1 || input.photos.length > 3) {
      fieldError('photos', 'Ambil 1 sampai 3 foto penerimaan barang.', 'photos.range')
    }

    const phone = normalizePhone(input.phone)
    const existingCustomer = await User.query().where('phone', phone).first()
    if (existingCustomer && existingCustomer.role !== Role.CUSTOMER) {
      fieldError('phone', 'Nomor ini dipakai akun staf atau pemilik.', 'role')
    }

    const trimmedName = input.name?.trim() ?? ''
    if (!existingCustomer && !trimmedName) {
      fieldError('name', 'Nama pelanggan wajib diisi.', 'name.required')
    }

    let savedDeliveryAddress: CustomerAddress | null = null
    let typedDeliveryAddress: {
      addressText: string
      details: string | null
      lat: number
      lng: number
      street: string | null
      kelurahan: string | null
      kecamatan: string
      city: string
    } | null = null

    if (input.returnMethod === ReturnMethod.DELIVERY) {
      if (input.deliveryAddressId) {
        if (!existingCustomer) {
          fieldError('deliveryAddressId', 'Alamat tersimpan hanya untuk akun terdaftar.', 'address')
        }
        savedDeliveryAddress = await this.addressService.findAddressOf(
          existingCustomer!,
          input.deliveryAddressId
        )
        await this.#refuseOutsideArea(savedDeliveryAddress, 'deliveryAddressId', 'antar')
      } else if (input.deliveryAddress) {
        const coverage = await this.areaService.checkCoverage(
          input.deliveryAddress.lat,
          input.deliveryAddress.lng
        )
        if (!coverage.isCovered || !coverage.district) {
          fieldError(
            'deliveryAddress',
            'Titik alamat antar di luar area layanan. Geser pin ke dalam area layanan.',
            'area.outside'
          )
        }
        typedDeliveryAddress = {
          addressText: input.deliveryAddress.addressText.trim(),
          details: input.deliveryAddress.details?.trim() || null,
          lat: input.deliveryAddress.lat,
          lng: input.deliveryAddress.lng,
          street: input.deliveryAddress.street?.trim() || null,
          kelurahan: input.deliveryAddress.kelurahan?.trim() || null,
          kecamatan: coverage.district!.name,
          city: coverage.district!.city,
        }
      } else {
        fieldError('deliveryAddress', 'Alamat antar wajib diisi.', 'address.required')
      }
    }

    const storedPaths: string[] = []
    try {
      return await db.transaction(async (trx) => {
        const customer = await this.accountService.getOrCreateWalkInCustomer(
          { name: trimmedName, phone },
          trx
        )

        const existing = await Order.query({ client: trx })
          .where('user_id', customer.id)
          .where('request_key', input.requestKey)
          .first()
        if (existing) {
          return { order: existing, created: false }
        }

        const order = await Order.create(
          {
            userId: customer.id,
            status: OrderStatus.IN_INSPECTION,
            source: OrderSource.WALK_IN,
            returnMethod: input.returnMethod,
            pickupDate: null,
            pickupSlotId: null,
            pickupStartsAt: null,
            pickupEndsAt: null,
            note: input.note?.trim() || null,
            requestKey: input.requestKey,
          },
          { client: trx }
        )

        if (input.returnMethod === ReturnMethod.DELIVERY) {
          if (savedDeliveryAddress) {
            await OrderAddress.create(
              this.#copyAddress(order, savedDeliveryAddress, OrderAddressKind.DELIVERY),
              { client: trx }
            )
          } else if (typedDeliveryAddress) {
            await OrderAddress.create(
              {
                orderId: order.id,
                kind: OrderAddressKind.DELIVERY,
                label: 'Alamat antar',
                recipientName: customer.fullName,
                recipientPhone: customer.phone,
                addressText: typedDeliveryAddress.addressText,
                details: typedDeliveryAddress.details,
                lat: typedDeliveryAddress.lat,
                lng: typedDeliveryAddress.lng,
                street: typedDeliveryAddress.street,
                kelurahan: typedDeliveryAddress.kelurahan,
                kecamatan: typedDeliveryAddress.kecamatan,
                city: typedDeliveryAddress.city,
              },
              { client: trx }
            )
          }
        }

        const itemRows: Array<{
          orderId: number
          phase: OrderItemPhase
          itemKind: ItemKind
          type: string
        }> = []
        const counts: Array<[ItemKind, number, string]> = [
          [ItemKind.SHOE, input.shoeCount, 'Sepatu'],
          [ItemKind.BAG, input.bagCount, 'Tas'],
          [ItemKind.HELMET, input.helmetCount, 'Helm'],
        ]
        for (const [kind, count, defaultType] of counts) {
          for (let i = 0; i < count; i += 1) {
            itemRows.push({
              orderId: order.id,
              phase: OrderItemPhase.DECLARED,
              itemKind: kind,
              type: defaultType,
            })
          }
        }
        await OrderItem.createMany(itemRows, { client: trx })

        for (const file of input.photos) {
          const photo = await this.proofPhotos.storeUploadedPhoto(
            order,
            actor,
            PhotoKind.INTAKE,
            file,
            trx
          )
          storedPaths.push(photo.diskPath)
        }

        await OrderEvent.create(
          {
            orderId: order.id,
            status: OrderStatus.IN_INSPECTION,
            actorId: actor.id,
            note: 'Pesanan walk-in diterima di toko',
          },
          { client: trx }
        )

        await ActivityLog.create(
          {
            userId: actor.id,
            orderId: order.id,
            category: ActivityCategory.ORDER,
            action: 'orders.walk_in',
            description: `${order.number()}: pesanan walk-in diterima`,
            isSensitive: false,
          },
          { client: trx }
        )

        return { order, created: true }
      })
    } catch (error) {
      for (const diskPath of storedPaths) {
        await this.proofPhotos.removeStoredFile(diskPath)
      }
      throw error
    }
  }

  async #refuseOutsideArea(address: CustomerAddress, field: string, use: string) {
    const coverage = await this.areaService.checkCoverage(address.lat, address.lng)
    if (!coverage.isCovered) {
      fieldError(
        field,
        `Alamat ${use} "${address.label}" di luar area layanan. Ubah titiknya di Alamat atau pilih alamat lain.`,
        'area.outside'
      )
    }
  }

  #copyAddress(order: Order, address: CustomerAddress, kind: OrderAddressKind) {
    return {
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
    }
  }

  // MSG-1.1. A failed or crashing send is logged and never fails the order (MSG-3).
  async #sendOrderReceived(user: User, order: Order) {
    try {
      await this.whatsapp.sendMessage(
        user.phone,
        orderReceivedText(user.fullName, {
          id: order.id,
          number: order.number(),
          pickupDate: order.pickupDate!,
          pickupStartsAt: order.pickupStartsAt!,
          pickupEndsAt: order.pickupEndsAt!,
        }),
        'order_received'
      )
    } catch (error) {
      logger.error({ err: error, orderId: order.id }, 'Order received message failed')
    }
  }
}
