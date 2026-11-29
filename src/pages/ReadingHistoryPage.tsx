import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { useRecentReadings } from '@/features/reading/useReadingResults'
import { formatClock, levelLabel } from '@/features/texts/text-utils'
import type { ReadingStatus } from '@/types/database'

const DATE_FORMAT = new Intl.DateTimeFormat('es-CL', {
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

export function ReadingHistoryPage() {
  const { user } = useAuth()
  const readingsQuery = useRecentReadings(user?.id)
  const readings = readingsQuery.data ?? []

  const done = readings.filter((reading) => reading.status === 'done')
  const bestPpm = done.reduce((best, reading) => Math.max(best, reading.ppm ?? 0), 0)
  const averagePpm =
    done.length > 0
      ? Math.round(
          done.reduce((sum, reading) => sum + (reading.ppm ?? 0), 0) / done.length,
        )
      : 0

  return (
    <>
      <PageHeader
        title="Tu análisis"
        subtitle="Revisa tus últimas lecturas y vuelve a ver tu desglose."
        backTo="/app"
      />

      {readingsQuery.isLoading ? (
        <div className="flex min-h-[40dvh] items-center justify-center gap-2 text-sm font-bold text-muted">
          <Spinner className="size-6 text-teal" /> Cargando tus lecturas…
        </div>
      ) : readingsQuery.isError ? (
        <div className="space-y-2">
          <Alert variant="error">
            No pudimos cargar tus lecturas. Revisa tu conexión e inténtalo de nuevo.
          </Alert>
          <Button onClick={() => void readingsQuery.refetch()}>Reintentar</Button>
        </div>
      ) : readings.length === 0 ? (
        <EmptyState
          icon="📊"
          title="Todavía no tienes lecturas"
          description="Cuando termines tu primera lectura, aquí verás tu PPM y todo tu desglose."
          action={
            <Link to="/app/leer">
              <Button size="md">Elegir un texto</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Card className="p-3">
              <p className="text-lg font-extrabold text-teal">{done.length}</p>
              <p className="text-[11px] font-bold text-muted">analizadas</p>
            </Card>
            <Card className="p-3">
              <p className="text-lg font-extrabold text-blue">{averagePpm || '—'}</p>
              <p className="text-[11px] font-bold text-muted">promedio PPM</p>
            </Card>
            <Card className="p-3">
              <p className="text-lg font-extrabold text-orange">{bestPpm || '—'}</p>
              <p className="text-[11px] font-bold text-muted">mejor PPM</p>
            </Card>
          </div>

          <section className="flex flex-col gap-3" aria-label="Tus últimas lecturas">
            {readings.map((reading) => {
              const status = STATUS_META[reading.status]
              const card = (
                <Card className="space-y-2 transition-colors hover:border-teal/40">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-extrabold text-ink">
                        {reading.textTitle}
                      </h2>
                      <p className="text-xs font-semibold text-muted">
                        {DATE_FORMAT.format(new Date(reading.createdAt))} ·{' '}
                        {levelLabel(reading.level)}
                      </p>
                    </div>
                    <Tag variant={status.variant}>{status.label}</Tag>
                  </div>
                  {reading.status === 'done' ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-ink">
                      <span className="text-teal">
                        {Math.round(reading.ppm ?? 0)} PPM
                      </span>
                      <span>{Math.round(reading.accuracy ?? 0)}% precisión</span>
                      <span className="text-muted">
                        {formatClock(reading.durationSec ?? 0)}
                      </span>
                      <span className="ml-auto text-xs font-extrabold text-teal">
                        Ver desglose →
                      </span>
                    </div>
                  ) : reading.status === 'failed' ? (
                    <p className="text-xs font-semibold text-muted">
                      {reading.errorMessage ??
                        'No pudimos analizar esta lectura. Puedes intentarlo de nuevo desde el texto.'}
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-muted">
                      Estamos preparando tu resultado.
                    </p>
                  )}
                </Card>
              )

              return reading.status === 'done' ? (
                <Link
                  key={reading.id}
                  to={`/app/leer/${reading.textId}/resultado/${reading.id}`}
                  className="block rounded-[20px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
                >
                  {card}
                </Link>
              ) : (
                <div key={reading.id}>{card}</div>
              )
            })}
          </section>
        </>
      )}

      <Link to="/app/leer">
        <Button>Elegir otro texto</Button>
      </Link>
    </>
  )
}
