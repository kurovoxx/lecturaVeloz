import { Link } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Logo } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/features/auth/useAuth'

const features = [
  {
    icon: '🎙️',
    title: 'Lee en voz alta',
    description: 'Grabamos tu lectura y te mostramos cómo vas palabra por palabra.',
  },
  {
    icon: '⚡',
    title: 'Feedback al instante',
    description: 'Mira tu avance en vivo mientras lees, sin esperar al final.',
  },
  {
    icon: '🎯',
    title: 'Practica lo que necesitas',
    description: 'Textos de refuerzo según los fonemas que más te cuestan.',
  },
]

export function LandingPage() {
  const { session, profile } = useAuth()

  const destination =
    profile?.role === 'teacher' ? '/docente' : profile?.course_id ? '/app' : '/onboarding'

  return (
    <AppShell>
      <div className="flex items-center justify-between">
        <Logo />
        {session ? (
          <Link
            to={destination}
            className="rounded-xl px-3 py-2 text-sm font-extrabold text-teal hover:bg-white"
          >
            Ir a mi panel
          </Link>
        ) : (
          <Link
            to="/login"
            className="rounded-xl px-3 py-2 text-sm font-extrabold text-teal hover:bg-white"
          >
            Entrar
          </Link>
        )}
      </div>

      <section className="pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-extrabold text-[#0E6B58]">
          <span aria-hidden="true">✨</span> Para 1° a 6° básico
        </span>
        <h1 className="mt-3 text-[2rem] font-extrabold leading-[1.15] text-ink">
          Leer mejor,
          <br />
          <span className="text-teal">un paso a la vez.</span>
        </h1>
        <p className="mt-3 text-base font-semibold text-muted">
          Lectura Veloz entrena tu fluidez lectora con feedback inmediato, metas claras y
          textos que te acompañan.
        </p>
      </section>

      <div className="flex flex-col gap-2.5 pt-1">
        <Link to={session ? destination : '/registro'}>
          <Button size="lg">
            {session ? 'Continuar leyendo' : 'Crear mi cuenta'}{' '}
            <span aria-hidden="true">→</span>
          </Button>
        </Link>
        {!session ? (
          <Link to="/login">
            <Button variant="ghost" size="md">
              Ya tengo cuenta
            </Button>
          </Link>
        ) : null}
      </div>

      <section className="flex flex-col gap-3 pt-2" aria-label="Beneficios">
        {features.map((feature) => (
          <Card key={feature.title} className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mist text-2xl">
              {feature.icon}
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink">{feature.title}</h2>
              <p className="text-sm font-semibold text-muted">{feature.description}</p>
            </div>
          </Card>
        ))}
      </section>

      <p className="pb-2 text-center text-xs font-bold text-muted">
        Hecho para colegios de Chile · Datos protegidos
      </p>
    </AppShell>
  )
}
