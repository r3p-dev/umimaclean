import type { ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import CustomerLayout from '~/components/templates/customer_layout'
import OwnerLayout from '~/components/templates/owner_layout'
import PublicLayout from '~/components/templates/public_layout'
import StaffLayout from '~/components/templates/staff_layout'

// The legal pages are public, but a signed-in user keeps the navigation of their own area (D151).
export default function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  switch (usePage().props.user?.role) {
    case 'customer':
      return <CustomerLayout>{children}</CustomerLayout>
    case 'staff':
      return <StaffLayout>{children}</StaffLayout>
    case 'admin':
      return <OwnerLayout title={title}>{children}</OwnerLayout>
    default:
      return <PublicLayout>{children}</PublicLayout>
  }
}
