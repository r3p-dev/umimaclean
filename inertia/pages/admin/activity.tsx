import type { ReactNode } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { Head, router } from '@inertiajs/react'
import { IconAlertTriangle, IconDownload, IconHistoryToggle } from '@tabler/icons-react'
import type { ActivityLogPage } from '#services/owner_report_service'
import { urlFor } from '~/client'
import OwnerPageHeader from '~/components/organisms/owner_page_header'
import OwnerLayout from '~/components/templates/owner_layout'
import { Badge } from '~/components/ui/badge'
import { Button, buttonVariants } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'

type Props = {
  logs: ActivityLogPage
  categories: Array<{ value: string; label: string }>
  filters: { category: string }
}

function roleLabel(role: string | null): string | null {
  if (role === 'admin') {
    return 'Pemilik'
  }
  if (role === 'staff') {
    return 'Staf'
  }
  return null
}

export default function AdminActivityPage({ logs, categories, filters }: Props) {
  const baseUrl = urlFor('admin.activity.index')

  function applyCategory(category: string) {
    router.get(baseUrl, category ? { category } : {}, { preserveState: true, preserveScroll: true })
  }

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams()
    if (filters.category) {
      params.set('category', filters.category)
    }
    if (targetPage > 1) {
      params.set('page', String(targetPage))
    }
    const query = params.toString()
    return query ? `${baseUrl}?${query}` : baseUrl
  }

  return (
    <>
      <Head title="Aktivitas Staf" />
      <OwnerPageHeader
        title="Aktivitas Staf"
        actions={
          <a
            href={urlFor(
              'admin.exports.activity',
              {},
              { qs: { category: filters.category || undefined } }
            )}
            className={buttonVariants({ variant: 'outline' })}
          >
            <IconDownload aria-hidden="true" className="mr-1.5 size-4" />
            Ekspor Excel
          </a>
        }
      />

      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Aktivitas Staf &amp; Pemilik</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Catatan tindakan operasional staf dan pemilik. Perubahan sensitif ditandai khusus.
          </p>
        </div>

        <nav aria-label="Filter kategori aktivitas" className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={filters.category === '' ? 'default' : 'outline'}
            size="sm"
            className="min-h-11"
            onPress={() => applyCategory('')}
          >
            Semua
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.value}
              type="button"
              variant={filters.category === cat.value ? 'default' : 'outline'}
              size="sm"
              className="min-h-11"
              onPress={() => applyCategory(cat.value)}
            >
              {cat.label}
            </Button>
          ))}
        </nav>

        <Card>
          <CardContent className="p-0">
            {logs.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <IconHistoryToggle className="size-6" />
                </div>
                <p className="font-medium">Belum ada catatan aktivitas</p>
                <p className="text-sm text-muted-foreground">
                  Tidak ada aktivitas pada kategori yang dipilih.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {logs.items.map((item) => {
                  const actorRole = roleLabel(item.actorRole)
                  return (
                    <li key={item.id} className="flex flex-col gap-1.5 px-4 py-4 sm:px-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{item.actorName}</span>
                          {actorRole && (
                            <Badge variant="secondary" className="text-xs">
                              {actorRole}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-xs">
                            {item.categoryLabel}
                          </Badge>
                          {item.isSensitive && (
                            <Badge variant="destructive" className="gap-1 text-xs">
                              <IconAlertTriangle className="size-3" />
                              Sensitif
                            </Badge>
                          )}
                        </div>
                        <time
                          dateTime={item.createdAtIso}
                          className="text-xs text-muted-foreground tabular-nums"
                        >
                          {item.createdAtLabel}
                        </time>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                        {item.orderId && item.orderNumber && (
                          <Link
                            route="admin.orders.show"
                            routeParams={{ id: item.orderId }}
                            className="font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline"
                          >
                            {item.orderNumber}
                          </Link>
                        )}
                        <p className="text-foreground">{item.description}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {logs.meta.lastPage > 1 && (
          <nav
            aria-label="Navigasi halaman aktivitas"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-muted-foreground">
              Halaman {logs.meta.currentPage} dari {logs.meta.lastPage} ({logs.meta.total} catatan)
            </p>
            <div className="flex items-center gap-2">
              {logs.meta.currentPage > 1 ? (
                <Link
                  href={pageHref(logs.meta.currentPage - 1)}
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Sebelumnya
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-50">
                  Sebelumnya
                </span>
              )}
              {logs.meta.currentPage < logs.meta.lastPage ? (
                <Link
                  href={pageHref(logs.meta.currentPage + 1)}
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Berikutnya
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-50">
                  Berikutnya
                </span>
              )}
            </div>
          </nav>
        )}
      </div>
    </>
  )
}

AdminActivityPage.layout = (page: ReactNode) => (
  <OwnerLayout active="aktivitas" title="Aktivitas Staf">
    {page}
  </OwnerLayout>
)
