import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'teal' | 'orange' | 'blue' | 'neutral' | 'danger'

const variants: Record<Variant, string> = {
  teal: 'bg-teal text-white',
  orange: 'bg-orange text-white',
  blue: 'bg-blue text-white',
  neutral: 'bg-ink/10 text-ink',
  danger: 'bg-blush text-[#8C2222]',
}

export interface TagProps extends ComponentProps<'span'> {
  variant?: Variant
}

export function Tag({ className, variant = 'teal', ...props }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[10px] px-2.5 py-0.5 text-xs font-extrabold',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}
