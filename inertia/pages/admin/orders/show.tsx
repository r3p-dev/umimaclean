import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { Head, router, usePage } from '@inertiajs/react'
import { IconArrowLeft, IconBrandWhatsapp, IconPhoto } from '@tabler/icons-react'
import type { OwnerOrderDetail } from '#services/order_service'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import OrderStatusBadge from '~/components/atoms/order_status_badge'
import LiveConnectionNotice from '~/components/molecules/live_connection_notice'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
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
  order: OwnerOrderDetail
}

type EditablePayment = Props['order']['payments'][number]

const CORRECTABLE_TO_PAID = new Set(['pending', 'expired', 'failed', 'cancelled', 'cancel_failed'])

export default function AdminOrderShow({ order }: Props) {
  const { flash } = usePage()
  const cancelResults = flash?.ownerCancelResults ?? []
  const cancelResult = cancelResults.find((item) => item.orderId === order.id)

  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [editingPayment, setEditingPayment] = useState<EditablePayment | null>(null)
  const [payMethod, setPayMethod] = useState<'cash' | 'qris'>('cash')
  const [payChannel, setPayChannel] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [markAsPaid, setMarkAsPaid] = useState(false)
  const [payReason, setPayReason] = useState('')
  const [payError, setPayError] = useState<string | null>(null)
  const live = useLiveReload([`orders/${order.id}`], ['order'], {
    isDirty: cancelOpen || editingPayment !== null,
  })

  function openCorrection(payment: EditablePayment) {
    setEditingPayment(payment)
    setPayMethod(payment.method === 'qris' ? 'qris' : 'cash')
    setPayChannel(payment.channel ?? '')
    setPayAmount(String(payment.amount))
    setMarkAsPaid(false)
    setPayReason('')
    setPayError(null)
  }

  function handleCorrectionSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (!editingPayment) {
      return
    }
    const trimmedReason = payReason.trim()
    if (trimmedReason.length < 3) {
      setPayError('Alasan koreksi minimal 3 karakter.')
      return
    }
    const numericAmount = Number(payAmount)
    if (!Number.isInteger(numericAmount) || numericAmount < 1) {
      setPayError('Nominal pembayaran harus berupa angka bulat positif.')
      return
    }
    setPayError(null)
    setIsSubmitting(true)
    router.post(
      urlFor('admin.orders.payments.correct', { orderId: order.id, id: editingPayment.id }),
      {
        method: payMethod,
        channel: payChannel.trim() || null,
        amount: numericAmount,
        markAsPaid,
        reason: trimmedReason,
      },
      {
        onSuccess: () => setEditingPayment(null),
        onFinish: () => setIsSubmitting(false),
      }
    )
  }

  function handleCancelSubmit(event: SyntheticEvent) {
    event.preventDefault()
    const trimmed = reason.trim()
    if (trimmed.length < 3) {
      setReasonError('Alasan pembatalan minimal 3 karakter.')
      return
    }
    setReasonError(null)
    setIsSubmitting(true)
    router.post(
      urlFor('admin.orders.cancel', { id: order.id }),
      { reason: trimmed },
      {
        onSuccess: () => {
          setCancelOpen(false)
          setReason('')
        },
        onFinish: () => setIsSubmitting(false),
      }
    )
  }

  return (
    <>
      <Head title={`Pesanan ${order.number}`} />
      <OwnerPageHeader title={`Pesanan ${order.number}`} />

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Link
              route="admin.orders.index"
              className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <IconArrowLeft className="size-4" />
              Kembali ke daftar pesanan
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-bold tracking-tight">{order.number}</h1>
              <OrderStatusBadge status={order.status} />
              <Badge variant="outline">{order.sourceLabel}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Dibuat {order.createdAtLabel} · Pengembalian: {order.returnMethodLabel}
            </p>
          </div>

          {order.canCancel && (
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onPress={() => setCancelOpen(true)}
            >
              Batalkan Pesanan
            </Button>
          )}
        </div>

        <LiveConnectionNotice
          isDisconnected={live.isDisconnected}
          hasPendingUpdate={live.hasPendingUpdate}
          onApplyUpdate={live.applyPendingUpdate}
        />

        {cancelResult?.whatsappUrl && (
          <Note tone="attention">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium">
                Kirim pemberitahuan pembatalan kepada {order.customer.fullName}:
              </p>
              <a
                href={cancelResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <IconBrandWhatsapp className="size-4" />
                Kirim WhatsApp
              </a>
            </div>
          </Note>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Pelanggan &amp; Jadwal</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{order.customer.fullName}</span>
                {!order.customer.isRegistered && <Badge variant="secondary">belum daftar</Badge>}
              </div>
              <p className="text-muted-foreground">WhatsApp: {order.customer.phoneMasked}</p>
              {order.pickupScheduleLabel && (
                <p>
                  <span className="text-muted-foreground">Penjemputan:</span>{' '}
                  {order.pickupScheduleLabel}
                </p>
              )}
              {order.tripStaffName && (
                <p>
                  <span className="text-muted-foreground">Kurir aktif:</span> {order.tripStaffName}
                </p>
              )}
              {order.deliveredToName && (
                <p>
                  <span className="text-muted-foreground">Diterima oleh:</span>{' '}
                  {order.deliveredToName}
                </p>
              )}
              {order.note && (
                <p>
                  <span className="text-muted-foreground">Catatan:</span> {order.note}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Alamat Pesanan</CardTitle>
            </CardHeader>
            <CardContent>
              {order.addresses.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tidak ada alamat tersimpan.</p>
              ) : (
                <ul className="flex flex-col gap-3 text-sm">
                  {order.addresses.map((address) => (
                    <li key={address.id} className="rounded-lg border border-border p-3">
                      <p className="font-semibold">
                        {address.label} ({address.kind === 'pickup' ? 'Jemput' : 'Antar'})
                      </p>
                      <p className="text-muted-foreground">
                        {address.recipientName} · {address.recipientPhoneMasked}
                      </p>
                      <p className="mt-1">{address.addressText}</p>
                      <p className="text-xs text-muted-foreground">
                        {address.kecamatan}, {address.city}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Barang &amp; Tagihan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              {order.inspectedItems.length > 0 ? (
                <div>
                  <p className="mb-2 font-semibold">Hasil Pemeriksaan</p>
                  <ul className="divide-y divide-border">
                    {order.inspectedItems.map((item) => (
                      <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                        <p className="font-medium">
                          {item.itemKindLabel} · {item.name}
                          {item.size ? ` (${item.size})` : ''}
                        </p>
                        {item.conditionNote && (
                          <p className="text-xs text-muted-foreground">{item.conditionNote}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div>
                  <p className="mb-2 font-semibold">Barang Didaftarkan</p>
                  <ul className="divide-y divide-border">
                    {order.declaredItems.map((item) => (
                      <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                        {item.itemKindLabel} · {item.type}
                        {item.brand ? ` (${item.brand})` : ''} · {item.size}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {order.activeBill && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 font-semibold">Rincian Tagihan Aktif</p>
                  <ul className="flex flex-col gap-1">
                    {order.activeBill.lines.map((line) => (
                      <li key={line.id} className="flex justify-between gap-2">
                        <span>{line.serviceName}</span>
                        <span className="tabular-nums">{formatRupiah(line.chargedPrice)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex justify-between border-t border-border pt-2 font-bold">
                    <span>Total</span>
                    <span className="tabular-nums">{formatRupiah(order.activeBill.total)}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Pembayaran</CardTitle>
            </CardHeader>
            <CardContent>
              {order.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada catatan pembayaran.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {order.payments.map((payment) => (
                    <li key={payment.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          #{payment.id} · {payment.methodLabel}
                          {payment.channel ? ` (${payment.channel})` : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{payment.statusLabel}</Badge>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-11"
                            onPress={() => openCorrection(payment)}
                          >
                            Koreksi
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2 text-muted-foreground">
                        <span className="tabular-nums font-medium text-foreground">
                          {formatRupiah(payment.amount)}
                        </span>
                        <span>{payment.paidAtLabel ?? payment.createdAtLabel}</span>
                      </div>
                      {payment.note && (
                        <p className="text-xs text-muted-foreground">Catatan: {payment.note}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Linimasa Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border text-sm">
                {order.events.map((event) => (
                  <li key={event.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{event.statusLabel}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {event.createdAtLabel}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">Oleh {event.actorName}</p>
                    {event.note && <p className="text-sm">{event.note}</p>}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Foto Bukti &amp; Riwayat Pelanggan</CardTitle>
              <CardDescription>
                Riwayat pesanan lain milik {order.customer.fullName}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              {order.photos.length > 0 && (
                <div>
                  <p className="mb-2 font-semibold">Foto Bukti</p>
                  <div className="flex flex-wrap gap-2">
                    {order.photos.map((photo) =>
                      photo.hasFile ? (
                        <a
                          key={photo.id}
                          href={urlFor('proof_photos.show', { id: photo.id })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({ variant: 'outline', size: 'sm' })}
                        >
                          <IconPhoto className="size-4" />
                          {photo.kindLabel}
                        </a>
                      ) : (
                        <div
                          key={photo.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground"
                        >
                          <IconPhoto aria-hidden="true" className="size-4 shrink-0" />
                          <span>{photo.kindLabel}: Foto dihapus otomatis setelah 90 hari</span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 font-semibold">Riwayat Pesanan Pelanggan</p>
                {order.customerHistory.length === 0 ? (
                  <p className="text-muted-foreground">Belum ada pesanan lain.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {order.customerHistory.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            route="admin.orders.show"
                            routeParams={{ id: item.id }}
                            className="font-mono font-semibold text-primary underline-offset-4 hover:underline"
                          >
                            {item.number}
                          </Link>
                          <OrderStatusBadge status={item.status} />
                        </div>
                        <div className="text-right text-xs text-muted-foreground">
                          <p className="font-medium text-foreground tabular-nums">
                            {item.billTotal !== null ? formatRupiah(item.billTotal) : '—'}
                          </p>
                          <p>{item.createdAtLabel}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog isOpen={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogHeader>
          <DialogTitle>Batalkan Pesanan {order.number}?</DialogTitle>
          <DialogDescription>
            Tindakan ini menghentikan kurir jika sedang bertugas, membatalkan QRIS aktif, dan
            menandai pembayaran lunas sebagai perlu refund.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCancelSubmit} className="mt-4 flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="owner-cancel-reason">Alasan pembatalan (wajib)</FieldLabel>
            <Input
              id="owner-cancel-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Contoh: Pelanggan meminta pembatalan via telepon"
              required
              minLength={3}
              maxLength={200}
            />
            {reasonError && <FieldError>{reasonError}</FieldError>}
          </Field>
          <DialogFooter>
            <DialogClose slot="close" className={buttonVariants({ variant: 'outline' })}>
              Batal
            </DialogClose>
            <Button type="submit" variant="destructive" isDisabled={isSubmitting}>
              {isSubmitting ? 'Memproses…' : 'Konfirmasi Pembatalan'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog
        isOpen={editingPayment !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingPayment(null)
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Koreksi Pembayaran #{editingPayment?.id}</DialogTitle>
          <DialogDescription>
            Perubahan dicatat sebagai tindakan sensitif di log aktivitas.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCorrectionSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Metode pembayaran</span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={payMethod === 'cash' ? 'default' : 'outline'}
                className="min-h-11"
                onPress={() => setPayMethod('cash')}
              >
                Tunai
              </Button>
              <Button
                type="button"
                size="sm"
                variant={payMethod === 'qris' ? 'default' : 'outline'}
                className="min-h-11"
                onPress={() => setPayMethod('qris')}
              >
                QRIS
              </Button>
            </div>
          </div>

          <Field>
            <FieldLabel htmlFor="correct-payment-channel">Kanal</FieldLabel>
            <Input
              id="correct-payment-channel"
              value={payChannel}
              onChange={(event) => setPayChannel(event.target.value)}
              placeholder="Contoh: Tunai, QRIS, Transfer BCA"
              maxLength={60}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="correct-payment-amount">Nominal (Rp)</FieldLabel>
            <Input
              id="correct-payment-amount"
              type="number"
              min={1}
              value={payAmount}
              onChange={(event) => setPayAmount(event.target.value)}
              required
            />
          </Field>

          {editingPayment &&
            CORRECTABLE_TO_PAID.has(editingPayment.status) &&
            order.status === 'awaiting_payment' && (
              <div className="flex min-h-11 items-center gap-2">
                <Checkbox isSelected={markAsPaid} onChange={setMarkAsPaid}>
                  Tandai sebagai Lunas (uang sudah diterima)
                </Checkbox>
              </div>
            )}

          <Field>
            <FieldLabel htmlFor="correct-payment-reason">Alasan koreksi (wajib)</FieldLabel>
            <Input
              id="correct-payment-reason"
              value={payReason}
              onChange={(event) => setPayReason(event.target.value)}
              placeholder="Contoh: Pelanggan bayar tunai di toko"
              required
              minLength={3}
              maxLength={200}
            />
            {payError && <FieldError>{payError}</FieldError>}
          </Field>

          <DialogFooter>
            <DialogClose slot="close" className={buttonVariants({ variant: 'outline' })}>
              Batal
            </DialogClose>
            <Button type="submit" isDisabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan…' : 'Simpan Koreksi'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  )
}

AdminOrderShow.layout = (page: ReactNode) => (
  <OwnerLayout active="pesanan" title="Detail Pesanan">
    {page}
  </OwnerLayout>
)
