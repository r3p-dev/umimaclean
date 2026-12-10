import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { Head, router, usePage } from '@inertiajs/react'
import {
  IconBrandWhatsapp,
  IconDownload,
  IconReceipt,
  IconSearch,
  IconX,
} from '@tabler/icons-react'
import type { OwnerOrderListPage } from '#services/order_service'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import LiveConnectionNotice from '~/components/molecules/live_connection_notice'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { formatRupiah } from '~/lib/format'
import { useLiveReload } from '~/lib/use_live_reload'

type Props = {
  orders: OwnerOrderListPage
  stages: Array<{ value: string; label: string }>
  sources: Array<{ value: string; label: string }>
  filters: {
    stage: string
    source: string
    search: string
  }
}

export default function AdminOrdersIndex({ orders, stages, sources, filters }: Props) {
  const { flash } = usePage()
  const cancelResults = flash?.ownerCancelResults ?? []
  const baseUrl = urlFor('admin.orders.index')

  const [searchInput, setSearchInput] = useState(filters.search)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false)
  const [bulkReason, setBulkReason] = useState('')
  const [bulkReasonError, setBulkReasonError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const live = useLiveReload(['admin/orders'], ['orders'], {
    isDirty: bulkCancelOpen || selectedIds.length > 0,
  })

  function navigateWithFilters(next: { stage?: string; source?: string; search?: string }) {
    const stage = next.stage !== undefined ? next.stage : filters.stage
    const source = next.source !== undefined ? next.source : filters.source
    const search = next.search !== undefined ? next.search : filters.search
    router.get(
      baseUrl,
      {
        stage: stage || undefined,
        source: source || undefined,
        search: search || undefined,
      },
      { preserveState: true, preserveScroll: true }
    )
  }

  function handleSearchSubmit(event: SyntheticEvent) {
    event.preventDefault()
    navigateWithFilters({ search: searchInput.trim() })
  }

  function toggleSelection(orderId: number, checked: boolean) {
    setSelectedIds((current) =>
      checked
        ? current.includes(orderId)
          ? current
          : [...current, orderId]
        : current.filter((id) => id !== orderId)
    )
  }

  function handleBulkCancelSubmit(event: SyntheticEvent) {
    event.preventDefault()
    const trimmed = bulkReason.trim()
    if (trimmed.length < 3) {
      setBulkReasonError('Alasan pembatalan minimal 3 karakter.')
      return
    }
    setBulkReasonError(null)
    setIsSubmitting(true)
    router.post(
      urlFor('admin.orders.bulk_cancel'),
      { orderIds: selectedIds, reason: trimmed },
      {
        onSuccess: () => {
          setBulkCancelOpen(false)
          setBulkReason('')
          setSelectedIds([])
        },
        onFinish: () => setIsSubmitting(false),
      }
    )
  }

  function handleBulkMove(targetStatus: 'in_inspection' | 'completed') {
    setIsSubmitting(true)
    router.post(
      urlFor('admin.orders.bulk_move'),
      { orderIds: selectedIds, targetStatus },
      {
        onSuccess: () => setSelectedIds([]),
        onFinish: () => setIsSubmitting(false),
      }
    )
  }

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams()
    if (filters.stage) {
      params.set('stage', filters.stage)
    }
    if (filters.source) {
      params.set('source', filters.source)
    }
    if (filters.search) {
      params.set('search', filters.search)
    }
    if (targetPage > 1) {
      params.set('page', String(targetPage))
    }
    const query = params.toString()
    return query ? `${baseUrl}?${query}` : baseUrl
  }

  return (
    <>
      <Head title="Pesanan Pemilik" />
      <OwnerPageHeader
        title="Pesanan"
        actions={
          <a
            href={urlFor(
              'admin.exports.orders',
              {},
              {
                qs: {
                  stage: filters.stage || undefined,
                  source: filters.source || undefined,
                  search: filters.search || undefined,
                },
              }
            )}
            className={buttonVariants({ variant: 'outline' })}
          >
            <IconDownload aria-hidden="true" className="mr-1.5 size-4" />
            Ekspor Excel
          </a>
        }
      />

      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daftar Pesanan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Semua pesanan online dan walk-in. Pilih beberapa pesanan untuk pembatalan atau pindah
            status massal.
          </p>
        </div>

        <LiveConnectionNotice
          isDisconnected={live.isDisconnected}
          hasPendingUpdate={live.hasPendingUpdate}
          onApplyUpdate={live.applyPendingUpdate}
        />

        {cancelResults.length > 0 && (
          <Note tone="attention">
            <div className="flex flex-col gap-2">
              <p className="font-semibold">Hasil pembatalan pesanan:</p>
              <ul className="flex flex-col gap-2">
                {cancelResults.map((result) => (
                  <li
                    key={result.orderId}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <span>
                      <span className="font-mono font-semibold">{result.orderNumber}</span>:{' '}
                      {result.message}
                    </span>
                    {result.whatsappUrl && (
                      <a
                        href={result.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        <IconBrandWhatsapp className="size-4" />
                        Kirim WhatsApp
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </Note>
        )}

        <div className="flex flex-col gap-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
            <div className="relative min-w-60 flex-1">
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari nomor UMC-…, nama, atau nomor HP"
                aria-label="Cari pesanan"
                className="h-11 pr-10"
              />
            </div>
            <Button type="submit" className="h-11 gap-1.5">
              <IconSearch className="size-4" />
              Cari
            </Button>
            {filters.search && (
              <Button
                type="button"
                variant="outline"
                className="h-11 gap-1.5"
                onPress={() => {
                  setSearchInput('')
                  navigateWithFilters({ search: '' })
                }}
              >
                <IconX className="size-4" />
                Reset
              </Button>
            )}
          </form>

          <div className="flex flex-col gap-2">
            <nav aria-label="Filter tahap pesanan" className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={filters.stage === '' ? 'default' : 'outline'}
                className="min-h-11"
                onPress={() => navigateWithFilters({ stage: '' })}
              >
                Semua Tahap
              </Button>
              {stages.map((stage) => (
                <Button
                  key={stage.value}
                  type="button"
                  size="sm"
                  variant={filters.stage === stage.value ? 'default' : 'outline'}
                  className="min-h-11"
                  onPress={() => navigateWithFilters({ stage: stage.value })}
                >
                  {stage.label}
                </Button>
              ))}
            </nav>

            <nav aria-label="Filter sumber pesanan" className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={filters.source === '' ? 'default' : 'outline'}
                className="min-h-11"
                onPress={() => navigateWithFilters({ source: '' })}
              >
                Semua Sumber
              </Button>
              {sources.map((src) => (
                <Button
                  key={src.value}
                  type="button"
                  size="sm"
                  variant={filters.source === src.value ? 'default' : 'outline'}
                  className="min-h-11"
                  onPress={() => navigateWithFilters({ source: src.value })}
                >
                  {src.label}
                </Button>
              ))}
            </nav>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="text-sm font-medium">{selectedIds.length} pesanan dipilih</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  isDisabled={isSubmitting}
                  onPress={() => handleBulkMove('in_inspection')}
                >
                  Pindah ke Sedang Diperiksa
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  isDisabled={isSubmitting}
                  onPress={() => handleBulkMove('completed')}
                >
                  Pindah ke Selesai
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="min-h-11"
                  isDisabled={isSubmitting}
                  onPress={() => setBulkCancelOpen(true)}
                >
                  Batalkan Terpilih
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-0">
            {orders.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <IconReceipt className="size-6" />
                </div>
                <p className="font-medium">Tidak ada pesanan yang cocok</p>
                <p className="text-sm text-muted-foreground">
                  Ubah filter tahap, sumber, atau kata kunci pencarian.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {orders.items.map((item) => {
                  const isSelected = selectedIds.includes(item.id)
                  return (
                    <li
                      key={item.id}
                      className="flex items-start gap-3 px-4 py-4 sm:items-center sm:px-6"
                    >
                      <div className="flex min-h-11 min-w-11 items-center justify-center">
                        <Checkbox
                          aria-label={`Pilih pesanan ${item.number}`}
                          isSelected={isSelected}
                          onChange={(checked) => toggleSelection(item.id, checked)}
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              route="admin.orders.show"
                              routeParams={{ id: item.id }}
                              className="font-mono text-sm font-bold text-primary underline-offset-4 hover:underline"
                            >
                              {item.number}
                            </Link>
                            <OrderStatusBadge status={item.status} />
                            <Badge variant="outline" className="text-xs">
                              {item.sourceLabel}
                            </Badge>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-medium">{item.customerName}</span>
                            {!item.isRegisteredCustomer && (
                              <Badge variant="secondary" className="text-xs">
                                belum daftar
                              </Badge>
                            )}
                            <span className="text-muted-foreground">
                              {item.customerPhoneMasked}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:text-right">
                          <div>
                            <p className="font-semibold tabular-nums">
                              {item.billTotal !== null ? formatRupiah(item.billTotal) : '—'}
                            </p>
                            {item.paymentStatusLabel && (
                              <p className="text-xs text-muted-foreground">
                                {item.paymentStatusLabel}
                              </p>
                            )}
                          </div>
                          <time
                            dateTime={item.createdAtIso}
                            className="text-xs text-muted-foreground tabular-nums"
                          >
                            {item.createdAtLabel}
                          </time>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {orders.meta.lastPage > 1 && (
          <nav
            aria-label="Navigasi halaman pesanan"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-muted-foreground">
              Halaman {orders.meta.currentPage} dari {orders.meta.lastPage} ({orders.meta.total}{' '}
              pesanan)
            </p>
            <div className="flex items-center gap-2">
              {orders.meta.currentPage > 1 ? (
                <Link
                  href={pageHref(orders.meta.currentPage - 1)}
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Sebelumnya
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-50">
                  Sebelumnya
                </span>
              )}
              {orders.meta.currentPage < orders.meta.lastPage ? (
                <Link
                  href={pageHref(orders.meta.currentPage + 1)}
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Berikutnya
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-50">
                  Berikutnya
                </span>
              )}
            </div>
          </nav>
        )}
      </div>

      <Dialog isOpen={bulkCancelOpen} onOpenChange={setBulkCancelOpen}>
        <DialogHeader>
          <DialogTitle>Batalkan {selectedIds.length} Pesanan?</DialogTitle>
          <DialogDescription>
            Pesanan yang sudah selesai atau dibatalkan akan dilewati. Pembayaran lunas akan ditandai
            perlu refund dan QRIS aktif dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleBulkCancelSubmit} className="mt-4 flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="bulk-cancel-reason">Alasan pembatalan (wajib)</FieldLabel>
            <Input
              id="bulk-cancel-reason"
              value={bulkReason}
              onChange={(event) => setBulkReason(event.target.value)}
              placeholder="Contoh: Toko tutup mendadak"
              required
              minLength={3}
              maxLength={200}
            />
            {bulkReasonError && <FieldError>{bulkReasonError}</FieldError>}
          </Field>
          <DialogFooter>
            <DialogClose slot="close" className={buttonVariants({ variant: 'outline' })}>
              Batal
            </DialogClose>
            <Button type="submit" variant="destructive" isDisabled={isSubmitting}>
              {isSubmitting ? 'Memproses…' : 'Batalkan Pesanan'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  )
}

AdminOrdersIndex.layout = (page: ReactNode) => (
  <OwnerLayout active="pesanan" title="Pesanan">
    {page}
  </OwnerLayout>
)
