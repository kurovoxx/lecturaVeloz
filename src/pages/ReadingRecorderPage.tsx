import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { useAuth } from '@/features/auth/useAuth'
import { AudioWaveform } from '@/features/reading/AudioWaveform'
import type { AnalysisResult } from '@/features/reading/analysis-types'
import {
  analyzeReading,
  saveRecording,
  type SavedRecording,
} from '@/features/reading/api'
import { MAX_RECORDING_SECONDS } from '@/features/reading/audio-utils'
import { alignLiveWords, tokenizeReading } from '@/features/reading/reading-utils'
import { phonemeLabel, wordStatusLabel } from '@/features/reading/result-utils'
import {
  useAudioRecorder,
  type RecordingResult,
} from '@/features/reading/useAudioRecorder'
import { useLiveSpeech } from '@/features/reading/useLiveSpeech'
import {
  countWords,
  estimateReadingSeconds,
  formatClock,
  levelLabel,
} from '@/features/texts/text-utils'
import { useText } from '@/features/texts/useTexts'
import { cn } from '@/lib/utils'

type UploadState = 'idle' | 'uploading' | 'saved' | 'error'
type AnalysisState = 'idle' | 'analyzing' | 'done' | 'error'

export function ReadingRecorderPage() {
  const { textId } = useParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const queryClient = useQueryClient()
  const textQuery = useText(textId)
  const text = textQuery.data

  const targetPpm = profile?.courses?.course_goals?.target_ppm ?? 0
  const words = text ? countWords(text.body) : 0
  const estimated = targetPpm > 0 ? estimateReadingSeconds(words, targetPpm) : null

  const {
    status,
    elapsedMs,
    error: recorderError,
    result,
    analyser,
    start,
    stop,
    reset,
  } = useAudioRecorder()
  const {
    supported: speechSupported,
    listening,
    transcript,
    error: speechError,
    start: startSpeech,
    stop: stopSpeech,
    reset: resetSpeech,
  } = useLiveSpeech()

  const [uploadState, setUploadState] = useState<UploadState>('idle')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedRecording | null>(null)
  const [analysisState, setAnalysisState] = useState<AnalysisState>('idle')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const uploadingRef = useRef(false)
  const uploadedResultRef = useRef<RecordingResult | null>(null)
  const analysisRunRef = useRef(0)

  const tokens = useMemo(() => (text ? tokenizeReading(text.body) : []), [text])
  const progressIndex = useMemo(
    () => alignLiveWords(tokens, transcript),
    [tokens, transcript],
  )
  const spokenWords = countWords(transcript)
  const livePpm =
    status === 'recording' && elapsedMs >= 3000 && spokenWords > 0
      ? Math.round(spokenWords / (elapsedMs / 60_000))
      : null

  useEffect(() => {
    if (status === 'recording') startSpeech()
    else stopSpeech()
  }, [status, startSpeech, stopSpeech])

  const runAnalysis = useCallback(
    async (stored: SavedRecording) => {
      const runId = analysisRunRef.current + 1
      analysisRunRef.current = runId
      setAnalysisState('analyzing')
      setAnalysisError(null)
      setAnalysis(null)

      try {
        const result = await analyzeReading(stored.readingId, stored.audioPath)
        if (analysisRunRef.current !== runId) return
        setAnalysis(result)
        setAnalysisState('done')
        void queryClient.invalidateQueries({ queryKey: ['recent-readings'] })
        void queryClient.invalidateQueries({ queryKey: ['phoneme-recommendations'] })
        void queryClient.invalidateQueries({ queryKey: ['gamification'] })
        if (text) {
          navigate(`/app/leer/${text.id}/resultado/${stored.readingId}`)
        }
      } catch (caught) {
        if (analysisRunRef.current !== runId) return
        setAnalysisError(
          caught instanceof Error
            ? caught.message
            : 'No pudimos analizar tu lectura. Inténtalo de nuevo.',
        )
        setAnalysisState('error')
      }
    },
    [navigate, queryClient, text],
  )

  const uploadResult = useCallback(
    async (recording: RecordingResult) => {
      if (!user || !text || uploadingRef.current) return
      if (uploadedResultRef.current === recording) return
      uploadingRef.current = true
      uploadedResultRef.current = recording
      setUploadState('uploading')
      setUploadError(null)

      try {
        const stored = await saveRecording({
          userId: user.id,
          textId: text.id,
          blob: recording.blob,
          mimeType: recording.mimeType,
          durationMs: recording.durationMs,
        })
        setSaved(stored)
        setUploadState('saved')
        void runAnalysis(stored)
      } catch (caught) {
        uploadedResultRef.current = null
        setUploadError(
          caught instanceof Error
            ? caught.message
            : 'No pudimos guardar tu lectura. Inténtalo de nuevo.',
        )
        setUploadState('error')
      } finally {
        uploadingRef.current = false
      }
    },
    [runAnalysis, text, user],
  )

  useEffect(() => {
    if (result) void uploadResult(result)
  }, [result, uploadResult])

  const handleStart = () => {
    analysisRunRef.current += 1
    reset()
    resetSpeech()
    uploadedResultRef.current = null
    setSaved(null)
    setUploadError(null)
    setUploadState('idle')
    setAnalysis(null)
    setAnalysisError(null)
    setAnalysisState('idle')
    void start()
  }

  if (textQuery.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center gap-2 text-sm font-bold text-muted">
        <Spinner className="size-6 text-teal" /> Preparando el texto…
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
          description="Vuelve a la biblioteca y elige otra lectura."
          action={
            <Button variant="ghost" size="md" onClick={() => navigate('/app/leer')}>
              Volver a la biblioteca
            </Button>
          }
        />
      </div>
    )
  }

  if (uploadState === 'saved' && saved) {
    const metrics = analysis?.metrics
    const feedbackWords =
      analysis?.words.filter((word) => word.status !== 'ok').slice(0, 10) ?? []
    const reachedTarget =
      analysis !== null &&
      analysis.targetPpm > 0 &&
      analysis.metrics.ppm >= analysis.targetPpm

    return (
      <>
        <PageHeader
          title={
            analysisState === 'done' ? 'Tu lectura analizada' : '¡Grabación guardada!'
          }
          subtitle={text.title}
          backTo={`/app/leer/${text.id}`}
        />
        <Card className="space-y-3 text-center">
          {analysisState === 'analyzing' ? (
            <>
              <Spinner className="mx-auto size-8 text-teal" />
              <h2 className="text-xl font-extrabold text-ink">Analizando tu lectura…</h2>
              <p className="text-sm font-semibold text-muted">
                Estamos midiendo tu velocidad, precisión y pausas. Puede tardar unos
                segundos.
              </p>
            </>
          ) : analysisState === 'error' ? (
            <>
              <span className="text-5xl" aria-hidden="true">
                💾
              </span>
              <h2 className="text-xl font-extrabold text-ink">Guardamos tu lectura</h2>
              <p className="text-sm font-semibold text-muted">
                El audio quedó a salvo, pero no pudimos analizarlo ahora.
              </p>
            </>
          ) : analysis && metrics ? (
            <>
              <span className="text-5xl" aria-hidden="true">
                {reachedTarget ? '🎉' : '💪'}
              </span>
              <h2 className="text-xl font-extrabold text-ink">
                {reachedTarget ? '¡Alcanzaste tu meta!' : '¡Buen trabajo!'}
              </h2>
              <p className="text-sm font-semibold text-muted">
                Leíste {analysis.correctWords} de {analysis.totalWords} palabras
                correctamente en {formatClock(analysis.durationSec)}.
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-teal">
                    {Math.round(metrics.ppm)}
                  </p>
                  <p className="text-[11px] font-bold text-muted">PPM</p>
                </div>
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-blue">
                    {Math.round(metrics.accuracy)}%
                  </p>
                  <p className="text-[11px] font-bold text-muted">precisión</p>
                </div>
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-orange">
                    {Math.round(metrics.fluencyScore)}%
                  </p>
                  <p className="text-[11px] font-bold text-muted">fluidez</p>
                </div>
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-teal">
                    {Math.round(metrics.pronunciationScore)}%
                  </p>
                  <p className="text-[11px] font-bold text-muted">pronunciación</p>
                </div>
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-blue">
                    {Math.round(metrics.pausesScore)}%
                  </p>
                  <p className="text-[11px] font-bold text-muted">pausas</p>
                </div>
                <div className="rounded-xl bg-mist p-2">
                  <p className="text-lg font-extrabold text-orange">
                    {Math.round(metrics.intonationScore)}%
                  </p>
                  <p className="text-[11px] font-bold text-muted">entonación</p>
                </div>
              </div>
              {analysis.targetPpm > 0 ? (
                <p className="text-xs font-bold text-muted">
                  Meta de tu curso: {analysis.targetPpm} PPM
                </p>
              ) : null}
              {feedbackWords.length > 0 ? (
                <div className="space-y-2 text-left">
                  <p className="text-sm font-extrabold text-ink">Palabras para revisar</p>
                  <div className="flex flex-wrap gap-1.5">
                    {feedbackWords.map((word) => (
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
                  Leíste todas las palabras sin errores.
                </p>
              )}
              {analysis.phonemeErrors.length > 0 ? (
                <p className="text-xs font-semibold text-muted">
                  Sonidos a practicar:{' '}
                  {analysis.phonemeErrors
                    .map((error) => `${phonemeLabel(error.phonemeTag)} (${error.count})`)
                    .join(', ')}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <span className="text-5xl" aria-hidden="true">
                ✅
              </span>
              <h2 className="text-xl font-extrabold text-ink">Muy bien, lo lograste</h2>
              <p className="text-sm font-semibold text-muted">
                Guardamos tu lectura de forma privada.
              </p>
            </>
          )}
        </Card>
        {analysisState === 'error' ? (
          <div className="space-y-2">
            <Alert variant="error">
              {analysisError ?? 'No pudimos analizar tu lectura. Inténtalo de nuevo.'}
            </Alert>
            <Button onClick={() => void runAnalysis(saved)}>Reintentar análisis</Button>
          </div>
        ) : null}
        <Button onClick={() => navigate('/app/leer')}>Volver a la biblioteca</Button>
        <Button variant="ghost" onClick={handleStart}>
          Grabar de nuevo
        </Button>
      </>
    )
  }

  const isRecording = status === 'recording'
  const isRequesting = status === 'requesting'
  const isUploading = uploadState === 'uploading'
  const statusLabel =
    status === 'requesting'
      ? 'Pidiendo permiso…'
      : status === 'recording'
        ? 'Grabando'
        : status === 'stopped'
          ? 'Grabación lista'
          : status === 'error'
            ? 'Revisa el micrófono'
            : 'Listo para grabar'

  return (
    <>
      <PageHeader
        title="Lee en voz alta"
        subtitle={`${text.title} · ${levelLabel(text.level)}`}
        backTo={`/app/leer/${text.id}`}
      />

      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="p-3">
          <p className="text-lg font-extrabold text-teal">
            {targetPpm > 0 ? targetPpm : '—'}
          </p>
          <p className="text-[11px] font-bold text-muted">meta PPM</p>
        </Card>
        <Card className="p-3">
          <p className="text-lg font-extrabold text-blue">{words}</p>
          <p className="text-[11px] font-bold text-muted">palabras</p>
        </Card>
        <Card className="p-3">
          <p className="text-lg font-extrabold text-orange">
            {estimated !== null ? formatClock(estimated) : '—'}
          </p>
          <p className="text-[11px] font-bold text-muted">tiempo ideal</p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Tag
            variant={
              isRecording
                ? 'orange'
                : status === 'stopped'
                  ? 'teal'
                  : status === 'error'
                    ? 'danger'
                    : 'neutral'
            }
          >
            {statusLabel}
          </Tag>
          <span className="text-xs font-bold text-muted">
            máximo {formatClock(MAX_RECORDING_SECONDS)}
          </span>
        </div>

        <AudioWaveform analyser={analyser} active={isRecording} />

        <p
          className="text-center text-5xl font-extrabold tabular-nums text-ink"
          role="timer"
          aria-live="off"
        >
          {formatClock(elapsedMs / 1000)}
        </p>

        <p className="text-center text-xs font-semibold text-muted">
          {isRecording
            ? 'Lee tranquilo. Al llegar al máximo, guardaremos tu audio automáticamente.'
            : 'Busca un lugar silencioso y presiona comenzar cuando estés listo.'}
        </p>
      </Card>

      {speechSupported ? (
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-ink">Feedback en vivo</h2>
            <Tag variant={listening ? 'teal' : 'neutral'}>
              {listening ? 'Escuchando' : 'En espera'}
            </Tag>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-mist p-2">
              <p className="text-xl font-extrabold text-teal">{livePpm ?? '—'}</p>
              <p className="text-[11px] font-bold text-muted">PPM aproximado</p>
            </div>
            <div className="rounded-xl bg-mist p-2">
              <p className="text-xl font-extrabold text-blue">{spokenWords}</p>
              <p className="text-[11px] font-bold text-muted">palabras detectadas</p>
            </div>
          </div>
          {transcript ? (
            <div className="rounded-xl bg-mist p-2 text-left">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">
                Escuchamos
              </p>
              <p className="line-clamp-3 text-sm font-semibold text-ink">
                {transcript.length > 180 ? `…${transcript.slice(-180)}` : transcript}
              </p>
            </div>
          ) : null}
          {speechError ? (
            <p className="text-xs font-bold text-orange">{speechError}</p>
          ) : isRecording && listening && spokenWords === 0 && elapsedMs > 5000 ? (
            <p className="text-xs font-bold text-orange">
              Todavía no detectamos palabras. Acércate al micrófono y lee un poco más
              fuerte.
            </p>
          ) : (
            <p className="text-xs font-semibold text-muted">
              Las palabras leídas se marcan en verde mientras avanzas.
            </p>
          )}
          {isRecording && !listening ? (
            <button
              type="button"
              onClick={() => {
                resetSpeech()
                startSpeech()
              }}
              className="text-xs font-extrabold text-teal underline"
            >
              Reintentar feedback en vivo
            </button>
          ) : null}
        </Card>
      ) : (
        <Alert variant="info">
          El coloreado en vivo usa el reconocimiento de voz de Chrome o Chromebook. En
          este navegador no está disponible; igual grabamos tu audio y lo analizamos al
          terminar.
        </Alert>
      )}

      <Card>
        <p className="whitespace-pre-wrap text-xl font-semibold leading-[1.9] text-ink">
          {tokens.map((token, index) => {
            const isRead = index < progressIndex
            const isCurrent = index === progressIndex && isRecording
            return (
              <span
                key={`${token.word}-${index}`}
                className={cn(
                  'rounded px-0.5 transition-colors',
                  isRead && 'bg-mint font-extrabold text-teal',
                  isCurrent &&
                    'bg-orange/20 text-ink underline decoration-orange decoration-2 underline-offset-4',
                )}
              >
                {token.word}
                {token.trailing}
              </span>
            )
          })}
        </p>
      </Card>

      {recorderError ? <Alert variant="error">{recorderError.message}</Alert> : null}

      {uploadState === 'error' ? (
        <div className="space-y-2">
          <Alert variant="error">
            {uploadError ?? 'No pudimos guardar tu lectura. Inténtalo de nuevo.'}
          </Alert>
          <Button onClick={() => (result ? void uploadResult(result) : undefined)}>
            Reintentar subida
          </Button>
        </div>
      ) : null}

      {isRecording ? (
        <Button variant="orange" onClick={stop}>
          Detener y guardar
        </Button>
      ) : isUploading ? (
        <Button loading disabled>
          Guardando tu lectura…
        </Button>
      ) : uploadState === 'error' ? (
        <Button variant="ghost" onClick={handleStart}>
          Grabar de nuevo
        </Button>
      ) : status === 'error' ? (
        <Button onClick={handleStart}>Reintentar grabación</Button>
      ) : status === 'stopped' ? (
        <Button loading disabled>
          Preparando audio…
        </Button>
      ) : (
        <Button onClick={handleStart} loading={isRequesting} disabled={isRequesting}>
          {isRequesting ? 'Pidiendo permiso…' : 'Comenzar grabación'}
        </Button>
      )}
    </>
  )
}
