import type { NavigationItem } from '~/lib/navigation/links'

export type StaffSection =
  'beranda' | 'jemput' | 'proses' | 'antar' | 'transaksi' | 'lainnya' | 'profil'

export const STAFF_NAVIGATION: NavigationItem<Exclude<StaffSection, 'profil'>>[] = [
  { key: 'beranda', label: 'Beranda', route: 'staff.home' },
  { key: 'jemput', label: 'Jemput', route: 'staff.pickup.index' },
  { key: 'proses', label: 'Proses', route: 'staff.process.index' },
  { key: 'antar', label: 'Antar', route: 'staff.delivery.index' },
  { key: 'transaksi', label: 'Walk-in', route: 'staff.walkin.create' },
]

// Interim (D66): the profile link moves to the "Lainnya" page once it exists (STAFF-16).
export const STAFF_PROFILE_LINK: NavigationItem<'profil'> = {
  key: 'profil',
  label: 'Profil',
  route: 'staff.profile',
}
