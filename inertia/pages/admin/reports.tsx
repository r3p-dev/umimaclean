import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Head, router } from '@inertiajs/react'
import {
  IconCash,
  IconChartBar,
  IconCoin,
  IconDownload,
  IconPencil,
  IconPlus,
  IconReceipt,
  IconTrash,
  IconWallet,
} from '@tabler/icons-react'
import type { CostCategory } from '#enums/cost_category_enum'
import type { OperatingCostRow, OwnerReport } from '#services/owner_report_service'
import { urlFor } from '~/client'
import StatCard from '~/components/molecules/stat_card'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { formatRupiah } from '~/lib/format'

type CategoryOption = {
  value: CostCategory
  label: string
}

type Props = {
  report: OwnerReport
  categories: CategoryOption[]
}

type CostModalState =
  | { kind: 'create' }
  | { kind: 'edit'; cost: OperatingCostRow }
  | { kind: 'delete'; cost: OperatingCostRow }
  | null

function shiftIsoDate(isoDate: string, daysDelta: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day + daysDelta))
  return utc.toISOString().slice(0, 10)
}

export default function AdminReports({ report, categories }: Props) {
  const [startDate, setStartDate] = useState(report.period.startDate)
  const [endDate, setEndDate] = useState(report.period.endDate)
  const [modal, setModal] = useState<CostModalState>(null)

  const [costCategory, setCostCategory] = useState<CostCategory>(categories[0]?.value ?? 'other')
  const [costNote, setCostNote] = useState('')
  const [costAmount, setCostAmount] = useState('')
  const [costDate, setCostDate] = useState(report.period.endDate)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)

  function applyPeriod(nextStart: string, nextEnd: string) {
    setStartDate(nextStart)
    setEndDate(nextEnd)
    router.get(
      urlFor('admin.reports.index'),
      { startDate: nextStart, endDate: nextEnd },
      { preserveState: true, preserveScroll: true }
    )
  }

  function handlePeriodSubmit(event: SyntheticEvent) {
    event.preventDefault()
    applyPeriod(startDate, endDate)
  }

  function openCreateCost() {
    setCostCategory(categories[0]?.value ?? 'other')
    setCostNote('')
    setCostAmount('')
    setCostDate(report.period.endDate)
    setErrors({})
    setModal({ kind: 'create' })
  }

  function openEditCost(cost: OperatingCostRow) {
    setCostCategory(cost.category)
    setCostNote(cost.note)
    setCostAmount(String(cost.amount))
    setCostDate(cost.costDate)
    setErrors({})
    setModal({ kind: 'edit', cost })
  }

  function handleSaveCost(event: SyntheticEvent) {
    event.preventDefault()
    setIsBusy(true)
    setErrors({})

    const payload = {
      category: costCategory,
      note: costNote,
      amount: Number(costAmount),
      costDate,
    }

    if (modal?.kind === 'edit') {
      router.put(urlFor('admin.reports.costs.update', { id: modal.cost.id }), payload, {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => setErrors(errs),
        onFinish: () => setIsBusy(false),
      })
      return
    }

    router.post(urlFor('admin.reports.costs.store'), payload, {
      preserveScroll: true,
      onSuccess: () => setModal(null),
      onError: (errs) => setErrors(errs),
      onFinish: () => setIsBusy(false),
    })
  }

  function handleDeleteCost() {
    if (modal?.kind !== 'delete') {
      return
    }
    setIsBusy(true)
    router.delete(urlFor('admin.reports.costs.destroy', { id: modal.cost.id }), {
      preserveScroll: true,
      onSuccess: () => setModal(null),
      onFinish: () => setIsBusy(false),
    })
  }

  const maxDailyRevenue = Math.max(1, ...report.dailyRevenue.map((day) => day.revenue))
  const totalMixAmount = report.paymentMix.reduce((sum, item) => sum + item.amount, 0)
  const exportUrl = urlFor(
    'admin.exports.reports',
    {},
    { qs: { startDate: report.period.startDate, endDate: report.period.endDate } }
  )

  return (
    <>
      <Head title="Laporan" />
      <OwnerPageHeader
        title="Laporan"
        status="Pendapatan, layanan teratas, komposisi pembayaran, biaya operasional, dan laba."
        actions={
          <a href={exportUrl} className={buttonVariants({ variant: 'outline' })}>
            <IconDownload aria-hidden="true" className="mr-1.5 size-4" />
            Ekspor Excel
          </a>
        }
      />

      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="flex flex-col gap-4 pt-6">
            <form
              onSubmit={handlePeriodSubmit}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <Field className="flex-1">
                <FieldLabel htmlFor="report-start-date">Dari tanggal</FieldLabel>
                <Input
                  id="report-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-11"
                />
              </Field>
              <Field className="flex-1">
                <FieldLabel htmlFor="report-end-date">Sampai tanggal</FieldLabel>
                <Input
                  id="report-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-11"
                />
              </Field>
              <Button type="submit" className="h-11 shrink-0">
                Terapkan periode
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onPress={() => applyPeriod(report.period.endDate, report.period.endDate)}
              >
                Hari ini
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onPress={() =>
                  applyPeriod(shiftIsoDate(report.period.endDate, -6), report.period.endDate)
                }
              >
                7 hari terakhir
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onPress={() =>
                  applyPeriod(shiftIsoDate(report.period.endDate, -29), report.period.endDate)
                }
              >
                30 hari terakhir
              </Button>
            </div>
          </CardContent>
        </Card>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Pendapatan"
            value={formatRupiah(report.totals.revenue)}
            icon={IconReceipt}
          />
          <StatCard
            label={`Uang diterima (${report.totals.paidTransactions} lunas)`}
            value={formatRupiah(report.totals.moneyReceived)}
            icon={IconCash}
          />
          <StatCard
            label="Biaya operasional"
            value={formatRupiah(report.totals.operatingCosts)}
            icon={IconWallet}
          />
          <StatCard
            label="Laba bersih"
            value={formatRupiah(report.totals.profit)}
            icon={IconCoin}
          />
        </ul>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconChartBar className="size-5" />
                Pendapatan per Hari
              </CardTitle>
              <CardDescription>
                Berdasarkan pembayaran lunas (zona waktu Asia/Jakarta).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.dailyRevenue.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Tidak ada data pada periode ini.
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {report.dailyRevenue.map((day) => {
                    const widthPercent =
                      day.revenue > 0
                        ? Math.max(4, Math.round((day.revenue / maxDailyRevenue) * 100))
                        : 0
                    return (
                      <li key={day.date} className="flex items-center gap-3 text-xs">
                        <span className="w-14 shrink-0 text-muted-foreground tabular-nums">
                          {day.dateLabel}
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right font-medium tabular-nums">
                          {formatRupiah(day.revenue)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Komposisi Pembayaran</CardTitle>
              <CardDescription>Perbandingan transaksi lunas QRIS vs Tunai.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {report.paymentMix.map((mix) => {
                const percent =
                  totalMixAmount > 0 ? Math.round((mix.amount / totalMixAmount) * 100) : 0
                return (
                  <div key={mix.method} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {mix.label}{' '}
                        <span className="text-xs text-muted-foreground">
                          ({mix.count} transaksi)
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(mix.amount)} ({percent}%)
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-muted">
                      <div
                        className={
                          mix.method === 'qris'
                            ? 'h-full rounded-full bg-primary'
                            : 'h-full rounded-full bg-foreground/60'
                        }
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Layanan Teratas</CardTitle>
            <CardDescription>
              Dihitung dari tagihan aktif pada pesanan lunas di periode terpilih.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.topServices.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Belum ada layanan terjual pada periode ini.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {report.topServices.map((service) => (
                  <li
                    key={service.serviceName}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{service.serviceName}</p>
                      <p className="text-xs text-muted-foreground">{service.itemCount} item</p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatRupiah(service.totalRevenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Biaya Operasional</CardTitle>
              <CardDescription>
                Total periode ini: {formatRupiah(report.totals.operatingCosts)}
              </CardDescription>
            </div>
            <Button type="button" onPress={openCreateCost}>
              <IconPlus aria-hidden="true" className="mr-1.5 size-4" />
              Tambah biaya
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {report.operatingCosts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Belum ada biaya operasional pada periode ini.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {report.operatingCosts.map((cost) => (
                  <li
                    key={cost.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{cost.categoryLabel}</Badge>
                        <span className="text-xs text-muted-foreground">{cost.costDateLabel}</span>
                      </div>
                      <p className="text-sm font-medium">{cost.note}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(cost.amount)}
                      </span>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Ubah biaya ${cost.note}`}
                          onPress={() => openEditCost(cost)}
                        >
                          <IconPencil aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Hapus biaya ${cost.note}`}
                          onPress={() => setModal({ kind: 'delete', cost })}
                        >
                          <IconTrash aria-hidden="true" className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        isOpen={modal?.kind === 'create' || modal?.kind === 'edit'}
        onOpenChange={(open) => !open && setModal(null)}
      >
        <DialogHeader>
          <DialogTitle>
            {modal?.kind === 'edit' ? 'Ubah biaya operasional' : 'Tambah biaya operasional'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSaveCost} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="cost-category">Kategori</FieldLabel>
            <select
              id="cost-category"
              value={costCategory}
              onChange={(e) => setCostCategory(e.target.value as CostCategory)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            {errors.category && <FieldError>{errors.category}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="cost-date">Tanggal</FieldLabel>
            <Input
              id="cost-date"
              type="date"
              value={costDate}
              onChange={(e) => setCostDate(e.target.value)}
              required
              className="h-11"
            />
            {errors.costDate && <FieldError>{errors.costDate}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="cost-amount">Nominal (Rp)</FieldLabel>
            <Input
              id="cost-amount"
              type="number"
              min={1}
              step={1}
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              required
              className="h-11"
            />
            {errors.amount && <FieldError>{errors.amount}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="cost-note">Catatan</FieldLabel>
            <Input
              id="cost-note"
              value={costNote}
              onChange={(e) => setCostNote(e.target.value)}
              placeholder="Contoh: Beli sabun sepatu 5 liter"
              required
              className="h-11"
            />
            {errors.note && <FieldError>{errors.note}</FieldError>}
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onPress={() => setModal(null)}>
              Batal
            </Button>
            <Button type="submit" isDisabled={isBusy}>
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog isOpen={modal?.kind === 'delete'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogHeader>
          <DialogTitle>Hapus biaya operasional?</DialogTitle>
          <DialogDescription>
            Catatan biaya &ldquo;{modal?.kind === 'delete' ? modal.cost.note : ''}&rdquo; akan
            dihapus dan tindakan ini dicatat sebagai sensitif di log aktivitas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onPress={() => setModal(null)}>
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            isDisabled={isBusy}
            onPress={handleDeleteCost}
          >
            Hapus
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  )
}

AdminReports.layout = (page: ReactNode) => (
  <OwnerLayout active="laporan" title="Laporan">
    {page}
  </OwnerLayout>
)
