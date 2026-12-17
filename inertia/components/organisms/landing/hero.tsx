import { Link } from '@adonisjs/inertia/react'
import { IconArrowRight, IconStarFilled } from '@tabler/icons-react'
import { cn } from 'cn'
import Photo from '~/components/atoms/photo'
import CompareSlider from '~/components/molecules/compare_slider'
import { buttonVariants } from '~/components/ui/button'
import { GOOGLE_RATING } from '~/lib/reviews/google_reviews'
import { STORE_CONTACT } from '~/lib/store/contact'

const PHOTO = {
  widths: [640, 1100],
  sizes: '(min-width: 1024px) 50vw, 100vw',
  className: 'absolute inset-0 size-full object-cover',
}

export default function Hero() {
  const rating = GOOGLE_RATING.toLocaleString('id-ID', { minimumFractionDigits: 1 })

  return (
    <section className="bg-card py-10 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col items-start gap-6">
          <h1 className="text-4xl leading-none font-bold tracking-tighter text-balance sm:text-6xl lg:text-7xl">
            Sepatu dan tas bersih tanpa <span className="text-primary">keluar rumah.</span>
          </h1>
          <p className="max-w-xl text-lg text-pretty text-foreground/80">
            Kami jemput, periksa, cuci, lalu antar kembali. Antar-jemput gratis di Bandung Raya.
          </p>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Link
              route="session.create"
              className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
            >
              Pesan Penjemputan
              <IconArrowRight aria-hidden="true" className="size-5" />
            </Link>
            <a
              href={STORE_CONTACT.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm text-foreground/80 hover:underline"
            >
              <IconStarFilled aria-hidden="true" className="size-4 text-chart-4" />
              <span>
                <span className="sr-only">Rating </span>
                <strong className="font-semibold text-foreground">{rating}</strong>
                <span className="sr-only"> dari 5</span> di Google Maps
              </span>
            </a>
          </div>
        </div>

        <CompareSlider
          className="aspect-16/11 w-full"
          before={
            <Photo
              {...PHOTO}
              src="/images/landing/shoes-before"
              alt="Sepasang sepatu putih berlumpur, sebelum dicuci"
            />
          }
          after={
            <Photo
              {...PHOTO}
              src="/images/landing/shoes-after"
              alt="Sepasang sepatu putih yang bersih, sesudah dicuci"
            />
          }
        />
      </div>
    </section>
  )
}
