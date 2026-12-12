import { useEffect, useState } from 'react'
import { router } from '@inertiajs/react'
import { IconClock, IconQrcode } from '@tabler/icons-react'
import QRCode from 'qrcode'
import Note from '~/components/atoms/note'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { getTransmitClient } from '~/lib/transmit_client'

export type QrisPanelPayment = {
  id: number
  status: string
  method: string
  qrContent: string | null
  qrUrl: string | null
  expiresAt: string | null
} | null

type Props = {
  orderId: number
  orderNumber: string
  orderStatus: string
  payment: QrisPanelPayment
  qrisAvailable: boolean
  createHref: string
  createLabel?: string
  unavailableMessage?: string
}

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(clamped / 60)
  const secs = clamped % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

// PAY-1, PAY-5, D122: QRIS charge/display with live Transmit updates and 15-minute countdown.
export default function QrisPaymentPanel({
  orderId,
  orderNumber,
  orderStatus,
  payment,
  qrisAvailable,
  createHref,
  createLabel = 'Bayar',
  unavailableMessage = 'Pembayaran QRIS sedang tidak tersedia. Silakan bayar tunai langsung di toko kami.',
}: Props) {
  const [qrState, setQrState] = useState<{ content: string; url: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!payment?.expiresAt) {
      return
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [payment?.expiresAt])

  useEffect(() => {
    let active = true
    const content = payment?.qrContent
    if (!content) {
      return
    }
    QRCode.toDataURL(content, { width: 260, margin: 2 })
      .then((url) => {
        if (active) setQrState({ content, url })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [payment?.qrContent])

  useEffect(() => {
    if (orderStatus !== 'awaiting_payment') {
      return
    }
    const transmit = getTransmitClient()
    const subscription = transmit.subscription(`orders/${orderId}/payment`)
    let active = true

    const stop = subscription.onMessage<{ status?: string }>((data) => {
      if (!active) return
      if (
        data.status === 'paid' ||
        data.status === 'expired' ||
        data.status === 'cancelled' ||
        data.status === 'failed'
      ) {
        router.reload()
      }
    })

    subscription.create().catch((error: unknown) => {
      console.error(`Transmit subscribe error on orders/${orderId}/payment`, error)
    })

    return () => {
      active = false
      stop()
      subscription.delete().catch((error: unknown) => {
        console.error(`Transmit unsubscribe error on orders/${orderId}/payment`, error)
      })
    }
  }, [orderId, orderStatus])

  if (!qrisAvailable) {
    return <Note tone="attention">{unavailableMessage}</Note>
  }

  const qrDataUrl = qrState && qrState.content === payment?.qrContent ? qrState.url : null
  const remainingSeconds = payment?.expiresAt
    ? Math.max(0, Math.floor((Date.parse(payment.expiresAt) - nowMs) / 1000))
    : 0

  const isExpired =
    payment?.status === 'expired' ||
    (payment?.status === 'pending' && Boolean(payment.expiresAt) && remainingSeconds <= 0)
  const hasLiveQr = payment?.status === 'pending' && !isExpired

  function handleCreateQr() {
    setSubmitting(true)
    router.post(createHref, {}, { onFinish: () => setSubmitting(false) })
  }

  if (hasLiveQr) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pindai QRIS</CardTitle>
          <CardDescription>
            Minta pelanggan memindai kode QR di bawah ini dengan aplikasi e-wallet atau mobile
            banking.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {/* The QR is drawn here from qr_content; Belibayar's image host is not allowed by the
              Content Security Policy (D140), so its PNG is only a link when the content is missing. */}
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Kode QRIS untuk pesanan ${orderNumber}`}
              className="size-64 rounded-lg border border-border bg-white p-2"
            />
          ) : payment?.qrContent ? (
            <div aria-hidden="true" className="size-64 rounded-lg border border-border bg-white" />
          ) : payment?.qrUrl ? (
            <a
              href={payment.qrUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold text-primary underline"
            >
              Buka gambar kode QRIS
            </a>
          ) : null}

          <div className="flex items-center gap-2 text-sm font-medium">
            <IconClock aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Berlaku</span>
            <span className="font-mono font-bold tabular-nums">
              {formatCountdown(remainingSeconds)}
            </span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {isExpired ? 'Kode QRIS Kedaluwarsa' : 'Bayar via QRIS'}
        </CardTitle>
        <CardDescription>
          {isExpired
            ? 'Masa berlaku QRIS sebelumnya sudah habis. Buat kode QR baru sesuai total tagihan.'
            : 'Tekan tombol di bawah untuk membuat kode QRIS dinamis sesuai total tagihan.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full gap-2"
          isDisabled={submitting}
          onPress={handleCreateQr}
        >
          <IconQrcode aria-hidden="true" className="size-5" />
          {isExpired ? 'Buat QR baru' : createLabel}
        </Button>
      </CardContent>
    </Card>
  )
}
