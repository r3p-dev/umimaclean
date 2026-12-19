import { useState, type ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconBuildingStore, IconChevronLeft, IconTruck } from '@tabler/icons-react'
import type { Data } from '@generated/data'
import { cn } from 'cn'
import { urlFor } from '~/client'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import LiveConnectionNotice from '~/components/molecules/live_connection_notice'
import OrderStageProgress from '~/components/molecules/order_stage_progress'
import OrderCancelDialog from '~/components/organisms/order_cancel_dialog'
import OrderTimeline from '~/components/organisms/order_timeline'
import CustomerLayout from '~/components/templates/customer_layout'
import PublicLayout from '~/components/templates/public_layout'
import { Button, buttonVariants } from '~/components/ui/button'
import { formatRupiah } from '~/lib/format'
import {
  bagSizeLabel,
  formatJakartaDateTime,
  formatPickupDate,
  formatSlotTime,
} from '~/lib/order_format'
import {
  formatCreatedDateId,
  formatDayMonthId,
  formatWeekdayDateId,
  itemsSummaryText,
  OrderStageOf,
  STAGE_TONES,
  whatsappOrderLink,
  type OrderStatus,
} from '~/lib/order_status'
import { formatPhoneDisplay } from '~/lib/phone'
import { ItemKindLabel } from '~/lib/service_enums'
import { useLiveReload } from '~/lib/use_live_reload'
import { PAGE_CONTAINER } from '~/lib/ui/page_container'

type OrderDetail = Data.OrderDetail

function eventOf(order: OrderDetail, status: OrderStatus) {
  return order.events.findLast((event) => event.status === status)
}

function pickupWindow(order: OrderDetail) {
  return order.pickupStartsAt && order.pickupEndsAt
    ? formatSlotTime(order.pickupStartsAt, order.pickupEndsAt)
    : null
}

// What the current status means for the customer, under the stage progress.
function statusNote(
  order: OrderDetail,
  canCancel: boolean,
  storeHours: string
): { title: string; text: string } {
  const time = pickupWindow(order)

  switch (order.status) {
    case 'awaiting_pickup':
      return {
        title: 'Penjemputan dijadwalkan',
        text: [
          order.pickupDate &&
            time &&
            `Kurir datang ${formatWeekdayDateId(order.pickupDate)} pukul ${time}.`,
          canCancel && 'Anda masih bisa membatalkan sebelum kurir berangkat.',
        ]
          .filter(Boolean)
          .join(' '),
      }
    case 'courier_en_route':
      return {
        title: 'Kurir menuju lokasi',
        text: `Siapkan barang Anda.${time ? ` Kurir tiba antara ${time}.` : ''}`,
      }
    case 'picked_up':
      return { title: 'Barang sudah kami terima', text: 'Tim kami akan memeriksa setiap barang.' }
    case 'in_inspection':
      return {
        title: 'Sedang diperiksa',
        text: 'Tim kami memilih layanan dan harga sesuai kondisi barang.',
      }
    case 'awaiting_payment':
      return { title: 'Tagihan siap', text: 'Bayar tagihan supaya kami mulai mencuci.' }
    case 'in_cleaning':
      return {
        title: 'Sedang dicuci',
        text: 'Kami kabari lewat WhatsApp kalau sudah selesai.',
      }
    case 'ready_for_delivery':
      return { title: 'Siap diantar', text: 'Kurir akan mengantar ke alamat Anda.' }
    case 'in_delivery':
      return { title: 'Sedang diantar', text: 'Kurir sedang menuju alamat Anda.' }
    case 'ready_for_collection':
      return { title: 'Siap diambil di toko', text: `Ambil di toko, ${storeHours}.` }
    case 'completed': {
      const completed = eventOf(order, 'completed')
      const verb = order.returnMethod === 'store' ? 'diambil' : 'diantar'
      return {
        title: 'Selesai',
        text: completed
          ? `Terima kasih! Barang sudah ${verb} ${formatWeekdayDateId(completed.createdAt)}.`
          : 'Terima kasih!',
      }
    }
    case 'cancelled': {
      const cancelled = eventOf(order, 'cancelled')
      return {
        title: 'Pesanan dibatalkan',
        text: [
          cancelled && `Dibatalkan pada ${formatDayMonthId(cancelled.createdAt)}.`,
          cancelled?.note && `Alasan: ${cancelled.note}`,
        ]
          .filter(Boolean)
          .join(' '),
      }
    }
  }
}

type TransportRow = {
  key: string
  isStore: boolean
  title: string
  text: string
  contact?: string
}

