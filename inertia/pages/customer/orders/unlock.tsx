import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Head, router, usePage } from '@inertiajs/react'
import { IconBrandWhatsapp } from '@tabler/icons-react'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import OtpInput from '~/components/molecules/otp_input'
import AuthLayout from '~/components/templates/auth_layout'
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
      <form onSubmit={handleSubmit} noValidate aria-busy={isBusy} className="flex flex-col">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Lacak pesanan <span className="font-mono">{number}</span>
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          Masukkan 4 digit terakhir nomor WhatsApp yang dipakai saat memesan.
        </p>
        <Note
          tone="info"
          icon={<IconBrandWhatsapp aria-hidden="true" className="mt-px size-4.5 shrink-0" />}
          className="mt-4 font-normal"
        >
          Nomornya sama dengan nomor yang menerima pesan dari Umima Clean.
        </Note>
        <div className="mt-6 flex flex-col gap-2">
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
          className="mt-5 h-12 w-full text-base"
          isDisabled={digits.length < DIGITS || isBusy}
        >
          {isBusy ? 'Memeriksa…' : 'Lihat Pesanan'}
        </Button>
      </form>
    </>
  )
}

UnlockOrder.layout = (page: ReactNode) => <AuthLayout>{page}</AuthLayout>
