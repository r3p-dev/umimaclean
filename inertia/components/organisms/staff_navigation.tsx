import { useState, type ComponentType, type SVGProps } from 'react'
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronUp,
  IconHistory,
  IconHome,
  IconHomeFilled,
  IconNavigation,
  IconPlus,
  IconUser,
  IconUserFilled,
  IconWashMachine,
} from '@tabler/icons-react'
import { cn } from 'cn'
import Logo from '~/components/atoms/logo'
import LogoutButton from '~/components/molecules/logout_button'
import NavigationItem from '~/components/molecules/navigation_item'
import { Button } from '~/components/ui/button'
import { Separator } from '~/components/ui/separator'
import { Sheet, SheetHeader, SheetTitle } from '~/components/ui/sheet'
import { STAFF_NAVIGATION, type StaffSection } from '~/lib/navigation/staff_links'
import { usePreferredNavApp } from '~/lib/staff/map_app'

type Icon = ComponentType<SVGProps<SVGSVGElement>>

const ICONS: Record<StaffSection, [Icon, Icon]> = {
  beranda: [IconHome, IconHomeFilled],
  jemput: [IconArrowUpRight, IconArrowUpRight],
  proses: [IconWashMachine, IconWashMachine],
  antar: [IconArrowDownLeft, IconArrowDownLeft],
  transaksi: [IconPlus, IconPlus],
  riwayat: [IconHistory, IconHistory],
  profil: [IconUser, IconUserFilled],
}

export function StaffSidebar({ active }: { active: StaffSection }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-18 shrink-0 flex-col gap-1 self-start border-r border-border bg-card px-3 py-5 sm:flex lg:w-58">
      <div className="flex items-center gap-2 pb-5 max-lg:justify-center lg:px-2.5 lg:pt-1">
        <span className="hidden flex-col gap-2 lg:flex">
          <Logo className="h-12" />
          <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
            Aplikasi Staf
          </span>
        </span>
        <Logo variant="icon" className="size-8 lg:hidden" />
      </div>
      <nav aria-label="Navigasi staf" className="flex flex-col gap-1">
        {STAFF_NAVIGATION.map((item) => {
          const isActive = item.key === active
          const [Outline, Filled] = ICONS[item.key]
          const ItemIcon = isActive ? Filled : Outline
          return (
            <NavigationItem
              key={item.key}
              item={item}
              isActive={isActive}
              className={cn(
                'flex h-11 items-center gap-2.5 rounded-md text-sm leading-none max-lg:justify-center lg:px-2.5',
                isActive
                  ? 'bg-accent font-semibold text-accent-foreground'
                  : 'font-medium text-foreground hover:bg-accent'
              )}
            >
              <ItemIcon className="size-5 shrink-0" />
              <span className="sr-only lg:not-sr-only lg:flex-1">{item.label}</span>
            </NavigationItem>
          )
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3">
        <LogoutButton
          className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 max-lg:justify-center"
          labelClassName="sr-only lg:not-sr-only"
        />
      </div>
    </aside>
  )
}

export function StaffMenuSheet({ active }: { active: StaffSection }) {
  const [isOpen, setIsOpen] = useState(false)
  const [navApp, setNavApp] = usePreferredNavApp()
  const currentItem = STAFF_NAVIGATION.find((item) => item.key === active)

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card sm:hidden">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="staff-menu-sheet"
          onClick={() => setIsOpen(true)}
          className="flex w-full cursor-pointer flex-col items-center gap-1 px-4 pt-2 pb-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-muted-foreground/30" />
          <span className="flex w-full items-center justify-between text-sm">
            <span className="font-semibold text-foreground">Menu</span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <span>{currentItem?.label ?? 'Menu'}</span>
              <IconChevronUp aria-hidden="true" className="size-4" />
            </span>
          </span>
        </button>
      </div>

      <Sheet isOpen={isOpen} onOpenChange={setIsOpen} side="bottom" className="rounded-t-2xl p-4">
        <SheetHeader>
          <SheetTitle>Menu Staf</SheetTitle>
        </SheetHeader>
        <nav id="staff-menu-sheet" aria-label="Navigasi staf" className="flex flex-col gap-1">
          {STAFF_NAVIGATION.map((item) => {
            const isActive = item.key === active
            const [Outline, Filled] = ICONS[item.key]
            const ItemIcon = isActive ? Filled : Outline
            return (
              <div key={item.key} onClick={() => setIsOpen(false)}>
                <NavigationItem
                  item={item}
                  isActive={isActive}
                  className={cn(
                    'flex h-11 items-center gap-3 rounded-md px-3 text-sm leading-none',
                    isActive
                      ? 'bg-accent font-semibold text-accent-foreground'
                      : 'font-medium text-foreground hover:bg-accent'
                  )}
                >
                  <ItemIcon className="size-5 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                </NavigationItem>
              </div>
            )
          })}
        </nav>

        <Separator />

        <div className="flex items-center justify-between gap-3 px-1">
          <span className="flex items-center gap-2 text-sm font-medium text-foreground">
            <IconNavigation aria-hidden="true" className="size-4 text-muted-foreground" />
            Aplikasi peta
          </span>
          <div className="flex items-center gap-1 rounded-md border border-border p-0.5">
            <Button
              type="button"
              size="sm"
              variant={navApp === 'google' ? 'default' : 'ghost'}
              onPress={() => setNavApp('google')}
              className="h-8 px-2.5 text-xs"
            >
              Google Maps
            </Button>
            <Button
              type="button"
              size="sm"
              variant={navApp === 'waze' ? 'default' : 'ghost'}
              onPress={() => setNavApp('waze')}
              className="h-8 px-2.5 text-xs"
            >
              Waze
            </Button>
          </div>
        </div>

        <Separator />

        <LogoutButton className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-sm font-medium text-destructive hover:bg-destructive/10" />
      </Sheet>
    </>
  )
}
