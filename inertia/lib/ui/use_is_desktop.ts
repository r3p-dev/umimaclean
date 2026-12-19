import { useSyncExternalStore } from 'react'

// Tailwind's `md` breakpoint.
const DESKTOP_QUERY = '(min-width: 48rem)'

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

// For what CSS cannot do (an attribute, a different component); use `md:` classes for looks.
export function useIsDesktop() {
  return useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false
  )
}
