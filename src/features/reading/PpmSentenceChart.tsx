import type { AnalysisSentencePpm } from './analysis-types'
import { cn } from '@/lib/utils'

export interface PpmSentenceChartProps {
  sentences: AnalysisSentencePpm[]
  targetPpm: number
}

export function PpmSentenceChart({ sentences, targetPpm }: PpmSentenceChartProps) {
  if (sentences.length === 0) {
    return (
      <p className="text-sm font-semibold text-muted">
        Todavía no hay datos por oración para mostrar.
      </p>
    )
  }

  const maxValue = Math.max(targetPpm, ...sentences.map((s) => s.ppm), 1)
  const targetPosition = targetPpm > 0 ? (targetPpm / maxValue) * 100 : null

  return (
    <div className="space-y-2">
      <div className="h-40 rounded-xl bg-mist p-3">
        <div className="relative h-full">
          {targetPosition !== null ? (
            <div
              className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-orange"
              style={{ bottom: `${targetPosition}%` }}
              aria-hidden="true"
            >
              <span className="absolute -top-2.5 right-0 rounded bg-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                meta {targetPpm}
              </span>
            </div>
          ) : null}
          <div
            className="flex h-full items-end gap-2"
            role="img"
            aria-label={`Velocidad por oración: ${sentences
              .map(
                (sentence) =>
                  `oración ${sentence.position + 1}, ${Math.round(sentence.ppm)} palabras por minuto`,
              )
              .join('; ')}`}
          >
            {sentences.map((sentence) => {
              const height = Math.max(4, (sentence.ppm / maxValue) * 100)
              const reachedTarget = targetPpm > 0 && sentence.ppm >= targetPpm
              return (
                <div
                  key={sentence.position}
                  className="flex h-full min-w-0 flex-1 items-end justify-center"
                  title={`Oración ${sentence.position + 1}: ${Math.round(sentence.ppm)} PPM`}
                >
                  <div
                    className={cn(
                      'w-full max-w-12 rounded-t-lg transition-[height] duration-700',
                      reachedTarget ? 'bg-teal' : 'bg-blue/70',
                    )}
                    style={{ height: `${height}%` }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        {sentences.map((sentence) => (
          <span
            key={sentence.position}
            className="min-w-0 flex-1 text-center text-[11px] font-bold text-muted"
          >
            <span className="block text-ink">O{sentence.position + 1}</span>
            {Math.round(sentence.ppm)}
          </span>
        ))}
      </div>
    </div>
  )
}
