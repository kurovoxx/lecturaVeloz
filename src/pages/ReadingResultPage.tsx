import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { PhonemeRecommendationCard } from '@/features/reading/PhonemeRecommendationCard'
import { PpmScoreCard } from '@/features/reading/PpmScoreCard'
import { PpmSentenceChart } from '@/features/reading/PpmSentenceChart'
import { ScoreBar } from '@/features/reading/ScoreBar'
import { WordFeedbackText } from '@/features/reading/WordFeedbackText'
import { phonemeLabel, wordStatusLabel } from '@/features/reading/result-utils'
import { usePhonemeRecommendations } from '@/features/reading/useRecommendations'
import { useReadingResult } from '@/features/reading/useReadingResults'
import { formatClock, levelLabel } from '@/features/texts/text-utils'

const DATE_FORMAT = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'long',
  timeStyle: 'short',
})

export function ReadingResultPage() {
  const { textId, readingId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const resultQuery = useReadingResult(readingId)
  const recommendationsQuery = usePhonemeRecommendations(user?.id)
  const payload = resultQuery.data
  const result = payload?.result

  const backTo = payload
    ? `/app/leer/${payload.text.id}`
    : textId
      ? `/app/leer/${textId}`
      : '/app/leer'

  if (!readingId) {
    return (
      <>
        <PageHeader title="Resultado no encontrado" backTo={backTo} />
        <Alert variant="error">No encontramos la lectura que quieres revisar.</Alert>
        <Button onClick={() => navigate('/app/leer')}>Volver a la biblioteca</Button>
      </>
    )
  }

  if (resultQuery.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center gap-2 text-sm font-bold text-muted">
        <Spinner className="size-6 text-teal" /> Cargando tu resultado…
      </div>
    )
  }

  if (resultQuery.isError || !payload || !result) {
    const message =
      resultQuery.error instanceof Error
        ? resultQuery.error.message
        : 'No pudimos cargar tu resultado. Inténtalo de nuevo.'
    return (
      <>
        <PageHeader title="No pudimos abrir tu resultado" backTo={backTo} />
        <Alert variant="error">{message}</Alert>
        <Button onClick={() => void resultQuery.refetch()}>Reintentar</Button>
        <Button variant="ghost" onClick={() => navigate(backTo)}>
          Volver al texto
        </Button>
      </>
    )
  }

  const { metrics } = result
  const reachedTarget = result.targetPpm > 0 && metrics.ppm >= result.targetPpm
  const nearTarget =
    result.targetPpm > 0 && metrics.ppm >= result.targetPpm * 0.8 && !reachedTarget
  const feedback = reachedTarget
    ? '¡Meta alcanzada! Tu velocidad ya está al nivel de tu curso. Sigue leyendo para mantenerla.'
    : nearTarget
      ? '¡Muy cerca de tu meta! Estás a buen ritmo; con una lectura más lo logras.'
      : 'Cada lectura te hace más fuerte. Lo importante es practicar con calma y disfrutar el texto.'

  const practiceWords = result.words.filter((word) => word.status !== 'ok').slice(0, 12)
  const recommendations = recommendationsQuery.data ?? []
  const recommendation =
    recommendations.find((item) =>
      result.phonemeErrors.some((error) => error.phonemeTag === item.phoneme_tag),
    ) ?? recommendations[0]

  const scoreItems = [
    {
      label: 'Pronunciación',
      value: metrics.pronunciationScore,
      description: 'Qué tan claras suenan las palabras.',
      barClassName: 'bg-none bg-teal',
    },
    {
      label: 'Entonación',
      value: metrics.intonationScore,
      description: 'Ritmo y pausas en los signos de puntuación.',
      barClassName: 'bg-none bg-blue',
    },
    {
      label: 'Pausas',
      value: metrics.pausesScore,
      description: 'Descansos y silencios durante la lectura.',
      barClassName: 'bg-none bg-orange',
    },
    {
      label: 'Fluidez',
      value: metrics.fluencyScore,
      description: 'Tu velocidad comparada con la meta del curso.',
      barClassName: 'bg-none bg-gradient-to-r from-teal to-blue',
    },
  ]

  return (
    <>
      <PageHeader title="Tu resultado" subtitle={payload.text.title} backTo={backTo} />

      <p className="text-xs font-bold text-muted">
        {DATE_FORMAT.format(new Date(payload.createdAt))} ·{' '}
        {levelLabel(payload.text.level)} · {formatClock(result.durationSec)} de lectura
      </p>

      <PpmScoreCard
        ppm={metrics.ppm}
        targetPpm={result.targetPpm}
        correctWords={result.correctWords}
        totalWords={result.totalWords}
      />

      <Alert variant={reachedTarget ? 'success' : 'info'}>{feedback}</Alert>

      {recommendation ? (
        <PhonemeRecommendationCard recommendation={recommendation} />
      ) : null}

      <Card className="space-y-4">
        <h2 className="text-base font-extrabold text-ink">Tus puntajes</h2>
        {scoreItems.map((item) => (
          <ScoreBar key={item.label} {...item} />
        ))}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Velocidad por oración</h2>
          <Tag variant="blue">{Math.round(metrics.ppm)} PPM</Tag>
        </div>
        <PpmSentenceChart sentences={result.sentences} targetPpm={result.targetPpm} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-extrabold text-ink">
          Tu lectura palabra por palabra
        </h2>
        <WordFeedbackText body={payload.text.body} words={result.words} />
        {practiceWords.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-extrabold text-ink">Palabras para practicar</p>
            <div className="flex flex-wrap gap-1.5">
              {practiceWords.map((word) => (
                <Tag
                  key={`${word.position}-${word.expected}`}
                  variant={
                    word.status === 'omitted'
                      ? 'danger'
                      : word.status === 'long_pause'
                        ? 'blue'
                        : 'orange'
                  }
                >
                  {word.expected} · {wordStatusLabel(word.status)}
                </Tag>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm font-bold text-teal">
            Leíste todas las palabras sin errores. ¡Excelente!
          </p>
        )}
        {result.phonemeErrors.length > 0 ? (
          <p className="text-xs font-semibold text-muted">
            Sonidos para reforzar:{' '}
            {result.phonemeErrors
              .map((error) => `${phonemeLabel(error.phonemeTag)} (${error.count})`)
              .join(', ')}
          </p>
        ) : null}
      </Card>

      <Button onClick={() => navigate(`/app/leer/${payload.text.id}/grabar`)}>
        🎤 Practicar de nuevo
      </Button>
      <Button variant="ghost" onClick={() => navigate(backTo)}>
        Volver al texto
      </Button>
      <Button variant="ghost" onClick={() => navigate('/app/analisis')}>
        Ver mi historial
      </Button>
    </>
  )
}
