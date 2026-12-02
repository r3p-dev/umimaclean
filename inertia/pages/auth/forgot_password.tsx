import { Form, Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { IconArrowLeft, IconBrandWhatsapp } from '@tabler/icons-react'
import CsrfField from '~/components/atoms/csrf_field'
import PhoneInput from '~/components/molecules/phone_input'
import SeoHead from '~/components/molecules/seo_head'
import CaptchaWidget from '~/components/molecules/captcha_widget'
import AuthLayout from '~/components/templates/auth_layout'
import { Button, buttonVariants } from '~/components/ui/button'
import { useCaptcha } from '~/lib/shared/captcha'

const ADMIN_RESET_TEXT = 'Halo admin, saya lupa kata sandi akun UmimaClean. Nama: ... Nomor: ...'

export default function ForgotPassword() {
  const { whatsappEnabled = true, adminWhatsapp, store } = usePage().props
  const captcha = useCaptcha()
  const adminPhone = adminWhatsapp || store?.whatsapp || ''
  const adminWhatsappHref = `https://wa.me/${adminPhone}?text=${encodeURIComponent(ADMIN_RESET_TEXT)}`

  return (
    <>
      <SeoHead
        title="Lupa Kata Sandi"
        description={
          whatsappEnabled
            ? 'Atur ulang kata sandi akun Umima Clean Anda melalui verifikasi kode WhatsApp.'
            : 'Hubungi admin Umima Clean untuk membantu mengatur ulang kata sandi akun Anda.'
        }
      />
      <h1 className="text-3xl font-bold tracking-tight">Lupa Kata Sandi</h1>
      <p className="mt-1 text-base text-muted-foreground">
        {whatsappEnabled
          ? 'Masukkan nomor WhatsApp akun Anda. Kami kirim kode verifikasi untuk membuat kata sandi baru.'
          : 'Verifikasi otomatis via WhatsApp sedang tidak aktif. Hubungi admin untuk mengatur ulang kata sandi akun Anda.'}
      </p>

      {whatsappEnabled ? (
        <Form route="password_reset.store" className="mt-8 flex flex-col gap-5">
          {({ errors, processing }) => (
            <>
              <CsrfField />
              <input type="hidden" name="captcha" value={captcha.token ?? ''} />

              <PhoneInput
                id="phone"
                name="phone"
                label="Nomor WhatsApp"
                autoComplete="tel"
                error={errors.phone}
                description="Jika nomor terdaftar, kode dikirim via WhatsApp."
                required
              />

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

              <Button type="submit" isDisabled={processing} className="mt-2 h-14 text-base">
                {processing ? 'Mengirim kode…' : 'Kirim Kode'}
              </Button>
            </>
          )}
        </Form>
      ) : (
        <div className="mt-8 flex flex-col gap-3">
          <a
            href={adminWhatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ className: 'h-14 w-full gap-2 text-base' })}
          >
            <IconBrandWhatsapp className="size-5" />
            Hubungi admin
          </a>
        </div>
      )}

      <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
        <p>
          Ingat kata sandi Anda?{' '}
          <Link route="session.create" className="font-semibold text-primary hover:underline">
            Masuk
          </Link>
        </p>
      </div>

      <Link
        route="home"
        className="mt-8 inline-flex min-h-11 items-center gap-2 self-start text-sm text-foreground/80 hover:text-foreground"
      >
        <IconArrowLeft className="size-4.5" />
        Kembali ke beranda
      </Link>
    </>
  )
}

ForgotPassword.layout = [AuthLayout]
