import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { Head, router } from '@inertiajs/react'
import {
  IconDotsVertical,
  IconKey,
  IconPencil,
  IconPhone,
  IconUserCheck,
  IconUserOff,
  IconUserPlus,
} from '@tabler/icons-react'
import { toast } from 'sonner'
import type { Role } from '#enums/role_enum'
import { urlFor } from '~/client'
import PasswordInput from '~/components/molecules/password_input'
import PhoneInput from '~/components/molecules/phone_input'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import SettingsNav from '~/components/organisms/settings/settings_nav'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardFooter } from '~/components/ui/card'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown_menu'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Input } from '~/components/ui/input'
import { formatDateTimeId } from '~/lib/order_status'

export type StaffAccountRow = {
  id: number
  fullName: string
  phone: string
  role: Role
  roleLabel: string
  isActive: boolean
  isSelf: boolean
  lastSeenAt: string | null
}

type StaffPasswordResetFlash = {
  staffName: string
  maskedPhone: string
  temporaryPassword: string
}

type ModalState =
  | { kind: 'create' }
  | { kind: 'edit'; account: StaffAccountRow }
  | { kind: 'phone'; account: StaffAccountRow }
  | { kind: 'reset'; account: StaffAccountRow }
  | { kind: 'deactivate'; account: StaffAccountRow }
  | null

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length > 1) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return parts[0]?.slice(0, 2).toUpperCase() ?? ''
}

function formatDisplayPhone(phone: string) {
  return phone.startsWith('62') ? `0${phone.slice(2)}` : phone
}

