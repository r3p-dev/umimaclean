import { useState, type ReactNode } from 'react'
import { Form } from '@adonisjs/inertia/react'
import { Head, usePage } from '@inertiajs/react'
import { IconCheck, IconCopy, IconHistory, IconKey } from '@tabler/icons-react'
import CsrfField from '~/components/atoms/csrf_field'
import Note from '~/components/atoms/note'
import PhoneInput from '~/components/molecules/phone_input'
import StatCard from '~/components/molecules/stat_card'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

const METRICS = [
  { label: 'Omzet hari ini', value: 'Rp0' },
  { label: 'Transaksi lunas', value: '0' },
  { label: 'Rata-rata per pesanan', value: 'Rp0' },
  { label: 'Laba bersih', value: 'Rp0' },
]

export default function AdminDashboard() {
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
            Ringkasan pendapatan dan performa operasional Umima Clean hari ini.
          </p>
        </div>

        <section aria-labelledby="heading-metrik">
          <h2 id="heading-metrik" className="sr-only">
            Metrik Keuangan Hari Ini
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map(({ label, value }) => (
              <StatCard key={label} label={label} value={value} />
            ))}
          </ul>
        </section>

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

        <section
          aria-labelledby="heading-aktivitas"
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/50 px-6 py-12 text-center"
        >
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <IconHistory className="size-6" />
          </div>
          <h2 id="heading-aktivitas" className="text-base font-semibold">
            Belum ada aktivitas hari ini
          </h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Aktivitas tim operasional dan transaksi pesanan terbaru akan tercatat dan muncul di
            sini.
          </p>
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
