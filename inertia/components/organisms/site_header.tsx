import { cn } from 'cn'
import { Link } from '@adonisjs/inertia/react'
import Logo from '~/components/atoms/logo'
import { buttonVariants } from '~/components/ui/button'

const SECTION_LINKS = [
  { href: '/#cara-kerja', label: 'Cara Kerja' },
  { href: '/#harga', label: 'Harga' },
  { href: '/#faq', label: 'FAQ' },
]

export default function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5">
        <Link route="home" className="shrink-0 rounded-sm">
          <Logo />
        </Link>
        <nav aria-label="Navigasi utama" className="flex items-center gap-1 sm:gap-2">
          {SECTION_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                buttonVariants({
                  variant: 'ghost',
                  className: 'hidden px-3.5 text-sm lg:inline-flex',
                })
              )}
            >
              {link.label}
            </a>
          ))}
          <Link
            route="session.create"
            className={cn(buttonVariants({ variant: 'ghost', className: 'px-3 text-sm sm:px-4' }))}
          >
            Masuk
          </Link>
          <Link
            route="session.create"
            className={cn(
              buttonVariants({
                variant: 'inverse',
                className: 'px-4 text-sm sm:px-5',
              })
            )}
          >
            <span className="sm:hidden">Pesan</span>
            <span className="hidden sm:inline">Pesan Penjemputan</span>
          </Link>
        </nav>
      </div>
    </header>
  )
}
