import type { ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  IconBrandWhatsapp,
  IconChevronRight,
  IconExternalLink,
  IconFileText,
} from '@tabler/icons-react'
import { ProfileDetailsCard } from '~/components/organisms/profile_forms'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { customerAccountItems, customerProfileLink } from '~/lib/navigation/customer_links'

const HELP_ROW = 'flex min-h-16 items-center gap-3.5 py-2 hover:underline'
const ICON_CIRCLE =
  'flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-foreground/80'

function Help() {
  const { store } = usePage().props

  return (
    <>
      <h2 className="text-2xl leading-tight font-bold tracking-tight">Bantuan</h2>
      <ul className="divide-y divide-border rounded-3xl bg-card px-5">
        <li>
          <a
            href={`https://wa.me/${store.whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className={HELP_ROW}
          >
            <span className={ICON_CIRCLE}>
              <IconBrandWhatsapp aria-hidden="true" className="size-5" />
            </span>
            <span className="flex-1 font-semibold">Chat admin via WhatsApp</span>
            <IconExternalLink aria-hidden="true" className="size-4.5 text-muted-foreground" />
          </a>
        </li>
        <li>
          <Link route="legal.terms" className={HELP_ROW}>
            <span className={ICON_CIRCLE}>
              <IconFileText aria-hidden="true" className="size-5" />
            </span>
            <span className="flex-1 font-semibold">Syarat layanan &amp; privasi</span>
            <IconChevronRight aria-hidden="true" className="size-4.5 text-muted-foreground" />
          </Link>
        </li>
      </ul>
    </>
  )
}

// CUST-12: the account panel, with "Data diri" beside it on wide screens. "Bantuan" is this page
// with `?bagian=bantuan` (D150).
export default function ProfileShow({ addressCount }: { addressCount: number }) {
  const isHelp = new URLSearchParams(usePage().url.split('?')[1]).get('bagian') === 'bantuan'

  return (
    <AccountLayout
      items={customerAccountItems(addressCount)}
      active={isHelp ? 'bantuan' : 'data-diri'}
      back={isHelp ? customerProfileLink() : undefined}
    >
      <Head title={isHelp ? 'Bantuan' : 'Profil'} />
      {isHelp ? (
        <Help />
      ) : (
        <>
          <h2 className="text-2xl leading-tight font-bold tracking-tight">Data diri</h2>
          <ProfileDetailsCard area="customer" />
        </>
      )}
    </AccountLayout>
  )
}

ProfileShow.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
