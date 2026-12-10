import type { ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconClipboardCheck,
  IconWashMachine,
} from '@tabler/icons-react'
import { urlFor } from '~/client'
import LiveConnectionNotice from '~/components/molecules/live_connection_notice'
import StatCard from '~/components/molecules/stat_card'
import StaffTopBar from '~/components/organisms/staff_top_bar'
import StaffLayout from '~/components/templates/staff_layout'
import { Badge } from '~/components/ui/badge'
import { buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { useLiveReload } from '~/lib/use_live_reload'

type ActiveSummary = {
  orderId: number
  orderNumber: string
  holderName: string
  isHeldByMe: boolean
}

type NextAction =
  | { kind: 'active_pickup'; orderId: number; orderNumber: string }
  | { kind: 'active_delivery'; orderId: number; orderNumber: string }
  | { kind: 'pickup_queue'; count: number }
  | { kind: 'workshop_queue'; count: number }
  | { kind: 'delivery_queue'; count: number }

type Props = {
  counts: {
    pickup: number
    workshop: number
    delivery: number
  }
  activePickup: ActiveSummary | null
  activeDelivery: ActiveSummary | null
  nextAction: NextAction | null
}

function NextActionCard({ nextAction }: { nextAction: NextAction | null }) {
  if (!nextAction) {
    return (
      <section
        aria-labelledby="heading-tugas-berikutnya"
        className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/50 px-6 py-10 text-center"
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <IconClipboardCheck className="size-6" />
        </div>
        <h2 id="heading-tugas-berikutnya" className="text-base font-semibold">
          Belum ada tugas aktif
        </h2>
        <p className="max-w-xs text-sm text-muted-foreground">
          Pesanan yang perlu dijemput, diperiksa, dicuci, atau diantar akan muncul di antrean tugas.
        </p>
      </section>
    )
  }

  let title = ''
  let description = ''
  let actionHref: string | null = null
  let actionLabel = ''

  if (nextAction.kind === 'active_pickup') {
    title = `Lanjutkan penjemputan ${nextAction.orderNumber}`
    description = 'Anda sedang memegang tugas penjemputan aktif.'
    actionHref = urlFor('staff.pickup.active')
    actionLabel = 'Buka tugas jemput'
  } else if (nextAction.kind === 'active_delivery') {
    title = `Lanjutkan pengantaran ${nextAction.orderNumber}`
    description = 'Anda sedang memegang tugas pengantaran aktif.'
    actionHref = urlFor('staff.delivery.active')
    actionLabel = 'Buka tugas antar'
  } else if (nextAction.kind === 'pickup_queue') {
    title = `${nextAction.count} pesanan menunggu penjemputan`
    description = 'Buka antrean jemput untuk mulai mengambil pesanan.'
    actionHref = urlFor('staff.pickup.index')
    actionLabel = 'Lihat antrean jemput'
  } else if (nextAction.kind === 'workshop_queue') {
    title = `${nextAction.count} pesanan berada di proses toko`
    description = 'Antrean pemeriksaan, pencucian, dan pengambilan di toko.'
    actionHref = urlFor('staff.process.index')
    actionLabel = 'Lihat antrean proses'
  } else {
    title = `${nextAction.count} pesanan siap diantar`
    description = 'Buka antrean antar untuk mulai mengirim pesanan ke pelanggan.'
    actionHref = urlFor('staff.delivery.index')
    actionLabel = 'Lihat antrean antar'
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle id="heading-tugas-berikutnya" className="text-base">
            Tugas Berikutnya
          </CardTitle>
          <Badge variant="secondary">Prioritas</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {actionHref && (
          <Link
            href={actionHref}
            className={buttonVariants({ className: 'min-h-11 shrink-0 gap-2' })}
          >
            {actionLabel}
            <IconArrowRight className="size-4" />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

export default function StaffDashboard({
  counts,
  activePickup,
  activeDelivery,
  nextAction,
}: Props) {
  const user = usePage().props.user
  const firstName = user?.fullName.split(' ')[0] ?? 'Staf'
  const live = useLiveReload(
    ['staff/queues'],
    ['counts', 'activePickup', 'activeDelivery', 'nextAction']
  )

  return (
    <>
      <Head title="Beranda Staf" />
      <StaffTopBar title="Beranda" meta="Operasional" />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-6">
        <LiveConnectionNotice isDisconnected={live.isDisconnected} />
        <div>
          <p className="text-2xl font-bold tracking-tight">Selamat bertugas, {firstName}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan antrean tugas operasional hari ini.
          </p>
        </div>

        <section aria-labelledby="heading-antrean">
          <h2
            id="heading-antrean"
            className="text-xs font-semibold tracking-widest text-muted-foreground uppercase"
          >
            Antrean Tugas
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            <li>
              <Link
                href={urlFor('staff.pickup.index')}
                className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <StatCard as="div" label="Jemput" value={counts.pickup} icon={IconArrowUpRight} />
              </Link>
            </li>
            <StatCard label="Proses" value={counts.workshop} icon={IconWashMachine} />
            <li>
              <Link
                href={urlFor('staff.delivery.index')}
                className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <StatCard as="div" label="Antar" value={counts.delivery} icon={IconArrowDownLeft} />
              </Link>
            </li>
          </ul>
        </section>

        <NextActionCard nextAction={nextAction} />

        {(activePickup || activeDelivery) && (
          <section aria-labelledby="heading-sedang-berjalan" className="flex flex-col gap-3">
            <h2
              id="heading-sedang-berjalan"
              className="text-xs font-semibold tracking-widest text-muted-foreground uppercase"
            >
              Sedang Berjalan (Tim)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {activePickup && (
                <Card>
                  <CardContent className="flex items-center justify-between gap-3 py-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Jemput Aktif</p>
                      <p className="font-semibold">{activePickup.orderNumber}</p>
                      <p className="text-sm text-muted-foreground">
                        Dipegang: {activePickup.isHeldByMe ? 'Anda' : activePickup.holderName}
                      </p>
                    </div>
                    <Link
                      href={urlFor('staff.pickup.active')}
                      className={buttonVariants({ variant: 'outline', className: 'min-h-11' })}
                    >
                      Lihat
                    </Link>
                  </CardContent>
                </Card>
              )}
              {activeDelivery && (
                <Card>
                  <CardContent className="flex items-center justify-between gap-3 py-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Antar Aktif</p>
                      <p className="font-semibold">{activeDelivery.orderNumber}</p>
                      <p className="text-sm text-muted-foreground">
                        Dipegang: {activeDelivery.isHeldByMe ? 'Anda' : activeDelivery.holderName}
                      </p>
                    </div>
                    <Link
                      href={urlFor('staff.delivery.active')}
                      className={buttonVariants({ variant: 'outline', className: 'min-h-11' })}
                    >
                      Lihat
                    </Link>
                  </CardContent>
                </Card>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

StaffDashboard.layout = (page: ReactNode) => <StaffLayout active="beranda">{page}</StaffLayout>
