import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { ActivityCategory } from '#enums/activity_category_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { ServiceType } from '#enums/service_type_enum'
import { formatRupiah } from '#helpers/money'
import { billReadyText, whatsappMessageUrl } from '#helpers/order_messages'
import { signalOrderChanged } from '#helpers/order_signals'
import { maskPhone } from '#helpers/phone'
import { fieldError } from '#helpers/validation'
import ActivityLog from '#models/activity_log'
import Bill from '#models/bill'
import BillLine from '#models/bill_line'
import Order from '#models/order'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import Service from '#models/service'
import type User from '#models/user'
import OrderService from '#services/order_service'
import PaymentService from '#services/payment_service'
import ProofPhotoService from '#services/proof_photo_service'
import SettingService from '#services/setting_service'
import WhatsAppService from '#services/whatsapp_service'
import type { SaveInspectionInput } from '#validators/workshop_validator'

export const WORKSHOP_STATUSES = [
  OrderStatus.PICKED_UP,
  OrderStatus.IN_INSPECTION,
  OrderStatus.AWAITING_PAYMENT,
  OrderStatus.IN_CLEANING,
  OrderStatus.READY_FOR_COLLECTION,
] as const

const INSPECTION_EDITABLE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.PICKED_UP,
  OrderStatus.IN_INSPECTION,
  OrderStatus.AWAITING_PAYMENT,
]

const RECEIPT_ALLOWED_STATUSES: readonly OrderStatus[] = [
  OrderStatus.IN_CLEANING,
  OrderStatus.READY_FOR_DELIVERY,
  OrderStatus.READY_FOR_COLLECTION,
  OrderStatus.COMPLETED,
]

type ResolvedLine = {
  service: Service
  chargedPrice: number
  priceRaised: boolean
}

@inject()
export default class WorkshopService {
  constructor(
    protected orderService: OrderService,
    protected whatsapp: WhatsAppService,
    protected proofPhotos: ProofPhotoService,
    protected settings: SettingService,
    protected payments: PaymentService
  ) {}

  // STAFF-8: workshop queue (inspection, payment, washing, collection), oldest first.
  async listWorkshopQueue() {
    const orders = await Order.query()
      .whereIn('status', [...WORKSHOP_STATUSES])
      .preload('user')
      .preload('items', (items) => items.orderBy('id', 'asc'))
      .preload('bills', (bills) => bills.whereNull('replaced_at'))
      .orderBy('created_at', 'asc')
      .orderBy('id', 'asc')

    const periksa: Order[] = []
    const bayar: Order[] = []
    const cuci: Order[] = []
    const ambil: Order[] = []

    for (const order of orders) {
      if (order.status === OrderStatus.PICKED_UP || order.status === OrderStatus.IN_INSPECTION) {
        periksa.push(order)
      } else if (order.status === OrderStatus.AWAITING_PAYMENT) {
        bayar.push(order)
      } else if (order.status === OrderStatus.IN_CLEANING) {
        cuci.push(order)
      } else if (order.status === OrderStatus.READY_FOR_COLLECTION) {
        ambil.push(order)
      }
    }

    return { periksa, bayar, cuci, ambil, total: orders.length }
  }

  // Loads an order for `/staf/proses/:id/periksa` along with active services.
  async getInspectionContext(orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('items', (items) => items.orderBy('id', 'asc'))
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .firstOrFail()

    if (!INSPECTION_EDITABLE_STATUSES.includes(order.status)) {
      throw new Exception(`Pesanan ${order.number()} tidak berada pada tahap pemeriksaan.`, {
        status: 409,
      })
    }

    const services = await Service.query().withScopes((s) => {
      s.active()
      s.ordered()
    })
    const activeBill = order.bills[0] ?? null

    return { order, activeBill, services }
  }

  // STAFF-9: starting inspection moves `picked_up -> in_inspection` (idempotent if already there).
  async startInspection(orderId: number, actor: User) {
    return db.transaction(async (trx) => {
      const order = await Order.query({ client: trx })
        .where('id', orderId)
        .forUpdate()
        .firstOrFail()

      if (
        order.status === OrderStatus.IN_INSPECTION ||
        order.status === OrderStatus.AWAITING_PAYMENT
      ) {
        return order
      }

      return this.orderService.transitionOrder(order, OrderStatus.IN_INSPECTION, { actor }, trx)
    })
  }

