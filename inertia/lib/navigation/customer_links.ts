import { IconHelpCircle, IconLock, IconMapPin, IconUser } from '@tabler/icons-react'
import { urlFor } from '~/client'
import type { AccountNavigationItem, NavigationItem } from '~/lib/navigation/links'

export type CustomerSection = 'beranda' | 'pesan' | 'riwayat' | 'profil'

export const CUSTOMER_NAVIGATION: NavigationItem<CustomerSection>[] = [
  { key: 'beranda', label: 'Beranda', route: 'customer.home' },
  { key: 'pesan', label: 'Pesan', route: 'customer.orders.create' },
  { key: 'riwayat', label: 'Riwayat', route: 'customer.orders.index' },
  { key: 'profil', label: 'Profil', route: 'customer.profile.show' },
]

export type CustomerAccountSection = 'data-diri' | 'alamat' | 'keamanan' | 'bantuan'

export function customerAccountItems(
  addressCount: number
): AccountNavigationItem<CustomerAccountSection>[] {
  return [
    {
      key: 'data-diri',
      label: 'Data diri',
      description: 'Nama dan nomor WhatsApp',
      href: urlFor('customer.profile.edit'),
      icon: IconUser,
    },
    {
      key: 'alamat',
      label: 'Alamat',
      description:
        addressCount === 0 ? 'Belum ada alamat tersimpan' : `${addressCount} alamat tersimpan`,
      href: urlFor('customer.addresses.index'),
      icon: IconMapPin,
    },
    {
      key: 'keamanan',
      label: 'Kata sandi & nomor',
      description: 'Ganti kata sandi atau nomor',
      href: urlFor('customer.phone.edit'),
      icon: IconLock,
    },
    {
      key: 'bantuan',
      label: 'Bantuan',
      description: 'Chat admin, syarat & privasi',
      href: urlFor('customer.profile.show', {}, { qs: { bagian: 'bantuan' } }),
      icon: IconHelpCircle,
    },
  ]
}

export function customerProfileLink() {
  return { label: 'Profil', href: urlFor('customer.profile.show') }
}
