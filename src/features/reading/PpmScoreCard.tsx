import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'

export interface PpmScoreCardProps {
  ppm: number
  targetPpm: number
  correctWords: number
  totalWords: number
}

export function PpmScoreCard({
  ppm,
  targetPpm,
  correctWords,
  totalWords,
}: PpmScoreCardProps) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      setDisplay(Math.round(ppm))
      return
    }

    let frame = 0
    const startedAt = performance.now()
    const duration = 900
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - (1 - progress) ** 3
      setDisplay(Math.round(ppm * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [ppm])

  const goalPercent = targetPpm > 0 ? Math.round((ppm / targetPpm) * 100) : null
  const reached = targetPpm > 0 && ppm >= targetPpm

  return (
    <Card className="space-y-3 text-center">
      <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
        Tu velocidad lectora
      </p>
      <div className="flex items-end justify-center gap-1">
        <span className="text-6xl font-extrabold tabular-nums text-teal">{display}</span>
        <span className="pb-2 text-lg font-extrabold text-muted">PPM</span>
      </div>
      {targetPpm > 0 ? (
        <>
          <ProgressBar
            value={display}
            max={targetPpm}
            label={`Avance hacia la meta de ${targetPpm} PPM`}
            barClassName={reached ? 'bg-none bg-teal' : undefined}
          />
          <p className="text-xs font-bold text-muted">
            Meta de tu curso: {targetPpm} PPM
            {goalPercent !== null ? ` · ${goalPercent}%` : ''}
          </p>
        </>
      ) : (
        <p className="text-xs font-bold text-muted">
          Tu curso todavía no tiene una meta definida.
        </p>
      )}
      <p className="text-sm font-bold text-ink">
        {correctWords} de {totalWords} palabras correctas
      </p>
    </Card>
  )
}
