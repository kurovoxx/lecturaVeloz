import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface EmptyStateProps {
  icon: string
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-line bg-white/60 px-5 py-8 text-center',
        className,
      )}
    >
      <span className="text-4xl" aria-hidden="true">
        {icon}
      </span>
      <h3 className="text-base font-extrabold text-ink">{title}</h3>
      <p className="max-w-xs text-sm font-semibold text-muted">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
