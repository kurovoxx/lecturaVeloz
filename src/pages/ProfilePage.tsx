import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { CoursePicker } from '@/features/profile/CoursePicker'
import { updateProfile } from '@/features/profile/api'
import { useCourses } from '@/features/profile/useCourses'
import { useAuth } from '@/features/auth/useAuth'
import { authErrorMessage } from '@/lib/auth-errors'
import { cn, formatCourse } from '@/lib/utils'
import type { Grade, Section } from '@/types/database'

const avatars = ['🧑‍🎓', '👧', '👦', '🦊', '🐼', '🐨', '🦁', '🐸', '🚀', '⭐']

export function ProfilePage() {
  const navigate = useNavigate()
  const { profile, user, refreshProfile, signOut } = useAuth()
  const isStudent = profile?.role === 'student'
  const coursesQuery = useCourses()

  const [fullName, setFullName] = useState('')
  const [avatar, setAvatar] = useState('🧑‍🎓')
  const [grade, setGrade] = useState<Grade | null>(null)
  const [section, setSection] = useState<Section | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (!profile) return
    setFullName(profile.full_name)
    setAvatar(profile.avatar || '🧑‍🎓')
    if (profile.courses) {
      setGrade(profile.courses.grade)
      setSection(profile.courses.section)
    }
  }, [profile])

  const courses = coursesQuery.data ?? []
  const selectedCourse =
    isStudent && grade && section
      ? courses.find((course) => course.grade === grade && course.section === section)
      : undefined

  async function handleSave() {
    if (!user || !profile) return
    setError(null)
    setSuccess(null)

    if (fullName.trim().length < 2) {
      setError('Escribe tu nombre completo.')
      return
    }
    if (isStudent && !selectedCourse) {
      setError('Elige un curso y sección válidos.')
      return
    }

    setSaving(true)
    try {
      await updateProfile(user.id, {
        full_name: fullName.trim(),
        avatar,
        ...(isStudent && selectedCourse
          ? { course_id: selectedCourse.id, school_id: selectedCourse.school_id }
          : {}),
      })
      await refreshProfile()
      setSuccess('Tus cambios se guardaron.')
    } catch (saveError) {
      setError(authErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <>
      <PageHeader title="Mi perfil" subtitle={user?.email ?? undefined} />

      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar emoji={avatar} name={fullName || 'Estudiante'} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold text-ink">
              {fullName || 'Estudiante'}
            </p>
            <Tag variant={isStudent ? 'teal' : 'blue'} className="mt-1">
              {isStudent ? 'Estudiante' : 'Docente'}
            </Tag>
            {profile?.courses ? (
              <p className="mt-1 text-sm font-semibold text-muted">
                {formatCourse(profile.courses.grade, profile.courses.section)}
                {profile.courses.schools?.name
                  ? ` · ${profile.courses.schools.name}`
                  : ''}
              </p>
            ) : null}
          </div>
        </div>

        <Field label="Nombre completo" htmlFor="profile-name">
          <Input
            id="profile-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            maxLength={80}
            autoComplete="name"
          />
        </Field>

        <fieldset>
          <legend className="mb-2 text-sm font-extrabold text-muted">Tu avatar</legend>
          <div className="flex flex-wrap gap-2">
            {avatars.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAvatar(option)}
                aria-pressed={avatar === option}
                aria-label={`Elegir avatar ${option}`}
                className={cn(
                  'grid size-11 place-items-center rounded-full border-2 text-xl transition-colors',
                  avatar === option
                    ? 'border-teal bg-mint'
                    : 'border-line bg-white hover:border-teal/40',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      </Card>

      {isStudent ? (
        <Card>
          <h2 className="mb-3 text-base font-extrabold text-ink">Mi curso</h2>
          {coursesQuery.isLoading ? (
            <div className="flex items-center gap-2 py-4 text-sm font-bold text-muted">
              <Spinner className="size-5 text-teal" /> Cargando cursos…
            </div>
          ) : coursesQuery.isError ? (
            <Alert variant="error">No pudimos cargar los cursos.</Alert>
          ) : (
            <CoursePicker
              courses={courses}
              grade={grade}
              section={section}
              onChange={(nextGrade, nextSection) => {
                setGrade(nextGrade)
                setSection(nextSection)
                setSuccess(null)
              }}
              disabled={saving}
            />
          )}
        </Card>
      ) : null}

      {error ? <Alert variant="error">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <Button onClick={() => void handleSave()} loading={saving}>
        Guardar cambios
      </Button>

      <Button
        variant="ghost"
        onClick={() => void handleSignOut()}
        loading={signingOut}
        className="text-danger"
      >
        Cerrar sesión
      </Button>
    </>
  )
}
