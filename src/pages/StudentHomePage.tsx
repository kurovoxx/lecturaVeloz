import { Link } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { useGamification } from '@/features/gamification/useGamification'
import { PhonemeRecommendationCard } from '@/features/reading/PhonemeRecommendationCard'
import { usePhonemeRecommendations } from '@/features/reading/useRecommendations'
import { useRecentReadings } from '@/features/reading/useReadingResults'
import { TextCard } from '@/features/texts/TextCard'
import { useTextsForGrade } from '@/features/texts/useTexts'
import { formatCourse } from '@/lib/utils'

function isToday(value: string): boolean {
  const date = new Date(value)
  const now = new Date()
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

export function StudentHomePage() {
  const { user, profile } = useAuth()
  const course = profile?.courses ?? null
  const targetPpm = course?.course_goals?.target_ppm ?? 0
  const firstName = profile?.full_name.trim().split(/\s+/)[0] || 'lector'
  const textsQuery = useTextsForGrade(course?.grade)
  const texts = textsQuery.data ?? []
  const recentQuery = useRecentReadings(user?.id, 10)
  const recommendationsQuery = usePhonemeRecommendations(user?.id)
  const recommendation = recommendationsQuery.data?.[0]
  const gamificationQuery = useGamification(user?.id)
  const gamification = gamificationQuery.data
  const dailyGoal = gamification?.goals.find((goal) => goal.kind === 'daily')
  const weeklyGoal = gamification?.goals.find((goal) => goal.kind === 'weekly')
  const earnedBadges = gamification?.badges.filter((badge) => badge.earned_at).length ?? 0
  const todayReadings = (recentQuery.data ?? []).filter(
    (reading) => reading.status === 'done' && isToday(reading.createdAt),
  )
  const bestToday = todayReadings.reduce(
    (best, reading) => Math.max(best, reading.ppm ?? 0),
    0,
  )
  const latestToday = todayReadings[0]
  const todayProgress = targetPpm > 0 ? Math.min(100, (bestToday / targetPpm) * 100) : 0

  return (
    <>
      <header className="flex items-center gap-3">
        <Avatar
          emoji={profile?.avatar}
          name={profile?.full_name ?? 'Estudiante'}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold text-ink">
            ¡Hola, {firstName}!
          </h1>
          <p className="text-sm font-semibold text-muted">
            {course ? formatCourse(course.grade, course.section) : 'Sin curso'}
            {course?.schools?.name ? ` · ${course.schools.name}` : ''}
          </p>
        </div>
        <Link
          to="/perfil"
          className="grid size-11 place-items-center rounded-full bg-white text-xl shadow-sm"
          aria-label="Ir a mi perfil"
        >
          ⚙️
        </Link>
      </header>

      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-ink">Reto de hoy</h2>
          <Tag variant="teal">
            Meta {targetPpm > 0 ? `${targetPpm} PPM` : 'por definir'}
          </Tag>
        </div>
        <p className="text-sm font-semibold text-muted">
          {targetPpm > 0
            ? `Tu curso tiene una meta de ${targetPpm} palabras por minuto. ¡Vamos paso a paso!`
            : 'Tu docente todavía no define la meta de lectura de tu curso.'}
        </p>
        <ProgressBar value={todayProgress} label="Avance de la meta diaria" />
        {recentQuery.isLoading ? (
          <p className="text-xs font-bold text-muted">Cargando tu avance…</p>
        ) : recentQuery.isError ? (
          <p className="text-xs font-bold text-muted">
            No pudimos cargar tu avance de hoy.
          </p>
        ) : latestToday ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-muted">
              {todayReadings.length}{' '}
              {todayReadings.length === 1 ? 'lectura hoy' : 'lecturas hoy'} · mejor marca{' '}
              {Math.round(bestToday)} PPM
            </p>
            <Link
              to={`/app/leer/${latestToday.textId}/resultado/${latestToday.id}`}
              className="shrink-0 text-xs font-extrabold text-teal hover:underline"
            >
              Ver resultado
            </Link>
          </div>
        ) : (
          <p className="text-xs font-bold text-muted">Aún no registras lecturas hoy.</p>
        )}
      </Card>

      {gamification ? (
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-ink">Tu racha</h2>
            <Tag variant="orange">
              🔥 {gamification.streak} {gamification.streak === 1 ? 'día' : 'días'}
            </Tag>
          </div>
          <p className="text-sm font-semibold text-muted">
            {dailyGoal
              ? `Meta de hoy: ${dailyGoal.progress} de ${dailyGoal.target} ${
                  dailyGoal.target === 1 ? 'lectura' : 'lecturas'
                }.`
              : 'Lee hoy para empezar tu racha.'}
          </p>
          {dailyGoal ? (
            <ProgressBar
              value={dailyGoal.progress}
              max={dailyGoal.target}
              label="Avance de la meta diaria"
            />
          ) : null}
          {weeklyGoal ? (
            <p className="text-xs font-semibold text-muted">
              Meta semanal: {weeklyGoal.progress} de {weeklyGoal.target} PPM.
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-muted">
              {earnedBadges} de {gamification.badges.length} medallas
            </p>
            <Link
              to="/app/logros"
              className="shrink-0 text-xs font-extrabold text-teal hover:underline"
            >
              Ver mis logros →
            </Link>
          </div>
        </Card>
      ) : null}

      {recommendation ? (
        <PhonemeRecommendationCard recommendation={recommendation} />
      ) : null}

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold text-ink">Textos de tu curso</h2>
        <Link to="/app/leer" className="text-sm font-extrabold text-teal hover:underline">
          Ver todos
        </Link>
      </div>

      {textsQuery.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-6 text-sm font-bold text-muted">
          <Spinner className="size-5 text-teal" /> Cargando textos…
        </div>
      ) : textsQuery.isError ? (
        <Alert variant="error">No pudimos cargar tus textos. Revisa tu conexión.</Alert>
      ) : texts.length === 0 ? (
        <EmptyState
          icon="📚"
          title="Tu biblioteca está creciendo"
          description="Tu docente aún no sube textos para este curso. Muy pronto podrás elegir una lectura y empezar."
          action={
            <Link to="/app/leer">
              <Button size="md" variant="ghost">
                Ver biblioteca
              </Button>
            </Link>
          }
        />
      ) : (
        <section className="flex flex-col gap-3" aria-label="Textos de tu curso">
          {texts.slice(0, 3).map((text) => (
            <TextCard key={text.id} text={text} />
          ))}
        </section>
      )}

      <Card className="space-y-3">
        <h2 className="text-base font-extrabold text-ink">Así funciona</h2>
        <ol className="space-y-2">
          {[
            ['1', 'Elige un texto de tu curso.'],
            ['2', 'Lee en voz alta con el micrófono.'],
            ['3', 'Mira tu PPM y practica lo que necesitas.'],
          ].map(([step, text]) => (
            <li
              key={step}
              className="flex items-center gap-3 text-sm font-semibold text-muted"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist font-extrabold text-teal">
                {step}
              </span>
              {text}
            </li>
          ))}
        </ol>
      </Card>

      <Link to="/app/leer">
        <Button size="lg">🎤 Comenzar a leer</Button>
      </Link>
    </>
  )
}
