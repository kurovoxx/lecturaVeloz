import type { AnalysisWord } from './analysis-types'
import { tokenizeReading } from './reading-utils'
import {
  phonemeLabel,
  wordFeedbackTone,
  wordStatusLabel,
  type WordFeedbackTone,
} from './result-utils'
import { cn } from '@/lib/utils'

const TONE_CLASSES: Record<WordFeedbackTone, string> = {
  ok: '',
  error: 'bg-blush text-[#8C2222]',
  pause: 'bg-orange/15 text-[#9A4B00]',
  doubt: 'bg-blue/10 text-blue',
}

export interface WordFeedbackTextProps {
  body: string
  words: AnalysisWord[]
}

export function WordFeedbackText({ body, words }: WordFeedbackTextProps) {
  if (words.length === 0) {
    return (
      <p className="text-sm font-semibold text-muted">
        Todavía no hay palabras analizadas para mostrar.
      </p>
    )
  }

  const tokens = tokenizeReading(body)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-blush" /> Error de pronunciación
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-orange/60" /> Pausa larga
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-blue/30" /> Repetición o duda
        </span>
      </div>
      <p className="whitespace-pre-wrap text-xl font-semibold leading-[1.9] text-ink">
        {words.map((word, index) => {
          const token = tokens[word.position] ?? tokens[index]
          const tone = wordFeedbackTone(word.status)
          const heard =
            word.heard && word.heard !== word.expected
              ? ` · Escuchamos: ${word.heard}`
              : ''
          const phoneme = word.phonemeTag
            ? ` · Sonido ${phonemeLabel(word.phonemeTag)}`
            : ''
          return (
            <span
              key={`${word.position}-${word.expected}`}
              className={cn('rounded px-0.5 transition-colors', TONE_CLASSES[tone])}
              title={`${word.expected}: ${wordStatusLabel(word.status)}${heard}${phoneme}`}
            >
              {word.expected}
              {token?.trailing ?? ''}
            </span>
          )
        })}
      </p>
    </div>
  )
}
