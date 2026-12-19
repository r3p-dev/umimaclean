import { BaseTransformer } from '@adonisjs/core/transformers'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import type Order from '#models/order'

// For orders loaded with `Order.forCustomerList`, which preloads the current bill and the
// `completed` event.
export default class OrderSummaryTransformer extends BaseTransformer<Order> {
  toObject() {
    return {
      id: this.resource.id,
      number: this.resource.number(),
      status: this.resource.status,
      source: this.resource.source,
      pickupDate: this.resource.pickupDate?.toISODate() ?? null,
      pickupStartsAt: this.resource.pickupStartsAt,
      pickupEndsAt: this.resource.pickupEndsAt,
      createdAt: this.resource.createdAt.toISO()!,
      completedAt: this.resource.events[0]?.createdAt.toISO() ?? null,
      billTotal: this.resource.bills[0]?.total ?? null,
      items: (this.resource.items ?? [])
        .filter((item) => item.phase === OrderItemPhase.DECLARED)
        .map((item) => ({
          id: item.id,
          itemKind: item.itemKind,
          brand: item.brand,
          type: item.type,
          size: item.size,
        })),
    }
  }
}
