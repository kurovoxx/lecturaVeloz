export type AnalysisWordStatus =
  'ok' | 'omitted' | 'substituted' | 'repeated' | 'long_pause' | 'hesitation'

export interface AnalysisWord {
  position: number
  expected: string
  heard: string | null
  status: AnalysisWordStatus
  startMs: number | null
  endMs: number | null
  phonemeTag: string | null
  sentenceIndex: number
}

export interface AnalysisSentencePpm {
  position: number
  ppm: number
}

export interface AnalysisPhonemeError {
  phonemeTag: string
  count: number
}

export interface AnalysisMetrics {
  ppm: number
  accuracy: number
  pronunciationScore: number
  intonationScore: number
  pausesScore: number
  fluencyScore: number
}

export interface AnalysisResult {
  readingId: string
  status: 'done'
  metrics: AnalysisMetrics
  words: AnalysisWord[]
  sentences: AnalysisSentencePpm[]
  phonemeErrors: AnalysisPhonemeError[]
  durationSec: number
  correctWords: number
  totalWords: number
  longPauses: number
  targetPpm: number
}
