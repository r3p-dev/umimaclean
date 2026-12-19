import { cn } from 'cn'
import { OrderStageOf, stageProgressSteps, type OrderStatus } from '~/lib/order_status'

export default function OrderStageProgress({ status }: { status: OrderStatus }) {
  const stage = OrderStageOf[status]
  const steps = stageProgressSteps(status)
  const current = steps.find((step) => step.state === 'current')

  return (
    <div
      role="img"
      aria-label={
        current
          ? `Kemajuan pesanan: tahap ${current.label}`
          : stage === 'selesai'
            ? 'Kemajuan pesanan: selesai'
            : 'Kemajuan pesanan: dibatalkan'
      }
      className="grid grid-cols-5 gap-1"
    >
      {steps.map((step) => (
        <div key={step.key} className="flex flex-col gap-2">
          <span
            className={cn(
              'h-1.5 rounded-full',
              step.state === 'upcoming' ? 'bg-border' : 'bg-primary'
            )}
          />
          <span
            className={cn(
              'text-xs',
              step.state === 'current' ? 'font-bold text-foreground' : 'text-muted-foreground'
            )}
          >
            {step.label}
          </span>
        </div>
      ))}
    </div>
  )
}
