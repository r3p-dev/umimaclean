import { Link } from '@adonisjs/inertia/react'
import { IconCirclePlus, IconHome, IconReceipt, IconUser, type Icon } from '@tabler/icons-react'
import { cn } from 'cn'
import Logo from '~/components/atoms/logo'
import NavigationItem from '~/components/molecules/navigation_item'
import { CUSTOMER_NAVIGATION, type CustomerSection } from '~/lib/navigation/customer_links'

const ICONS: Record<CustomerSection, Icon> = {
  beranda: IconHome,
  pesan: IconCirclePlus,
  riwayat: IconReceipt,
  profil: IconUser,
}

export function CustomerHeader({ active }: { active?: CustomerSection }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card sm:static">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5 sm:h-16">
        <Link route="customer.home" className="flex min-h-11 items-center rounded-sm">
          <Logo className="h-7 sm:h-8" />
        </Link>
        <nav aria-label="Navigasi akun" className="hidden gap-1 sm:flex">
          {CUSTOMER_NAVIGATION.map((item) => {
            const isActive = item.key === active
            return (
              <NavigationItem
                key={item.key}
                item={item}
                isActive={isActive}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full px-4 text-base',
                  isActive
                    ? 'bg-foreground font-semibold text-background'
                    : 'font-medium text-foreground/80 hover:bg-muted'
                )}
              >
                {item.label}
              </NavigationItem>
            )
          })}
        </nav>
      </div>
    </header>
  )
}

export function CustomerTabBar({ active }: { active?: CustomerSection }) {
  return (
    <nav
      aria-label="Navigasi akun"
      className="fixed inset-x-0 bottom-0 z-30 flex min-h-18 items-center border-t border-border bg-card px-2 pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      {CUSTOMER_NAVIGATION.map((item) => {
        const isActive = item.key === active
        const ItemIcon = ICONS[item.key]
        return (
          <NavigationItem
            key={item.key}
            item={item}
            isActive={isActive}
            className={cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs',
              isActive ? 'font-bold text-primary' : 'font-medium text-foreground/80'
            )}
          >
            <span
              className={cn(
                'flex h-7.5 w-13 items-center justify-center rounded-full',
                isActive && 'bg-accent'
              )}
            >
              <ItemIcon aria-hidden="true" stroke={1.9} className="size-5.5" />
            </span>
            {item.label}
          </NavigationItem>
        )
      })}
    </nav>
  )
}
