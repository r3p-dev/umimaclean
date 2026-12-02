import { Head, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconArrowLeft, IconPrinter } from '@tabler/icons-react'
import { urlFor } from '~/client'
import Logo from '~/components/atoms/logo'
import CustomerLayout from '~/components/templates/customer_layout'
import PublicLayout from '~/components/templates/public_layout'
import { Button } from '~/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/ui/card'
import { formatRupiah } from '~/lib/format'

type ReceiptLine = {
  name: string
  price: number
}

type ReceiptItem = {
  name: string
  main: ReceiptLine | null
  addons: ReceiptLine[]
  subtotal: number
}

type Props = {
  receipt: {
    id: number
    number: string
    customer: string
    createdAt: string
    items: ReceiptItem[]
    total: number
    payment: {
      method: string
      paidAt: string
      cashReceived: number | null
      change: number | null
      transactionId: string | null
    } | null
  }
}

export default function CustomerOrderReceipt({ receipt }: Props) {
  const { store, user } = usePage().props
  const isCustomer = user?.role === 'customer'
  const payment = receipt.payment

  const content = (
    <div className="mx-auto max-w-xl px-5 pt-6 pb-10 lg:pt-10">
      <Head title={`Struk ${receipt.number}`} />

      <div className="print:hidden">
        <Link
          href={urlFor('customer.orders.show', { id: receipt.id })}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <IconArrowLeft aria-hidden="true" className="size-4" />
          Detail pesanan
        </Link>
      </div>

      <Card className="mt-3">
        <CardHeader className="border-b border-dashed border-border">
          <Logo className="h-7 w-auto" />
          <CardDescription>{store.address}</CardDescription>
          <CardTitle className="pt-2 text-xl">
            <h1>
              Struk <span className="font-mono">{receipt.number}</span>
            </h1>
          </CardTitle>
          <CardDescription>
            {receipt.customer} · dibuat {receipt.createdAt}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4 pt-4">
          <div className="flex flex-col gap-3 text-sm">
            {receipt.items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="flex flex-col gap-1">
                <span className="font-semibold">{item.name}</span>
                {item.main && (
                  <div className="flex justify-between gap-2 text-muted-foreground">
                    <span>{item.main.name}</span>
                    <span className="tabular-nums">{formatRupiah(item.main.price)}</span>
                  </div>
                )}
                {item.addons.map((addon, addonIdx) => (
                  <div
                    key={`${addon.name}-${addonIdx}`}
                    className="flex justify-between gap-2 pl-3 text-muted-foreground"
                  >
                    <span>+ {addon.name}</span>
                    <span className="tabular-nums">{formatRupiah(addon.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between gap-2 font-medium">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatRupiah(item.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between border-t border-dashed border-border pt-3 text-base font-bold">
            <span>Total</span>
            <span className="tabular-nums">{formatRupiah(receipt.total)}</span>
          </div>

          {payment && (
            <dl className="flex flex-col gap-1.5 border-t border-dashed border-border pt-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Dibayar</dt>
                <dd>
                  {payment.method} · {payment.paidAt}
                </dd>
              </div>
              {payment.cashReceived !== null && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Uang diterima</dt>
                  <dd className="tabular-nums">{formatRupiah(payment.cashReceived)}</dd>
                </div>
              )}
              {payment.change !== null && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Kembalian</dt>
                  <dd className="tabular-nums">{formatRupiah(payment.change)}</dd>
                </div>
              )}
              {payment.transactionId && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">ID transaksi</dt>
                  <dd className="font-mono text-xs">{payment.transactionId}</dd>
                </div>
              )}
            </dl>
          )}

          <p className="pt-2 text-center text-xs text-muted-foreground">
            Terima kasih sudah memakai {store.name}.
          </p>
        </CardContent>

        <CardFooter className="print:hidden">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full gap-2"
            onPress={() => window.print()}
          >
            <IconPrinter aria-hidden="true" className="size-4" />
            Cetak struk
          </Button>
        </CardFooter>
      </Card>
    </div>
  )

  return isCustomer ? (
    <CustomerLayout active="riwayat">{content}</CustomerLayout>
  ) : (
    <PublicLayout>{content}</PublicLayout>
  )
}
