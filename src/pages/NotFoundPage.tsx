import { Link } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <AppShell>
      <div className="flex min-h-[60dvh] flex-col justify-center gap-3">
        <span className="text-6xl" aria-hidden="true">
          🧭
        </span>
        <h1 className="text-3xl font-extrabold text-ink">Te perdiste un poquito</h1>
        <p className="text-base font-semibold text-muted">
          La página que buscas no existe o cambió de lugar.
        </p>
        <Link to="/">
          <Button>Volver al inicio</Button>
        </Link>
      </div>
    </AppShell>
  )
}
