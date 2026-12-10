import { useState, type SyntheticEvent, type ReactNode } from 'react'
import { Head, router, usePage } from '@inertiajs/react'
import { IconDeviceFloppy } from '@tabler/icons-react'
import PhoneInput from '~/components/molecules/phone_input'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import ClosureCard from '~/components/organisms/settings/closure_card'
import OpeningHoursForm from '~/components/organisms/settings/opening_hours_form'
import SettingsNav from '~/components/organisms/settings/settings_nav'
import OwnerLayout from '~/components/templates/owner_layout'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { Switch } from '~/components/ui/switch'
import { Textarea } from '~/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle_group'
import type { Data } from '@generated/data'

export type StoreInfo = NonNullable<Data.SharedProps['store']>

const INACTIVE_DAY_OPTIONS = [30, 60, 90, 180] as const

export default function AdminStoreSettings({
  hours,
  paymentMethods,
  inactiveCustomerDays,
}: {
  hours: Data.OpeningHours
  paymentMethods: { qris: boolean; cash: boolean }
  inactiveCustomerDays: number
}) {
  const sharedStore = usePage<Data.SharedProps>().props.store
  const pageErrors = usePage().props.errors ?? {}
  const [storeForm, setStoreForm] = useState<Pick<StoreInfo, 'name' | 'whatsapp' | 'address'>>({
    name: sharedStore?.name ?? 'Umima Clean',
    whatsapp: sharedStore?.whatsapp ?? '6285157900974',
    address: sharedStore?.address ?? '',
  })
  const [storeErrors, setStoreErrors] = useState<Record<string, string>>({})
  const [isSubmittingStore, setIsSubmittingStore] = useState(false)
  const [methodsForm, setMethodsForm] = useState(paymentMethods)
  const [isSubmittingMethods, setIsSubmittingMethods] = useState(false)
  const [inactiveDays, setInactiveDays] = useState(inactiveCustomerDays)
  const [isSubmittingInactiveDays, setIsSubmittingInactiveDays] = useState(false)

  const activeStoreErrors = { ...pageErrors, ...storeErrors }

  function handleMethodsSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setIsSubmittingMethods(true)
    router.put(
      '/admin/pengaturan/pembayaran',
      { ...methodsForm },
      {
        preserveScroll: true,
        onFinish: () => setIsSubmittingMethods(false),
      }
    )
  }

  function handleInactiveDaysSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setIsSubmittingInactiveDays(true)
    router.put(
      '/admin/pengaturan/pelanggan-tidak-aktif',
      { days: inactiveDays },
      {
        preserveScroll: true,
        onFinish: () => setIsSubmittingInactiveDays(false),
      }
    )
  }

  function handleStoreSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setStoreErrors({})
    setIsSubmittingStore(true)

    router.put(
      '/admin/pengaturan/toko',
      { ...storeForm },
      {
        preserveScroll: true,
        onSuccess: () => {
          setIsSubmittingStore(false)
        },
        onError: (errs) => {
          setStoreErrors(errs)
          setIsSubmittingStore(false)
        },
        onFinish: () => {
          setIsSubmittingStore(false)
        },
      }
    )
  }

  return (
    <>
      <Head title="Pengaturan Toko" />
      <OwnerPageHeader
        title="Pengaturan Toko"
        status="Kelola profil toko, jam operasional, dan tutup sementara."
      />

      <SettingsNav active="store">
        <div className="grid items-start gap-6 xl:grid-cols-5">
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Profil toko</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleStoreSubmit} className="flex flex-col gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="store-name">Nama toko</FieldLabel>
                      <Input
                        id="store-name"
                        value={storeForm.name}
                        onChange={(e) =>
                          setStoreForm((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="Contoh: Umima Clean"
                        className="h-11"
                        required
                      />
                      {activeStoreErrors.name && <FieldError>{activeStoreErrors.name}</FieldError>}
                    </Field>

                    <PhoneInput
                      id="store-whatsapp"
                      label="WhatsApp bisnis"
                      value={storeForm.whatsapp}
                      onChange={(val) => setStoreForm((prev) => ({ ...prev, whatsapp: val }))}
                      error={activeStoreErrors.whatsapp}
                      required
                    />
                  </div>

                  <Field>
                    <FieldLabel htmlFor="store-address">Alamat toko</FieldLabel>
                    <Textarea
                      id="store-address"
                      rows={2}
                      value={storeForm.address}
                      onChange={(e) =>
                        setStoreForm((prev) => ({ ...prev, address: e.target.value }))
                      }
                      placeholder="Alamat lengkap workshop / toko..."
                      required
                    />
                    <FieldDescription>
                      Ditampilkan di footer situs, halaman kebijakan privasi, dan nota pesanan.
                    </FieldDescription>
                    {activeStoreErrors.address && (
                      <FieldError>{activeStoreErrors.address}</FieldError>
                    )}
                  </Field>

                  <div>
                    <Button
                      type="submit"
                      isDisabled={isSubmittingStore}
                      className="w-full sm:w-auto"
                    >
                      <IconDeviceFloppy aria-hidden="true" className="mr-1.5 size-4" />
                      Simpan Profil Toko
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <OpeningHoursForm hours={hours} />
          </div>

          <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
            <ClosureCard hours={hours} />

            <Card>
              <CardHeader>
                <CardTitle>Metode pembayaran</CardTitle>
                <CardDescription>
                  Aktifkan atau nonaktifkan metode pembayaran yang tersedia untuk pelanggan dan
                  kasir.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleMethodsSubmit} className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">QRIS</p>
                      <p className="text-xs text-muted-foreground">
                        Pembayaran online &amp; QRIS di kasir
                      </p>
                    </div>
                    <Switch
                      aria-label="Aktifkan QRIS"
                      isSelected={methodsForm.qris}
                      onChange={(qris) => setMethodsForm((prev) => ({ ...prev, qris }))}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Tunai</p>
                      <p className="text-xs text-muted-foreground">
                        Pembayaran tunai di kasir (walk-in)
                      </p>
                    </div>
                    <Switch
                      aria-label="Aktifkan Tunai"
                      isSelected={methodsForm.cash}
                      onChange={(cash) => setMethodsForm((prev) => ({ ...prev, cash }))}
                    />
                  </div>

                  {!methodsForm.qris && !methodsForm.cash && (
                    <p className="text-xs text-amber-700">
                      Semua metode dimatikan: pelanggan dan kasir tidak bisa memproses pembayaran.
                    </p>
                  )}

                  <div>
                    <Button
                      type="submit"
                      isDisabled={isSubmittingMethods}
                      className="w-full sm:w-auto"
                    >
                      <IconDeviceFloppy aria-hidden="true" className="mr-1.5 size-4" />
                      Simpan Metode Pembayaran
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ambang pelanggan tidak aktif</CardTitle>
                <CardDescription>
                  Pelanggan yang tidak memiliki pesanan lunas melebihi jumlah hari ini masuk segmen
                  Tidak Aktif.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInactiveDaysSubmit} className="flex flex-col gap-4">
                  <ToggleGroup
                    aria-label="Ambang hari tidak aktif"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={[String(inactiveDays)]}
                    onSelectionChange={(keys) => {
                      const first = [...keys][0]
                      if (first) {
                        setInactiveDays(Number(first))
                      }
                    }}
                    className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                  >
                    {INACTIVE_DAY_OPTIONS.map((days) => (
                      <ToggleGroupItem
                        key={days}
                        id={String(days)}
                        variant="outline"
                        className="h-11"
                      >
                        {days} hari
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>

                  <div>
                    <Button
                      type="submit"
                      isDisabled={isSubmittingInactiveDays}
                      className="w-full sm:w-auto"
                    >
                      <IconDeviceFloppy aria-hidden="true" className="mr-1.5 size-4" />
                      Simpan Ambang Hari
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </SettingsNav>
    </>
  )
}

AdminStoreSettings.layout = (page: ReactNode) => (
  <OwnerLayout active="pengaturan" title="Pengaturan Toko">
    {page}
  </OwnerLayout>
)
