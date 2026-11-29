import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { Spinner } from './Spinner'

type Variant = 'primary' | 'orange' | 'blue' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-teal text-white hover:bg-teal/90',
  orange: 'bg-orange text-white hover:bg-orange/90',
  blue: 'bg-blue text-white hover:bg-blue/90',
  ghost: 'bg-transparent text-ink hover:bg-ink/5 border border-line',
  danger: 'bg-danger text-white hover:bg-danger/90',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-10 px-4 text-sm',
  md: 'min-h-12 px-5 text-base',
  lg: 'min-h-14 px-6 text-lg',
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  size?: Size
  fullWidth?: boolean
  loading?: boolean
}

export function Button({
  className,
  variant = 'primary',
  size = 'lg',
  fullWidth = true,
  loading = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        fullWidth ? 'w-full' : 'w-auto',
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="size-5" /> : null}
      {children}
    </button>
  )
}
