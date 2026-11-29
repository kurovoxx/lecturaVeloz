import type { AnalysisWordStatus } from './analysis-types'
import { tokenizeReading } from './reading-utils'

export type WordFeedbackTone = 'ok' | 'error' | 'pause' | 'doubt'

export function phonemeLabel(tag: string): string {
  if (tag === 'R') return 'R inicial'
  if (tag === 'rr') return 'rr'
  return tag
}

const STATUS_LABELS: Record<AnalysisWordStatus, string> = {
  ok: 'Correcta',
  omitted: 'No leída',
  substituted: 'Distinta',
  repeated: 'Repetida',
  long_pause: 'Pausa larga',
  hesitation: 'Duda',
}

export function wordStatusLabel(status: AnalysisWordStatus): string {
  return STATUS_LABELS[status]
}

export function wordFeedbackTone(status: AnalysisWordStatus): WordFeedbackTone {
  if (status === 'omitted' || status === 'substituted') return 'error'
  if (status === 'long_pause') return 'pause'
  if (status === 'repeated' || status === 'hesitation') return 'doubt'
  return 'ok'
}

export function buildSentenceIndexByPosition(body: string): number[] {
  let sentenceIndex = 0
  return tokenizeReading(body).map((token) => {
    const current = sentenceIndex
    if (/[.!?]/.test(token.trailing)) sentenceIndex += 1
    return current
  })
}

export function countCorrectWords(words: Array<{ status: AnalysisWordStatus }>) {
  return words.filter(
    (word) => word.status !== 'omitted' && word.status !== 'substituted',
  ).length
}
