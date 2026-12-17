import { IconStarFilled } from '@tabler/icons-react'
import { Card, CardContent, CardFooter } from '~/components/ui/card'
import { Carousel, CarouselContent, CarouselItem } from '~/components/ui/carousel'
import { GOOGLE_RATING, GOOGLE_REVIEWS } from '~/lib/reviews/google_reviews'
import { STORE_CONTACT } from '~/lib/store/contact'

function ReviewCard({ review }: { review: (typeof GOOGLE_REVIEWS)[number] }) {
  return (
    <Card className="h-full justify-between">
      <CardContent className="gap-3">
        <span aria-hidden="true" className="text-3xl leading-none font-bold text-primary">
          “
        </span>
        <blockquote className="text-base text-pretty text-foreground">{review.text}</blockquote>
      </CardContent>
      <CardFooter className="pt-2 text-sm text-muted-foreground">
        <span>
          <strong className="font-semibold text-foreground">{review.name}</strong> · Google Maps
        </span>
      </CardFooter>
    </Card>
  )
}

export default function ReviewsSection() {
  const rating = GOOGLE_RATING.toLocaleString('id-ID', { minimumFractionDigits: 1 })

  return (
    <section
      id="ulasan"
      aria-labelledby="ulasan-heading"
      className="scroll-mt-4 bg-background py-14"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <h2
            id="ulasan-heading"
            className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
          >
            Kata pelanggan
          </h2>
          <a
            href={STORE_CONTACT.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 self-start sm:self-auto"
          >
            <span className="sr-only">Rating </span>
            <strong className="text-base font-bold text-foreground">{rating}</strong>
            <span className="sr-only"> dari 5 di </span>
            <span aria-hidden="true" className="inline-flex items-center gap-0.5 text-chart-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <IconStarFilled key={index} className="size-4" />
              ))}
            </span>
            <span className="text-sm font-semibold text-primary group-hover:underline">
              Google Maps
            </span>
          </a>
        </div>

        <div className="sm:hidden">
          <Carousel
            opts={{ align: 'start', loop: false }}
            className="w-full"
            aria-label="Daftar ulasan pelanggan"
          >
            <CarouselContent>
              {GOOGLE_REVIEWS.map((review) => (
                <CarouselItem key={review.url}>
                  <ReviewCard review={review} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
          <p className="mt-3 text-sm text-muted-foreground sm:hidden">
            Geser untuk melihat semua →
          </p>
        </div>

        <ul
          aria-label="Daftar ulasan pelanggan"
          className="hidden sm:grid sm:grid-cols-2 sm:gap-6 lg:grid-cols-3"
        >
          {GOOGLE_REVIEWS.map((review) => (
            <li key={review.url}>
              <ReviewCard review={review} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
