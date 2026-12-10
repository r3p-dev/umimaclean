import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Form } from '@adonisjs/inertia/react'
import { Head, router, usePage } from '@inertiajs/react'
import {
  IconBrandWhatsapp,
  IconCheck,
  IconCopy,
  IconDownload,
  IconKey,
  IconSearch,
  IconSend,
  IconX,
} from '@tabler/icons-react'
import { toast } from 'sonner'
import type { OwnerCustomerListPage, OwnerCustomerRow } from '#services/owner_report_service'
import type { ComeBackReminderPreview } from '#services/reminder_service'
import { urlFor } from '~/client'
import CsrfField from '~/components/atoms/csrf_field'
import Note from '~/components/atoms/note'
import PhoneInput from '~/components/molecules/phone_input'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle_group'
import { formatRupiah } from '~/lib/format'

type Props = {
  customers: OwnerCustomerListPage
  filters: {
    search: string
    segment: string
    threshold: number
  }
}

const THRESHOLD_OPTIONS = [30, 60, 90, 180] as const

function readXsrfToken(): string {
  if (typeof document === 'undefined') {
    return ''
  }
  const match = document.cookie.split('; ').find((row) => row.startsWith('XSRF-TOKEN='))
  return match ? decodeURIComponent(match.split('=')[1] ?? '') : ''
}

function segmentBadgeVariant(segment: OwnerCustomerRow['segment']) {
  if (segment === 'inactive') {
    return 'destructive' as const
  }
  if (segment === 'new') {
    return 'default' as const
  }
  if (segment === 'active') {
    return 'secondary' as const
  }
  return 'outline' as const
}

