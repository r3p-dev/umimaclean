import type { ReactNode } from 'react'
import { cn } from 'cn'
import FlashToasts from '~/components/molecules/flash_toasts'
import { CustomerHeader, CustomerTabBar } from '~/components/organisms/customer_navigation'
import type { CustomerSection } from '~/lib/navigation/customer_links'

export default function CustomerLayout({
  active,
  hasTabBar = true,
  children,
}: {
  // Left out on a page outside this navigation (the legal pages).
  active?: CustomerSection
  // False on a page whose own action bar takes the tab bar's place on phones.
  hasTabBar?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <CustomerHeader active={active} />
      {/* The bottom padding keeps the last content above the phone tab bar. */}
      <main className={cn('flex-1 sm:pb-16', hasTabBar && 'pb-24')}>{children}</main>
      {hasTabBar && <CustomerTabBar active={active} />}
      <FlashToasts />
    </div>
  )
}