function contactOf(address: OrderDetail['addresses'][number]) {
  return `${address.recipientName} · ${formatPhoneDisplay(address.recipientPhone)}`
}

function transportRows(
  order: OrderDetail,
  storeAddress: string,
  storeHours: string
): TransportRow[] {
  const rows: TransportRow[] = []
  const pickup = order.addresses.find((address) => address.kind === 'pickup')
  const delivery = order.addresses.find((address) => address.kind === 'delivery')
  const isCancelled = order.status === 'cancelled'

  if (order.source === 'walk_in') {
    rows.push({
      key: 'in',
      isStore: true,
      title: 'Dibawa ke toko',
      text: `Walk-in, ${formatDayMonthId(order.createdAt)}`,
    })
  } else if (pickup) {
    const pickedUp = eventOf(order, 'picked_up')
    const time = pickupWindow(order)
    let schedule: string | null = null
    if (pickedUp) {
      schedule = `dijemput ${formatJakartaDateTime(pickedUp.createdAt)}`
    } else if (!isCancelled && order.pickupDate && time) {
      schedule = `${formatPickupDate(order.pickupDate)}, ${time}`
    }
    rows.push({
      key: 'in',
      isStore: false,
      title: `Dijemput dari ${pickup.label}`,
      text: [pickup.addressText, schedule].filter(Boolean).join(' · '),
      contact: contactOf(pickup),
    })
  }

  if (order.returnMethod === 'store') {
    rows.push({
      key: 'out',
      isStore: true,
      title: 'Ambil di toko',
      text: `${storeAddress} · ${storeHours}`,
    })
  } else if (delivery) {
    const completed = eventOf(order, 'completed')
    let progress = 'Jadwal antar menyusul setelah selesai dicuci'
    if (isCancelled) {
      progress = 'Tidak ada pengantaran'
    } else if (completed) {
      progress = `diantar ${formatJakartaDateTime(completed.createdAt)}`
    } else if (order.status === 'in_delivery') {
      progress = 'Kurir sedang mengantar'
    } else if (order.status === 'ready_for_delivery') {
      progress = 'Menunggu kurir mengantar'
    }
    rows.push({
      key: 'out',
      isStore: false,
      title: `Diantar ke ${delivery.label}`,
      text: `${delivery.addressText} · ${progress}`,
      contact: [
        contactOf(delivery),
        completed && order.deliveredToName && `Diterima ${order.deliveredToName}`,
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }

  return rows
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-xl leading-tight font-bold tracking-tight">{children}</h2>
}

function ItemHeading({ kind, details }: { kind: keyof typeof ItemKindLabel; details: string }) {
  return (
    <div className="flex flex-col">
      <strong className="text-base leading-snug">{ItemKindLabel[kind]}</strong>
      <span className="text-sm leading-snug wrap-break-word text-muted-foreground">{details}</span>
    </div>
  )
}

function itemDetails(name: (string | null)[], kind: string, size: string) {
  return [...name, kind === 'bag' && size ? bagSizeLabel(size) : size].filter(Boolean).join(' · ')
}

function OrderItems({ order }: { order: OrderDetail }) {
  const isCancelled = order.status === 'cancelled'
  const isPriced = order.billTotal !== null && !isCancelled

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{isPriced ? 'Barang & layanan' : 'Barang yang dipesan'}</SectionTitle>
      <div className="rounded-3xl bg-card px-5">
        {isPriced ? (
          <>
            <ul className="divide-y divide-border">
              {order.billedItems.map((item) => (
                <li key={item.id} className="flex flex-col gap-1.5 py-3.5">
                  <ItemHeading
                    kind={item.itemKind}
                    details={itemDetails([item.name], item.itemKind, item.size)}
                  />
                  {item.lines.map((line) => (
                    <div key={line.id} className="flex justify-between gap-4 text-sm">
                      <span>{line.serviceName}</span>
                      <span className="tabular-nums">
                        {line.isAddon && '+'}
                        {formatRupiah(line.price)}
                      </span>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between gap-4 border-t border-foreground py-4 font-bold">
              <span className="text-base">Total</span>
              <span className="text-lg tabular-nums">{formatRupiah(order.billTotal!)}</span>
            </div>
            {order.items.length > 0 && (
              <p className="pb-4 text-sm text-muted-foreground">
                Saat dipesan: {itemsSummaryText(order.items)}.
              </p>
            )}
          </>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="py-3.5">
                  <ItemHeading
                    kind={item.itemKind}
                    details={itemDetails([item.brand, item.type], item.itemKind, item.size)}
                  />
                </li>
              ))}
            </ul>
            {!isCancelled && (
              <p className="border-t border-border py-3.5 text-sm text-muted-foreground">
                Layanan dan harga ditentukan tim kami setelah barang diperiksa.
              </p>
            )}
          </>
        )}
        {order.note && (
          <p className="border-t border-border py-3.5 text-sm wrap-break-word">
            Catatan: {order.note}
          </p>
        )}
      </div>
    </section>
  )
}

function ProofPhotos({ order }: { order: OrderDetail }) {
  if (order.photos.length === 0) {
    return null
  }
  const kinds = [...new Set(order.photos.map((photo) => photo.kindLabel))]

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Foto bukti</SectionTitle>
      <div className="flex flex-col gap-4 rounded-3xl bg-card p-5">
        {kinds.map((kind) => (
          <div key={kind} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{kind}</h3>
            <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0">
              {order.photos
                .filter((photo) => photo.kindLabel === kind)
                .map((photo) => (
                  <li key={photo.id} className="flex shrink-0 flex-col gap-1">
                    <a
                      href={urlFor('proof_photos.show', { id: photo.id })}
                      target="_blank"
                      rel="noreferrer"
                      className="block size-24 overflow-hidden rounded-xl bg-muted sm:aspect-square sm:size-auto"
                    >
                      <img
                        src={urlFor('proof_photos.show', { id: photo.id })}
                        alt={`Foto ${kind} ${order.number}`}
                        loading="lazy"
                        className="size-full object-cover text-xs"
                      />
                    </a>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatJakartaDateTime(photo.createdAt)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function paymentText(order: OrderDetail) {
  if (order.status === 'cancelled') {
    return '–'
  }
  if (order.paidMethod) {
    return `Lunas · ${order.paidMethod}`
  }
  return order.billTotal === null ? '–' : 'Belum dibayar'
}

function totalText(order: OrderDetail) {
  if (order.status === 'cancelled') {
    return '–'
  }
  return order.billTotal === null ? 'Setelah diperiksa' : formatRupiah(order.billTotal)
}

const MAIN_ACTION = cn(buttonVariants({ size: 'lg', className: 'w-full font-semibold' }))
const SECOND_ACTION = cn(
  buttonVariants({ variant: 'outline', className: 'h-12 w-full font-semibold' })
)

// The page's main and second action for the status (CUST-7, CUST-8, CUST-10, CUST-11).
function OrderActions({
  order,
  isCustomer,
  canCancel,
  onCancel,
}: {
  order: OrderDetail
  isCustomer: boolean
  canCancel: boolean
  onCancel: () => void
}) {
  const { store } = usePage().props

  if (canCancel) {
    return (
      <Button
        type="button"
        variant="destructive"
        className="h-12 w-full font-semibold"
        onPress={onCancel}
      >
        Batalkan pesanan
      </Button>
    )
  }

  const isCompleted = order.status === 'completed'
  const canReorder = isCustomer && (isCompleted || order.status === 'cancelled')

  return (
    <>
      {order.status === 'awaiting_payment' && (
        <Link href={urlFor('customer.orders.pay', { id: order.id })} className={MAIN_ACTION}>
          Bayar dengan QRIS
        </Link>
      )}
      {canReorder && (
        <Link href={`/pesan?ulang=${order.id}`} className={MAIN_ACTION}>
          Pesan lagi
        </Link>
      )}
      {isCompleted && (
        <Link href={urlFor('customer.orders.receipt', { id: order.id })} className={SECOND_ACTION}>
          Lihat struk
        </Link>
      )}
      {!isCompleted && !canReorder && (
        <a
          href={whatsappOrderLink(store.whatsapp, store.name, order.number)}
          target="_blank"
          rel="noreferrer"
          className={SECOND_ACTION}
        >
          Tanya via WhatsApp
        </a>
      )}
    </>
  )
}

export default function CustomerOrderShow({
  order,
  isOwner = true,
}: {
  order: OrderDetail
  isOwner?: boolean
}) {
  const { store, openingHours, user } = usePage().props
  const [isCancelOpen, setCancelOpen] = useState(false)
  const live = useLiveReload([`orders/${order.id}`], ['order', 'isOwner'], {
    isDirty: isCancelOpen,
  })

  const isCustomer = user?.role === 'customer'
  const canCancel = isOwner && order.canCancel
  const storeHours = openingHours.weekly
    .filter((row) => row.hours !== 'Libur')
    .map((row) => `${row.days} ${row.hours}`)
    .join(', ')
  const note = statusNote(order, canCancel, storeHours)
  const transport = transportRows(order, store.address, storeHours)
  const actions = (
    <OrderActions
      order={order}
      isCustomer={isCustomer}
      canCancel={canCancel}
      onCancel={() => setCancelOpen(true)}
    />
  )

  const content = (
    <div className="bg-background">
      <div className={cn(PAGE_CONTAINER, 'flex flex-col gap-5 pb-5')}>
        <Head title={order.number} />

        <div className="flex flex-col gap-1">
          {isCustomer && (
            <Link
              route="customer.orders.index"
              className="inline-flex min-h-11 items-center gap-1.5 self-start text-base font-semibold text-primary hover:underline"
            >
              <IconChevronLeft aria-hidden="true" className="size-4.5" />
              Riwayat
            </Link>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <h1 className="font-mono text-3xl leading-tight font-bold tracking-tight max-sm:basis-full lg:text-5xl">
              {order.number}
            </h1>
            <OrderStatusBadge status={order.status} />
            <span className="text-sm text-muted-foreground max-sm:basis-full">
              Dipesan {formatCreatedDateId(order.createdAt)}
            </span>
          </div>
        </div>

        <LiveConnectionNotice
          isDisconnected={live.isDisconnected}
          hasPendingUpdate={live.hasPendingUpdate}
          onApplyUpdate={live.applyPendingUpdate}
        />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-5 lg:grow-2 lg:basis-140">
            <section
              aria-label="Status pesanan"
              className="flex flex-col gap-4 rounded-3xl bg-card p-5"
            >
              {order.status !== 'cancelled' && <OrderStageProgress status={order.status} />}
              <div
                className={cn(
                  'flex flex-col gap-0.5 rounded-xl px-4 py-3.5',
                  STAGE_TONES[OrderStageOf[order.status]]
                )}
              >
                <strong className="text-base leading-snug">{note.title}</strong>
                <p className="text-sm wrap-break-word">{note.text}</p>
              </div>
            </section>

            <OrderItems order={order} />
            <ProofPhotos order={order} />

            {transport.length > 0 && (
              <section className="flex flex-col gap-3">
                <SectionTitle>Jemput &amp; antar</SectionTitle>
                <ul className="divide-y divide-border rounded-3xl bg-card px-5">
                  {transport.map((row) => {
                    const RowIcon = row.isStore ? IconBuildingStore : IconTruck
                    return (
                      <li key={row.key} className="flex items-center gap-3.5 py-3.5">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-foreground/80">
                          <RowIcon aria-hidden="true" className="size-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <strong className="text-base leading-snug wrap-break-word">
                            {row.title}
                          </strong>
                          <span className="text-sm leading-snug wrap-break-word text-muted-foreground">
                            {row.text}
                          </span>
                          {row.contact && (
                            <span className="text-sm leading-snug wrap-break-word text-muted-foreground">
                              {row.contact}
                            </span>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-5 lg:grow lg:basis-80">
            <section aria-label="Ringkasan" className="flex flex-col gap-4 rounded-3xl bg-card p-5">
              <dl className="flex flex-col gap-3 text-base">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="text-lg font-bold tabular-nums">{totalText(order)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Pembayaran</dt>
                  <dd className="font-semibold">{paymentText(order)}</dd>
                </div>
              </dl>
              <div className="flex flex-col gap-2 max-sm:hidden">{actions}</div>
            </section>

            <section className="flex flex-col gap-2 rounded-4xl bg-sidebar p-6 text-sidebar-foreground">
              <h2 className="text-xl leading-tight font-bold tracking-tight text-sidebar-primary-foreground">
                Riwayat status
              </h2>
              <OrderTimeline events={order.events} />
            </section>
          </div>
        </div>

        {isOwner && (
          <OrderCancelDialog
            orderId={order.id}
            orderNumber={order.number}
            isOpen={isCancelOpen}
            onOpenChange={setCancelOpen}
          />
        )}
      </div>

      {/* Phones: the actions stay at the bottom of the screen, above a guest's site footer. */}
      <div className="sticky bottom-0 z-20 flex flex-col gap-2 border-t border-border bg-card px-5 pt-3 pb-5 sm:hidden">
        {actions}
      </div>
    </div>
  )

  return isCustomer ? (
    <CustomerLayout active="riwayat" hasTabBar={false}>
      {content}
    </CustomerLayout>
  ) : (
    <PublicLayout>{content}</PublicLayout>
  )
}
