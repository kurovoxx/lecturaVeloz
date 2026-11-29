import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { useGamification } from '@/features/gamification/useGamification'
import { cn } from '@/lib/utils'
import type {
  GamificationBadge,
  GamificationGoal,
  GamificationSummary,
} from '@/types/database'

const DATE_FORMAT = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const BADGE_DATE_FORMAT = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
})

function GoalCard({ goal }: { goal: GamificationGoal }) {
  const isDaily = goal.kind === 'daily'
  const percent = goal.target > 0 ? (goal.progress / goal.target) * 100 : 0

  return (
    <div className="space-y-2 rounded-2xl bg-mist/60 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-ink">
            {isDaily ? 'Meta diaria' : 'Meta semanal'}
          </p>
          <p className="text-xs font-semibold text-muted">
            {isDaily
              ? `Lee ${goal.target} ${goal.target === 1 ? 'texto' : 'textos'} hoy.`
              : `Alcanza ${goal.target} PPM esta semana.`}
          </p>
        </div>
        <Tag variant={isDaily ? 'teal' : 'blue'}>
          {isDaily
            ? `${goal.progress}/${goal.target}`
            : `${goal.progress}/${goal.target} PPM`}
        </Tag>
      </div>
      <ProgressBar
        value={Math.min(100, percent)}
        label={isDaily ? 'Avance de la meta diaria' : 'Avance de la meta semanal'}
      />
    </div>
  )
}

function BadgeTile({ badge }: { badge: GamificationBadge }) {
  const earned = Boolean(badge.earned_at)

  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-[20px] border p-3 text-center',
        earned ? 'border-orange/40 bg-cream/60' : 'border-line bg-white/60 opacity-60',
      )}
    >
      <span className={cn('text-3xl', !earned && 'grayscale')} aria-hidden="true">
        {badge.icon ?? '🏅'}
      </span>
      <p className="mt-1 text-sm font-extrabold text-ink">{badge.name}</p>
      <p className="mt-0.5 text-xs font-semibold text-muted">{badge.description}</p>
      <p
        className={cn(
          'mt-1.5 text-[11px] font-extrabold',
          earned ? 'text-teal' : 'text-muted',
        )}
      >
        {badge.earned_at
          ? `Ganada el ${BADGE_DATE_FORMAT.format(new Date(badge.earned_at))}`
          : 'Por desbloquear'}
      </p>
    </div>
  )
}

function Summary({ data }: { data: GamificationSummary }) {
  const daily = data.goals.find((goal) => goal.kind === 'daily')
  const weekly = data.goals.find((goal) => goal.kind === 'weekly')
  const earned = data.badges.filter((badge) => badge.earned_at)
  const best = data.personal_best

  return (
    <>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="p-3">
          <p className="text-lg font-extrabold text-orange">🔥 {data.streak}</p>
          <p className="text-[11px] font-bold text-muted">
            {data.streak === 1 ? 'día de racha' : 'días de racha'}
          </p>
        </Card>
        <Card className="p-3">
          <p className="text-lg font-extrabold text-teal">
            {earned.length}/{data.badges.length}
          </p>
          <p className="text-[11px] font-bold text-muted">medallas</p>
        </Card>
        <Card className="p-3">
          <p className="text-lg font-extrabold text-blue">{data.readings_count}</p>
          <p className="text-[11px] font-bold text-muted">lecturas</p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Tus metas</h2>
          <Tag variant="orange">{data.streak > 0 ? '¡Sigue así!' : 'Empieza hoy'}</Tag>
        </div>
        {daily ? <GoalCard goal={daily} /> : null}
        {weekly ? <GoalCard goal={weekly} /> : null}
      </Card>

      <Card className="space-y-2">
        <h2 className="text-base font-extrabold text-ink">Tu mejor marca personal</h2>
        {best ? (
          <>
            <p className="text-3xl font-extrabold text-teal">{best.ppm} PPM</p>
            <p className="text-sm font-semibold text-muted">
              {best.text_title} · {DATE_FORMAT.format(new Date(best.created_at))}
            </p>
            <Link
              to={`/app/leer/${best.text_id}/resultado/${best.reading_id}`}
              className="inline-block text-sm font-extrabold text-teal hover:underline"
            >
              Ver ese resultado →
            </Link>
          </>
        ) : (
          <p className="text-sm font-semibold text-muted">
            Tu mejor marca aparecerá cuando termines tu primera lectura analizada.
          </p>
        )}
      </Card>

      <Card className="space-y-1">
        <h2 className="text-base font-extrabold text-ink">Promedio de tu curso</h2>
        <p className="text-3xl font-extrabold text-blue">
          {data.class_average_ppm ?? '—'} PPM
        </p>
        <p className="text-xs font-semibold text-muted">
          {data.class_students_count}{' '}
          {data.class_students_count === 1 ? 'estudiante' : 'estudiantes'} · Solo
          mostramos promedios grupales, nunca posiciones individuales.
        </p>
      </Card>

      <section className="space-y-3" aria-label="Medallero">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-ink">Medallero</h2>
          <Tag variant="teal">{earned.length} ganadas</Tag>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {data.badges.map((badge) => (
            <BadgeTile key={badge.id} badge={badge} />
          ))}
        </div>
      </section>
    </>
  )
}

export function AchievementsPage() {
  const { user } = useAuth()
  const query = useGamification(user?.id)

  return (
    <>
      <PageHeader
        title="Tus logros"
        subtitle="Metas, racha, medallas y tu mejor marca personal."
        backTo="/app"
      />

      {query.isLoading ? (
        <div className="flex min-h-[50dvh] items-center justify-center gap-2 text-sm font-bold text-muted">
          <Spinner className="size-6 text-teal" /> Cargando tus logros…
        </div>
      ) : query.isError ? (
        <div className="space-y-2">
          <Alert variant="error">
            No pudimos cargar tus logros. Revisa tu conexión e inténtalo de nuevo.
          </Alert>
          <Button onClick={() => void query.refetch()}>Reintentar</Button>
        </div>
      ) : !query.data ? (
        <EmptyState
          icon="🏅"
          title="Tus logros te esperan"
          description="Termina tu primera lectura para empezar a ganar medallas y construir tu racha."
          action={
            <Link to="/app/leer">
              <Button size="md">Elegir un texto</Button>
            </Link>
          }
        />
      ) : (
        <Summary data={query.data} />
      )}

      <Link to="/app/leer">
        <Button>Leer otro texto</Button>
      </Link>
    </>
  )
}
