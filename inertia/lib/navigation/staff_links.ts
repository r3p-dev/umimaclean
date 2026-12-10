import type { NavigationItem } from '~/lib/navigation/links'

export type StaffSection =
  'beranda' | 'jemput' | 'proses' | 'antar' | 'transaksi' | 'riwayat' | 'profil'

export const STAFF_NAVIGATION: NavigationItem<StaffSection>[] = [
  { key: 'beranda', label: 'Beranda', route: 'staff.home' },
  { key: 'jemput', label: 'Jemput', route: 'staff.pickup.index' },
  { key: 'proses', label: 'Proses', route: 'staff.process.index' },
  { key: 'antar', label: 'Antar', route: 'staff.delivery.index' },
  { key: 'transaksi', label: 'Walk-in', route: 'staff.walkin.create' },
  { key: 'riwayat', label: 'Riwayat', route: 'staff.history' },
  { key: 'profil', label: 'Profil', route: 'staff.profile' },
]
