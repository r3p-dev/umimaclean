import { IconRefresh, IconWifiOff } from '@tabler/icons-react'
import { Button } from '~/components/ui/button'

export type LiveConnectionNoticeProps = {
  isDisconnected: boolean
  hasPendingUpdate?: boolean
  onApplyUpdate?: () => void
  className?: string
}

// ORD-4: non-blocking notice when SSE drops or when an update arrives while a form has unsaved input.
export default function LiveConnectionNotice({
  isDisconnected,
  hasPendingUpdate = false,
  onApplyUpdate,
  className = '',
}: LiveConnectionNoticeProps) {
  if (!isDisconnected && !hasPendingUpdate) {
    return null
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {isDisconnected && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
        >
          <IconWifiOff aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span>Pembaruan langsung terputus, mencoba lagi…</span>
        </div>
      )}
      {hasPendingUpdate && onApplyUpdate && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground"
        >
          <span>Ada pembaruan</span>
          <Button type="button" variant="outline" size="sm" onClick={onApplyUpdate}>
            <IconRefresh aria-hidden="true" />
            Muat ulang
          </Button>
        </div>
      )}
    </div>
  )
}
