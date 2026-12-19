import { cn } from 'cn'
import { OrderStageOf, OrderStatusLabel, STAGE_TONES, type OrderStatus } from '~/lib/order_status'

export default function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6.5 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap',
        STAGE_TONES[OrderStageOf[status]],
        className
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {OrderStatusLabel[status]}
    </span>
  )
}
