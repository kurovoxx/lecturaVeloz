import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AppShellProps {
  children: ReactNode
  nav?: ReactNode
  className?: string
}

export function AppShell({ children, nav, className }: AppShellProps) {
  return (
    <div className="flex min-h-dvh justify-center bg-ink">
      <div
        className={cn(
          'relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-mist',
          'md:my-6 md:h-[calc(100dvh-3rem)] md:rounded-[2.5rem] md:border-[10px] md:border-ink md:shadow-phone',
          className,
        )}
      >
        <main className="flex-1 overflow-y-auto overscroll-contain px-5 py-6">
          <div className="mx-auto flex w-full max-w-sm flex-col gap-4 animate-fade-up">
            {children}
          </div>
        </main>
        {nav}
      </div>
    </div>
  )
}
