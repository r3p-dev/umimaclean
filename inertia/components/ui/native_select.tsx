import type { ComponentProps } from 'react'
import { IconChevronDown } from '@tabler/icons-react'
import { cn } from 'cn'

function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn('relative w-full has-[select:disabled]:opacity-50', className)}
    >
      <select
        data-slot="native-select"
        className="h-12 w-full min-w-0 appearance-none rounded-full border border-input bg-card py-1 pr-11 pl-4.5 text-base transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
        {...props}
      />
      <IconChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-4.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}

export { NativeSelect }
