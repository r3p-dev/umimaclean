import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import { urlFor } from '~/client'
import { PhoneChangeCard } from '~/components/organisms/profile_forms'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { customerAccountItems } from '~/lib/navigation/customer_links'

// CUST-13: opened from "Ganti" in Data diri, so that section stays current (D151).
export default function ProfilePhone({ addressCount }: { addressCount: number }) {
  return (
    <AccountLayout
      items={customerAccountItems(addressCount)}
      active="data-diri"
      back={{ label: 'Data diri', href: urlFor('customer.profile.edit') }}
    >
      <Head title="Ganti Nomor WhatsApp" />
      <h2 className="text-2xl leading-tight font-bold tracking-tight">Ganti nomor WhatsApp</h2>
      <PhoneChangeCard area="customer" />
    </AccountLayout>
  )
}

ProfilePhone.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
