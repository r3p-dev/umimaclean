import { useEffect, useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react'
import { Head, router, usePage } from '@inertiajs/react'
import {
  IconCamera,
  IconCheck,
  IconMinus,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUserCheck,
} from '@tabler/icons-react'
import type { Data } from '@generated/data'
import { urlFor } from '~/client'
import PhoneInput from '~/components/molecules/phone_input'
import PlaceSearch from '~/components/molecules/place_search'
import PinPicker from '~/components/organisms/pin_picker'
import StaffLayout from '~/components/templates/staff_layout'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { Textarea } from '~/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle_group'
import type { MapPoint } from '~/lib/map/area_map'

const DRAFT_STORAGE_KEY = 'umima_walk_in_draft_v1'
const MAX_INTAKE_PHOTOS = 3

type PrimaryAddress = {
  id: number
  label: string
  recipientName: string
  recipientPhone: string
  addressText: string
  details: string | null
  lat: number
  lng: number
  street: string | null
  kelurahan: string | null
  kecamatan: string
  city: string
}

type LookupResult =
  | {
      found: true
      userId: number
      name: string
      phone: string
      primaryAddress: PrimaryAddress | null
    }
  | { found: false; phone: string }

type WalkInDraft = {
  phone: string
  name: string
  shoeCount: number
  bagCount: number
  helmetCount: number
  returnMethod: 'store' | 'delivery'
  deliveryAddressMode: 'primary' | 'typed'
  deliveryAddressText: string
  deliveryDetails: string
  deliveryPoint: MapPoint
  note: string
  lookup: LookupResult | null
}

type Props = {
  shapes: Data.ServiceAreaShape[]
  tilesUrl: string | null
  devWarning: string | null
  shopCenter: MapPoint
}

function emptyDraft(fallbackCenter: MapPoint): WalkInDraft {
  return {
    phone: '',
    name: '',
    shoeCount: 1,
    bagCount: 0,
    helmetCount: 0,
    returnMethod: 'store',
    deliveryAddressMode: 'typed',
    deliveryAddressText: '',
    deliveryDetails: '',
    deliveryPoint: fallbackCenter,
    note: '',
    lookup: null,
  }
}

function readDraft(fallbackCenter: MapPoint): WalkInDraft {
  if (typeof window === 'undefined') return emptyDraft(fallbackCenter)
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return emptyDraft(fallbackCenter)
    const parsed = JSON.parse(raw) as Partial<WalkInDraft>
    return {
      phone: parsed.phone ?? '',
      name: parsed.name ?? '',
      shoeCount: typeof parsed.shoeCount === 'number' ? parsed.shoeCount : 1,
      bagCount: typeof parsed.bagCount === 'number' ? parsed.bagCount : 0,
      helmetCount: typeof parsed.helmetCount === 'number' ? parsed.helmetCount : 0,
      returnMethod: parsed.returnMethod === 'delivery' ? 'delivery' : 'store',
      deliveryAddressMode: parsed.deliveryAddressMode === 'primary' ? 'primary' : 'typed',
      deliveryAddressText: parsed.deliveryAddressText ?? '',
      deliveryDetails: parsed.deliveryDetails ?? '',
      deliveryPoint:
        parsed.deliveryPoint &&
        typeof parsed.deliveryPoint.lat === 'number' &&
        typeof parsed.deliveryPoint.lng === 'number'
          ? parsed.deliveryPoint
          : fallbackCenter,
      note: parsed.note ?? '',
      lookup: parsed.lookup ?? null,
    }
  } catch {
    return emptyDraft(fallbackCenter)
  }
}

function makeRequestKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `walkin-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function ItemStepper({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: number
  onChange: (next: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Kurangi ${label}`}
          isDisabled={value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          className="size-11"
        >
          <IconMinus className="size-4" />
        </Button>
        <Input
          id={id}
          type="number"
          min={0}
          max={20}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10)
            onChange(Number.isNaN(parsed) ? 0 : Math.min(20, Math.max(0, parsed)))
          }}
          className="h-11 w-16 text-center font-mono"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Tambah ${label}`}
          isDisabled={value >= 20}
          onClick={() => onChange(Math.min(20, value + 1))}
          className="size-11"
        >
          <IconPlus className="size-4" />
        </Button>
      </div>
    </div>
  )
}

export default function StaffWalkIn({ shapes, tilesUrl, devWarning, shopCenter }: Props) {
  const { errors = {} } = usePage<{ errors?: Record<string, string> }>().props
  const [draft, setDraft] = useState<WalkInDraft>(() => readDraft(shopCenter))
  const {
    phone,
    name,
    shoeCount,
    bagCount,
    helmetCount,
    returnMethod,
    deliveryAddressMode,
    deliveryAddressText,
    deliveryDetails,
    deliveryPoint,
    note,
    lookup,
  } = draft

  function patchDraft(patch: Partial<WalkInDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const [pinTarget, setPinTarget] = useState<MapPoint | null>(null)
  const [isLookingUp, setIsLookingUp] = useState(false)
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [requestKey, setRequestKey] = useState(makeRequestKey)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const photosRef = useRef(photos)

  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  useEffect(() => {
    return () => {
      for (const item of photosRef.current) URL.revokeObjectURL(item.url)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    } catch {
      // Ignore storage quota errors.
    }
  }, [draft])

  async function lookupCustomer(rawPhone: string) {
    const trimmed = rawPhone.replace(/\D/g, '')
    if (trimmed.length < 8) {
      patchDraft({ lookup: null })
      return
    }
    setIsLookingUp(true)
    try {
      const response = await fetch(urlFor('staff.walkin.lookup', {}, { qs: { phone: trimmed } }), {
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) return
      const result = (await response.json()) as LookupResult
      if (result.found) {
        patchDraft({
          lookup: result,
          name: result.name,
          deliveryAddressMode: result.primaryAddress ? 'primary' : 'typed',
        })
      } else {
        patchDraft({ lookup: result, deliveryAddressMode: 'typed' })
      }
    } finally {
      setIsLookingUp(false)
    }
  }

  function handlePhotoPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (files.length === 0) return
    setPhotos((prev) => {
      const remaining = MAX_INTAKE_PHOTOS - prev.length
      const next = files.slice(0, Math.max(0, remaining)).map((file) => ({
        file,
        url: URL.createObjectURL(file),
      }))
      return [...prev, ...next]
    })
    e.target.value = ''
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      const removed = prev[index]
      if (removed) URL.revokeObjectURL(removed.url)
      return prev.filter((_, i) => i !== index)
    })
  }

  function resetDraft() {
    for (const item of photos) URL.revokeObjectURL(item.url)
    setDraft(emptyDraft(shopCenter))
    setPinTarget(null)
    setPhotos([])
    setRequestKey(makeRequestKey())
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
    }
  }

  function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData()
    formData.append('phone', phone)
    if (name.trim()) formData.append('name', name.trim())
    formData.append('shoeCount', String(shoeCount))
    formData.append('bagCount', String(bagCount))
    formData.append('helmetCount', String(helmetCount))
    formData.append('returnMethod', returnMethod)
    if (returnMethod === 'delivery') {
      const hasPrimary = Boolean(lookup?.found && lookup.primaryAddress)
      const mode = hasPrimary && deliveryAddressMode === 'primary' ? 'primary' : 'typed'
      formData.append('deliveryAddressMode', mode)
      if (mode === 'primary' && lookup?.found && lookup.primaryAddress) {
        formData.append('deliveryAddressId', String(lookup.primaryAddress.id))
      } else {
        formData.append('deliveryAddressText', deliveryAddressText)
        if (deliveryDetails.trim()) formData.append('deliveryDetails', deliveryDetails.trim())
        formData.append('deliveryLat', String(deliveryPoint.lat))
        formData.append('deliveryLng', String(deliveryPoint.lng))
      }
    }
    if (note.trim()) formData.append('note', note.trim())
    formData.append('requestKey', requestKey)
    for (const item of photos) {
      formData.append('photos', item.file)
    }

    setIsSubmitting(true)
    router.post(urlFor('staff.walkin.store'), formData, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY)
        }
      },
      onFinish: () => setIsSubmitting(false),
    })
  }

  const totalItems = shoeCount + bagCount + helmetCount
  const primaryAddress = lookup?.found ? lookup.primaryAddress : null
  const showTypedAddress =
    returnMethod === 'delivery' && (!primaryAddress || deliveryAddressMode === 'typed')

  return (
    <StaffLayout active="transaksi">
      <Head title="Transaksi Walk-in" />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Transaksi Walk-in</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Catat barang pelanggan di toko, ambil 1–3 foto penerimaan, lalu lanjut ke pemeriksaan.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={resetDraft} className="min-h-11">
            Bersihkan formulir
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data Pelanggan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <PhoneInput
                    id="phone"
                    name="phone"
                    label="Nomor WhatsApp"
                    value={phone}
                    onChange={(digits) => {
                      const clearLookup = Boolean(lookup && lookup.phone !== `62${digits}`)
                      patchDraft({
                        phone: digits,
                        ...(clearLookup ? { lookup: null } : {}),
                      })
                    }}
                    error={errors.phone}
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  isDisabled={isLookingUp || phone.replace(/\D/g, '').length < 8}
                  onClick={() => void lookupCustomer(phone)}
                  className="min-h-11 shrink-0"
                >
                  <IconSearch className="size-4" />
                  {isLookingUp ? 'Mencari…' : 'Cari pelanggan'}
                </Button>
              </div>

              {lookup?.found && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm">
                  <Badge variant="secondary" className="gap-1">
                    <IconUserCheck className="size-3.5" />
                    Akun ditemukan
                  </Badge>
                  <span className="font-medium">{lookup.name}</span>
                  {lookup.primaryAddress && (
                    <span className="text-muted-foreground">
                      · Alamat utama: {lookup.primaryAddress.label} (Kec.{' '}
                      {lookup.primaryAddress.kecamatan})
                    </span>
                  )}
                </div>
              )}

              <Field data-invalid={errors.name ? true : undefined}>
                <FieldLabel htmlFor="name">Nama pelanggan</FieldLabel>
                <Input
                  id="name"
                  name="name"
                  value={name}
                  onChange={(e) => patchDraft({ name: e.target.value })}
                  readOnly={Boolean(lookup?.found)}
                  placeholder="Nama lengkap pelanggan"
                  maxLength={80}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  className="h-11"
                  required={!lookup?.found}
                />
                {lookup?.found && (
                  <FieldDescription>Diambil otomatis dari akun pelanggan.</FieldDescription>
                )}
                {errors.name && <FieldError id="name-error">{errors.name}</FieldError>}
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Jumlah Barang{' '}
                <span className="font-normal text-muted-foreground">({totalItems} item)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <ItemStepper
                id="shoeCount"
                label="Sepatu"
                value={shoeCount}
                onChange={(v) => patchDraft({ shoeCount: v })}
              />
              <ItemStepper
                id="bagCount"
                label="Tas"
                value={bagCount}
                onChange={(v) => patchDraft({ bagCount: v })}
              />
              <ItemStepper
                id="helmetCount"
                label="Helm"
                value={helmetCount}
                onChange={(v) => patchDraft({ helmetCount: v })}
              />
              {errors.shoeCount && <FieldError>{errors.shoeCount}</FieldError>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pengembalian</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ToggleGroup
                aria-label="Metode pengembalian"
                variant="outline"
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[returnMethod]}
                onSelectionChange={(keys) => {
                  const next = String([...keys][0])
                  if (next === 'store' || next === 'delivery') patchDraft({ returnMethod: next })
                }}
                className="w-full"
              >
                <ToggleGroupItem id="store" className="min-h-11 flex-1">
                  Ambil di toko
                </ToggleGroupItem>
                <ToggleGroupItem id="delivery" className="min-h-11 flex-1">
                  Antar ke alamat
                </ToggleGroupItem>
              </ToggleGroup>

              {returnMethod === 'delivery' && primaryAddress && (
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Pilih alamat antar</span>
                  <ToggleGroup
                    aria-label="Sumber alamat antar"
                    variant="outline"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={[deliveryAddressMode]}
                    onSelectionChange={(keys) => {
                      const next = String([...keys][0])
                      if (next === 'primary' || next === 'typed') {
                        patchDraft({ deliveryAddressMode: next })
                      }
                    }}
                    className="w-full"
                  >
                    <ToggleGroupItem id="primary" className="min-h-11 flex-1">
                      Alamat utama ({primaryAddress.label})
                    </ToggleGroupItem>
                    <ToggleGroupItem id="typed" className="min-h-11 flex-1">
                      Alamat baru
                    </ToggleGroupItem>
                  </ToggleGroup>
                  {deliveryAddressMode === 'primary' && (
                    <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
                      <p className="font-medium">{primaryAddress.addressText}</p>
                      <p className="text-muted-foreground">
                        Kec. {primaryAddress.kecamatan}, {primaryAddress.city}
                      </p>
                    </div>
                  )}
                  {errors.deliveryAddressId && <FieldError>{errors.deliveryAddressId}</FieldError>}
                </div>
              )}

              {showTypedAddress && (
                <div className="flex flex-col gap-4">
                  <PlaceSearch
                    text={deliveryAddressText}
                    onTextChange={(v) => patchDraft({ deliveryAddressText: v })}
                    near={deliveryPoint}
                    error={errors.deliveryAddressText}
                    onPick={(point) => {
                      patchDraft({ deliveryPoint: point })
                      setPinTarget(point)
                    }}
                  />
                  <Field data-invalid={errors.deliveryDetails ? true : undefined}>
                    <FieldLabel htmlFor="deliveryDetails">
                      Detail alamat{' '}
                      <span className="font-normal text-muted-foreground">(opsional)</span>
                    </FieldLabel>
                    <Input
                      id="deliveryDetails"
                      value={deliveryDetails}
                      onChange={(e) => patchDraft({ deliveryDetails: e.target.value })}
                      placeholder="Patokan, blok, atau warna pagar"
                      maxLength={160}
                      className="h-11"
                    />
                  </Field>
                  <PinPicker
                    point={deliveryPoint}
                    addressText={deliveryAddressText}
                    target={pinTarget}
                    onTargetChange={setPinTarget}
                    onPointChange={(point) => patchDraft({ deliveryPoint: point })}
                    shapes={shapes}
                    tilesUrl={tilesUrl}
                    devWarning={devWarning}
                    error={errors.deliveryAddress ?? errors.deliveryLat ?? errors.deliveryLng}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Foto Penerimaan & Catatan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Field data-invalid={errors.photos ? true : undefined}>
                <FieldLabel htmlFor="intake-photos">Foto barang (1–3 foto)</FieldLabel>
                <FieldDescription>
                  Ambil foto kondisi awal barang di kasir. Foto tidak disimpan di draf browser.
                </FieldDescription>
                <input
                  ref={fileInputRef}
                  id="intake-photos"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  multiple
                  onChange={handlePhotoPick}
                  className="sr-only"
                />
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    isDisabled={photos.length >= MAX_INTAKE_PHOTOS}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-11"
                  >
                    <IconCamera className="size-4" />
                    {photos.length === 0
                      ? 'Ambil foto penerimaan'
                      : `Tambah foto (${photos.length}/${MAX_INTAKE_PHOTOS})`}
                  </Button>
                </div>
                {photos.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    {photos.map((item, idx) => (
                      <div
                        key={item.url}
                        className="relative overflow-hidden rounded-lg border border-border bg-muted"
                      >
                        <img
                          src={item.url}
                          alt={`Foto penerimaan ${idx + 1}`}
                          className="aspect-square w-full object-cover"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          aria-label={`Hapus foto ${idx + 1}`}
                          onClick={() => removePhoto(idx)}
                          className="absolute top-1.5 right-1.5 size-9"
                        >
                          <IconTrash className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                {errors.photos && <FieldError>{errors.photos}</FieldError>}
              </Field>

              <Field data-invalid={errors.note ? true : undefined}>
                <FieldLabel htmlFor="note">
                  Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
                </FieldLabel>
                <Textarea
                  id="note"
                  value={note}
                  onChange={(e) => patchDraft({ note: e.target.value })}
                  maxLength={300}
                  rows={3}
                  placeholder="Catatan khusus kondisi atau permintaan pelanggan"
                />
                {errors.note && <FieldError>{errors.note}</FieldError>}
              </Field>
            </CardContent>
          </Card>

          <Button
            type="submit"
            size="lg"
            isDisabled={isSubmitting || totalItems < 1 || photos.length < 1}
            className="min-h-12 w-full"
          >
            <IconCheck className="size-4" />
            {isSubmitting ? 'Menyimpan…' : 'Simpan & Lanjut ke Pemeriksaan'}
          </Button>
        </form>
      </div>
    </StaffLayout>
  )
}
