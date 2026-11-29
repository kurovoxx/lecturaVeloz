import type { NavItem } from './nav-items'

import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function BottomNav({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Navegación principal"
      className="flex border-t border-line bg-white px-1.5 pt-1.5 safe-bottom"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-bold text-muted transition-colors',
              'hover:bg-mist/70',
              isActive && 'text-teal',
            )
          }
        >
          <span className="text-2xl leading-none" aria-hidden="true">
            {item.icon}
          </span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
