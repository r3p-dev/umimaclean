import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Head, router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  IconChevronLeft,
  IconChevronRight,
  IconInbox,
  IconSearch,
  IconSearchOff,
} from '@tabler/icons-react'
import type { Data } from '@generated/data'
import { cn } from 'cn'
import { urlFor } from '~/client'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import CustomerLayout from '~/components/templates/customer_layout'
import { buttonVariants } from '~/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '~/components/ui/empty'
import { Input } from '~/components/ui/input'
import { toggleVariants } from '~/components/ui/toggle'
import { formatRupiah } from '~/lib/format'
import { formatDayMonthId, itemsSummaryText } from '~/lib/order_status'
import { PAGE_CONTAINER } from '~/lib/ui/page_container'

type OrderFilter = 'semua' | 'aktif' | 'selesai' | 'dibatalkan'

const FILTER_OPTIONS: readonly { key: OrderFilter; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'aktif', label: 'Aktif' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'dibatalkan', label: 'Dibatalkan' },
]

function listUrl(filter: OrderFilter, search: string, page = 1) {
  const params = new URLSearchParams()
  if (filter !== 'semua') {
    params.set('status', filter)
  }
  if (search) {
    params.set('q', search)
  }
  if (page > 1) {
    params.set('page', String(page))
  }
  const query = params.toString()
  const base = urlFor('customer.orders.index')
  return query ? `${base}?${query}` : base
}

const MONTH = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

// The orders come newest first, so each month is one consecutive run.
function groupByMonth(orders: Data.OrderSummary[]) {
  const months: { label: string; orders: Data.OrderSummary[] }[] = []
  for (const order of orders) {
    const label = MONTH.format(new Date(order.createdAt))
    const last = months.at(-1)
    if (last?.label === label) {
      last.orders.push(order)
    } else {
      months.push({ label, orders: [order] })
    }
  }
  return months
}

// Number, total, "date · items" and status stacked on phones; the columns of the header row from `lg`.
function OrderRow({ order }: { order: Data.OrderSummary }) {
  const hasTotal = order.billTotal !== null && order.status !== 'cancelled'

  return (
    <li>
      <Link
        route="customer.orders.show"
        routeParams={{ id: order.id }}
        className="-mx-5 flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-muted/50 lg:flex-nowrap lg:py-5"
      >
        <span className="flex-1 font-mono text-sm font-semibold lg:w-32 lg:flex-none">
          {order.number}
        </span>
        <span className="text-sm text-muted-foreground max-lg:order-2 max-lg:basis-full lg:contents">
          <span className="lg:w-28">{formatDayMonthId(order.createdAt)}</span>
          <span className="lg:hidden"> · </span>
          <span className="lg:flex-1">{itemsSummaryText(order.items)}</span>
        </span>
        <span className="max-lg:order-3 lg:w-56">
          <OrderStatusBadge status={order.status} />
        </span>
        <span className="text-right text-base font-bold tabular-nums max-lg:order-1 lg:w-28">
          {hasTotal ? formatRupiah(order.billTotal!) : '–'}
        </span>
      </Link>
    </li>
  )
}

function EmptyOrders({ filter, search }: { filter: OrderFilter; search: string }) {
  const isNarrowed = Boolean(search) || filter !== 'semua'
  const EmptyIcon = search ? IconSearchOff : IconInbox

  return (
    <Empty className="bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <EmptyIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>
          <h2>{search ? 'Nomor tidak ditemukan' : 'Belum ada pesanan di sini'}</h2>
        </EmptyTitle>
        <EmptyDescription>
          {search
            ? 'Periksa lagi nomor pesanannya, misalnya UMC-00042.'
            : isNarrowed
              ? 'Pesanan dengan status ini akan muncul di sini.'
              : 'Pesanan Anda akan muncul di halaman ini.'}
        </EmptyDescription>
      </EmptyHeader>
      <Link
        href={isNarrowed ? listUrl('semua', '') : urlFor('customer.orders.create')}
        className={cn(buttonVariants({ variant: isNarrowed ? 'outline' : 'default' }))}
      >
        {isNarrowed ? 'Tampilkan semua' : 'Pesan penjemputan'}
      </Link>
    </Empty>
  )
}

