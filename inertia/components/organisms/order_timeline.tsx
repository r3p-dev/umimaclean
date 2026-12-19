import type { Data } from '@generated/data'
import { cn } from 'cn'
import { formatJakartaDateTime } from '~/lib/order_format'
import { OrderStatusLabel } from '~/lib/order_status'

type TimelineEvent = Data.OrderDetail['events'][number]

// On the dark block of the order page, newest first; `events` come oldest first.
export default function OrderTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="divide-y divide-sidebar-border">
      {events.toReversed().map((event, index) => {
        const isLatest = index === 0

        return (
          <li
            key={event.id}
            aria-current={isLatest ? 'step' : undefined}
            className="flex items-start gap-3.5 py-3"
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-1.5 size-2.5 shrink-0 rounded-full',
                isLatest ? 'bg-chart-2' : 'bg-sidebar-border ring-1 ring-chart-2'
              )}
            />
            <div className="flex min-w-0 flex-col">
              <span
                className={cn(
                  'text-base leading-snug font-semibold',
                  isLatest && 'text-sidebar-primary-foreground'
                )}
              >
                {OrderStatusLabel[event.status]}
              </span>
              <span className="text-sm tabular-nums">{formatJakartaDateTime(event.createdAt)}</span>
              {event.note && <p className="text-sm wrap-break-word">Catatan: {event.note}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
