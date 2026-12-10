import { useState, type ReactNode } from 'react'
import { Form, Link } from '@adonisjs/inertia/react'
import { Head, usePage } from '@inertiajs/react'
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconHistory,
  IconKey,
  IconReceipt,
  IconShoppingBag,
  IconTag,
  IconUserOff,
} from '@tabler/icons-react'
import type { OwnerSummary } from '#services/owner_report_service'
import { urlFor } from '~/client'
import CsrfField from '~/components/atoms/csrf_field'
import Note from '~/components/atoms/note'
import PhoneInput from '~/components/molecules/phone_input'
import StatCard from '~/components/molecules/stat_card'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { formatRupiah } from '~/lib/format'

type Props = {
  summary: OwnerSummary
}

export default function AdminDashboard({ summary }: Props) {
  const { props, flash } = usePage()
  const user = props.user
  const resetResult = flash?.customerPasswordReset
  const firstName = user?.fullName.split(' ')[0] ?? 'Pemilik'
  const [copied, setCopied] = useState(false)

  async function handleCopy(password: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable; the password remains selectable in the UI.
    }
  }

  return (
    <>
      <Head title="Ringkasan Pemilik" />
      <OwnerPageHeader title="Ringkasan" status="Aktif" />

      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Selamat datang, {firstName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan pendapatan dan operasional Umima Clean hari ini. Rata-rata transaksi lunas
            hari ini:{' '}
            <span className="font-medium text-foreground tabular-nums">
              {formatRupiah(summary.today.averagePerTransaction)}
            </span>
            .
          </p>
        </div>

        <section aria-labelledby="heading-metrik">
          <h2 id="heading-metrik" className="sr-only">
            Metrik Operasional Hari Ini
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Omzet hari ini"
              value={formatRupiah(summary.today.revenue)}
              icon={IconReceipt}
            />
            <StatCard
              label="Transaksi lunas"
              value={summary.today.paidTransactions}
              icon={IconCheck}
            />
            <StatCard
              label="Pesanan masuk hari ini"
              value={summary.today.ordersCreated}
              icon={IconShoppingBag}
            />
            <StatCard
              label={`Pelanggan tidak aktif (>${summary.inactiveCustomers.thresholdDays} hr)`}
              value={summary.inactiveCustomers.count}
              icon={IconUserOff}
            />
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="heading-layanan">
            <Card className="h-full">
              <CardHeader>
                <CardTitle id="heading-layanan" className="flex items-center gap-2 text-lg">
                  <IconTag className="size-5" />
                  Laporan Layanan (30 Hari Terakhir)
                </CardTitle>
                <CardDescription>
                  Layanan teratas berdasarkan tagihan aktif pada pesanan yang sudah lunas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {summary.servicesReport.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Belum ada transaksi lunas dalam 30 hari terakhir.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {summary.servicesReport.map((row) => (
                      <li
                        key={row.serviceName}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{row.serviceName}</p>
                          <p className="text-xs text-muted-foreground">{row.itemCount} item</p>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {formatRupiah(row.totalRevenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="heading-aktivitas">
            <Card className="h-full">
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle id="heading-aktivitas" className="flex items-center gap-2 text-lg">
                    <IconHistory className="size-5" />
                    Aktivitas Staf Terbaru
                  </CardTitle>
                  <CardDescription>10 catatan tindakan staf dan pemilik terakhir.</CardDescription>
                </div>
                <Link
                  href={urlFor('admin.activity.index')}
                  className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Lihat semua
                </Link>
              </CardHeader>
              <CardContent>
                {summary.latestActivity.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Belum ada aktivitas staf yang tercatat.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {summary.latestActivity.map((item) => (
                      <li key={item.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium">{item.actorName}</span>
                            <Badge variant="outline" className="text-xs">
                              {item.categoryLabel}
                            </Badge>
                            {item.isSensitive && (
                              <Badge variant="destructive" className="gap-1 text-xs">
                                <IconAlertTriangle className="size-3" />
                                Sensitif
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {item.createdAtLabel}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {item.orderId && item.orderNumber ? (
                            <>
                              <Link
                                route="admin.orders.show"
                                routeParams={{ id: item.orderId }}
                                className="font-mono font-semibold text-primary underline-offset-4 hover:underline"
                              >
                                {item.orderNumber}
                              </Link>{' '}
                              ·{' '}
                            </>
                          ) : null}
                          {item.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>
        </div>

        <section aria-labelledby="heading-reset-sandi">
          <Card>
            <CardHeader>
              <CardTitle id="heading-reset-sandi" className="flex items-center gap-2 text-lg">
                <IconKey className="size-5" />
                Reset Kata Sandi Pelanggan
              </CardTitle>
              <CardDescription>
                Buat kata sandi sementara jika pelanggan lupa kata sandi. Semua perangkat pelanggan
                akan dikeluarkan dan tindakan ini dicatat di log aktivitas.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {resetResult && (
                <Note tone="attention">
                  <div className="flex flex-col gap-2">
                    <p className="font-semibold">
                      Kata sandi sementara untuk {resetResult.customerName} (
                      {resetResult.maskedPhone})
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-background px-2.5 py-1 font-mono text-base font-bold tracking-wider">
                        {resetResult.temporaryPassword}
                      </code>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11 gap-1.5"
                        onPress={() => handleCopy(resetResult.temporaryPassword)}
                      >
                        {copied ? (
                          <IconCheck className="size-4" />
                        ) : (
                          <IconCopy className="size-4" />
                        )}
                        {copied ? 'Tersalin' : 'Salin'}
                      </Button>
                    </div>
                    <p className="text-xs">
                      Kata sandi ini hanya ditampilkan sekali. Segera kirimkan ke pelanggan melalui
                      WhatsApp.
                    </p>
                  </div>
                </Note>
              )}

              <Form
                route="admin.customers.reset_password"
                resetOnSuccess
                className="flex flex-col gap-4 sm:flex-row sm:items-end"
              >
                {({ errors, processing }) => (
                  <>
                    <CsrfField />
                    <div className="flex-1">
                      <PhoneInput
                        id="reset-customer-phone"
                        name="phone"
                        label="Nomor WhatsApp pelanggan"
                        error={errors.phone}
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      isDisabled={processing}
                      className="h-11 shrink-0 text-base"
                    >
                      {processing ? 'Memproses…' : 'Buat Kata Sandi Sementara'}
                    </Button>
                  </>
                )}
              </Form>
            </CardContent>
          </Card>
        </section>
      </div>
    </>
  )
}

AdminDashboard.layout = (page: ReactNode) => (
  <OwnerLayout active="ringkasan" title="Ringkasan">
    {page}
  </OwnerLayout>
)
