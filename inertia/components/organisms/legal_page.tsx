import type { ReactNode } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { cn } from 'cn'
import SeoHead from '~/components/molecules/seo_head'

export default function LegalPage({
  title,
  description,
  updated,
  children,
}: {
  title: string
  description: string
  updated: string
  children: ReactNode
}) {
  const { url } = usePage()
  const isTerms = url.startsWith('/syarat')

  return (
    <div className="bg-background px-5 pt-12 pb-18">
      <SeoHead title={title} description={description} />
      <article className="mx-auto flex max-w-180 flex-col gap-8">
        <header className="flex flex-col items-center gap-3 border-b border-border pb-7 text-center">
          <nav
            aria-label="Dokumen"
            className="inline-flex gap-1 rounded-full bg-secondary p-1 text-sm font-semibold"
          >
            <Link
              route="legal.terms"
              aria-current={isTerms ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full px-4 transition-colors',
                isTerms
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Syarat layanan
            </Link>
            <Link
              route="legal.privacy"
              aria-current={!isTerms ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full px-4 transition-colors',
                !isTerms
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Kebijakan privasi
            </Link>
          </nav>
          <h1 className="mt-2 text-4xl leading-tight font-bold tracking-tight text-foreground lg:text-5xl">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">Terakhir diperbarui {updated}</p>
        </header>
        <div className="flex flex-col gap-7 text-justify text-base hyphens-auto text-foreground/90">
          {children}
        </div>
      </article>
    </div>
  )
}

export function LegalSection({
  title,
  variant = 'plain',
  children,
}: {
  title: string
  variant?: 'plain' | 'card'
  children: ReactNode
}) {
  return (
    <section
      className={cn('flex flex-col gap-2.5', variant === 'card' && 'rounded-3xl bg-card p-5')}
    >
      <h2 className="text-left text-xl font-bold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="ml-5 flex list-disc flex-col gap-2">{children}</ul>
}
