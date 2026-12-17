import { Form, Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { IconChevronLeft } from '@tabler/icons-react'
import CsrfField from '~/components/atoms/csrf_field'
import FormField from '~/components/molecules/form_field'
import PasswordInput from '~/components/molecules/password_input'
import PhoneInput from '~/components/molecules/phone_input'
import SeoHead from '~/components/molecules/seo_head'
import CaptchaWidget from '~/components/molecules/captcha_widget'
import AuthLayout from '~/components/templates/auth_layout'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { useCaptcha } from '~/lib/shared/captcha'

export default function Register() {
  const { whatsappEnabled = true } = usePage().props
  const captcha = useCaptcha()

  return (
    <>
      <SeoHead
        title="Daftar Akun"
        description="Daftar akun Umima Clean untuk kemudahan memesan penjemputan cucian sepatu, tas, dan helm di Bandung Raya."
      />
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold tracking-tight lg:text-4xl">Buat akun</h1>
        <p className="text-base text-muted-foreground">
          Simpan alamat dan lihat riwayat pesananmu.
        </p>
      </div>

      <Form route="register.store" className="flex flex-col gap-4.5">
        {({ errors, processing }) => (
          <>
            <CsrfField />
            <input type="hidden" name="captcha" value={captcha.token ?? ''} />

            <FormField
              id="name"
              label="Nama lengkap"
              autoComplete="name"
              error={errors.name}
              required
            />

            <PhoneInput
              id="phone"
              name="phone"
              label="Nomor WhatsApp"
              autoComplete="tel"
              error={errors.phone}
              description={
                whatsappEnabled
                  ? 'Kode verifikasi dikirim ke nomor ini via WhatsApp.'
                  : 'Digunakan untuk masuk dan pembaruan pesanan.'
              }
              required
            />

            <PasswordInput
              id="password"
              name="password"
              label="Kata sandi"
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

            <div className="flex flex-col gap-1.5">
              <Checkbox id="terms" name="terms" value="true">
                <span>
                  Saya setuju dengan{' '}
                  <Link route="legal.terms" className="font-semibold text-primary hover:underline">
                    Syarat Layanan
                  </Link>{' '}
                  dan{' '}
                  <Link
                    route="legal.privacy"
                    className="font-semibold text-primary hover:underline"
                  >
                    Kebijakan Privasi
                  </Link>
                  .
                </span>
              </Checkbox>
              {errors.terms && <p className="text-sm text-destructive">{errors.terms}</p>}
            </div>

            {captcha.isEnabled && (
              <div className="flex flex-col gap-1.5">
                <CaptchaWidget
                  container={captcha.container}
                  token={captcha.token}
                  isEnabled={captcha.isEnabled}
                />
                {errors.captcha && <p className="text-sm text-destructive">{errors.captcha}</p>}
              </div>
            )}

            <Button type="submit" size="lg" isDisabled={processing} className="w-full">
              {processing ? (whatsappEnabled ? 'Mengirim kode…' : 'Mendaftar…') : 'Daftar'}
            </Button>
          </>
        )}
      </Form>

      <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
        <p>
          Sudah punya akun?{' '}
          <Link route="session.create" className="font-semibold text-primary hover:underline">
            Masuk
          </Link>
        </p>
      </div>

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

Register.layout = [AuthLayout]
