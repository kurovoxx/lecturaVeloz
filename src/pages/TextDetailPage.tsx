import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import {
  countWords,
  estimateReadingSeconds,
  focusLabel,
  formatClock,
  levelLabel,
} from '@/features/texts/text-utils'
import { useText } from '@/features/texts/useTexts'

export function TextDetailPage() {
  const { textId } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const textQuery = useText(textId)

  const targetPpm = profile?.courses?.course_goals?.target_ppm ?? 0
  const text = textQuery.data
  const words = text ? countWords(text.body) : 0
  const estimated = targetPpm > 0 ? estimateReadingSeconds(words, targetPpm) : null

  if (textQuery.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center gap-2 text-sm font-bold text-muted">
        <Spinner className="size-6 text-teal" /> Abriendo el texto…
      </div>
    )
  }

  if (textQuery.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="No pudimos abrir el texto" backTo="/app/leer" />
        <Alert variant="error">Revisa tu conexión e inténtalo de nuevo.</Alert>
        <Button variant="ghost" onClick={() => void textQuery.refetch()}>
          Reintentar
        </Button>
      </div>
    )
  }

  if (!text) {
    return (
      <div className="space-y-4">
        <PageHeader title="Texto no encontrado" backTo="/app/leer" />
        <EmptyState
          icon="📭"
          title="Este texto no está disponible"
          description="Puede que tu docente lo haya archivado o que el enlace esté incompleto."
          action={
            <Button variant="ghost" size="md" onClick={() => navigate('/app/leer')}>
              Volver a la biblioteca
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={text.title}
        subtitle={`${words} palabras · ${levelLabel(text.level)}`}
        backTo="/app/leer"
      />

      <div className="flex flex-wrap gap-2">
        {text.focus_tag ? (
          <Tag variant="orange">{focusLabel(text.focus_tag)}</Tag>
        ) : (
          <Tag variant="neutral">Lectura general</Tag>
        )}
        {targetPpm > 0 ? <Tag variant="teal">Meta {targetPpm} PPM</Tag> : null}
      </div>

      <Card>
        <p className="whitespace-pre-line text-xl font-semibold leading-[1.8] text-ink">
          {text.body}
        </p>
      </Card>

      <Card className="grid grid-cols-2 gap-3 text-center">
        <div>
          <p className="text-2xl font-extrabold text-teal">{words}</p>
          <p className="text-xs font-bold text-muted">palabras</p>
        </div>
        <div>
          <p className="text-2xl font-extrabold text-blue">
            {estimated !== null ? formatClock(estimated) : '—'}
          </p>
          <p className="text-xs font-bold text-muted">tiempo estimado</p>
        </div>
      </Card>

      {text.focus_tag ? (
        <Alert variant="info">
          Este texto refuerza el sonido <strong>{text.focus_tag}</strong>. Lee con calma y
          pronuncia cada palabra.
        </Alert>
      ) : null}

      <Button size="lg" onClick={() => navigate(`/app/leer/${text.id}/grabar`)}>
        🎤 Comenzar lectura
      </Button>

      <p className="text-center text-xs font-semibold text-muted">
        Consejo: lee en voz alta, sin prisa, respetando los puntos y las comas.
      </p>
    </>
  )
}
