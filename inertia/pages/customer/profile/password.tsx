import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { PasswordForm } from '~/components/organisms/account_security'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { customerAccountItems, customerProfileLink } from '~/lib/navigation/customer_links'

export default function ProfilePassword({ addressCount }: { addressCount: number }) {
  return (
    <AccountLayout
      items={customerAccountItems(addressCount)}
      active="kata-sandi"
      back={customerProfileLink()}
    >
      <Head title="Kata Sandi" />
      <h2 className="text-2xl leading-tight font-bold tracking-tight">Kata sandi</h2>
      <PasswordForm />
    </AccountLayout>
  )
}

ProfilePassword.layout = (page: ReactNode) => (
  <CustomerLayout active="profil">{page}</CustomerLayout>
)
