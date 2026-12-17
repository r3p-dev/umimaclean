import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { IconCloudOff } from '@tabler/icons-react'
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

export default function ServerError() {
  return (
    <div role="alert" className="bg-background px-5 py-14">
      <Head title="Terjadi kesalahan" />
      <Empty className="mx-auto max-w-md">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconCloudOff aria-hidden="true" />
          </EmptyMedia>
          <h1 className="text-4xl leading-tight font-bold tracking-tight lg:text-5xl">
            Terjadi kesalahan
          </h1>
          <EmptyDescription className="text-base">
            Server kami sedang bermasalah. Coba lagi dalam beberapa saat.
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

ServerError.layout = [PublicLayout]
