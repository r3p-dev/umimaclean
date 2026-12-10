import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { Head, router } from '@inertiajs/react'
import { IconAlertTriangle, IconArrowsExchange, IconRefresh } from '@tabler/icons-react'
import type { ReconciliationFlag, ReconciliationPage } from '#services/payment_service'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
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

type Props = {
  reconciliation: ReconciliationPage
}

type PendingAction = {
  paymentId: number
  orderNumber: string
  title: string
  description: string
  url: string
  extra?: Record<string, string>
}

const FLAG_LABELS: Record<ReconciliationFlag, string> = {
  refund_due: 'Perlu refund',
  cancel_failed: 'Gagal dibatalkan',
  amount_mismatch: 'Nominal tidak cocok',
  paid_order_waiting: 'Lunas tapi pesanan menunggu',
  pending_expired: 'Kedaluwarsa belum ditutup',
}

export default function AdminReconciliationPage({ reconciliation }: Props) {
  const baseUrl = urlFor('admin.reconciliation.index')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function openAction(action: PendingAction) {
    setPendingAction(action)
    setNote('')
    setNoteError(null)
  }

  function handleActionSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (!pendingAction) {
      return
    }
    const trimmed = note.trim()
    if (trimmed.length < 3) {
      setNoteError('Catatan minimal 3 karakter.')
      return
    }
    setNoteError(null)
    setIsSubmitting(true)
    router.post(
      pendingAction.url,
      { note: trimmed, ...(pendingAction.extra ?? {}) },
      {
        onSuccess: () => setPendingAction(null),
        onFinish: () => setIsSubmitting(false),
      }
    )
  }

  function pageHref(targetPage: number): string {
    return targetPage > 1 ? `${baseUrl}?page=${targetPage}` : baseUrl
  }

  return (
    <>
      <Head title="Rekonsiliasi QRIS" />
      <OwnerPageHeader title="Rekonsiliasi" />

      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rekonsiliasi Pembayaran QRIS</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Transaksi QRIS 30 hari terakhir dan pembayaran yang memerlukan tindak lanjut.
          </p>
        </div>

        {!reconciliation.qrisConfigured && (
          <Note tone="attention">
            Kunci Belibayar belum dikonfigurasi. Tombol <strong>Cek ulang</strong> dan{' '}
            <strong>Coba batal lagi</strong> dinonaktifkan sementara; tindakan manual tetap dapat
            digunakan.
          </Note>
        )}

        <Card>
          <CardContent className="p-0">
            {reconciliation.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <IconArrowsExchange className="size-6" />
                </div>
                <p className="font-medium">Tidak ada transaksi QRIS terbaru</p>
                <p className="text-sm text-muted-foreground">
                  Semua transaksi QRIS dalam 30 hari terakhir akan tampil di sini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {reconciliation.items.map((item) => (
                  <li key={item.id} className="flex flex-col gap-3 px-4 py-4 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          route="admin.orders.show"
                          routeParams={{ id: item.orderId }}
                          className="font-mono text-sm font-bold text-primary underline-offset-4 hover:underline"
                        >
                          {item.orderNumber}
                        </Link>
                        <span className="font-medium">{item.customerName}</span>
                        <Badge variant="outline">{item.statusLabel}</Badge>
                        {item.flags.map((flag) => (
                          <Badge key={flag} variant="destructive" className="gap-1 text-xs">
                            <IconAlertTriangle className="size-3" />
                            {FLAG_LABELS[flag]}
                          </Badge>
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {item.createdAtLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="font-semibold text-foreground tabular-nums">
                        Tagihan: {formatRupiah(item.amount)}
                      </span>
                      {item.settledAmount !== null && item.settledAmount !== item.amount && (
                        <span className="font-semibold text-destructive tabular-nums">
                          Dibayar: {formatRupiah(item.settledAmount)}
                        </span>
                      )}
                      {item.reference && (
                        <span className="font-mono text-xs">{item.reference}</span>
                      )}
                      {item.expiresAtLabel && <span>Kedaluwarsa: {item.expiresAtLabel}</span>}
                    </div>

                    {item.note && <p className="text-xs text-muted-foreground">{item.note}</p>}

                    <div className="flex flex-wrap gap-2">
                      {item.reference && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11 gap-1.5"
                          isDisabled={!reconciliation.qrisConfigured}
                          onPress={() =>
                            openAction({
                              paymentId: item.id,
                              orderNumber: item.orderNumber,
                              title: `Cek ulang QRIS ${item.orderNumber}`,
                              description: 'Menanyakan status terbaru ke Belibayar.',
                              url: urlFor('admin.reconciliation.recheck', { id: item.id }),
                            })
                          }
                        >
                          <IconRefresh className="size-4" />
                          Cek ulang
                        </Button>
                      )}

                      {item.flags.includes('paid_order_waiting') && (
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-11"
                          onPress={() =>
                            openAction({
                              paymentId: item.id,
                              orderNumber: item.orderNumber,
                              title: `Lanjutkan pesanan ${item.orderNumber}`,
                              description:
                                'Memindahkan pesanan dari Menunggu Pembayaran ke Dalam Pencucian.',
                              url: urlFor('admin.reconciliation.advance', { id: item.id }),
                            })
                          }
                        >
                          Lanjutkan pesanan
                        </Button>
                      )}

                      {item.status === 'refund_due' && (
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-11"
                          onPress={() =>
                            openAction({
                              paymentId: item.id,
                              orderNumber: item.orderNumber,
                              title: `Tandai sudah refund (${item.orderNumber})`,
                              description:
                                'Catat bahwa dana telah dikembalikan ke pelanggan di luar aplikasi.',
                              url: urlFor('admin.reconciliation.refund', { id: item.id }),
                            })
                          }
                        >
                          Tandai sudah refund
                        </Button>
                      )}

                      {item.status === 'amount_mismatch' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="min-h-11"
                            onPress={() =>
                              openAction({
                                paymentId: item.id,
                                orderNumber: item.orderNumber,
                                title: `Terima nominal (${item.orderNumber})`,
                                description:
                                  'Ubah pembayaran menjadi Lunas dan lanjutkan pesanan bila belum dibayar.',
                                url: urlFor('admin.reconciliation.mismatch', { id: item.id }),
                                extra: { resolution: 'accept' },
                              })
                            }
                          >
                            Terima nominal
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            onPress={() =>
                              openAction({
                                paymentId: item.id,
                                orderNumber: item.orderNumber,
                                title: `Refund selisih (${item.orderNumber})`,
                                description:
                                  'Tandai nominal tidak cocok sudah dikembalikan ke pelanggan.',
                                url: urlFor('admin.reconciliation.mismatch', { id: item.id }),
                                extra: { resolution: 'refund' },
                              })
                            }
                          >
                            Refund selisih
                          </Button>
                        </>
                      )}

                      {item.status === 'cancel_failed' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            isDisabled={!reconciliation.qrisConfigured}
                            onPress={() =>
                              openAction({
                                paymentId: item.id,
                                orderNumber: item.orderNumber,
                                title: `Coba batal lagi (${item.orderNumber})`,
                                description: 'Mengirim ulang permintaan pembatalan ke Belibayar.',
                                url: urlFor('admin.reconciliation.retry_cancel', { id: item.id }),
                              })
                            }
                          >
                            Coba batal lagi
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="min-h-11"
                            onPress={() =>
                              openAction({
                                paymentId: item.id,
                                orderNumber: item.orderNumber,
                                title: `Tandai selesai (${item.orderNumber})`,
                                description:
                                  'Tutup kasus pembatalan gagal secara manual menjadi Dibatalkan.',
                                url: urlFor('admin.reconciliation.handled', { id: item.id }),
                              })
                            }
                          >
                            Tandai selesai
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {reconciliation.meta.lastPage > 1 && (
          <nav
            aria-label="Navigasi halaman rekonsiliasi"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-muted-foreground">
              Halaman {reconciliation.meta.currentPage} dari {reconciliation.meta.lastPage} (
              {reconciliation.meta.total} transaksi)
            </p>
            <div className="flex items-center gap-2">
              {reconciliation.meta.currentPage > 1 ? (
                <Link
                  href={pageHref(reconciliation.meta.currentPage - 1)}
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Sebelumnya
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-50">
                  Sebelumnya
                </span>
              )}
              {reconciliation.meta.currentPage < reconciliation.meta.lastPage ? (
                <Link
                  href={pageHref(reconciliation.meta.currentPage + 1)}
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

      <Dialog
        isOpen={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null)
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{pendingAction?.title}</DialogTitle>
          <DialogDescription>{pendingAction?.description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleActionSubmit} className="mt-4 flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="reconcile-note">Catatan (wajib)</FieldLabel>
            <Input
              id="reconcile-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: Sudah dicek dan diselesaikan"
              required
              minLength={3}
              maxLength={200}
            />
            {noteError && <FieldError>{noteError}</FieldError>}
          </Field>
          <DialogFooter>
            <DialogClose slot="close" className={buttonVariants({ variant: 'outline' })}>
              Batal
            </DialogClose>
            <Button type="submit" isDisabled={isSubmitting}>
              {isSubmitting ? 'Memproses…' : 'Simpan'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  )
}

AdminReconciliationPage.layout = (page: ReactNode) => (
  <OwnerLayout active="rekonsiliasi" title="Rekonsiliasi">
    {page}
  </OwnerLayout>
)
