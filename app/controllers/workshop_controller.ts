import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { ItemKindLabel } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus, OrderStatusLabel } from '#enums/order_status_enum'
import { ReturnMethod, ReturnMethodLabel } from '#enums/return_method_enum'
import { formatRupiah } from '#helpers/money'
import { billReadyText, whatsappMessageUrl } from '#helpers/order_messages'
import type BillLine from '#models/bill_line'
import type Order from '#models/order'
import WhatsAppService from '#services/whatsapp_service'
import WorkshopService from '#services/workshop_service'
import { saveInspectionValidator } from '#validators/workshop_validator'

function workshopItemSummary(order: Order): string {
  const inspected = order.items.filter((item) => item.phase === OrderItemPhase.INSPECTED)
  const list =
    inspected.length > 0
      ? inspected
      : order.items.filter((item) => item.phase === OrderItemPhase.DECLARED)
  const counts = new Map<string, number>()
  for (const item of list) {
    const label = ItemKindLabel[item.itemKind]
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([label, count]) => `${count} ${label.toLowerCase()}`)
    .join(', ')
}

@inject()
export default class WorkshopController {
  constructor(
    protected workshop: WorkshopService,
    protected whatsapp: WhatsAppService
  ) {}

  async index({ inertia }: HttpContext) {
    const queue = await this.workshop.listWorkshopQueue()
    const whatsappEnabled = this.whatsapp.isEnabled()

    function serializeRow(order: Order) {
      const activeBill = order.bills[0] ?? null
      const phone = order.user?.phone ?? null
      const showBillWhatsapp =
        !whatsappEnabled &&
        order.status === OrderStatus.AWAITING_PAYMENT &&
        order.source === OrderSource.ONLINE &&
        activeBill !== null &&
        phone !== null

      return {
        id: order.id,
        number: order.number(),
        status: order.status,
        statusLabel: OrderStatusLabel[order.status],
        source: order.source,
        returnMethod: order.returnMethod,
        returnMethodLabel:
          ReturnMethodLabel[order.returnMethod as ReturnMethod] ?? order.returnMethod,
        customerName: order.user?.fullName ?? 'Pelanggan',
        itemSummary: workshopItemSummary(order),
        billTotal: activeBill?.total ?? null,
        createdAt: order.createdAt.toISO()!,
        whatsappUrl: showBillWhatsapp
          ? whatsappMessageUrl(
              phone,
              billReadyText({ id: order.id, number: order.number() }, activeBill.total)
            )
          : null,
      }
    }

    return inertia.render('staff/process/queue', {
      periksa: queue.periksa.map(serializeRow),
      bayar: queue.bayar.map(serializeRow),
      cuci: queue.cuci.map(serializeRow),
      ambil: queue.ambil.map(serializeRow),
      total: queue.total,
    })
  }

  async startInspection({ auth, params, response, session }: HttpContext) {
    const order = await this.workshop.startInspection(Number(params.id), auth.user!)
    session.flash('success', `Pemeriksaan ${order.number()} dimulai.`)
    return response.redirect().toRoute('staff.process.inspect', { id: order.id })
  }

  async showInspection({ inertia, params }: HttpContext) {
    const { order, activeBill, services } = await this.workshop.getInspectionContext(
      Number(params.id)
    )

    const declaredItems = order.items
      .filter((item) => item.phase === OrderItemPhase.DECLARED)
      .map((item) => ({
        id: item.id,
        itemKind: item.itemKind,
        brand: item.brand,
        type: item.type,
        size: item.size,
      }))

    const linesByItem = new Map<number, BillLine[]>()
    if (activeBill) {
      for (const line of activeBill.lines) {
        const list = linesByItem.get(line.orderItemId) ?? []
        list.push(line)
        linesByItem.set(line.orderItemId, list)
      }
    }

    const inspectedItems = order.items
      .filter((item) => item.phase === OrderItemPhase.INSPECTED)
      .map((item) => {
        const itemLines = linesByItem.get(item.id) ?? []
        const mainLine = itemLines.find((line) => line.serviceType === 'main') ?? null
        const addonLines = itemLines.filter((line) => line.serviceType === 'addon')
        return {
          id: item.id,
          itemKind: item.itemKind,
          name: item.name ?? item.displayName(),
          size: item.size ?? '',
          conditionNote: item.conditionNote ?? '',
          mainServiceId: mainLine?.serviceId ?? null,
          mainChargedPrice: mainLine?.chargedPrice ?? null,
          addons: addonLines.map((line) => ({
            serviceId: line.serviceId,
            chargedPrice: line.chargedPrice,
          })),
        }
      })

    const whatsappUrl =
      !this.whatsapp.isEnabled() &&
      order.status === OrderStatus.AWAITING_PAYMENT &&
      order.source === OrderSource.ONLINE &&
      activeBill &&
      order.user?.phone
        ? whatsappMessageUrl(
            order.user.phone,
            billReadyText({ id: order.id, number: order.number() }, activeBill.total)
          )
        : null

    return inertia.render('staff/process/inspection', {
      order: {
        id: order.id,
        number: order.number(),
        status: order.status,
        statusLabel: OrderStatusLabel[order.status],
        source: order.source,
        returnMethod: order.returnMethod,
        returnMethodLabel:
          ReturnMethodLabel[order.returnMethod as ReturnMethod] ?? order.returnMethod,
        note: order.note,
        customerName: order.user?.fullName ?? 'Pelanggan',
      },
      declaredItems,
      inspectedItems,
      activeBill: activeBill
        ? {
            id: activeBill.id,
            total: activeBill.total,
            updatedAt: activeBill.updatedAt.toISO()!,
          }
        : null,
      whatsappUrl,
      services: services.map((service) => ({
        id: service.id,
        name: service.name,
        type: service.type,
        itemKinds: service.itemKinds,
        price: service.price,
        isStartingFrom: service.isStartingFrom,
      })),
    })
  }

  async saveInspection({ auth, params, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(saveInspectionValidator)
    const { order, bill, isReinspection } = await this.workshop.saveInspection(
      Number(params.id),
      payload,
      auth.user!
    )

    session.flash(
      'success',
      isReinspection
        ? `Tagihan ${order.number()} diperbarui (${formatRupiah(bill.total)}).`
        : `Pemeriksaan ${order.number()} disimpan (${formatRupiah(bill.total)}).`
    )
    return response.redirect().toRoute('staff.process.inspect', { id: order.id })
  }
}
