import { Link } from 'react-router-dom'

export function Logo({ withText = true }: { withText?: boolean }) {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2"
      aria-label="Lectura Veloz, inicio"
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-teal to-blue text-2xl shadow-sm">
        📖
      </span>
      {withText ? (
        <span className="text-lg font-extrabold leading-none text-ink">
          Lectura Veloz
        </span>
      ) : null}
    </Link>
  )
}
