import { usePage, Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconArrowLeft, IconBrandWhatsapp, IconCheck } from '@tabler/icons-react'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import QrisPaymentPanel from '~/components/molecules/qris_payment_panel'
import CustomerLayout from '~/components/templates/customer_layout'
import PublicLayout from '~/components/templates/public_layout'
import { buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { formatRupiah } from '~/lib/format'
import { whatsappOrderLink } from '~/lib/order_status'

type BillLine = {
  id: number
  orderItemId: number
  serviceName: string
  serviceType: string
  chargedPrice: number
}

type Props = {
  order: {
    id: number
    number: string
    status: string
  }
  bill: {
    id: number
    total: number
    lines: BillLine[]
  } | null
  payment: {
    id: number
    status: string
    method: string
    qrContent: string | null
    qrUrl: string | null
    expiresAt: string | null
    paidAt: string | null
  } | null
  qrisAvailable: boolean
}

export default function CustomerOrderPay({ order, bill, payment, qrisAvailable }: Props) {
  const { store, user } = usePage().props
  const isCustomer = user?.role === 'customer'
  const waHref = whatsappOrderLink(store.whatsapp, store.name, order.number)

  const isPaid =
    payment?.status === 'paid' ||
    (order.status !== 'awaiting_payment' && order.status !== 'cancelled')

  const content = (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 lg:pt-10">
      <Head title={`Bayar ${order.number}`} />

      <Link
        href={urlFor('customer.orders.show', { id: order.id })}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft aria-hidden="true" className="size-4" />
        Detail pesanan
      </Link>

      <h1 className="mt-2 text-2xl font-bold tracking-tight lg:text-3xl">
        Pembayaran <span className="font-mono">{order.number}</span>
      </h1>

      <div className="mt-5 flex flex-col gap-4">
        {bill && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Rincian tagihan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <ul className="divide-y divide-border text-sm">
                {bill.lines.map((line) => (
                  <li
                    key={line.id}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                  >
                    <span>
                      {line.serviceType === 'addon' ? `+ ${line.serviceName}` : line.serviceName}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatRupiah(line.chargedPrice)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold">
                <span>Total tagihan</span>
                <span className="tabular-nums">{formatRupiah(bill.total)}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {isPaid ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <IconCheck aria-hidden="true" className="size-6" />
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold">Pembayaran Lunas</h2>
                <p className="text-sm text-muted-foreground">
                  Pesanan {order.number} sudah dibayar dan diproses oleh tim kami.
                </p>
              </div>
              <Link
                href={urlFor('customer.orders.show', { id: order.id })}
                className={buttonVariants({ className: 'mt-2 min-h-11' })}
              >
                Kembali ke detail pesanan
              </Link>
            </CardContent>
          </Card>
        ) : order.status !== 'awaiting_payment' ? (
          <Note tone="info">Pesanan ini tidak sedang menunggu pembayaran.</Note>
        ) : (
          <QrisPaymentPanel
            orderId={order.id}
            orderNumber={order.number}
            orderStatus={order.status}
            payment={payment}
            qrisAvailable={qrisAvailable}
            createHref={urlFor('customer.orders.pay.qris', { id: order.id })}
            createLabel="Bayar"
          />
        )}

        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <IconBrandWhatsapp aria-hidden="true" className="size-5" />
          Ada pertanyaan soal tagihan? Hubungi WhatsApp kami
        </a>
      </div>
    </div>
  )

  return isCustomer ? (
    <CustomerLayout active="riwayat">{content}</CustomerLayout>
  ) : (
    <PublicLayout>{content}</PublicLayout>
  )
}
