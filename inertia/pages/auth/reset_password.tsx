import { Form, Link } from '@adonisjs/inertia/react'
import { IconChevronLeft } from '@tabler/icons-react'
import CsrfField from '~/components/atoms/csrf_field'
import PasswordInput from '~/components/molecules/password_input'
import SeoHead from '~/components/molecules/seo_head'
import AuthLayout from '~/components/templates/auth_layout'
import { Button } from '~/components/ui/button'

export default function ResetPassword({ maskedPhone }: { maskedPhone: string }) {
  return (
    <>
      <SeoHead
        title="Kata Sandi Baru"
        description="Buat kata sandi baru untuk akun Umima Clean Anda."
      />
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold tracking-tight lg:text-4xl">
          Buat Kata Sandi Baru
        </h1>
        <p className="text-base text-muted-foreground">
          Nomor <span className="font-semibold text-foreground">{maskedPhone}</span> terverifikasi.
        </p>
      </div>

      <Form route="password_reset.update" className="flex flex-col gap-4.5">
        {({ errors, processing }) => (
          <>
            <CsrfField />

            <PasswordInput
              id="password"
              name="password"
              label="Kata sandi baru"
              autoComplete="new-password"
              error={errors.password}
              description="Minimal 8 karakter."
              required
            />

            <PasswordInput
              id="passwordConfirmation"
              name="passwordConfirmation"
              label="Ulangi kata sandi"
              autoComplete="new-password"
              error={errors.passwordConfirmation}
              required
            />

            <Button type="submit" size="lg" isDisabled={processing} className="w-full">
              {processing ? 'Menyimpan…' : 'Simpan & Masuk'}
            </Button>
          </>
        )}
      </Form>

      <Link
        route="home"
        className="inline-flex min-h-11 items-center gap-1 self-center text-sm font-semibold text-foreground/80 hover:text-foreground"
      >
        <IconChevronLeft aria-hidden="true" className="size-4.5" />
        Kembali ke beranda
      </Link>
    </>
  )
}

ResetPassword.layout = [AuthLayout]