export default function AdminStaffSettings({
  accounts,
  staffPasswordReset,
}: {
  accounts: StaffAccountRow[]
  staffPasswordReset: StaffPasswordResetFlash | null
}) {
  const [modal, setModal] = useState<ModalState>(null)
  const [shownReset, setShownReset] = useState<StaffPasswordResetFlash | null>(staffPasswordReset)
  const [seenReset, setSeenReset] = useState<StaffPasswordResetFlash | null>(staffPasswordReset)
  if (staffPasswordReset !== seenReset) {
    setSeenReset(staffPasswordReset)
    setShownReset(staffPasswordReset)
  }

  const [formName, setFormName] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)

  const activeCount = accounts.filter((account) => account.isActive).length

  function openCreate() {
    setFormName('')
    setFormPhone('')
    setFormPassword('')
    setErrors({})
    setModal({ kind: 'create' })
  }

  function openEdit(account: StaffAccountRow) {
    setFormName(account.fullName)
    setErrors({})
    setModal({ kind: 'edit', account })
  }

  function openChangePhone(account: StaffAccountRow) {
    setFormPhone(formatDisplayPhone(account.phone))
    setErrors({})
    setModal({ kind: 'phone', account })
  }

  function handleCreate(event: SyntheticEvent) {
    event.preventDefault()
    setIsBusy(true)
    setErrors({})
    router.post(
      urlFor('admin.settings.staff.store'),
      { fullName: formName, phone: formPhone, password: formPassword },
      {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => setErrors(errs),
        onFinish: () => setIsBusy(false),
      }
    )
  }

  function handleEdit(event: SyntheticEvent) {
    event.preventDefault()
    if (modal?.kind !== 'edit') {
      return
    }
    setIsBusy(true)
    setErrors({})
    router.put(
      urlFor('admin.settings.staff.update', { id: modal.account.id }),
      { fullName: formName },
      {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => setErrors(errs),
        onFinish: () => setIsBusy(false),
      }
    )
  }

  function handleChangePhone(event: SyntheticEvent) {
    event.preventDefault()
    if (modal?.kind !== 'phone') {
      return
    }
    setIsBusy(true)
    setErrors({})
    router.put(
      urlFor('admin.settings.staff.change_phone', { id: modal.account.id }),
      { phone: formPhone },
      {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => setErrors(errs),
        onFinish: () => setIsBusy(false),
      }
    )
  }

  function handleResetPassword() {
    if (modal?.kind !== 'reset') {
      return
    }
    setIsBusy(true)
    router.post(
      urlFor('admin.settings.staff.reset_password', { id: modal.account.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Gagal mereset kata sandi.'),
        onFinish: () => setIsBusy(false),
      }
    )
  }

  function handleToggleActive(account: StaffAccountRow, isActive: boolean) {
    setIsBusy(true)
    router.patch(
      urlFor('admin.settings.staff.toggle', { id: account.id }),
      { isActive },
      {
        preserveScroll: true,
        onSuccess: () => setModal(null),
        onError: (errs) => {
          setModal(null)
          toast.error(Object.values(errs)[0] ?? 'Gagal mengubah status akun.')
        },
        onFinish: () => setIsBusy(false),
      }
    )
  }

  function renderActions(account: StaffAccountRow) {
    if (account.isSelf) {
      return (
        <Button type="button" variant="outline" size="sm" onPress={() => openEdit(account)}>
          <IconPencil aria-hidden="true" className="mr-1.5 size-4" />
          Ubah nama
        </Button>
      )
    }

    return (
      <DropdownMenuTrigger>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Aksi untuk ${account.fullName}`}
        >
          <IconDotsVertical aria-hidden="true" className="size-4" />
        </Button>
        <DropdownMenu placement="bottom end">
          <DropdownMenuItem onAction={() => openEdit(account)}>
            <IconPencil aria-hidden="true" className="mr-2 size-4" />
            Ubah nama
          </DropdownMenuItem>
          <DropdownMenuItem onAction={() => openChangePhone(account)}>
            <IconPhone aria-hidden="true" className="mr-2 size-4" />
            Ubah nomor HP
          </DropdownMenuItem>
          <DropdownMenuItem onAction={() => setModal({ kind: 'reset', account })}>
            <IconKey aria-hidden="true" className="mr-2 size-4" />
            Reset kata sandi
          </DropdownMenuItem>
          {account.isActive ? (
            <DropdownMenuItem
              onAction={() => setModal({ kind: 'deactivate', account })}
              variant="destructive"
            >
              <IconUserOff aria-hidden="true" className="mr-2 size-4" />
              Nonaktifkan
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onAction={() => handleToggleActive(account, true)}>
              <IconUserCheck aria-hidden="true" className="mr-2 size-4" />
              Aktifkan kembali
            </DropdownMenuItem>
          )}
        </DropdownMenu>
      </DropdownMenuTrigger>
    )
  }

  return (
    <>
      <Head title="Akun Staf" />
      <OwnerPageHeader
        title="Akun Staf"
        status="Kelola akun staf, reset kata sandi, ubah nomor HP, dan aktif/nonaktifkan akses."
        actions={
          <Button type="button" onPress={openCreate}>
            <IconUserPlus aria-hidden="true" className="mr-1.5 size-4" />
            Tambah staf
          </Button>
        }
      />

      <SettingsNav active="staff">
        <Card>
          <CardContent className="p-0">
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Staf</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Terakhir masuk</th>
                    <th className="px-4 py-3 text-right">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {accounts.map((account) => (
                    <tr
                      key={account.id}
                      className={account.isActive ? undefined : 'bg-muted/40 text-muted-foreground'}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                            {initialsOf(account.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {account.fullName}
                              {account.isSelf && (
                                <span className="ml-1.5 text-xs text-muted-foreground">(Anda)</span>
                              )}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {formatDisplayPhone(account.phone)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{account.roleLabel}</td>
                      <td className="px-4 py-3">
                        <Badge variant={account.isActive ? 'default' : 'secondary'}>
                          {account.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {account.lastSeenAt
                          ? formatDateTimeId(account.lastSeenAt)
                          : 'Belum pernah masuk'}
                      </td>
                      <td className="px-4 py-3 text-right">{renderActions(account)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border sm:hidden">
              {accounts.map((account) => (
                <li
                  key={account.id}
                  className={`flex items-center justify-between gap-3 p-4 ${
                    account.isActive ? '' : 'bg-muted/40'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                      {initialsOf(account.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {account.fullName}
                        {account.isSelf && (
                          <span className="ml-1 text-xs text-muted-foreground">(Anda)</span>
                        )}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatDisplayPhone(account.phone)} · {account.roleLabel}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge variant={account.isActive ? 'default' : 'secondary'}>
                          {account.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {account.lastSeenAt
                            ? formatDateTimeId(account.lastSeenAt)
                            : 'Belum pernah masuk'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {renderActions(account)}
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            {activeCount} aktif dari {accounts.length} akun. Akun nonaktif tidak bisa masuk, tetapi
            riwayat kerjanya tetap tersimpan.
          </CardFooter>
        </Card>
      </SettingsNav>

      <Dialog isOpen={modal?.kind === 'create'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogHeader>
          <DialogTitle>Tambah akun staf</DialogTitle>
          <DialogDescription>
            Buat akun baru untuk staf. Staf dapat langsung masuk menggunakan nomor HP dan kata sandi
            awal ini.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="staff-create-name">Nama lengkap</FieldLabel>
            <Input
              id="staff-create-name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              className="h-11"
            />
            {errors.fullName && <FieldError>{errors.fullName}</FieldError>}
          </Field>
          <PhoneInput
            id="staff-create-phone"
            label="Nomor WhatsApp"
            value={formPhone}
            onChange={setFormPhone}
            error={errors.phone}
            required
          />
          <PasswordInput
            id="staff-create-password"
            label="Kata sandi awal"
            value={formPassword}
            onChange={setFormPassword}
            error={errors.password}
            autoComplete="new-password"
            required
          />
          <DialogFooter>
            <Button type="button" variant="outline" onPress={() => setModal(null)}>
              Batal
            </Button>
            <Button type="submit" isDisabled={isBusy}>
              Simpan staf
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog isOpen={modal?.kind === 'edit'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogHeader>
          <DialogTitle>Ubah nama staf</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleEdit} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="staff-edit-name">Nama lengkap</FieldLabel>
            <Input
              id="staff-edit-name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              className="h-11"
            />
            {errors.fullName && <FieldError>{errors.fullName}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onPress={() => setModal(null)}>
              Batal
            </Button>
            <Button type="submit" isDisabled={isBusy}>
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog isOpen={modal?.kind === 'phone'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogHeader>
          <DialogTitle>Ubah nomor HP staf</DialogTitle>
          <DialogDescription>
            Nomor baru berlaku tanpa OTP. Semua sesi masuk{' '}
            {modal?.kind === 'phone' ? modal.account.fullName : ''} akan langsung diakhiri.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleChangePhone} className="flex flex-col gap-4">
          <PhoneInput
            id="staff-edit-phone"
            label="Nomor WhatsApp baru"
            value={formPhone}
            onChange={setFormPhone}
            error={errors.phone}
            required
          />
          <DialogFooter>
            <Button type="button" variant="outline" onPress={() => setModal(null)}>
              Batal
            </Button>
            <Button type="submit" isDisabled={isBusy}>
              Ubah nomor
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog isOpen={modal?.kind === 'reset'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogHeader>
          <DialogTitle>Reset kata sandi staf?</DialogTitle>
          <DialogDescription>
            Kata sandi sementara baru akan dibuat untuk{' '}
            {modal?.kind === 'reset' ? modal.account.fullName : ''} dan semua sesi masuknya akan
            diakhiri.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onPress={() => setModal(null)}>
            Batal
          </Button>
          <Button type="button" isDisabled={isBusy} onPress={handleResetPassword}>
            Reset kata sandi
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog
        isOpen={modal?.kind === 'deactivate'}
        onOpenChange={(open) => !open && setModal(null)}
      >
        <DialogHeader>
          <DialogTitle>Nonaktifkan akun staf?</DialogTitle>
          <DialogDescription>
            {modal?.kind === 'deactivate' ? modal.account.fullName : ''} tidak akan bisa masuk lagi
            dan semua sesinya akan diakhiri. Riwayat pesanan dan aktivitasnya tetap tersimpan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onPress={() => setModal(null)}>
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            isDisabled={isBusy}
            onPress={() => modal?.kind === 'deactivate' && handleToggleActive(modal.account, false)}
          >
            Nonaktifkan
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={!!shownReset} onOpenChange={(open) => !open && setShownReset(null)}>
        <DialogHeader>
          <DialogTitle>Kata sandi sementara</DialogTitle>
          <DialogDescription>
            Berikan kata sandi ini kepada {shownReset?.staffName} ({shownReset?.maskedPhone}). Kata
            sandi hanya ditampilkan sekali; minta staf menggantinya di Profil setelah masuk.
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-md border border-border bg-muted px-3 py-3 text-center font-mono text-xl font-semibold tracking-wider select-all">
          {shownReset?.temporaryPassword}
        </p>
        <DialogFooter>
          <Button type="button" onPress={() => setShownReset(null)}>
            Sudah dicatat
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  )
}

AdminStaffSettings.layout = (page: ReactNode) => (
  <OwnerLayout active="pengaturan" title="Akun Staf">
    {page}
  </OwnerLayout>
)
