import type {
  AnalysisSentencePpm,
  AnalysisWord,
  AnalysisWordStatus,
} from '../../src/features/reading/analysis-types'
import { normalizeWord, tokenizeReading, type ReadingToken } from './text'

export const LONG_PAUSE_MS = 1200

export interface ExpectedWord {
  raw: string
  normalized: string
  position: number
  sentenceIndex: number
}

export interface SpokenWord {
  raw: string
  normalized: string
  startMs: number
  endMs: number
}

export interface AlignedWord extends AnalysisWord {
  sentenceIndex: number
}

export interface ProviderWord {
  word: string
  start: number
  end: number
}

type Operation =
  | { type: 'match' | 'sub'; expected: ExpectedWord; spoken: SpokenWord }
  | { type: 'del'; expected: ExpectedWord }
  | { type: 'ins'; spoken: SpokenWord }

export function buildExpectedWords(body: string): ExpectedWord[] {
  let sentenceIndex = 0
  return tokenizeReading(body).map((token: ReadingToken, position) => {
    const expected: ExpectedWord = {
      raw: token.word,
      normalized: token.normalized,
      position,
      sentenceIndex,
    }
    if (/[.!?]/.test(token.trailing)) sentenceIndex += 1
    return expected
  })
}

export function toSpokenWords(words: ProviderWord[]): SpokenWord[] {
  return words
    .map((word) => ({
      raw: word.word,
      normalized: normalizeWord(word.word),
      startMs: Math.max(0, Math.round(Number(word.start) * 1000)),
      endMs: Math.max(0, Math.round(Number(word.end) * 1000)),
    }))
    .filter((word) => word.normalized.length > 0)
}

function buildOperations(expected: ExpectedWord[], spoken: SpokenWord[]): Operation[] {
  const rows = expected.length
  const columns = spoken.length
  const cost = Array.from({ length: rows + 1 }, () =>
    new Array<number>(columns + 1).fill(0),
  )

  for (let row = 0; row <= rows; row += 1) cost[row]![0] = row
  for (let column = 0; column <= columns; column += 1) cost[0]![column] = column

  for (let row = 1; row <= rows; row += 1) {
    for (let column = 1; column <= columns; column += 1) {
      const same = expected[row - 1]!.normalized === spoken[column - 1]!.normalized
      const diagonal = cost[row - 1]![column - 1]! + (same ? 0 : 1)
      const deletion = cost[row - 1]![column]! + 1
      const insertion = cost[row]![column - 1]! + 1
      cost[row]![column] = Math.min(diagonal, deletion, insertion)
    }
  }

  let row = rows
  let column = columns
  const operations: Operation[] = []

  while (row > 0 || column > 0) {
    if (row > 0 && column > 0) {
      const same = expected[row - 1]!.normalized === spoken[column - 1]!.normalized
      const diagonal = cost[row - 1]![column - 1]! + (same ? 0 : 1)
      if (cost[row]![column] === diagonal) {
        operations.push({
          type: same ? 'match' : 'sub',
          expected: expected[row - 1]!,
          spoken: spoken[column - 1]!,
        })
        row -= 1
        column -= 1
        continue
      }
    }

    if (row > 0 && cost[row]![column] === cost[row - 1]![column]! + 1) {
      operations.push({ type: 'del', expected: expected[row - 1]! })
      row -= 1
      continue
    }

    operations.push({ type: 'ins', spoken: spoken[column - 1]! })
    column -= 1
  }

  return operations.reverse()
}

export function alignWords(
  expected: ExpectedWord[],
  spoken: SpokenWord[],
): AlignedWord[] {
  const operations = buildOperations(expected, spoken)
  const aligned: AlignedWord[] = []
  let lastSpokenEnd = 0
  let pendingRepeat = false

  for (const operation of operations) {
    if (operation.type === 'match' || operation.type === 'sub') {
      const gap = operation.spoken.startMs - lastSpokenEnd
      let status: AnalysisWordStatus = operation.type === 'match' ? 'ok' : 'substituted'
      if (status === 'ok' && pendingRepeat) status = 'repeated'
      if (status === 'ok' && gap > LONG_PAUSE_MS) status = 'long_pause'
      pendingRepeat = false

      aligned.push({
        position: operation.expected.position,
        expected: operation.expected.raw,
        heard: operation.spoken.raw,
        status,
        startMs: operation.spoken.startMs,
        endMs: operation.spoken.endMs,
        phonemeTag: null,
        sentenceIndex: operation.expected.sentenceIndex,
      })
      lastSpokenEnd = Math.max(lastSpokenEnd, operation.spoken.endMs)
      continue
    }

    if (operation.type === 'del') {
      pendingRepeat = false
      aligned.push({
        position: operation.expected.position,
        expected: operation.expected.raw,
        heard: null,
        status: 'omitted',
        startMs: null,
        endMs: null,
        phonemeTag: null,
        sentenceIndex: operation.expected.sentenceIndex,
      })
      continue
    }

    const previous = aligned[aligned.length - 1]
    const next = expected[aligned.length]
    const normalized = normalizeWord(operation.spoken.raw)
    if (previous && normalized === normalizeWord(previous.expected)) {
      if (previous.status === 'ok' || previous.status === 'long_pause') {
        previous.status = 'repeated'
      }
    } else if (next && normalized === next.normalized) {
      pendingRepeat = true
    } else if (previous && previous.status === 'ok') {
      previous.status = 'hesitation'
    }
    lastSpokenEnd = Math.max(lastSpokenEnd, operation.spoken.endMs)
  }

  return aligned
}

export function buildSentencePpm(
  aligned: AlignedWord[],
  expected: ExpectedWord[],
): AnalysisSentencePpm[] {
  if (expected.length === 0) return []
  const sentenceCount = Math.max(...expected.map((word) => word.sentenceIndex)) + 1
  const sentences: AnalysisSentencePpm[] = []

  for (let position = 0; position < sentenceCount; position += 1) {
    const words = aligned.filter((word) => word.sentenceIndex === position)
    const correct = words.filter(
      (word) => word.status !== 'omitted' && word.status !== 'substituted',
    ).length
    const timed = words.filter((word) => word.startMs !== null && word.endMs !== null)
    const first = timed[0]
    const last = timed[timed.length - 1]
    const durationSec =
      first && last ? Math.max(0, ((last.endMs ?? 0) - (first.startMs ?? 0)) / 1000) : 0
    const ppm = durationSec > 0 ? (correct / durationSec) * 60 : 0
    sentences.push({ position, ppm: Math.round(ppm * 100) / 100 })
  }

  return sentences
}
