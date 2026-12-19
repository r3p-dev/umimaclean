import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { ProfileDetailsCard } from '~/components/organisms/profile_forms'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { customerAccountItems, customerProfileLink } from '~/lib/navigation/customer_links'

export default function ProfileEdit({ addressCount }: { addressCount: number }) {
  return (
    <AccountLayout
      items={customerAccountItems(addressCount)}
      active="data-diri"
      back={customerProfileLink()}
    >
      <Head title="Data Diri" />
      <h2 className="text-2xl leading-tight font-bold tracking-tight">Data diri</h2>
      <ProfileDetailsCard area="customer" />
    </AccountLayout>
  )
}

ProfileEdit.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
