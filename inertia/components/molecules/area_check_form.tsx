import { useEffect, useState, type SyntheticEvent } from 'react'
import {
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconHelpCircleFilled,
  IconInfoCircle,
} from '@tabler/icons-react'
import type { Registry } from '@generated/registry/schema'
import { urlFor } from '~/client'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '~/components/ui/input_group'
import { Label } from '~/components/ui/label'

type CheckResponse = Registry['area.check']['types']['response']
// The JSON bodies of a refused check: @adonisjs/limiter's 429 and VineJS's 422 (D80).
type ErrorBody = { errors: { message: string }[] }

type Tone = 'info' | 'success' | 'danger' | 'attention'
type Answer = { tone: Tone; text: string }

const IDLE: Answer = {
  tone: 'info',
  text: 'Ketik nama kecamatan untuk mengecek apakah alamat Anda bisa dijemput.',
}
const ICONS = {
  info: IconInfoCircle,
  success: IconCircleCheckFilled,
  danger: IconCircleXFilled,
  attention: IconHelpCircleFilled,
}
// Checks start once the guest pauses typing; every pause is one request within D80's limit.
const TYPING_PAUSE_MS = 400

async function askArea(name: string, signal: AbortSignal): Promise<Answer> {
  const response = await fetch(urlFor('area.check', {}, { qs: { q: name } }), {
    headers: { Accept: 'application/json' },
    signal,
  })
  if (response.status === 429 || response.status === 422) {
    const body: ErrorBody = await response.json()
    return { tone: 'attention', text: body.errors[0].message }
  }
  if (!response.ok) {
    return { tone: 'attention', text: 'Pengecekan gagal. Coba lagi.' }
  }

  const { area }: CheckResponse = await response.json()
  if (!area) {
    return {
      tone: 'attention',
      text: 'Kecamatan tidak ditemukan. Coba ketik nama kecamatan lain, mis. Sukajadi atau Bojongsoang.',
    }
  }
  return area.isCovered
    ? {
        tone: 'success',
        text: `Kec. ${area.name}, ${area.city} masuk area layanan. Antar-jemput gratis.`,
      }
    : {
        tone: 'danger',
        text: `Kec. ${area.name}, ${area.city} belum masuk area layanan. Hubungi kami via WhatsApp untuk info perluasan area.`,
      }
}

// GUEST-1: a guest types a kecamatan and reads one line back (D100).
export default function AreaCheckForm() {
  const [name, setName] = useState('')
  const [checkNow, setCheckNow] = useState(0)
  const [answer, setAnswer] = useState<Answer>(IDLE)

  useEffect(() => {
    if (name.trim().length < 3) {
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(
      () => {
        askArea(name.trim(), controller.signal)
          .then(setAnswer)
          .catch((error: unknown) => {
            // A newer keystroke aborted this check; its answer no longer matters.
            if (controller.signal.aborted) return
            console.error(error)
            setAnswer({
              tone: 'attention',
              text: 'Pengecekan gagal. Periksa koneksi Anda lalu coba lagi.',
            })
          })
      },
      checkNow > 0 ? 0 : TYPING_PAUSE_MS
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [name, checkNow])

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    setCheckNow((count) => count + 1)
  }

  // Fewer than three letters is the server's minimum (D100): keep the hint sr-only until typed.
  const isIdle = name.trim().length < 3
  const shown = isIdle ? IDLE : answer
  const Icon = ICONS[shown.tone]
  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2.5">
      <Label htmlFor="area-name" className="sr-only">
        Alamat Anda bisa dijemput?
      </Label>
      <InputGroup className="border-card ring-2 ring-card">
        <InputGroupInput
          id="area-name"
          value={name}
          onChange={(event) => {
            setCheckNow(0)
            setName(event.target.value)
          }}
          placeholder="Ketik kecamatan, mis. Coblong"
          autoComplete="off"
          maxLength={60}
          enterKeyHint="search"
          className="text-foreground"
        />
        <InputGroupAddon align="inline-end" className="pr-0">
          <InputGroupButton type="submit">Cek</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <p
        role="status"
        aria-live="polite"
        className={isIdle ? 'sr-only' : 'flex items-start gap-2 text-sm text-primary-foreground/90'}
      >
        <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
        <span>{shown.text}</span>
      </p>
    </form>
  )
}