  // STAFF-9, SVC-3, MSG-1.3: saves inspected items, creates (or replaces) the active bill,
  // moves `in_inspection -> awaiting_payment` (or keeps `awaiting_payment` on re-inspection),
  // and sends MSG-1.3 for online orders when WHATSAPP_ENABLED=true.
  async saveInspection(orderId: number, payload: SaveInspectionInput, actor: User) {
    const { order, bill, isReinspection } = await db.transaction(async (trx) => {
      const locked = await Order.query({ client: trx })
        .where('id', orderId)
        .preload('user')
        .forUpdate()
        .firstOrFail()

      if (
        locked.status !== OrderStatus.IN_INSPECTION &&
        locked.status !== OrderStatus.AWAITING_PAYMENT
      ) {
        throw new Exception(
          `Pesanan ${locked.number()} harus berstatus Sedang Diperiksa atau Menunggu Pembayaran.`,
          { status: 409 }
        )
      }

      const activeServices = await Service.query({ client: trx }).withScopes((s) => s.active())
      const serviceMap = new Map(activeServices.map((s) => [s.id, s]))

      const resolvedItems = payload.items.map((item, index) => {
        const main = this.#resolveServiceLine(
          serviceMap,
          item.mainServiceId,
          ServiceType.MAIN,
          item.itemKind,
          item.mainChargedPrice,
          `items.${index}.mainChargedPrice`,
          `items.${index}.mainServiceId`
        )

        const seenAddons = new Set<number>()
        const addons: ResolvedLine[] = []
        for (const [addonIdx, addon] of (item.addons ?? []).entries()) {
          if (seenAddons.has(addon.serviceId)) {
            fieldError(
              `items.${index}.addons.${addonIdx}.serviceId`,
              'Layanan tambahan tidak boleh dipilih dua kali pada barang yang sama.',
              'duplicateAddon'
            )
          }
          seenAddons.add(addon.serviceId)
          addons.push(
            this.#resolveServiceLine(
              serviceMap,
              addon.serviceId,
              ServiceType.ADDON,
              item.itemKind,
              addon.chargedPrice,
              `items.${index}.addons.${addonIdx}.chargedPrice`,
              `items.${index}.addons.${addonIdx}.serviceId`
            )
          )
        }

        return { item, main, addons }
      })

      // Keep customer's declared items untouched for comparison; replace only inspected items.
      await OrderItem.query({ client: trx })
        .where('order_id', locked.id)
        .where('phase', OrderItemPhase.INSPECTED)
        .delete()

      const createdItems: OrderItem[] = []
      for (const entry of resolvedItems) {
        const created = await OrderItem.create(
          {
            orderId: locked.id,
            phase: OrderItemPhase.INSPECTED,
            itemKind: entry.item.itemKind,
            brand: null,
            type: null,
            name: entry.item.name,
            size: entry.item.size || null,
            conditionNote: entry.item.conditionNote || null,
            washedAt: null,
          },
          { client: trx }
        )
        createdItems.push(created)
      }

      const previousBill = await Bill.query({ client: trx })
        .where('order_id', locked.id)
        .whereNull('replaced_at')
        .forUpdate()
        .first()

      const isReinspect = locked.status === OrderStatus.AWAITING_PAYMENT
      if (previousBill) {
        await previousBill.useTransaction(trx).merge({ replacedAt: DateTime.now() }).save()
      }

      const raisedDescriptions: string[] = []
      let total = 0
      const linePayloads: Array<{
        orderItemId: number
        serviceId: number
        serviceName: string
        serviceType: string
        listedPrice: number
        chargedPrice: number
      }> = []

      resolvedItems.forEach((entry, idx) => {
        const orderItemId = createdItems[idx].id
        const allLines = [entry.main, ...entry.addons]
        for (const line of allLines) {
          total += line.chargedPrice
          if (line.priceRaised) {
            raisedDescriptions.push(
              `${entry.item.name} (${line.service.name}: ${formatRupiah(line.service.price)} -> ${formatRupiah(line.chargedPrice)})`
            )
          }
          linePayloads.push({
            orderItemId,
            serviceId: line.service.id,
            serviceName: line.service.name,
            serviceType: line.service.type,
            listedPrice: line.service.price,
            chargedPrice: line.chargedPrice,
          })
        }
      })

      const createdBill = await Bill.create(
        {
          orderId: locked.id,
          total,
          createdById: actor.id,
          replacedAt: null,
        },
        { client: trx }
      )

      await BillLine.createMany(
        linePayloads.map((line) => ({ ...line, billId: createdBill.id })),
        { client: trx }
      )

      if (locked.status === OrderStatus.IN_INSPECTION) {
        await this.orderService.transitionOrder(
          locked,
          OrderStatus.AWAITING_PAYMENT,
          { actor },
          trx
        )
      } else {
        await OrderEvent.create(
          {
            orderId: locked.id,
            status: OrderStatus.AWAITING_PAYMENT,
            actorId: actor.id,
            note: 'Pemeriksaan diperbarui — tagihan diganti',
          },
          { client: trx }
        )
        signalOrderChanged(
          locked.id,
          { status: locked.status, channels: ['order', 'staff_queues', 'admin_orders'] },
          trx
        )
      }

      const raisedSummary =
        raisedDescriptions.length > 0 ? ` Kenaikan harga: ${raisedDescriptions.join('; ')}.` : ''
      await ActivityLog.create(
        {
          userId: actor.id,
          orderId: locked.id,
          category: ActivityCategory.ORDER,
          action: isReinspect ? 'workshop.reinspect' : 'workshop.inspect',
          description: `${locked.number()}: ${isReinspect ? 'pemeriksaan ulang' : 'pemeriksaan selesai'}, ${createdItems.length} barang, total ${formatRupiah(total)}.${raisedSummary}`,
          isSensitive: raisedDescriptions.length > 0,
        },
        { client: trx }
      )

      return { order: locked, bill: createdBill, isReinspection: isReinspect }
    })

    // PAY-4: cancel any live QRIS charge after commit when a bill is replaced.
    if (isReinspection) {
      await this.payments.cancelLiveQrisPayments(
        order.id,
        'Tagihan diperbarui setelah pemeriksaan ulang',
        actor
      )
    }

    // MSG-1.3 (online orders only): send after commit (MSG-3, MSG-4, D118).
    let whatsappUrl: string | null = null
    if (order.source === OrderSource.ONLINE && order.user?.phone) {
      const text = billReadyText({ id: order.id, number: order.number() }, bill.total)
      if (this.whatsapp.isEnabled()) {
        try {
          await this.whatsapp.sendMessage(order.user.phone, text, 'bill')
        } catch (error) {
          logger.error(
            { err: error, orderId: order.id, phone: maskPhone(order.user.phone) },
            'Failed to send bill WhatsApp message'
          )
        }
      } else {
        whatsappUrl = whatsappMessageUrl(order.user.phone, text)
      }
    }

    return { order, bill, isReinspection, whatsappUrl }
  }

  // STAFF-10: loads an order in `in_cleaning` for `/staf/proses/:id/cuci`.
  async getWashingContext(orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('items', (items) =>
        items.where('phase', OrderItemPhase.INSPECTED).orderBy('id', 'asc')
      )
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .firstOrFail()

    if (order.status !== OrderStatus.IN_CLEANING) {
      throw new Exception(`Pesanan ${order.number()} tidak berada pada tahap pencucian.`, {
        status: 409,
      })
    }

    return { order, activeBill: order.bills[0] ?? null }
  }

  // STAFF-10: requires a washing proof photo, marks all inspected items washed, and moves
  // `in_cleaning -> ready_for_delivery` or `ready_for_collection` by return method.
  async finishWashing(orderId: number, photoFile: MultipartFile, actor: User) {
    let storedDiskPath: string | null = null

    try {
      return await db.transaction(async (trx) => {
        const locked = await Order.query({ client: trx })
          .where('id', orderId)
          .forUpdate()
          .firstOrFail()

        if (locked.status !== OrderStatus.IN_CLEANING) {
          throw new Exception(`Pesanan ${locked.number()} tidak berada pada tahap pencucian.`, {
            status: 409,
          })
        }

        const photo = await this.proofPhotos.storeUploadedPhoto(
          locked,
          actor,
          PhotoKind.WASHING,
          photoFile,
          trx
        )
        storedDiskPath = photo.diskPath

        await OrderItem.query({ client: trx })
          .where('order_id', locked.id)
          .where('phase', OrderItemPhase.INSPECTED)
          .update({ washed_at: DateTime.now().toSQL() })

        const targetStatus =
          locked.returnMethod === ReturnMethod.STORE
            ? OrderStatus.READY_FOR_COLLECTION
            : OrderStatus.READY_FOR_DELIVERY

        await this.orderService.transitionOrder(locked, targetStatus, { actor }, trx)
        return locked
      })
    } catch (error) {
      if (storedDiskPath) {
        await this.proofPhotos.removeStoredFile(storedDiskPath)
      }
      throw error
    }
  }

  // STAFF-11: hands items over at the shop (`ready_for_collection -> completed`).
  async handOverOrder(orderId: number, actor: User) {
    return db.transaction(async (trx) => {
      const locked = await Order.query({ client: trx })
        .where('id', orderId)
        .forUpdate()
        .firstOrFail()

      return this.orderService.transitionOrder(
        locked,
        OrderStatus.COMPLETED,
        { actor, note: 'Diserahkan kepada pelanggan di toko' },
        trx
      )
    })
  }

  // STAFF-11: loads data for `/staf/cetak/:id/label`.
  async getLabelContext(orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('addresses')
      .preload('items', (items) => items.orderBy('id', 'asc'))
      .preload('bills', (bills) => bills.whereNull('replaced_at'))
      .firstOrFail()

    const store = await this.settings.getStoreSettings()
    return { order, activeBill: order.bills[0] ?? null, store }
  }

  // STAFF-11: loads data for `/staf/cetak/:id/struk` (bills/bill_lines only until M8 adds payments).
  async getReceiptContext(orderId: number) {
    const order = await Order.query()
      .where('id', orderId)
      .preload('user')
      .preload('items', (items) =>
        items.where('phase', OrderItemPhase.INSPECTED).orderBy('id', 'asc')
      )
      .preload('bills', (bills) =>
        bills.whereNull('replaced_at').preload('lines', (lines) => lines.orderBy('id', 'asc'))
      )
      .preload('payments', (payments) =>
        payments.where('status', PaymentStatus.PAID).orderBy('id', 'desc')
      )
      .firstOrFail()

    if (!RECEIPT_ALLOWED_STATUSES.includes(order.status)) {
      throw new Exception(
        `Struk ${order.number()} hanya tersedia setelah pesanan dibayar atau dalam pencucian.`,
        { status: 409 }
      )
    }

    const store = await this.settings.getStoreSettings()
    return {
      order,
      activeBill: order.bills[0] ?? null,
      paidPayment: order.payments[0] ?? null,
      store,
    }
  }

  #resolveServiceLine(
    serviceMap: Map<number, Service>,
    serviceId: number,
    expectedType: ServiceType,
    itemKind: string,
    requestedPrice: number | undefined,
    priceField: string,
    serviceField: string
  ): ResolvedLine {
    const service = serviceMap.get(serviceId)
    if (!service || service.type !== expectedType) {
      fieldError(serviceField, 'Layanan tidak ditemukan atau tidak aktif.', 'invalidService')
    }
    if (!service.itemKinds.includes(itemKind as never)) {
      fieldError(
        serviceField,
        `Layanan ${service.name} tidak berlaku untuk jenis barang ini.`,
        'invalidServiceKind'
      )
    }

    if (service.isStartingFrom) {
      const chargedPrice = requestedPrice ?? service.price
      if (chargedPrice < service.price) {
        fieldError(
          priceField,
          `Harga ${service.name} minimal ${formatRupiah(service.price)}.`,
          'minPrice'
        )
      }
      return {
        service,
        chargedPrice,
        priceRaised: chargedPrice > service.price,
      }
    }

    if (requestedPrice !== undefined && requestedPrice !== service.price) {
      fieldError(
        priceField,
        `Harga ${service.name} bersifat tetap (${formatRupiah(service.price)}).`,
        'fixedPrice'
      )
    }

    return {
      service,
      chargedPrice: service.price,
      priceRaised: false,
    }
  }
}
