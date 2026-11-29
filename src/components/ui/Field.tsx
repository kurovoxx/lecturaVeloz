import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface FieldProps {
  label: string
  htmlFor: string
  error?: string
  hint?: string
  children: ReactNode
  className?: string
}

export function Field({ label, htmlFor, error, hint, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-extrabold text-muted">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-xs font-semibold text-muted">{hint}</p> : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'w-full rounded-xl border-2 border-line bg-white px-3 py-2.5 font-semibold text-ink',
        'placeholder:font-normal placeholder:text-muted/70',
        'focus:border-teal focus:outline-none focus-visible:ring-4 focus-visible:ring-teal/20',
        'aria-[invalid=true]:border-danger',
        className,
      )}
      {...props}
    />
  )
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-24 w-full resize-y rounded-xl border-2 border-line bg-white px-3 py-2.5 font-semibold text-ink',
        'focus:border-teal focus:outline-none focus-visible:ring-4 focus-visible:ring-teal/20',
        className,
      )}
      {...props}
    />
  )
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'w-full rounded-xl border-2 border-line bg-white px-3 py-2.5 font-semibold text-ink',
        'focus:border-teal focus:outline-none focus-visible:ring-4 focus-visible:ring-teal/20',
        className,
      )}
      {...props}
    />
  )
}
