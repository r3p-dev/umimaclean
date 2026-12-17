import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconSearchOff } from '@tabler/icons-react'
import { cn } from 'cn'
import PublicLayout from '~/components/templates/public_layout'
import { buttonVariants } from '~/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '~/components/ui/empty'

export default function NotFound() {
  return (
    <div className="bg-background px-5 py-14">
      <Head title="Halaman tidak ditemukan" />
      <Empty className="mx-auto max-w-md">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconSearchOff aria-hidden="true" />
          </EmptyMedia>
          <h1 className="text-4xl leading-tight font-bold tracking-tight lg:text-5xl">
            Halaman tidak ditemukan
          </h1>
          <EmptyDescription className="text-base">
            Alamat yang Anda buka tidak ada. Periksa kembali tautannya atau kembali ke beranda.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link route="home" className={cn(buttonVariants({ size: 'lg' }))}>
            Kembali ke beranda
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  )
}

NotFound.layout = [PublicLayout]
