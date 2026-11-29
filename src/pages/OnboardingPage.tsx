import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { CoursePicker } from '@/features/profile/CoursePicker'
import { assignStudentCourse } from '@/features/profile/api'
import { useCourses } from '@/features/profile/useCourses'
import { useAuth } from '@/features/auth/useAuth'
import { authErrorMessage } from '@/lib/auth-errors'
import { formatCourse } from '@/lib/utils'
import type { Grade, Section } from '@/types/database'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { profile, user, refreshProfile } = useAuth()
  const coursesQuery = useCourses()

  const profileCourse = profile?.courses ?? null
  const [grade, setGrade] = useState<Grade | null>(null)
  const [section, setSection] = useState<Section | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (profileCourse) {
      setGrade(profileCourse.grade)
      setSection(profileCourse.section)
    }
  }, [profileCourse])

  if (profile?.role === 'teacher') {
    return (
      <AppShell>
        <PageHeader title="Cuenta docente" subtitle="Tu panel está listo." />
        <Card className="space-y-2">
          <p className="text-sm font-semibold text-muted">
            Los cursos se asignan desde la administración del colegio. Cuando tengas un
            curso asignado verás aquí a tus estudiantes, textos y reportes.
          </p>
        </Card>
        <Link to="/docente">
          <Button>Ir a mi panel</Button>
        </Link>
      </AppShell>
    )
  }

  const courses = coursesQuery.data ?? []
  const selectedCourse =
    grade && section
      ? courses.find((course) => course.grade === grade && course.section === section)
      : undefined

  async function handleSave() {
    setError(null)
    if (!user) return
    if (!grade || !section) {
      setError('Elige tu curso y sección para continuar.')
      return
    }
    if (!selectedCourse) {
      setError('No encontramos ese curso. Pide a tu docente que revise la configuración.')
      return
    }

    setSaving(true)
    try {
      await assignStudentCourse(user.id, selectedCourse)
      await refreshProfile()
      navigate('/app', { replace: true })
    } catch (saveError) {
      setError(authErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={`¡Hola, ${profile?.full_name?.split(' ')[0] ?? 'estudiante'}!`}
        subtitle="Cuéntanos dónde estudias para preparar tus textos."
      />

      {profileCourse ? (
        <Alert variant="info">
          Ya estás en {formatCourse(profileCourse.grade, profileCourse.section)}. Puedes
          cambiarte aquí si te equivocaste.
        </Alert>
      ) : null}

      <Card>
        {coursesQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm font-bold text-muted">
            <Spinner className="size-5 text-teal" /> Buscando cursos…
          </div>
        ) : coursesQuery.isError ? (
          <div className="space-y-3">
            <Alert variant="error">
              No pudimos cargar los cursos. Revisa tu conexión e inténtalo otra vez.
            </Alert>
            <Button variant="ghost" size="md" onClick={() => void coursesQuery.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <div className="space-y-2 py-2 text-center">
            <span className="text-4xl" aria-hidden="true">
              🏫
            </span>
            <p className="text-sm font-bold text-ink">
              Todavía no hay cursos disponibles.
            </p>
            <p className="text-sm font-semibold text-muted">
              Pide a tu docente o al colegio que configuren los cursos.
            </p>
          </div>
        ) : (
          <CoursePicker
            courses={courses}
            grade={grade}
            section={section}
            onChange={(nextGrade, nextSection) => {
              setGrade(nextGrade)
              setSection(nextSection)
              setError(null)
            }}
            disabled={saving}
          />
        )}
      </Card>

      {error ? <Alert variant="error">{error}</Alert> : null}

      <Button
        onClick={() => void handleSave()}
        loading={saving}
        disabled={!selectedCourse || coursesQuery.isLoading}
      >
        {profileCourse ? 'Guardar curso' : 'Comenzar mi aventura'}
      </Button>

      {profileCourse ? (
        <Link
          to="/app"
          className="text-center text-sm font-extrabold text-teal hover:underline"
        >
          Volver a mi inicio
        </Link>
      ) : null}
    </AppShell>
  )
}
