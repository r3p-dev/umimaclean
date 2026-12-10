import logger from '@adonisjs/core/services/logger'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import transmit from '@adonisjs/transmit/services/main'
import type { OrderStatus } from '#enums/order_status_enum'

export type OrderSignalChannel = 'order' | 'staff_queues' | 'admin_orders'

function resolveChannelName(channel: OrderSignalChannel, orderId: number): string {
  switch (channel) {
    case 'order':
      return `orders/${orderId}`
    case 'staff_queues':
      return 'staff/queues'
    case 'admin_orders':
      return 'admin/orders'
  }
}

function broadcastSignal(
  orderId: number,
  channels: ReadonlyArray<OrderSignalChannel>,
  status?: OrderStatus
) {
  const payload: { [key: string]: number | string } = status ? { orderId, status } : { orderId }
  for (const channel of channels) {
    const channelName = resolveChannelName(channel, orderId)
    try {
      transmit.broadcast(channelName, payload)
    } catch (error) {
      logger.error({ err: error, orderId, channel: channelName }, 'Transmit broadcast failed')
    }
  }
}

// ORD-4: broadcasts a minimal signal (no personal data) after commit so open pages reload via Inertia.
export function signalOrderChanged(
  orderId: number,
  options: { status?: OrderStatus; channels: ReadonlyArray<OrderSignalChannel> },
  trx?: TransactionClientContract
): void {
  const { status, channels } = options
  if (channels.length === 0) {
    return
  }
  if (trx) {
    trx.after('commit', () => {
      broadcastSignal(orderId, channels, status)
    })
    return
  }
  broadcastSignal(orderId, channels, status)
}
