import { useState, type ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import { cn } from 'cn'
import type { Data } from '@generated/data'
import { urlFor } from '~/client'
import CsrfField from '~/components/atoms/csrf_field'
import PhoneInput from '~/components/molecules/phone_input'
import PlaceSearch from '~/components/molecules/place_search'
import PinPicker from '~/components/organisms/pin_picker'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { Button, buttonVariants } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle_group'
import type { MapPoint } from '~/lib/map/area_map'
import { customerAccountItems } from '~/lib/navigation/customer_links'

// CUST-3: "Rumah", "Kantor" or a label the customer types.
const LABELS = ['Rumah', 'Kantor'] as const
const CUSTOM_LABEL = 'Lainnya'
const SECTION = 'flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6'
const SECTION_TITLE = 'text-lg leading-snug font-bold'
// Alun-alun Bandung: where a new address's pin starts.
const NEW_PIN_START: MapPoint = { lat: -6.9218, lng: 107.6098 }

// CUST-14: add or edit one address on one page (D109): contact, then the address text (which is also
// the place search), other details and the map pin, then the label. The server checks the pin and
// reads the area under it again on save (AREA-4).
export default function AddressForm({
  address,
  addressCount,
  isFirstAddress,
  returnTo = null,
  shapes,
  tilesUrl,
  devWarning,
}: {
  address: Data.Address | null
  addressCount: number
  isFirstAddress: boolean
  returnTo?: 'pesan' | null
  shapes: Data.ServiceAreaShape[]
  tilesUrl: string | null
  devWarning: string | null
}) {
  const user = usePage().props.user
  const isPreset = LABELS.some((label) => label === address?.label)
  const [labelChoice, setLabelChoice] = useState<string>(
    address ? (isPreset ? address.label : CUSTOM_LABEL) : 'Rumah'
  )
  const [customLabel, setCustomLabel] = useState(address && !isPreset ? address.label : '')
  // The point under the pin, which ranks the place search, and where a search or the device's
  // location moves the pin to.
  // Only the point: the pin is sent as the coverage check's query string.
  const [pin, setPin] = useState<MapPoint>(
    address ? { lat: address.lat, lng: address.lng } : NEW_PIN_START
  )
  const [pinTarget, setPinTarget] = useState<MapPoint | null>(null)
  const [addressText, setAddressText] = useState(address?.addressText ?? '')
  const isPrimaryLocked = isFirstAddress || (address?.isPrimary ?? false)
  const title = address ? 'Ubah alamat' : 'Tambah alamat'

  const back =
    returnTo === 'pesan'
      ? { label: 'Pesan penjemputan', href: urlFor('customer.orders.create') }
      : { label: 'Alamat', href: urlFor('customer.addresses.index') }

  function renderFields({
    errors,
    processing,
    clearErrors,
  }: {
    errors: Record<string, string | undefined>
    processing: boolean
    clearErrors: (...fields: ('lat' | 'lng')[]) => void
  }) {
    function movePin(point: MapPoint) {
      setPin(point)
      // The pin has arrived: a map mounted later (the layout switching between phone and desktop)
      // must start from here, not jump back to an old search result.
      setPinTarget(null)
      // A save refused for the old pin no longer applies to the new one (D109).
      clearErrors('lat', 'lng')
    }

    return (
      <>
        <CsrfField />
        {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
        <div className="flex flex-col gap-4">
          <section aria-labelledby="contact-title" className={SECTION}>
            <h3 id="contact-title" className={SECTION_TITLE}>
              Kontak
            </h3>
            <Field data-invalid={errors.recipientName ? true : undefined}>
              <FieldLabel htmlFor="recipientName">Nama penerima</FieldLabel>
              <Input
                id="recipientName"
                name="recipientName"
                autoComplete="name"
                defaultValue={address?.recipientName ?? user?.fullName}
                maxLength={80}
                required
                aria-invalid={errors.recipientName ? true : undefined}
                aria-describedby={errors.recipientName ? 'recipientName-error' : undefined}
              />
              {errors.recipientName && (
                <FieldError id="recipientName-error">{errors.recipientName}</FieldError>
              )}
            </Field>
            <PhoneInput
              id="recipientPhone"
              label="Nomor WhatsApp penerima"
              defaultValue={address?.recipientPhone ?? user?.phone}
              error={errors.recipientPhone}
              required
            />
          </section>

          <section aria-labelledby="address-title" className={SECTION}>
            <h3 id="address-title" className={SECTION_TITLE}>
              Alamat
            </h3>
            <PlaceSearch
              text={addressText}
              onTextChange={setAddressText}
              near={pin}
              error={errors.addressText}
              onPick={(point) => {
                movePin(point)
                setPinTarget(point)
              }}
            />
            <Field data-invalid={errors.details ? true : undefined}>
              <FieldLabel htmlFor="details">
                <span>
                  Detail lainnya (cth: blok / unit no., patokan){' '}
                  <span className="font-normal text-muted-foreground">(opsional)</span>
                </span>
              </FieldLabel>
              <Input
                id="details"
                name="details"
                defaultValue={address?.details ?? ''}
                maxLength={160}
                aria-invalid={errors.details ? true : undefined}
                aria-describedby={errors.details ? 'details-error' : undefined}
              />
              {errors.details && <FieldError id="details-error">{errors.details}</FieldError>}
            </Field>
            <PinPicker
              point={pin}
              addressText={addressText}
              target={pinTarget}
              onTargetChange={setPinTarget}
              onPointChange={movePin}
              shapes={shapes}
              tilesUrl={tilesUrl}
              devWarning={devWarning}
              error={errors.lat ?? errors.lng}
            />
          </section>

          <section aria-labelledby="settings-title" className={SECTION}>
            <h3 id="settings-title" className={SECTION_TITLE}>
              Pengaturan
            </h3>
            <Field data-invalid={errors.label ? true : undefined}>
              <FieldLabel id="label-title">Tandai sebagai</FieldLabel>
              <ToggleGroup
                aria-labelledby="label-title"
                variant="pill"
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[labelChoice]}
                onSelectionChange={(keys) => setLabelChoice(String([...keys][0]))}
                className="flex-wrap"
              >
                {[...LABELS, CUSTOM_LABEL].map((label) => (
                  <ToggleGroupItem key={label} id={label} className="h-11 px-4">
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {labelChoice === CUSTOM_LABEL && (
                <Input
                  aria-label="Nama label"
                  placeholder="mis. Rumah Ibu"
                  value={customLabel}
                  maxLength={30}
                  onChange={(event) => setCustomLabel(event.target.value)}
                  aria-invalid={errors.label ? true : undefined}
                  aria-describedby={errors.label ? 'label-error' : undefined}
                />
              )}
              <input
                type="hidden"
                name="label"
                value={labelChoice === CUSTOM_LABEL ? customLabel : labelChoice}
              />
              {errors.label && <FieldError id="label-error">{errors.label}</FieldError>}
            </Field>

            <div className="flex flex-col gap-1">
              <Checkbox
                name="isPrimary"
                value="true"
                defaultSelected={isPrimaryLocked}
                isDisabled={isPrimaryLocked}
              >
                Jadikan alamat utama
              </Checkbox>
              {isPrimaryLocked && (
                <p className="text-sm text-muted-foreground">
                  {isFirstAddress
                    ? 'Alamat pertama otomatis jadi alamat utama.'
                    : 'Pilih alamat lain sebagai utama dari daftar alamat.'}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <Button type="submit" isDisabled={processing} className="h-12 px-6 font-semibold">
            {processing ? 'Menyimpan…' : 'Simpan alamat'}
          </Button>
          <Link
            href={back.href}
            className={cn(buttonVariants({ variant: 'outline', className: 'h-12 font-semibold' }))}
          >
            Batal
          </Link>
        </div>
      </>
    )
  }

  return (
    <AccountLayout items={customerAccountItems(addressCount)} active="alamat" back={back}>
      <Head title={address ? 'Ubah Alamat' : 'Tambah Alamat'} />
      <h2 className="text-2xl leading-tight font-bold tracking-tight">{title}</h2>

      {address ? (
        <Form
          route="customer.addresses.update"
          routeParams={{ id: address.id }}
          options={{ preserveScroll: true }}
        >
          {renderFields}
        </Form>
      ) : (
        <Form route="customer.addresses.store" options={{ preserveScroll: true }}>
          {renderFields}
        </Form>
      )}
    </AccountLayout>
  )
}

AddressForm.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
