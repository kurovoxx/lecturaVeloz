import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  backTo?: string
  action?: ReactNode
}

export function PageHeader({ title, subtitle, backTo, action }: PageHeaderProps) {
  return (
    <header className="flex items-start gap-3">
      {backTo ? (
        <Link
          to={backTo}
          className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-full bg-white text-xl font-bold text-ink shadow-sm"
          aria-label="Volver"
        >
          ←
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold leading-tight text-ink">{title}</h1>
        {subtitle ? (
          <p className="mt-0.5 text-sm font-semibold text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </header>
  )
}
