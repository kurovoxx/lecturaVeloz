import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tag } from '@/components/ui/Tag'
import { focusLabel, levelLabel } from '@/features/texts/text-utils'
import type { PhonemeRecommendation } from '@/types/database'
import { phonemeLabel } from './result-utils'

export function PhonemeRecommendationCard({
  recommendation,
}: {
  recommendation: PhonemeRecommendation
}) {
  const label = phonemeLabel(recommendation.phoneme_tag)
  const hasText = Boolean(recommendation.text_id && recommendation.text_title)

  return (
    <Card className="space-y-3 border-teal/30 bg-mist/50">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-teal">
            Recomendado para ti
          </p>
          <h2 className="text-base font-extrabold text-ink">
            Refuerza el sonido {label}
          </h2>
        </div>
        <Tag variant="orange">{focusLabel(recommendation.phoneme_tag)}</Tag>
      </div>

      <p className="text-sm font-semibold text-muted">
        Tuviste errores con este sonido en {recommendation.readings_with_errors} de tus
        últimas {recommendation.window_size} lecturas.
        {hasText
          ? ` Practica con “${recommendation.text_title}”.`
          : ' Tu docente está preparando un texto para practicarlo.'}
      </p>

      {hasText ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {recommendation.text_grade ? (
              <Tag variant="blue">{recommendation.text_grade}° básico</Tag>
            ) : null}
            {recommendation.text_level ? (
              <Tag variant="neutral">{levelLabel(recommendation.text_level)}</Tag>
            ) : null}
          </div>
          <Link to={`/app/leer/${recommendation.text_id}`}>
            <Button size="md">Practicar</Button>
          </Link>
        </>
      ) : null}
    </Card>
  )
}