export default function AdminCustomers({ customers, filters }: Props) {
  const { flash, props: sharedProps } = usePage()
  const whatsappEnabled = sharedProps.whatsappEnabled ?? true
  const resetResult = flash?.customerPasswordReset

  const [searchInput, setSearchInput] = useState(filters.search)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [previewItems, setPreviewItems] = useState<ComeBackReminderPreview[] | null>(null)
  const [remindedIds, setRemindedIds] = useState<number[]>([])
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [copied, setCopied] = useState(false)

  const segmentTabs = [
    { key: 'all', label: `Semua (${customers.segmentCounts.all})` },
    { key: 'inactive', label: `Tidak aktif (${customers.segmentCounts.inactive})` },
    { key: 'active', label: `Aktif (${customers.segmentCounts.active})` },
    { key: 'new', label: `Baru 30 hr (${customers.segmentCounts.new})` },
    { key: 'none', label: `Belum lunas (${customers.segmentCounts.none})` },
  ] as const

  function visitWithFilters(next: {
    search?: string
    segment?: string
    threshold?: number
    page?: number
  }) {
    router.get(
      urlFor('admin.customers.index'),
      {
        search: next.search ?? filters.search,
        segment: next.segment ?? filters.segment,
        threshold: next.threshold ?? filters.threshold,
        page: next.page ?? 1,
      },
      { preserveState: true, preserveScroll: true }
    )
  }

  function handleSearchSubmit(event: SyntheticEvent) {
    event.preventDefault()
    visitWithFilters({ search: searchInput, page: 1 })
  }

  function toggleRow(id: number, checked: boolean) {
    setSelectedIds((prev) => (checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)))
  }

  function toggleAllOnPage(checked: boolean) {
    const pageIds = customers.items.map((item) => item.id)
    if (checked) {
      setSelectedIds((prev) => [...new Set([...prev, ...pageIds])])
    } else {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)))
    }
  }

  async function openReminderPreview() {
    if (selectedIds.length === 0) {
      return
    }
    setIsLoadingPreview(true)
    try {
      const response = await fetch(urlFor('admin.customers.remind_preview'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-XSRF-TOKEN': readXsrfToken(),
        },
        body: JSON.stringify({ customerIds: selectedIds }),
      })
      if (!response.ok) {
        toast.error('Gagal memuat pratinjau pengingat.')
        return
      }
      const data = (await response.json()) as { items: ComeBackReminderPreview[] }
      setRemindedIds([])
      setPreviewItems(data.items)
    } catch {
      toast.error('Gagal memuat pratinjau pengingat.')
    } finally {
      setIsLoadingPreview(false)
    }
  }

  function handleSendBackground() {
    if (!previewItems || previewItems.length === 0) {
      return
    }
    setIsSending(true)
    router.post(
      urlFor('admin.customers.remind'),
      { customerIds: previewItems.map((item) => item.id) },
      {
        preserveScroll: true,
        onSuccess: () => {
          setPreviewItems(null)
          setSelectedIds([])
        },
        onFinish: () => setIsSending(false),
      }
    )
  }

  function handleManualClick(customerId: number) {
    setRemindedIds((prev) => (prev.includes(customerId) ? prev : [...prev, customerId]))
    void fetch(urlFor('admin.customers.remind_manual', { id: customerId }), {
      method: 'POST',
      keepalive: true,
      headers: {
        'Accept': 'application/json',
        'X-XSRF-TOKEN': readXsrfToken(),
      },
    })
  }

  async function handleCopy(password: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable; password remains selectable in UI.
    }
  }

  const allOnPageSelected =
    customers.items.length > 0 && customers.items.every((item) => selectedIds.includes(item.id))

  return (
    <>
      <Head title="Pelanggan" />
      <OwnerPageHeader
        title="Pelanggan"
        status="Riwayat belanja, segmen keaktifan, dan pengingat kembali."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={urlFor(
                'admin.exports.customers',
                {},
                {
                  qs: {
                    search: filters.search || undefined,
                    segment: filters.segment !== 'all' ? filters.segment : undefined,
                    threshold: filters.threshold,
                  },
                }
              )}
              className={buttonVariants({ variant: 'outline' })}
            >
              <IconDownload aria-hidden="true" className="mr-1.5 size-4" />
              Ekspor Excel
            </a>
            <Button
              type="button"
              isDisabled={selectedIds.length === 0 || isLoadingPreview}
              onPress={openReminderPreview}
            >
              <IconSend aria-hidden="true" className="mr-1.5 size-4" />
              Ingatkan ({selectedIds.length})
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="flex flex-col gap-4 pt-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <IconSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari nama atau nomor HP..."
                    aria-label="Cari pelanggan"
                    className="h-11 pl-9"
                  />
                </div>
                <Button type="submit" variant="outline" className="h-11">
                  Cari
                </Button>
                {filters.search && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    onPress={() => {
                      setSearchInput('')
                      visitWithFilters({ search: '', page: 1 })
                    }}
                  >
                    <IconX aria-hidden="true" className="size-4" />
                    <span className="sr-only">Hapus pencarian</span>
                  </Button>
                )}
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Ambang tidak aktif:
                </span>
                <ToggleGroup
                  aria-label="Ambang hari tidak aktif"
                  selectionMode="single"
                  disallowEmptySelection
                  selectedKeys={[String(filters.threshold)]}
                  onSelectionChange={(keys) => {
                    const first = [...keys][0]
                    if (first) {
                      visitWithFilters({ threshold: Number(first), page: 1 })
                    }
                  }}
                  className="flex gap-1"
                >
                  {THRESHOLD_OPTIONS.map((days) => (
                    <ToggleGroupItem
                      key={days}
                      id={String(days)}
                      variant="outline"
                      className="h-9 px-2.5 text-xs"
                    >
                      {days} hr
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {segmentTabs.map((tab) => {
                const isActive = filters.segment === tab.key
                return (
                  <Button
                    key={tab.key}
                    type="button"
                    size="sm"
                    variant={isActive ? 'default' : 'outline'}
                    onPress={() => visitWithFilters({ segment: tab.key, page: 1 })}
                  >
                    {tab.label}
                  </Button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {customers.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Tidak ada pelanggan yang cocok dengan filter ini.
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                        <th className="w-10 px-4 py-3">
                          <Checkbox
                            aria-label="Pilih semua di halaman ini"
                            isSelected={allOnPageSelected}
                            onChange={toggleAllOnPage}
                          />
                        </th>
                        <th className="px-3 py-3">Pelanggan</th>
                        <th className="px-3 py-3">Area</th>
                        <th className="px-3 py-3">Pesanan lunas</th>
                        <th className="px-3 py-3">Total belanja</th>
                        <th className="px-3 py-3">Uang tertahan</th>
                        <th className="px-3 py-3">Pertama / Terakhir</th>
                        <th className="px-3 py-3">Segmen</th>
                        <th className="px-3 py-3">Terakhir diingatkan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {customers.items.map((customer) => (
                        <tr key={customer.id}>
                          <td className="px-4 py-3">
                            <Checkbox
                              aria-label={`Pilih ${customer.fullName}`}
                              isSelected={selectedIds.includes(customer.id)}
                              onChange={(checked) => toggleRow(customer.id, checked)}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium">{customer.fullName}</span>
                              {!customer.isRegistered && (
                                <Badge variant="outline" className="text-xs">
                                  Belum daftar
                                </Badge>
                              )}
                            </div>
                            <p className="font-mono text-xs text-muted-foreground">
                              {customer.phoneMasked}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-muted-foreground">
                            {customer.area ?? '—'}
                          </td>
                          <td className="px-3 py-3 tabular-nums">{customer.paidOrderCount}</td>
                          <td className="px-3 py-3 font-medium tabular-nums">
                            {formatRupiah(customer.totalSpent)}
                          </td>
                          <td className="px-3 py-3 tabular-nums">
                            {customer.moneyHeld > 0 ? (
                              <span className="font-semibold text-destructive">
                                {formatRupiah(customer.moneyHeld)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-muted-foreground">
                            {customer.firstPaidAtLabel && customer.lastPaidAtLabel
                              ? `${customer.firstPaidAtLabel} · ${customer.lastPaidAtLabel}`
                              : '—'}
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant={segmentBadgeVariant(customer.segment)}>
                              {customer.segmentLabel}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 text-xs text-muted-foreground">
                            {customer.lastRemindedAtLabel ?? 'Belum pernah'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y divide-border lg:hidden">
                  {customers.items.map((customer) => (
                    <li key={customer.id} className="flex items-start gap-3 p-4">
                      <Checkbox
                        aria-label={`Pilih ${customer.fullName}`}
                        isSelected={selectedIds.includes(customer.id)}
                        onChange={(checked) => toggleRow(customer.id, checked)}
                        className="mt-1"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{customer.fullName}</span>
                            {!customer.isRegistered && (
                              <Badge variant="outline" className="text-xs">
                                Belum daftar
                              </Badge>
                            )}
                          </div>
                          <Badge variant={segmentBadgeVariant(customer.segment)}>
                            {customer.segmentLabel}
                          </Badge>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground">
                          {customer.phoneMasked}
                          {customer.area ? ` · ${customer.area}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                          <span>
                            {customer.paidOrderCount} lunas ·{' '}
                            <strong className="tabular-nums">
                              {formatRupiah(customer.totalSpent)}
                            </strong>
                          </span>
                          {customer.moneyHeld > 0 && (
                            <span className="font-semibold text-destructive tabular-nums">
                              Tertahan: {formatRupiah(customer.moneyHeld)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Diingatkan: {customer.lastRemindedAtLabel ?? 'Belum pernah'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {customers.meta.lastPage > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Halaman {customers.meta.currentPage} dari {customers.meta.lastPage} (
                  {customers.meta.total} pelanggan)
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    isDisabled={customers.meta.currentPage <= 1}
                    onPress={() => visitWithFilters({ page: customers.meta.currentPage - 1 })}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    isDisabled={customers.meta.currentPage >= customers.meta.lastPage}
                    onPress={() => visitWithFilters({ page: customers.meta.currentPage + 1 })}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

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

      <Dialog
        isOpen={previewItems !== null}
        onOpenChange={(open) => !open && setPreviewItems(null)}
      >
        <DialogHeader>
          <DialogTitle>Pratinjau Pengingat Kembali</DialogTitle>
          <DialogDescription>
            {whatsappEnabled
              ? 'Pesan akan dikirim satu per satu di latar belakang dengan jeda acak 5–15 detik.'
              : 'WhatsApp otomatis dimatikan. Klik tombol WhatsApp untuk setiap pelanggan untuk mengirim dan mencatat pengingat.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-80 flex-col gap-3 overflow-y-auto">
          {previewItems?.map((item) => {
            const isReminded = remindedIds.includes(item.id)
            return (
              <div key={item.id} className="rounded-lg border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{item.fullName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{item.phoneMasked}</p>
                  </div>
                  {!whatsappEnabled &&
                    (isReminded ? (
                      <Badge variant="secondary">Sudah diingatkan</Badge>
                    ) : (
                      <a
                        href={item.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleManualClick(item.id)}
                        className={buttonVariants({ size: 'sm', variant: 'outline' })}
                      >
                        <IconBrandWhatsapp aria-hidden="true" className="mr-1.5 size-4" />
                        Kirim WA
                      </a>
                    ))}
                </div>
                <p className="mt-2 rounded bg-muted/60 p-2 text-xs text-foreground">{item.text}</p>
              </div>
            )
          })}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onPress={() => {
              setPreviewItems(null)
              if (remindedIds.length > 0) {
                router.reload({ only: ['customers'] })
              }
            }}
          >
            Tutup
          </Button>
          {whatsappEnabled && (
            <Button type="button" isDisabled={isSending} onPress={handleSendBackground}>
              <IconSend aria-hidden="true" className="mr-1.5 size-4" />
              {isSending ? 'Menjadwalkan…' : 'Kirim Pengingat'}
            </Button>
          )}
        </DialogFooter>
      </Dialog>
    </>
  )
}

AdminCustomers.layout = (page: ReactNode) => (
  <OwnerLayout active="pelanggan" title="Pelanggan">
    {page}
  </OwnerLayout>
)
