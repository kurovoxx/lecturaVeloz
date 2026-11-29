import { cn } from '@/lib/utils'

export interface ProgressBarProps {
  value: number
  max?: number
  className?: string
  barClassName?: string
  label?: string
}

export function ProgressBar({
  value,
  max = 100,
  className,
  barClassName,
  label,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100
  const clamped = Math.min(safeMax, Math.max(0, value))
  const percent = (clamped / safeMax) * 100
  return (
    <div
      className={cn('h-3 w-full overflow-hidden rounded-lg bg-line', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
    >
      <div
        className={cn(
          'h-full rounded-lg bg-gradient-to-r from-teal to-blue transition-[width] duration-700',
          barClassName,
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
