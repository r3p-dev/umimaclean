import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { IconHistory, IconLock } from '@tabler/icons-react'
import type { OrderSource } from '#enums/order_source_enum'
import type { OrderStatus } from '#enums/order_status_enum'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import StaffTopBar from '~/components/organisms/staff_top_bar'
import StaffLayout from '~/components/templates/staff_layout'
import { Badge } from '~/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'

export type StaffHistoryEntry = {
  id: number
  orderId: number
  orderNumber: string
  orderSource: OrderSource
  orderSourceLabel: string
  status: OrderStatus
  statusLabel: string
  note: string | null
  createdAtIso: string
  dayKey: string
  dayLabel: string
  timeLabel: string
}

function groupByDay(entries: StaffHistoryEntry[]) {
  const groups: { dayKey: string; dayLabel: string; items: StaffHistoryEntry[] }[] = []
  for (const entry of entries) {
    const existing = groups.find((group) => group.dayKey === entry.dayKey)
    if (existing) {
      existing.items.push(entry)
    } else {
      groups.push({ dayKey: entry.dayKey, dayLabel: entry.dayLabel, items: [entry] })
    }
  }
  return groups
}

export default function StaffHistory({ entries }: { entries: StaffHistoryEntry[] }) {
  const days = groupByDay(entries)

  return (
    <>
      <Head title="Riwayat Kerja" />
      <StaffTopBar title="Riwayat Kerja" />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>Pekerjaan Anda selama 7 hari terakhir</span>
          <span className="font-mono font-medium">{entries.length} catatan</span>
        </div>

        {days.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
              <IconHistory aria-hidden="true" className="size-8 text-muted-foreground/60" />
              <p>Belum ada catatan pekerjaan dalam 7 hari terakhir.</p>
            </CardContent>
          </Card>
        ) : (
          days.map((group) => (
            <Card key={group.dayKey}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{group.dayLabel}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {group.items.map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">{entry.orderNumber}</span>
                        <OrderStatusBadge status={entry.status} />
                        <Badge variant="outline">{entry.orderSourceLabel}</Badge>
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-xs text-muted-foreground">{entry.note}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      {entry.timeLabel}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))
        )}

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <IconLock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Riwayat ini bersifat hanya-baca. Bila ada catatan yang perlu diperbaiki, hubungi pemilik
          toko.
        </p>
      </div>
    </>
  )
}

StaffHistory.layout = (page: ReactNode) => <StaffLayout active="riwayat">{page}</StaffLayout>
