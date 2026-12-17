import type { CSSProperties } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import {
  IconCircleCheck,
  IconInfoCircle,
  IconAlertTriangle,
  IconAlertOctagon,
  IconLoader,
} from '@tabler/icons-react'

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      // The app has one light theme, so toasts never follow the system dark mode.
      theme="light"
      className="toaster group"
      icons={{
        success: <IconCircleCheck className="size-4" />,
        info: <IconInfoCircle className="size-4" />,
        warning: <IconAlertTriangle className="size-4" />,
        error: <IconAlertOctagon className="size-4" />,
        loading: <IconLoader className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--foreground)',
          '--normal-text': 'var(--background)',
          '--normal-border': 'transparent',
          '--border-radius': '9999px',
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'rounded-full bg-foreground text-background',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
