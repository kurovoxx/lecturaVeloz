import { cn } from '@/lib/utils'

type Size = 'sm' | 'md' | 'lg' | 'xl'

const sizes: Record<Size, string> = {
  sm: 'size-10 text-xl',
  md: 'size-14 text-3xl',
  lg: 'size-20 text-5xl',
  xl: 'size-24 text-6xl',
}

export interface AvatarProps {
  emoji?: string
  name: string
  size?: Size
  className?: string
}

export function Avatar({ emoji = '🧑‍🎓', name, size = 'md', className }: AvatarProps) {
  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal to-blue',
        sizes[size],
        className,
      )}
      role="img"
      aria-label={`Avatar de ${name}`}
    >
      <span aria-hidden="true">{emoji}</span>
    </div>
  )
}
