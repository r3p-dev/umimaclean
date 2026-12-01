import { useState, type ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  IconArrowRight,
  IconBrandWhatsapp,
  IconCheck,
  IconCircleCheck,
  IconClipboardCheck,
  IconPlayerPlay,
  IconPrinter,
  IconWashMachine,
} from '@tabler/icons-react'
import { urlFor } from '~/client'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import StaffTopBar from '~/components/organisms/staff_top_bar'
import StaffLayout from '~/components/templates/staff_layout'
import { Badge } from '~/components/ui/badge'
import { buttonVariants } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { formatRupiah } from '~/lib/format'
import { formatJakartaDateTime } from '~/lib/order_format'
import type { OrderStatus } from '~/lib/order_status'

type QueueRow = {
  id: number
  number: string
  status: OrderStatus
  statusLabel: string
  source: string
  returnMethod: string
  returnMethodLabel?: string
  customerName: string
  itemSummary: string
  billTotal: number | null
  createdAt: string
  whatsappUrl: string | null
}

type Props = {
  periksa: QueueRow[]
  bayar: QueueRow[]
  cuci: QueueRow[]
  ambil: QueueRow[]
  total: number
}

type TabKey = 'periksa' | 'bayar' | 'cuci' | 'ambil'

function EmptyTab({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
        <IconCircleCheck className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium">{label}</p>
      </CardContent>
    </Card>
  )
}

function RowList({
  rows,
  emptyLabel,
  renderAction,
}: {
  rows: QueueRow[]
  emptyLabel: string
  renderAction: (row: QueueRow) => ReactNode
}) {
  if (rows.length === 0) {
    return <EmptyTab label={emptyLabel} />
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <li key={row.id}>
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold">{row.number}</span>
                  <OrderStatusBadge status={row.status} />
                  {row.billTotal !== null && (
                    <Badge variant="outline" className="tabular-nums">
                      {formatRupiah(row.billTotal)}
                    </Badge>
                  )}
                </div>
                <p className="text-sm font-medium">{row.customerName}</p>
                <p className="text-xs text-muted-foreground">
                  {row.itemSummary || 'Belum ada rincian barang'} · Masuk{' '}
                  {formatJakartaDateTime(row.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">{renderAction(row)}</div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  )
}

export default function WorkshopQueue({ periksa, bayar, cuci, ambil, total }: Props) {
  const [tab, setTab] = useState<TabKey>('periksa')

  return (
    <>
      <Head title="Proses Workshop" />
      <StaffTopBar title="Proses" meta={`${total} pesanan di workshop`} />

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 pt-4 pb-8">
        <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key) as TabKey)}>
          <TabsList className="w-full overflow-x-auto">
            <TabsTrigger id="periksa" className="text-foreground/85">
              Periksa · {periksa.length}
            </TabsTrigger>
            <TabsTrigger id="bayar" className="text-foreground/85">
              Bayar · {bayar.length}
            </TabsTrigger>
            <TabsTrigger id="cuci" className="text-foreground/85">
              Cuci · {cuci.length}
            </TabsTrigger>
            <TabsTrigger id="ambil" className="text-foreground/85">
              Ambil · {ambil.length}
            </TabsTrigger>
          </TabsList>

          <TabsContent id="periksa" className="pt-3">
            <RowList
              rows={periksa}
              emptyLabel="Tidak ada pesanan menunggu pemeriksaan."
              renderAction={(row) =>
                row.status === 'picked_up' ? (
                  <Link
                    href={urlFor('staff.process.inspect.start', { id: row.id })}
                    method="post"
                    as="button"
                    className={buttonVariants({ size: 'sm' })}
                  >
                    <IconPlayerPlay className="size-4" />
                    Mulai periksa
                  </Link>
                ) : (
                  <Link
                    href={urlFor('staff.process.inspect', { id: row.id })}
                    className={buttonVariants({ size: 'sm' })}
                  >
                    <IconClipboardCheck className="size-4" />
                    Lanjutkan periksa
                  </Link>
                )
              }
            />
          </TabsContent>

          <TabsContent id="bayar" className="pt-3">
            <RowList
              rows={bayar}
              emptyLabel="Tidak ada pesanan menunggu pembayaran."
              renderAction={(row) => (
                <>
                  {row.whatsappUrl && (
                    <a
                      href={row.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <IconBrandWhatsapp className="size-4" />
                      Kirim tagihan WA
                    </a>
                  )}
                  <Link
                    href={urlFor('staff.process.inspect', { id: row.id })}
                    className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                  >
                    Periksa ulang
                    <IconArrowRight className="size-4" />
                  </Link>
                </>
              )}
            />
          </TabsContent>

          <TabsContent id="cuci" className="pt-3">
            <RowList
              rows={cuci}
              emptyLabel="Tidak ada pesanan dalam pencucian."
              renderAction={(row) => (
                <>
                  <Link
                    href={urlFor('staff.print.label', { id: row.id })}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <IconPrinter className="size-4" />
                    Label
                  </Link>
                  <Link
                    href={urlFor('staff.print.receipt', { id: row.id })}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <IconPrinter className="size-4" />
                    Struk
                  </Link>
                  <Link
                    href={urlFor('staff.process.wash', { id: row.id })}
                    className={buttonVariants({ size: 'sm' })}
                  >
                    <IconWashMachine className="size-4" />
                    Cuci
                  </Link>
                </>
              )}
            />
          </TabsContent>

          <TabsContent id="ambil" className="pt-3">
            <RowList
              rows={ambil}
              emptyLabel="Tidak ada pesanan siap diambil di toko."
              renderAction={(row) => (
                <>
                  <Link
                    href={urlFor('staff.print.label', { id: row.id })}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <IconPrinter className="size-4" />
                    Label
                  </Link>
                  <Link
                    href={urlFor('staff.print.receipt', { id: row.id })}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <IconPrinter className="size-4" />
                    Struk
                  </Link>
                  <Link
                    href={urlFor('staff.process.handover', { id: row.id })}
                    method="post"
                    as="button"
                    className={buttonVariants({ size: 'sm' })}
                  >
                    <IconCheck className="size-4" />
                    Serahkan
                  </Link>
                </>
              )}
            />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}

WorkshopQueue.layout = (page: ReactNode) => <StaffLayout active="proses">{page}</StaffLayout>
