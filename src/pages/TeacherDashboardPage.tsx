import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Select } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { fetchTeacherCourses } from '@/features/profile/api'
import { CourseGoalEditor } from '@/features/teacher/CourseGoalEditor'
import { TeacherOverview } from '@/features/teacher/TeacherOverview'
import { TeacherReports } from '@/features/teacher/TeacherReports'
import { TeacherTextManager } from '@/features/teacher/TeacherTextManager'
import { currentMonth, isMonth, monthRange } from '@/features/teacher/report-range'
import { useTeacherReport } from '@/features/teacher/useTeacherReport'
import { useTeacherTexts } from '@/features/teacher/useTeacherTexts'
import { cn, formatCourse } from '@/lib/utils'
import type { CourseWithSchool } from '@/types/database'

type Tab = 'resumen' | 'textos' | 'reportes'

const EMPTY_COURSES: CourseWithSchool[] = []

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'resumen', label: 'Resumen', icon: '📊' },
  { id: 'textos', label: 'Textos', icon: '📝' },
  { id: 'reportes', label: 'Reportes', icon: '📄' },
]

export function TeacherDashboardPage() {
  const { profile, user } = useAuth()
  const firstName = profile?.full_name.split(' ')[0] ?? 'docente'
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('resumen')
  const [month, setMonth] = useState(currentMonth())

  const coursesQuery = useQuery({
    queryKey: ['teacher-courses', user?.id],
    queryFn: () => fetchTeacherCourses(user!.id),
    enabled: Boolean(user?.id),
  })

  const courses = coursesQuery.data ?? EMPTY_COURSES

  useEffect(() => {
    if (!selectedCourseId && courses.length > 0) {
      setSelectedCourseId(courses[0].id)
    }
  }, [courses, selectedCourseId])

  const selectedCourse = courses.find((course) => course.id === selectedCourseId) ?? null
  const activeMonth = isMonth(month) ? month : currentMonth()
  const range = monthRange(activeMonth)

  const reportQuery = useTeacherReport(selectedCourse?.id, range.from, range.to)
  const textsQuery = useTeacherTexts(selectedCourse?.id)
  const report = reportQuery.data

  return (
    <>
      <header className="flex items-center gap-3">
        <Avatar
          emoji={profile?.avatar}
          name={profile?.full_name ?? 'Docente'}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold text-ink">Hola, {firstName}</h1>
          <p className="text-sm font-semibold text-muted">Panel docente</p>
        </div>
        <Tag variant="blue">Docente</Tag>
      </header>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Tus cursos</h2>
          {coursesQuery.isFetching && !coursesQuery.isLoading ? (
            <Spinner className="size-4 text-teal" />
          ) : null}
        </div>

        {coursesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm font-bold text-muted">
            <Spinner className="size-5 text-teal" /> Cargando cursos…
          </div>
        ) : coursesQuery.isError ? (
          <div className="space-y-2">
            <Alert variant="error">No pudimos cargar tus cursos.</Alert>
            <Button
              size="sm"
              fullWidth={false}
              onClick={() => void coursesQuery.refetch()}
            >
              Reintentar
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <EmptyState
            icon="🏫"
            title="Sin cursos asignados"
            description="La administración del colegio puede asignarte un curso para comenzar."
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Curso" htmlFor="teacher-course">
                <Select
                  id="teacher-course"
                  value={selectedCourseId ?? ''}
                  onChange={(event) => setSelectedCourseId(event.target.value)}
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {formatCourse(course.grade, course.section)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Período del reporte"
                htmlFor="teacher-month"
                hint={range.label}
              >
                <Input
                  id="teacher-month"
                  type="month"
                  value={activeMonth}
                  onChange={(event) => setMonth(event.target.value)}
                />
              </Field>
            </div>

            {selectedCourse ? (
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
                <span>{selectedCourse.schools?.name ?? 'Sin colegio'}</span>
                <span aria-hidden="true">·</span>
                <span>Código de unión: {selectedCourse.join_code}</span>
              </div>
            ) : null}
          </>
        )}
      </Card>

      {selectedCourse ? (
        <>
          <nav
            className="grid grid-cols-3 gap-1 rounded-2xl bg-mist p-1"
            aria-label="Secciones del panel docente"
          >
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-extrabold transition-colors',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                  tab === item.id
                    ? 'bg-white text-ink shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          {tab === 'resumen' ? (
            <div className="space-y-4">
              {report ? (
                <CourseGoalEditor
                  courseId={selectedCourse.id}
                  targetPpm={report.course.target_ppm}
                />
              ) : null}
              <TeacherOverview
                report={report}
                isLoading={reportQuery.isLoading}
                isError={reportQuery.isError}
                onRetry={() => void reportQuery.refetch()}
              />
            </div>
          ) : null}

          {tab === 'textos' && user ? (
            <TeacherTextManager
              courseId={selectedCourse.id}
              grade={selectedCourse.grade}
              userId={user.id}
              texts={textsQuery.data ?? []}
              isLoading={textsQuery.isLoading}
              isError={textsQuery.isError}
              onRetry={() => void textsQuery.refetch()}
            />
          ) : null}

          {tab === 'reportes' ? (
            <TeacherReports
              report={report}
              isLoading={reportQuery.isLoading}
              isError={reportQuery.isError}
              onRetry={() => void reportQuery.refetch()}
              courseId={selectedCourse.id}
              month={activeMonth}
              monthLabel={range.label}
            />
          ) : null}
        </>
      ) : null}
    </>
  )
}
