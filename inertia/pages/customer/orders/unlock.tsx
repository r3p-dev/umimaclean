import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Head, router, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconBrandWhatsapp, IconChevronLeft } from '@tabler/icons-react'
import { urlFor } from '~/client'
import OtpInput from '~/components/molecules/otp_input'
import AuthLayout from '~/components/templates/auth_layout'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { FieldError } from '~/components/ui/field'

const DIGITS = 4

export default function UnlockOrder({ id, number }: { id: number; number: string }) {
  const serverErrors = usePage().props.errors
  const [digits, setDigits] = useState('')
  const [clientError, setClientError] = useState<string | null>(null)
  const [isBusy, setBusy] = useState(false)

  const error = clientError ?? serverErrors?.digits ?? null

  function unlock(value = digits) {
    if (value.length < DIGITS || isBusy) {
      return
    }
    router.post(
      urlFor('customer.orders.unlock', { id }),
      { digits: value },
      {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onError: (errors) => {
          setClientError(errors.digits ?? '4 digit terakhir nomor tidak cocok.')
          setDigits('')
        },
        onFinish: () => setBusy(false),
      }
    )
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    unlock()
  }

  return (
    <>
      <Head title={`Lacak ${number}`} />
      <form onSubmit={handleSubmit} noValidate aria-busy={isBusy} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl leading-tight font-bold tracking-tight lg:text-4xl">
            Lacak pesanan <span className="font-mono">{number}</span>
          </h1>
          <p className="text-base text-muted-foreground">
            Masukkan 4 digit terakhir nomor WhatsApp yang dipakai saat memesan.
          </p>
        </div>
        <Alert>
          <IconBrandWhatsapp aria-hidden="true" className="size-5" />
          <AlertDescription>
            Nomornya sama dengan nomor yang menerima pesan dari Umima Clean.
          </AlertDescription>
        </Alert>
        <div className="flex flex-col gap-2">
          <OtpInput
            value={digits}
            onChange={(next) => {
              setDigits(next)
              setClientError(null)
              if (next.length === DIGITS) {
                unlock(next)
              }
            }}
            length={DIGITS}
            label="4 digit terakhir nomor WhatsApp"
            isInvalid={Boolean(error)}
            isDisabled={isBusy}
            describedBy={error ? 'unlock-error' : undefined}
          />
          {error && <FieldError id="unlock-error">{error}</FieldError>}
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          isDisabled={digits.length < DIGITS || isBusy}
        >
          {isBusy ? 'Memeriksa…' : 'Lihat Pesanan'}
        </Button>
      </form>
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

UnlockOrder.layout = (page: ReactNode) => <AuthLayout>{page}</AuthLayout>
