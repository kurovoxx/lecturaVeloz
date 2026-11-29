import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Select } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useRecentReadings } from '@/features/reading/useReadingResults'
import { phonemeLabel } from '@/features/reading/result-utils'
import { formatClock, levelLabel } from '@/features/texts/text-utils'
import { cn } from '@/lib/utils'
import type {
  ReadingStatus,
  TeacherCourseReport,
  TeacherStudentReport,
} from '@/types/database'
import { downloadMonthlyReport } from './api'

interface TeacherReportsProps {
  report: TeacherCourseReport | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  courseId: string
  month: string
  monthLabel: string
}

type SortBy = 'average' | 'name' | 'readings'

const DATE_FORMAT = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium' })
const DATE_TIME_FORMAT = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const STATUS_META: Record<
  ReadingStatus,
  { label: string; variant: 'neutral' | 'blue' | 'teal' | 'danger' }
> = {
  pending: { label: 'Pendiente', variant: 'neutral' },
  processing: { label: 'Analizando', variant: 'blue' },
  done: { label: 'Analizada', variant: 'teal' },
  failed: { label: 'No analizada', variant: 'danger' },
}

function formatDate(value: string | null): string {
  if (!value) return 'Sin lecturas'
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)
  return DATE_FORMAT.format(date)
}

function StudentDetail({ student }: { student: TeacherStudentReport }) {
  const readingsQuery = useRecentReadings(student.id, 5)
  const readings = readingsQuery.data ?? []

  return (
    <Card className="space-y-3 border-teal/40 bg-mint/20">
      <div className="flex items-center gap-3">
        <Avatar emoji={student.avatar} name={student.full_name} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold text-ink">
            {student.full_name}
          </h3>
          <p className="text-xs font-semibold text-muted">
            Última lectura: {formatDate(student.last_reading_at)}
          </p>
        </div>
        <Tag variant={student.meets_goal ? 'teal' : 'orange'}>
          {student.meets_goal ? 'Cumple meta' : 'Bajo meta'}
        </Tag>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white p-2">
          <p className="text-lg font-extrabold text-teal">{student.average_ppm ?? '—'}</p>
          <p className="text-[11px] font-bold text-muted">promedio PPM</p>
        </div>
        <div className="rounded-xl bg-white p-2">
          <p className="text-lg font-extrabold text-blue">{student.best_ppm ?? '—'}</p>
          <p className="text-[11px] font-bold text-muted">mejor PPM</p>
        </div>
        <div className="rounded-xl bg-white p-2">
          <p className="text-lg font-extrabold text-orange">{student.readings_count}</p>
          <p className="text-[11px] font-bold text-muted">lecturas</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Dificultades recurrentes
        </p>
        {student.phoneme_errors.length === 0 ? (
          <p className="text-sm font-semibold text-muted">
            Sin errores recurrentes en el período.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {student.phoneme_errors.map((error) => (
              <Tag key={error.phoneme_tag} variant="danger">
                {phonemeLabel(error.phoneme_tag)} · {error.readings_with_errors} lecturas
                / {error.error_count} errores
              </Tag>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Últimas lecturas
        </p>
        {readingsQuery.isLoading ? (
          <div className="flex items-center gap-2 text-sm font-bold text-muted">
            <Spinner className="size-4 text-teal" /> Cargando…
          </div>
        ) : readingsQuery.isError ? (
          <p className="text-sm font-semibold text-danger">
            No pudimos cargar las lecturas recientes.
          </p>
        ) : readings.length === 0 ? (
          <p className="text-sm font-semibold text-muted">Sin lecturas recientes.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl bg-white px-3">
            {readings.map((reading) => {
              const status = STATUS_META[reading.status]
              return (
                <li
                  key={reading.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {reading.textTitle}
                    </p>
                    <p className="text-[11px] font-semibold text-muted">
                      {DATE_TIME_FORMAT.format(new Date(reading.createdAt))} ·{' '}
                      {levelLabel(reading.level)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {reading.status === 'done' ? (
                      <span className="text-xs font-extrabold text-teal">
                        {Math.round(reading.ppm ?? 0)} PPM ·{' '}
                        {formatClock(reading.durationSec ?? 0)}
                      </span>
                    ) : null}
                    <Tag variant={status.variant}>{status.label}</Tag>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

export function TeacherReports({
  report,
  isLoading,
  isError,
  onRetry,
  courseId,
  month,
  monthLabel,
}: TeacherReportsProps) {
  const [sortBy, setSortBy] = useState<SortBy>('average')
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)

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

  const students = [...report.students].sort((a, b) => {
    if (sortBy === 'name') return a.full_name.localeCompare(b.full_name, 'es')
    if (sortBy === 'readings') return b.readings_count - a.readings_count
    return (b.average_ppm ?? -1) - (a.average_ppm ?? -1)
  })
  const selectedStudent = students.find((student) => student.id === selectedStudentId)

  async function handleDownload() {
    setDownloading(true)
    setDownloadError(null)
    try {
      const { blob, filename } = await downloadMonthlyReport(courseId, month)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : 'No pudimos generar el informe. Inténtalo de nuevo.',
      )
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-ink">Informe mensual en PDF</h2>
          <p className="text-xs font-semibold text-muted">
            {monthLabel} · Incluye resumen, evolución semanal y detalle por estudiante.
          </p>
        </div>
        {downloadError ? <Alert variant="error">{downloadError}</Alert> : null}
        <Button
          size="sm"
          fullWidth={false}
          loading={downloading}
          onClick={() => void handleDownload()}
        >
          Descargar informe PDF
        </Button>
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-ink">Estudiantes</h2>
            <p className="text-xs font-semibold text-muted">
              Del {formatDate(report.from)} al {formatDate(report.to)}
            </p>
          </div>
          <Field label="Ordenar por" htmlFor="teacher-report-sort" className="w-40">
            <Select
              id="teacher-report-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortBy)}
            >
              <option value="average">Promedio</option>
              <option value="name">Nombre</option>
              <option value="readings">Lecturas</option>
            </Select>
          </Field>
        </div>

        {students.length === 0 ? (
          <p className="py-2 text-sm font-semibold text-muted">
            No hay estudiantes en este curso.
          </p>
        ) : (
          <div className="space-y-2">
            {students.map((student) => {
              const selected = student.id === selectedStudentId
              return (
                <button
                  key={student.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedStudentId(selected ? null : student.id)}
                  className={cn(
                    'w-full rounded-xl border p-3 text-left transition-colors',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                    selected
                      ? 'border-teal bg-mint/40'
                      : 'border-line bg-white hover:border-teal/40',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Avatar emoji={student.avatar} name={student.full_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-ink">
                        {student.full_name}
                      </p>
                      <p className="text-xs font-semibold text-muted">
                        {student.readings_count} lecturas · {student.average_ppm ?? '—'}{' '}
                        PPM promedio
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Tag variant={student.meets_goal ? 'teal' : 'neutral'}>
                        {student.meets_goal ? 'Meta' : 'Bajo meta'}
                      </Tag>
                      {student.phoneme_errors.length > 0 ? (
                        <span className="text-[11px] font-bold text-danger">
                          {student.phoneme_errors.length} focos
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {selectedStudent ? <StudentDetail student={selectedStudent} /> : null}
    </div>
  )
}
