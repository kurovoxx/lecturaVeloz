import type {
  AnalysisMetrics,
  AnalysisPhonemeError,
  AnalysisSentencePpm,
  AnalysisWordStatus,
} from '../../src/features/reading/analysis-types'
import type { AlignedWord } from './align'

export interface ScoreInput {
  aligned: AlignedWord[]
  sentencePpm: AnalysisSentencePpm[]
  durationSec: number
  targetPpm: number
  phonemeErrors: AnalysisPhonemeError[]
}

export interface ScoreResult extends AnalysisMetrics {
  correctWords: number
  totalWords: number
  longPauses: number
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value))
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function countsAsCorrect(status: AnalysisWordStatus): boolean {
  return status !== 'omitted' && status !== 'substituted'
}

export function computePpm(correctWords: number, durationSec: number): number {
  if (durationSec <= 0) return 0
  return round2((correctWords / durationSec) * 60)
}

export function computeAccuracy(aligned: AlignedWord[]): number {
  if (aligned.length === 0) return 0
  const correct = aligned.filter((word) => countsAsCorrect(word.status)).length
  return round2((correct / aligned.length) * 100)
}

export function computePausesScore(aligned: AlignedWord[], durationSec: number): number {
  const longPauses = aligned.filter((word) => word.status === 'long_pause').length
  const hesitations = aligned.filter((word) => word.status === 'hesitation').length
  const repetitions = aligned.filter((word) => word.status === 'repeated').length

  const timed = aligned
    .filter((word) => word.startMs !== null && word.endMs !== null)
    .sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0))

  let silenceMs = 0
  for (let index = 1; index < timed.length; index += 1) {
    const previousEnd = timed[index - 1]?.endMs ?? 0
    const currentStart = timed[index]?.startMs ?? 0
    silenceMs += Math.max(0, currentStart - previousEnd)
  }

  const silenceRatio = durationSec > 0 ? silenceMs / (durationSec * 1000) : 0
  const silencePenalty = clamp((silenceRatio - 0.2) * 100, 0, 30)
  const score = 100 - longPauses * 10 - hesitations * 4 - repetitions * 3 - silencePenalty
  return Math.round(clamp(score))
}

function punctuationPauseScore(aligned: AlignedWord[]): number {
  const sentences = new Map<number, AlignedWord[]>()
  for (const word of aligned) {
    if (word.startMs === null || word.endMs === null) continue
    const group = sentences.get(word.sentenceIndex) ?? []
    group.push(word)
    sentences.set(word.sentenceIndex, group)
  }

  const ordered = [...sentences.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, words]) => words.sort((a, b) => a.position - b.position))

  const deviations: number[] = []
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]?.[ordered[index - 1]!.length - 1]
    const current = ordered[index]?.[0]
    if (!previous || !current) continue
    const gap = (current.startMs ?? 0) - (previous.endMs ?? 0)
    deviations.push(Math.abs(gap - 300))
  }

  if (deviations.length === 0) return 85
  const average = deviations.reduce((sum, value) => sum + value, 0) / deviations.length
  return Math.round(clamp(100 - average / 20))
}

export function computeIntonationScore(
  aligned: AlignedWord[],
  sentencePpm: AnalysisSentencePpm[],
): number {
  const values = sentencePpm.map((sentence) => sentence.ppm).filter((ppm) => ppm > 0)
  let rhythmScore = 85

  if (values.length >= 2) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    const variance =
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    const deviation = Math.sqrt(variance)
    const coefficient = mean > 0 ? deviation / mean : 0
    rhythmScore = clamp(100 - coefficient * 100)
  }

  return Math.round(clamp(rhythmScore * 0.6 + punctuationPauseScore(aligned) * 0.4))
}

export function computeFluencyScore(
  ppm: number,
  targetPpm: number,
  accuracy: number,
): number {
  if (targetPpm > 0) return Math.round(clamp((ppm / targetPpm) * 100))
  return Math.round(clamp(accuracy))
}

export function scoreReading({
  aligned,
  sentencePpm,
  durationSec,
  targetPpm,
  phonemeErrors,
}: ScoreInput): ScoreResult {
  const totalWords = aligned.length
  const correctWords = aligned.filter((word) => countsAsCorrect(word.status)).length
  const longPauses = aligned.filter((word) => word.status === 'long_pause').length
  const ppm = computePpm(correctWords, durationSec)
  const accuracy = computeAccuracy(aligned)
  const phonemeErrorCount = phonemeErrors.reduce((sum, error) => sum + error.count, 0)
  const pronunciationScore = Math.round(
    clamp(accuracy - Math.min(25, phonemeErrorCount * 2)),
  )
  const pausesScore = computePausesScore(aligned, durationSec)
  const intonationScore = computeIntonationScore(aligned, sentencePpm)
  const fluencyScore = computeFluencyScore(ppm, targetPpm, accuracy)

  return {
    ppm,
    accuracy,
    pronunciationScore,
    intonationScore,
    pausesScore,
    fluencyScore,
    correctWords,
    totalWords,
    longPauses,
  }
}
