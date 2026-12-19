import type { Icon } from '@tabler/icons-react'
import type { urlFor } from '~/client'

type NavigationRoute = Parameters<typeof urlFor>[0]

// Each milestone adds navigation items when it builds the corresponding page.
export type NavigationItem<Key extends string> = {
  key: Key
  label: string
  route: NavigationRoute
}

// A section of the account pages (AccountLayout). A link, not a route: one may carry a query string.
export type AccountNavigationItem<Key extends string> = {
  key: Key
  label: string
  description: string
  href: string
  icon: Icon
}
