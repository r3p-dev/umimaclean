import Photo from '~/components/atoms/photo'
import { Badge } from '~/components/ui/badge'
import { Carousel, CarouselContent, CarouselItem } from '~/components/ui/carousel'

const ITEMS = [
  {
    name: 'Sepatu',
    description: 'Sneakers, kanvas, kulit, suede',
    tag: 'Dijemput',
    tagVariant: 'accent' as const,
    src: '/images/landing/shoes',
    alt: 'Foto sepatu bersih',
  },
  {
    name: 'Tas',
    description: 'Ransel, tote, kulit',
    tag: 'Dijemput',
    tagVariant: 'accent' as const,
    src: '/images/landing/bag',
    alt: 'Foto tas ransel',
  },
  {
    name: 'Helm',
    description: 'Half-face dan full-face',
    tag: 'Ke toko',
    tagVariant: 'secondary' as const,
    src: '/images/landing/helmet',
    alt: 'Foto helm',
  },
]

function ItemCard({ item }: { item: (typeof ITEMS)[number] }) {
  return (
    <div className="relative aspect-4/5 overflow-hidden rounded-3xl bg-secondary">
      <Photo
        src={item.src}
        widths={[360, 720]}
        sizes="(min-width: 640px) 33vw, 80vw"
        alt={item.alt}
        isLazy
        className="size-full object-cover"
      />
      <div className="absolute inset-x-2 bottom-2 flex flex-col items-start gap-2 rounded-2xl bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-foreground">{item.name}</h3>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </div>
        <Badge variant={item.tagVariant}>{item.tag}</Badge>
      </div>
    </div>
  )
}

export default function LaundryItems() {
  return (
    <section aria-labelledby="items-heading" className="bg-background py-14">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5">
        <h2
          id="items-heading"
          className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
        >
          Barang yang kami cuci
        </h2>

        <div className="sm:hidden">
          <Carousel
            opts={{ align: 'start', loop: false }}
            className="w-full"
            aria-label="Barang yang kami cuci"
          >
            <CarouselContent>
              {ITEMS.map((item) => (
                <CarouselItem key={item.name}>
                  <ItemCard item={item} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
          <p className="mt-3 text-sm text-muted-foreground sm:hidden">
            Geser untuk melihat semua →
          </p>
        </div>

        <ul className="hidden sm:grid sm:grid-cols-3 sm:gap-6">
          {ITEMS.map((item) => (
            <li key={item.name}>
              <ItemCard item={item} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