export default function CustomerOrdersIndex({
  orders,
  meta,
  filter,
  search,
}: {
  orders: Data.OrderSummary[]
  meta: { currentPage: number; lastPage: number; total: number }
  filter: OrderFilter
  search: string
  counts: Record<OrderFilter, number>
}) {
  const [query, setQuery] = useState(search)
  const isFirstRender = useRef(true)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    const timer = window.setTimeout(() => {
      router.get(
        listUrl(filter, query.trim()),
        {},
        { preserveState: true, preserveScroll: true, replace: true }
      )
    }, 350)
    return () => window.clearTimeout(timer)
  }, [query, filter])

  return (
    <div className={cn(PAGE_CONTAINER, 'flex flex-col gap-5')}>
      <Head title="Riwayat" />
      <h1 className="text-3xl leading-tight font-bold tracking-tight lg:text-5xl">
        Riwayat pesanan
      </h1>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className="relative w-full lg:max-w-md">
          <label htmlFor="search-order" className="sr-only">
            Cari nomor pesanan
          </label>
          <IconSearch
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search-order"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari nomor pesanan (UMC-…)"
            className="pl-12"
          />
        </div>
        <nav
          aria-label="Saring pesanan"
          className="-mx-5 overflow-x-auto px-5 py-1 lg:mx-0 lg:px-0"
        >
          <ul className="flex gap-1.5">
            {FILTER_OPTIONS.map((option) => {
              const isActive = option.key === filter
              return (
                <li key={option.key}>
                  {/* Navigation, not a pressed state: the toggle's look on a link. */}
                  <Link
                    href={listUrl(option.key, search)}
                    preserveScroll
                    aria-current={isActive ? 'page' : undefined}
                    data-selected={isActive || undefined}
                    className={cn(
                      toggleVariants({
                        variant: 'pill',
                        className: cn('h-11 px-4', isActive && 'font-semibold'),
                      })
                    )}
                  >
                    {option.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {orders.length === 0 && <EmptyOrders filter={filter} search={search} />}

      {groupByMonth(orders).map((month) => (
        <section key={month.label} className="flex flex-col gap-2.5">
          <h2 className="text-sm font-bold text-muted-foreground">{month.label}</h2>
          <div className="overflow-hidden rounded-3xl bg-card px-5">
            {/* Column names for the eye only: each row is one link that reads its own values. */}
            <div
              aria-hidden="true"
              className="hidden gap-4 border-b border-border py-3 text-sm font-semibold text-muted-foreground lg:flex"
            >
              <span className="w-32">Nomor</span>
              <span className="w-28">Tanggal</span>
              <span className="flex-1">Barang</span>
              <span className="w-56">Status</span>
              <span className="w-28 text-right">Total</span>
            </div>
            <ul className="divide-y divide-border">
              {month.orders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </ul>
          </div>
        </section>
      ))}

      {meta.lastPage > 1 && (
        <nav
          aria-label="Halaman pesanan"
          className="flex items-center justify-between gap-3 text-sm text-muted-foreground sm:max-w-md"
        >
          <Link
            href={listUrl(filter, search, Math.max(1, meta.currentPage - 1))}
            aria-label="Halaman sebelumnya"
            aria-disabled={meta.currentPage <= 1}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'icon' }),
              meta.currentPage <= 1 && 'pointer-events-none opacity-50'
            )}
          >
            <IconChevronLeft aria-hidden="true" className="size-5" />
          </Link>
          <span>
            Halaman {meta.currentPage} dari {meta.lastPage}
          </span>
          <Link
            href={listUrl(filter, search, Math.min(meta.lastPage, meta.currentPage + 1))}
            aria-label="Halaman berikutnya"
            aria-disabled={meta.currentPage >= meta.lastPage}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'icon' }),
              meta.currentPage >= meta.lastPage && 'pointer-events-none opacity-50'
            )}
          >
            <IconChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </nav>
      )}
    </div>
  )
}

CustomerOrdersIndex.layout = (page: ReactNode) => (
  <CustomerLayout active="riwayat">{page}</CustomerLayout>
)
