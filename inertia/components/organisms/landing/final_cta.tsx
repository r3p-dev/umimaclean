import { Link } from '@adonisjs/inertia/react'
import { cn } from 'cn'
import { buttonVariants } from '~/components/ui/button'

export default function FinalCta() {
  return (
    <section aria-labelledby="final-cta-heading" className="bg-background pb-14">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-col items-start justify-between gap-6 rounded-4xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:p-10 lg:p-12">
          <div>
            <h2
              id="final-cta-heading"
              className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
            >
              Siap dijemput besok?
            </h2>
            <p className="mt-2 text-base text-primary-foreground/80 sm:text-lg">
              Gratis antar-jemput di Kota Bandung, Kota Cimahi, dan sebagian Kabupaten Bandung.
            </p>
          </div>
          <Link
            route="session.create"
            className={cn(
              buttonVariants({
                variant: 'outline',
                size: 'lg',
                className:
                  'shrink-0 border-transparent font-semibold bg-card text-primary hover:bg-card/90',
              })
            )}
          >
            Pesan Penjemputan
          </Link>
        </div>
      </div>
    </section>
  )
}
