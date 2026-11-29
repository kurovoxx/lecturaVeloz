import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { formatCourse } from '@/lib/utils'
import type { TeacherCourseReport } from '@/types/database'

interface TeacherOverviewProps {
  report: TeacherCourseReport | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

const WEEK_FORMAT = new Intl.DateTimeFormat('es-CL', {
  day: '2-digit',
  month: 'short',
})

function shortWeek(value: string): string {
  return WEEK_FORMAT.format(new Date(`${value}T00:00:00`))
}

export function TeacherOverview({
  report,
  isLoading,
  isError,
  onRetry,
}: TeacherOverviewProps) {
  if (isLoading) {
    return (
      <Card className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-muted">
        <Spinner className="size-6 text-teal" /> Cargando reporte…
      </Card>
    )
  }

  if (isError || !report) {
    return (
      <Card className="space-y-3">
        <Alert variant="error">No pudimos cargar el reporte del curso.</Alert>
        <Button size="sm" fullWidth={false} onClick={onRetry}>
          Reintentar
        </Button>
      </Card>
    )
  }

  const { course, summary, weekly, students } = report
  const maxWeekly = Math.max(1, ...weekly.map((point) => point.average_ppm ?? 0))
  const topStudents = [...students]
    .filter((student) => student.readings_count > 0)
    .sort((a, b) => (b.average_ppm ?? 0) - (a.average_ppm ?? 0))
    .slice(0, 5)

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-ink">
              {formatCourse(course.grade, course.section)}
            </h2>
            <p className="text-xs font-semibold text-muted">{course.school_name}</p>
          </div>
          <Tag variant="orange">Meta {course.target_ppm} PPM</Tag>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-mist p-3">
            <p className="text-xl font-extrabold text-teal">{summary.average_ppm}</p>
            <p className="text-[11px] font-bold text-muted">PPM promedio</p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-xl font-extrabold text-blue">{summary.readings_count}</p>
            <p className="text-[11px] font-bold text-muted">lecturas</p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-xl font-extrabold text-orange">
              {summary.active_students}
            </p>
            <p className="text-[11px] font-bold text-muted">
              activos de {summary.students_count}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-xl font-extrabold text-ink">
              {summary.students_meeting_goal}
            </p>
            <p className="text-[11px] font-bold text-muted">cumplen la meta</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-muted">
            <span>Avance hacia la meta</span>
            <span>
              {summary.average_ppm} / {course.target_ppm} PPM
            </span>
          </div>
          <ProgressBar
            value={summary.average_ppm}
            max={course.target_ppm}
            label="Avance del curso hacia la meta"
          />
        </div>
      </Card>

      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-ink">Evolución semanal</h2>
          <p className="text-xs font-semibold text-muted">
            Promedio de PPM por semana en el período.
          </p>
        </div>

        {weekly.length === 0 ? (
          <p className="py-2 text-sm font-semibold text-muted">
            Sin lecturas en el período seleccionado.
          </p>
        ) : (
          <div className="flex h-36 items-end gap-2">
            {weekly.map((point) => {
              const height = point.average_ppm
                ? Math.max(8, Math.round(((point.average_ppm ?? 0) / maxWeekly) * 100))
                : 4
              return (
                <div
                  key={point.week_start}
                  className="flex h-full flex-1 flex-col items-center gap-1"
                >
                  <span className="text-[10px] font-extrabold text-muted">
                    {point.average_ppm ?? '—'}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-teal to-blue/80"
                      style={{ height: `${height}%` }}
                      title={`${point.readings_count} lecturas`}
                    />
                  </div>
                  <span className="whitespace-nowrap text-[10px] font-bold text-muted">
                    {shortWeek(point.week_start)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Mejores promedios</h2>
          <Tag variant="neutral">Top {topStudents.length}</Tag>
        </div>

        {topStudents.length === 0 ? (
          <p className="text-sm font-semibold text-muted">
            Aún no hay lecturas analizadas en este período.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {topStudents.map((student) => (
              <li key={student.id} className="flex items-center gap-3 py-2.5">
                <Avatar emoji={student.avatar} name={student.full_name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-ink">
                    {student.full_name}
                  </p>
                  <p className="text-xs font-semibold text-muted">
                    {student.readings_count} lecturas
                  </p>
                </div>
                <Tag variant={student.meets_goal ? 'teal' : 'neutral'}>
                  {student.average_ppm ?? '—'} PPM
                </Tag>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
