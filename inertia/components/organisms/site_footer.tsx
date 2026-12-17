import type { ComponentType, ReactNode, SVGProps } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { IconBrandInstagram, IconBrandWhatsapp, IconClock, IconMapPin } from '@tabler/icons-react'
import Logo from '~/components/atoms/logo'

const LINK =
  'inline-flex min-h-11 items-center text-sm text-foreground/80 hover:text-foreground hover:underline'

const SOCIAL_LINKS = {
  mapsUrl: 'https://maps.app.goo.gl/uRvrkrqYF3Eu8UXS6',
  instagram: '@umima.clean',
  instagramUrl: 'https://www.instagram.com/umima.clean',
}

function formatPhoneDisplay(e164: string): string {
  const local = e164.startsWith('62') ? '0' + e164.slice(2) : e164
  return local.replace(/(\d{4})(\d{4})(\d+)/, '$1-$2-$3')
}

function splitHoursLine(line: string): { days: string; hours: string } {
  const normalized = line.replace(/\btutup\b/gi, 'Libur').replace(/–/g, ' – ')
  const match = normalized.match(/^(.+?)\s+(\d{2}\.\d{2}\s*–\s*\d{2}\.\d{2}|Libur)$/i)
  if (!match) {
    return { days: normalized, hours: '' }
  }
  return { days: match[1].trim(), hours: match[2].trim() }
}

function FooterColumn({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <nav aria-labelledby={id} className="flex flex-col gap-1">
      <h2 id={id} className="text-sm font-semibold text-foreground">
        {title}
      </h2>
      <ul className="flex flex-col">{children}</ul>
    </nav>
  )
}

function ContactLine({
  icon: Icon,
  label,
  href,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  href?: string
  children: ReactNode
}) {
  const content = (
    <>
      <Icon aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
      <span className="sr-only">{label}: </span>
      {children}
    </>
  )

  return (
    <li>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2.5 text-sm text-foreground/80 hover:text-foreground hover:underline"
        >
          {content}
        </a>
      ) : (
        <span className="inline-flex min-h-11 items-center gap-2.5 text-sm text-foreground/80">
          {content}
        </span>
      )}
    </li>
  )
}

export default function SiteFooter() {
  const { store, openingHours } = usePage().props
  const storeInfo = store ?? {
    name: 'Umima Clean',
    whatsapp: '6285157900974',
    address: 'Jl. Margacinta No. 132, Margasari, Buahbatu, Kota Bandung 40286',
  }

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 pt-10 pb-8 sm:grid-cols-4 lg:grid-cols-12 lg:gap-x-8">
          <div className="col-span-2 flex flex-col items-start gap-4 sm:col-span-4 lg:col-span-5">
            <Link route="home" className="rounded-sm">
              <Logo />
            </Link>
            <ul className="flex flex-col">
              <ContactLine
                icon={IconMapPin}
                label="Alamat di Google Maps"
                href={SOCIAL_LINKS.mapsUrl}
              >
                {storeInfo.address}
              </ContactLine>
              <ContactLine
                icon={IconBrandWhatsapp}
                label="WhatsApp"
                href={`https://wa.me/${storeInfo.whatsapp}`}
              >
                {formatPhoneDisplay(storeInfo.whatsapp)}
              </ContactLine>
              <ContactLine
                icon={IconBrandInstagram}
                label="Instagram"
                href={SOCIAL_LINKS.instagramUrl}
              >
                {SOCIAL_LINKS.instagram}
              </ContactLine>
            </ul>
          </div>

          <div className="col-span-2 flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <IconClock aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
              Jam buka
            </h2>
            <ul className="flex flex-col gap-1.5 rounded-xl bg-background p-3.5 text-sm">
              {openingHours?.weekly.map((line) => {
                const { days, hours } = splitHoursLine(line)
                return (
                  <li key={line} className="flex items-baseline justify-between gap-4">
                    <span className="text-muted-foreground">{days}</span>
                    {hours && (
                      <span className="shrink-0 font-semibold text-foreground tabular-nums">
                        {hours}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
            {openingHours && (
              <p className="text-sm font-medium text-foreground">
                {openingHours.status.label}
                {openingHours.status.note && ` (${openingHours.status.note})`}
              </p>
            )}
          </div>

          <div className="lg:col-span-2">
            <FooterColumn id="footer-akun" title="Akun">
              <li>
                <Link route="register.create" className={LINK}>
                  Daftar
                </Link>
              </li>
              <li>
                <Link route="session.create" className={LINK}>
                  Masuk
                </Link>
              </li>
            </FooterColumn>
          </div>

          <div className="lg:col-span-2">
            <FooterColumn id="footer-info" title="Info">
              <li>
                <Link route="legal.terms" className={LINK}>
                  Syarat layanan
                </Link>
              </li>
              <li>
                <Link route="legal.privacy" className={LINK}>
                  Kebijakan privasi
                </Link>
              </li>
            </FooterColumn>
          </div>
        </div>
        <div className="flex flex-col gap-1 border-t border-border py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Umima Clean · Bandung Raya</p>
          <Link
            route="session.createStaff"
            className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground hover:underline"
          >
            Masuk tim Umima
          </Link>
        </div>
      </div>
    </footer>
  )
}
