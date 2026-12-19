import { useState, type ReactNode } from 'react'
import { Head, router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconAlertTriangle, IconMapPin, IconPlus } from '@tabler/icons-react'
import { cn } from 'cn'
import type { Data } from '@generated/data'
import { urlFor } from '~/client'
import Note from '~/components/atoms/note'
import AccountLayout from '~/components/templates/account_layout'
import CustomerLayout from '~/components/templates/customer_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '~/components/ui/empty'
import { customerAccountItems, customerProfileLink } from '~/lib/navigation/customer_links'
import { formatPhoneDisplay } from '~/lib/phone'

const ROW_ACTION = 'px-0 font-semibold'

// CUST-14: the saved addresses, primary first; at most `maxAddresses` (CUST-2).
export default function AddressIndex({
  addresses,
  maxAddresses,
}: {
  addresses: Data.Address[]
  maxAddresses: number
}) {
  const [pendingId, setPendingId] = useState<number | null>(null)
  // Kept after the dialog closes, so its text does not empty during the closing animation.
  const [deleteTarget, setDeleteTarget] = useState<Data.Address | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const isFull = addresses.length >= maxAddresses

  function makePrimary(address: Data.Address) {
    router.post(
      urlFor('customer.addresses.primary', { id: address.id }),
      {},
      {
        preserveScroll: true,
        onStart: () => setPendingId(address.id),
        onFinish: () => setPendingId(null),
      }
    )
  }

  function deleteAddress() {
    if (!deleteTarget) {
      return
    }
    router.delete(urlFor('customer.addresses.destroy', { id: deleteTarget.id }), {
      onStart: () => setPendingId(deleteTarget.id),
      onSuccess: () => setIsDeleteOpen(false),
      onFinish: () => setPendingId(null),
    })
  }

  return (
    <AccountLayout
      items={customerAccountItems(addresses.length)}
      active="alamat"
      back={customerProfileLink()}
    >
      <Head title="Alamat" />
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-2xl leading-tight font-bold tracking-tight">Alamat</h2>
        {!isFull && (
          <Link
            route="customer.addresses.create"
            className={cn(
              buttonVariants({ variant: 'inverse', className: 'gap-1.5 font-semibold' })
            )}
          >
            <IconPlus aria-hidden="true" className="size-4.5" />
            Tambah alamat
          </Link>
        )}
      </div>

      {addresses.length === 0 ? (
        <Empty className="bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconMapPin aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Belum ada alamat</EmptyTitle>
            <EmptyDescription>
              Simpan alamat jemput sekali, dipakai otomatis setiap pesan.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="divide-y divide-border rounded-3xl bg-card px-5">
          {addresses.map((address) => (
            <li key={address.id} className="flex gap-3.5 pt-4 pb-2">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-foreground/80">
                <IconMapPin aria-hidden="true" className="size-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-snug">
                <h3 className="flex flex-wrap items-center gap-2 text-base font-bold">
                  {address.label}
                  {address.isPrimary && <Badge variant="accent">Utama</Badge>}
                </h3>
                <span className="text-foreground/80">
                  {address.recipientName} · {formatPhoneDisplay(address.recipientPhone)}
                </span>
                <span className="text-muted-foreground">
                  {address.addressText}, Kec. {address.kecamatan}, {address.city}
                  {address.details && ` · ${address.details}`}
                </span>
                {address.isCovered === false && (
                  <div className="mt-2">
                    {/* D82: the district was turned off after saving; ordering refuses it (M5a). */}
                    <Note
                      tone="danger"
                      icon={
                        <IconAlertTriangle aria-hidden="true" className="mt-px size-4.5 shrink-0" />
                      }
                    >
                      Di luar area layanan
                    </Note>
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4">
                  <Link
                    route="customer.addresses.edit"
                    routeParams={{ id: address.id }}
                    aria-label={`Ubah ${address.label}`}
                    className={cn(buttonVariants({ variant: 'link', className: ROW_ACTION }))}
                  >
                    Ubah
                  </Link>
                  <Button
                    variant="link"
                    className={cn(ROW_ACTION, 'text-red-700')}
                    onPress={() => {
                      setDeleteTarget(address)
                      setIsDeleteOpen(true)
                    }}
                    aria-label={`Hapus ${address.label}`}
                  >
                    Hapus
                  </Button>
                  {!address.isPrimary && (
                    <Button
                      variant="link"
                      className={ROW_ACTION}
                      isDisabled={pendingId === address.id}
                      onPress={() => makePrimary(address)}
                      aria-label={`Jadikan utama: ${address.label}`}
                    >
                      Jadikan utama
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {isFull && (
        <p className="text-sm text-muted-foreground">Maksimal {maxAddresses} alamat tersimpan.</p>
      )}

      <Dialog isOpen={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogHeader>
          <DialogTitle>Hapus alamat {deleteTarget?.label}?</DialogTitle>
          <DialogDescription>
            {deleteTarget?.isPrimary
              ? 'Alamat terbaru yang tersisa akan jadi alamat utama. Tindakan ini tidak bisa dibatalkan.'
              : 'Tindakan ini tidak bisa dibatalkan.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose variant="outline" className="h-11">
            Batal
          </DialogClose>
          <Button
            variant="destructive"
            isDisabled={pendingId !== null}
            onPress={deleteAddress}
            className="h-11"
          >
            Hapus alamat
          </Button>
        </DialogFooter>
      </Dialog>
    </AccountLayout>
  )
}

AddressIndex.layout = (page: ReactNode) => <CustomerLayout active="profil">{page}</CustomerLayout>
