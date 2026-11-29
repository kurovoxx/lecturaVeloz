import type { AnalysisPhonemeError } from '../../src/features/reading/analysis-types'
import type { AlignedWord } from './align'
import { normalizeWord } from './text'

export const PHONEME_TAGS = ['rr', 'R', 'CH', 'S'] as const

export type PhonemeTag = (typeof PHONEME_TAGS)[number]

export function detectPhonemeTags(word: string): PhonemeTag[] {
  const normalized = normalizeWord(word)
  if (!normalized) return []

  const tags: PhonemeTag[] = []
  if (normalized.includes('rr')) tags.push('rr')
  if (normalized.startsWith('r')) tags.push('R')
  if (normalized.includes('ch')) tags.push('CH')
  if (normalized.includes('s')) tags.push('S')
  return tags
}

export function choosePhonemeTag(
  word: string,
  focusTag: string | null | undefined,
): PhonemeTag | null {
  const tags = detectPhonemeTags(word)
  if (tags.length === 0) return null
  if (focusTag && tags.includes(focusTag as PhonemeTag)) {
    return focusTag as PhonemeTag
  }
  return tags[0] ?? null
}

export function annotatePhonemes(
  aligned: AlignedWord[],
  focusTag: string | null | undefined,
): AlignedWord[] {
  for (const word of aligned) {
    word.phonemeTag = choosePhonemeTag(word.expected, focusTag)
  }
  return aligned
}

export function aggregatePhonemeErrors(aligned: AlignedWord[]): AnalysisPhonemeError[] {
  const counts = new Map<string, number>()

  for (const word of aligned) {
    if (word.status !== 'omitted' && word.status !== 'substituted') continue
    if (!word.phonemeTag) continue
    counts.set(word.phonemeTag, (counts.get(word.phonemeTag) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([phonemeTag, count]) => ({ phonemeTag, count }))
    .sort((a, b) => b.count - a.count)
}
