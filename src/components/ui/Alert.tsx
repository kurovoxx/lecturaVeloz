import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'error' | 'success' | 'info'

const variants: Record<Variant, string> = {
  error: 'border-danger/30 bg-blush text-[#8C2222]',
  success: 'border-teal/30 bg-mint text-[#0E6B58]',
  info: 'border-blue/20 bg-blue/10 text-blue',
}

export interface AlertProps {
  variant?: Variant
  children: ReactNode
  className?: string
}

export function Alert({ variant = 'info', children, className }: AlertProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl border px-3 py-2.5 text-sm font-bold',
        variants[variant],
        className,
      )}
    >
      {children}
    </div>
  )
}
