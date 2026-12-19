import type { ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import { IconArrowLeft, IconChevronRight, IconLock } from '@tabler/icons-react'
import { cn } from 'cn'
import CsrfField from '~/components/atoms/csrf_field'
import PasswordInput from '~/components/molecules/password_input'
import PhoneInput from '~/components/molecules/phone_input'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { PROFILE_ROUTES, type ProfileArea } from '~/lib/navigation/profile_links'
import { formatPhoneDisplay } from '~/lib/phone'

// The Profil forms every role shares (CUST-12, CUST-13, OWN-13, STAFF-16, D108); each page only
// adds its own layout, names its area and passes a card heading where its own title does not say it.
function useProfileRoutes(area: ProfileArea) {
  return { user: usePage().props.user, routes: PROFILE_ROUTES[area] }
}

export function BackLink({ area, to }: { area: ProfileArea; to: 'show' | 'edit' }) {
  const { routes } = useProfileRoutes(area)
  return (
    <Link
      route={routes[to]}
      className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium text-foreground/80 hover:text-foreground"
    >
      <IconArrowLeft className="size-4.5" />
      {to === 'show' ? 'Profil' : 'Ubah profil'}
    </Link>
  )
}

export function EditProfileLink({ area }: { area: ProfileArea }) {
  const { routes } = useProfileRoutes(area)
  return (
    <Link
      route={routes.edit}
      className="inline-flex h-11 items-center rounded-md border border-border bg-background px-3 text-base font-medium shadow-xs hover:bg-muted"
    >
      Ubah
    </Link>
  )
}

export function ProfileDetailsCard({ area, heading }: { area: ProfileArea; heading?: ReactNode }) {
  const { user, routes } = useProfileRoutes(area)

  return (
    <Card>
      {heading && (
        <CardHeader>
          <CardTitle className="text-lg">{heading}</CardTitle>
        </CardHeader>
      )}
      <Form route={routes.update} options={{ preserveScroll: true }}>
        {({ errors, processing }) => (
          <CardContent className="gap-4">
            <CsrfField />
            <Field data-invalid={errors.name ? true : undefined}>
              <FieldLabel htmlFor="name">Nama</FieldLabel>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                defaultValue={user?.fullName}
                required
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? 'name-error' : undefined}
              />
              {errors.name && <FieldError id="name-error">{errors.name}</FieldError>}
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Nomor WhatsApp</span>
              <span className="flex min-h-13 items-center justify-between gap-3 rounded-2xl bg-background py-1 pr-1 pl-3.5">
                {formatPhoneDisplay(user?.phone ?? '')}
                <Link
                  route={routes.phone}
                  aria-label="Ganti nomor WhatsApp"
                  className={cn(buttonVariants({ variant: 'outline', className: 'px-4' }))}
                >
                  Ganti
                </Link>
              </span>
              {area === 'customer' && (
                <span className="text-sm text-muted-foreground">
                  Dipakai untuk masuk dan menerima kabar pesanan.
                </span>
              )}
            </div>
            <Button
              type="submit"
              isDisabled={processing}
              className="h-12 self-start px-6 font-semibold"
            >
              {processing ? 'Menyimpan…' : 'Simpan data diri'}
            </Button>
          </CardContent>
        )}
      </Form>
    </Card>
  )
}

// Staff and the owner reach the password page from "Ubah profil"; customers have it in their menu.
export function PasswordLink({ area }: { area: ProfileArea }) {
  const { routes } = useProfileRoutes(area)
  return (
    <Link
      route={routes.password}
      className="flex min-h-16 items-center gap-3.5 rounded-3xl bg-card px-5 py-3 hover:bg-muted"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-foreground/80">
        <IconLock aria-hidden="true" className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="font-bold">Kata sandi</span>
        <span className="text-sm text-muted-foreground">Ganti kata sandi akun</span>
      </span>
      <IconChevronRight aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function PhoneChangeCard({ area }: { area: ProfileArea }) {
  const { routes } = useProfileRoutes(area)
  const { whatsappEnabled = true } = usePage().props

  return (
    <Card>
      <Form route={routes.phoneStore}>
        {({ errors, processing }) => (
          <CardContent className="gap-4">
            <CsrfField />
            <p className="text-sm text-muted-foreground">
              {whatsappEnabled
                ? 'Nomor ini dipakai untuk masuk, jadi kami minta kata sandi Anda lalu mengirim kode verifikasi via WhatsApp ke nomor baru.'
                : 'Nomor ini dipakai untuk masuk, jadi kami minta kata sandi Anda saat ini sebelum menyimpan nomor baru.'}
            </p>
            <PhoneInput
              id="phone"
              label="Nomor WhatsApp baru"
              description={
                whatsappEnabled
                  ? 'Nomor lama tetap dipakai sampai kode terverifikasi.'
                  : 'Perangkat lain akan dikeluarkan setelah nomor diganti.'
              }
              error={errors.phone}
              required
            />
            <PasswordInput
              id="phone-current-password"
              name="currentPassword"
              label="Kata sandi saat ini"
              autoComplete="current-password"
              error={errors.currentPassword}
              required
            />
            <Button
              type="submit"
              isDisabled={processing}
              className="h-12 self-start px-6 font-semibold"
            >
              {processing
                ? whatsappEnabled
                  ? 'Mengirim kode…'
                  : 'Menyimpan…'
                : whatsappEnabled
                  ? 'Kirim kode'
                  : 'Simpan nomor'}
            </Button>
          </CardContent>
        )}
      </Form>
    </Card>
  )
}
