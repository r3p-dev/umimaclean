import { useState } from 'react'
import { IconBuildingStore } from '@tabler/icons-react'
import type { Key } from 'react-aria-components'
import type { Data } from '@generated/data'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { formatRupiah } from '~/lib/format'
import { ItemKind, ItemKindLabel, ServiceType } from '~/lib/service_enums'

export type PricingService = Data.Service

const KIND_ORDER = [ItemKind.SHOE, ItemKind.BAG, ItemKind.HELMET]

function serviceMeta(service: PricingService): string | null {
  const parts: string[] = []
  if (service.estimatedDays > 0) {
    parts.push(`${service.estimatedDays} hari`)
  }
  if (service.description) {
    parts.push(service.description)
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

function ServiceRow({ service, isAddon = false }: { service: PricingService; isAddon?: boolean }) {
  const meta = serviceMeta(service)
  return (
    <li className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{service.name}</p>
        {meta && <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{meta}</p>}
      </div>
      <div className="shrink-0 text-right tabular-nums">
        {service.isStartingFrom && (
          <span className="block text-xs text-muted-foreground">mulai</span>
        )}
        <span className="font-semibold text-foreground">
          {isAddon ? '+' : ''}
          {formatRupiah(service.price)}
        </span>
      </div>
    </li>
  )
}

export default function PricingSection({ services }: { services: PricingService[] }) {
  const groups = KIND_ORDER.map((kind) => {
    const ofKind = services.filter((service) => service.itemKinds.includes(kind))
    return {
      kind,
      hasStartingFromPrice: ofKind.some((service) => service.isStartingFrom),
      main: ofKind.filter((service) => service.type === ServiceType.MAIN),
      addons: ofKind.filter((service) => service.type === ServiceType.ADDON),
    }
  }).filter((group) => group.main.length > 0)

  const [selectedKind, setSelectedKind] = useState<Key | undefined>(groups[0]?.kind)
  const [addonsOpen, setAddonsOpen] = useState(false)

  return (
    <section
      id="harga"
      aria-labelledby="pricing-heading"
      className="scroll-mt-4 bg-background py-14"
    >
      <div className="mx-auto max-w-6xl px-5">
        {groups.length > 0 ? (
          <Tabs
            selectedKey={selectedKind}
            onSelectionChange={(key) => {
              setSelectedKind(key)
              setAddonsOpen(false)
            }}
            className="gap-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-10"
          >
            <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:col-span-4">
              <h2
                id="pricing-heading"
                className="text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
              >
                Layanan & harga
              </h2>
              <p className="text-lg text-foreground/80">
                Tidak perlu pilih layanan. Tim kami memilihkan yang pas setelah barang diperiksa.
              </p>
              <TabsList variant="pill" aria-label="Jenis barang" className="mt-2">
                {groups.map((group) => (
                  <TabsTrigger key={group.kind} id={group.kind}>
                    {ItemKindLabel[group.kind]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="lg:col-span-8">
              {groups.map((group) => {
                const minAddonPrice =
                  group.addons.length > 0
                    ? Math.min(...group.addons.map((addon) => addon.price))
                    : 0

                return (
                  <TabsContent
                    key={group.kind}
                    id={group.kind}
                    className="flex flex-col gap-4 text-base"
                  >
                    {group.kind === ItemKind.HELMET && (
                      <Alert>
                        <IconBuildingStore aria-hidden="true" className="size-5" />
                        <AlertDescription role="note" className="text-accent-foreground">
                          Helm tidak dijemput, bawa langsung ke toko.
                        </AlertDescription>
                      </Alert>
                    )}

                    <ul className="divide-y divide-border rounded-3xl bg-card px-5 py-1 sm:px-6">
                      {group.main.map((service) => (
                        <ServiceRow key={service.id} service={service} />
                      ))}
                    </ul>

                    {group.addons.length > 0 && (
                      <div className="flex flex-col items-start gap-3">
                        <Button
                          variant="link"
                          aria-expanded={addonsOpen}
                          onPress={() => setAddonsOpen((open) => !open)}
                          className="h-auto min-h-11 px-0 font-semibold text-primary"
                        >
                          {addonsOpen
                            ? 'Sembunyikan layanan tambahan'
                            : `+ ${group.addons.length} layanan tambahan, mulai ${formatRupiah(minAddonPrice)}`}
                        </Button>
                        {addonsOpen && (
                          <ul className="w-full divide-y divide-border rounded-3xl bg-card px-5 py-1 sm:px-6">
                            {group.addons.map((addon) => (
                              <ServiceRow key={addon.id} service={addon} isAddon />
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {group.hasStartingFromPrice && (
                      <p className="text-sm text-muted-foreground">
                        Harga “mulai” dipastikan setelah barang diperiksa, tidak pernah lebih
                        rendah.
                      </p>
                    )}
                  </TabsContent>
                )
              })}
            </div>
          </Tabs>
        ) : (
          <div className="flex flex-col gap-4">
            <h2
              id="pricing-heading"
              className="text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Layanan & harga
            </h2>
            <p className="text-muted-foreground">Daftar harga belum tersedia.</p>
          </div>
        )}
      </div>
    </section>
  )
}
