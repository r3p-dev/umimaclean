import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { PasswordForm } from '~/components/organisms/account_security'
import { PhoneChangeCard } from '~/components/organisms/profile_forms'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { customerAccountItems, customerProfileLink } from '~/lib/navigation/customer_links'

// CUST-13 and ACC-5 on one page: both ask for the current password (D150).
export default function ProfilePhone({ addressCount }: { addressCount: number }) {
  return (
    <AccountLayout
      items={customerAccountItems(addressCount)}
      active="keamanan"
      back={customerProfileLink()}
    >
      <Head title="Kata Sandi & Nomor" />
      <h2 className="text-2xl leading-tight font-bold tracking-tight">Kata sandi &amp; nomor</h2>
      <PhoneChangeCard area="customer" heading={<h3>Ganti nomor WhatsApp</h3>} />
      <PasswordForm heading={<h3>Ubah kata sandi</h3>} />
    </AccountLayout>
  )
}

ProfilePhone.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
