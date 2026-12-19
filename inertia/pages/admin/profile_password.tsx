import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import { PasswordForm } from '~/components/organisms/account_security'
import { BackLink } from '~/components/organisms/profile_forms'
import OwnerLayout from '~/components/templates/owner_layout'

export default function OwnerProfilePassword() {
  return (
    <>
      <Head title="Kata Sandi" />
      <OwnerPageHeader title="Kata sandi" />
      <div className="flex max-w-2xl flex-col gap-4">
        <BackLink area="admin" to="edit" />
        <PasswordForm />
      </div>
    </>
  )
}

OwnerProfilePassword.layout = (page: ReactNode) => (
  <OwnerLayout active="profil" title="Kata sandi">
    {page}
  </OwnerLayout>
)
