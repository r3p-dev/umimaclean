import { BaseTransformer } from '@adonisjs/core/transformers'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentMethodLabel, type PaymentMethod } from '#enums/payment_method_enum'
import { PhotoKindLabel } from '#enums/photo_kind_enum'
import { ServiceType } from '#enums/service_type_enum'
import type Order from '#models/order'

// For orders loaded by `OrderTrackingController.show`: the current bill with its lines, the paid
// payment and the photos that still have a file (PHOTO-3).
export default class OrderDetailTransformer extends BaseTransformer<Order> {
  toObject() {
    const bill = this.resource.bills[0] ?? null
    const payment = this.resource.payments[0] ?? null

    return {
      id: this.resource.id,
      number: this.resource.number(),
      status: this.resource.status,
      source: this.resource.source,
      returnMethod: this.resource.returnMethod,
      pickupDate: this.resource.pickupDate?.toISODate() ?? null,
      pickupStartsAt: this.resource.pickupStartsAt,
      pickupEndsAt: this.resource.pickupEndsAt,
      note: this.resource.note,
      canCancel: this.resource.status === OrderStatus.AWAITING_PICKUP,
      createdAt: this.resource.createdAt.toISO()!,
      addresses: (this.resource.addresses ?? []).map((address) => ({
        id: address.id,
        kind: address.kind,
        label: address.label,
        recipientName: address.recipientName,
        recipientPhone: address.recipientPhone,
        addressText: address.addressText,
        details: address.details,
        street: address.street,
        kelurahan: address.kelurahan,
        kecamatan: address.kecamatan,
        city: address.city,
      })),
      items: (this.resource.items ?? [])
        .filter((item) => item.phase === OrderItemPhase.DECLARED)
        .map((item) => ({
          id: item.id,
          itemKind: item.itemKind,
          brand: item.brand,
          type: item.type ?? '',
          size: item.size ?? '',
        })),
      deliveredToName: this.resource.deliveredToName,
      billTotal: bill?.total ?? null,
      paidMethod: payment ? PaymentMethodLabel[payment.method as PaymentMethod] : null,
      billedItems: bill
        ? this.resource.items
            .filter((item) => item.phase === OrderItemPhase.INSPECTED)
            .map((item) => ({
              id: item.id,
              itemKind: item.itemKind,
              name: item.displayName(),
              size: item.size ?? '',
              lines: bill.lines
                .filter((line) => line.orderItemId === item.id)
                .map((line) => ({
                  id: line.id,
                  serviceName: line.serviceName,
                  isAddon: line.serviceType === ServiceType.ADDON,
                  price: line.chargedPrice,
                })),
            }))
        : [],
      photos: this.resource.photos.map((photo) => ({
        id: photo.id,
        kindLabel: PhotoKindLabel[photo.kind],
        createdAt: photo.createdAt.toISO()!,
      })),
      events: (this.resource.events ?? []).map((event) => ({
        id: event.id,
        status: event.status,
        note: event.note,
        createdAt: event.createdAt.toISO()!,
      })),
    }
  }
}
