import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

export interface ComingSoonPageProps {
  icon: string
  title: string
  description: string
}

export function ComingSoonPage({ icon, title, description }: ComingSoonPageProps) {
  return (
    <>
      <div className="flex min-h-[60dvh] flex-col justify-center gap-4">
        <span className="text-6xl" aria-hidden="true">
          {icon}
        </span>
        <h1 className="text-3xl font-extrabold text-ink">{title}</h1>
        <p className="text-base font-semibold text-muted">{description}</p>
        <Card>
          <p className="text-sm font-semibold text-muted">
            Estamos afinando los últimos detalles. Tu progreso y tus datos quedan
            guardados mientras tanto.
          </p>
        </Card>
        <Link to="/app">
          <Button variant="ghost">Volver al inicio</Button>
        </Link>
      </div>
    </>
  )
}
