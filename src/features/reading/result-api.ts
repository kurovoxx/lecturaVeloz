import { supabase } from '@/lib/supabase/client'
import type {
  AnalysisMetrics,
  AnalysisPhonemeError,
  AnalysisResult,
  AnalysisSentencePpm,
  AnalysisWord,
} from './analysis-types'
import { buildSentenceIndexByPosition, countCorrectWords } from './result-utils'

export interface ReadingResultPayload {
  result: AnalysisResult
  text: {
    id: string
    title: string
    body: string
    grade: number
    level: number
    focus_tag: string | null
  }
  createdAt: string
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export interface RecentReading {
  id: string
  textId: string
  textTitle: string
  grade: number
  level: number
  status: 'pending' | 'processing' | 'done' | 'failed'
  ppm: number | null
  accuracy: number | null
  fluencyScore: number | null
  durationSec: number | null
  createdAt: string
  errorMessage: string | null
}

async function fetchTargetPpm(studentId: string): Promise<number> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('course_id')
    .eq('id', studentId)
    .maybeSingle()

  if (profileError || !profile?.course_id) return 0

  const { data: goal, error: goalError } = await supabase
    .from('course_goals')
    .select('target_ppm')
    .eq('course_id', profile.course_id)
    .maybeSingle()

  if (goalError || !goal) return 0
  return goal.target_ppm
}

export async function fetchReadingResult(
  readingId: string,
): Promise<ReadingResultPayload> {
  if (!UUID_PATTERN.test(readingId)) {
    throw new Error('No encontramos esta lectura.')
  }

  const { data: reading, error: readingError } = await supabase
    .from('readings')
    .select(
      'id, student_id, text_id, duration_sec, status, ppm, accuracy, pronunciation_score, intonation_score, pauses_score, fluency_score, error_message, created_at',
    )
    .eq('id', readingId)
    .maybeSingle()

  if (readingError) throw readingError
  if (!reading) throw new Error('No encontramos esta lectura.')

  if (reading.status === 'pending' || reading.status === 'processing') {
    throw new Error('Tu lectura todavía se está analizando. Vuelve en un momento.')
  }
  if (reading.status === 'failed') {
    throw new Error(
      reading.error_message ??
        'No pudimos analizar esta lectura. Inténtalo de nuevo desde el texto.',
    )
  }

  const [textResult, wordsResult, sentencesResult, errorsResult, targetPpm] =
    await Promise.all([
      supabase
        .from('texts')
        .select('id, title, body, grade, level, focus_tag')
        .eq('id', reading.text_id)
        .maybeSingle(),
      supabase
        .from('reading_words')
        .select('position, expected, heard, status, start_ms, end_ms, phoneme_tag')
        .eq('reading_id', readingId)
        .order('position', { ascending: true }),
      supabase
        .from('reading_sentences')
        .select('position, ppm')
        .eq('reading_id', readingId)
        .order('position', { ascending: true }),
      supabase
        .from('phoneme_errors')
        .select('phoneme_tag, count')
        .eq('reading_id', readingId),
      fetchTargetPpm(reading.student_id),
    ])

  if (
    textResult.error ||
    wordsResult.error ||
    sentencesResult.error ||
    errorsResult.error
  ) {
    throw new Error('No pudimos cargar el desglose de tu lectura.')
  }

  const text = textResult.data
  if (!text) throw new Error('No encontramos el texto de esta lectura.')

  const sentenceIndexes = buildSentenceIndexByPosition(text.body)
  const words: AnalysisWord[] = (wordsResult.data ?? []).map((word) => ({
    position: word.position,
    expected: word.expected,
    heard: word.heard,
    status: word.status,
    startMs: word.start_ms,
    endMs: word.end_ms,
    phonemeTag: word.phoneme_tag,
    sentenceIndex: sentenceIndexes[word.position] ?? 0,
  }))

  const sentences: AnalysisSentencePpm[] = (sentencesResult.data ?? []).map(
    (sentence) => ({
      position: sentence.position,
      ppm: Number(sentence.ppm),
    }),
  )

  const phonemeErrors: AnalysisPhonemeError[] = (errorsResult.data ?? []).map(
    (error) => ({
      phonemeTag: error.phoneme_tag,
      count: Number(error.count),
    }),
  )

  const metrics: AnalysisMetrics = {
    ppm: Number(reading.ppm ?? 0),
    accuracy: Number(reading.accuracy ?? 0),
    pronunciationScore: reading.pronunciation_score ?? 0,
    intonationScore: reading.intonation_score ?? 0,
    pausesScore: reading.pauses_score ?? 0,
    fluencyScore: reading.fluency_score ?? 0,
  }

  return {
    result: {
      readingId: reading.id,
      status: 'done',
      metrics,
      words,
      sentences,
      phonemeErrors,
      durationSec: Number(reading.duration_sec ?? 0),
      correctWords: countCorrectWords(words),
      totalWords: words.length,
      longPauses: words.filter((word) => word.status === 'long_pause').length,
      targetPpm,
    },
    text,
    createdAt: reading.created_at,
  }
}

export async function fetchRecentReadings(
  studentId: string,
  limit = 20,
): Promise<RecentReading[]> {
  const { data: readings, error: readingsError } = await supabase
    .from('readings')
    .select(
      'id, text_id, duration_sec, status, ppm, accuracy, fluency_score, error_message, created_at',
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (readingsError) throw readingsError
  if (!readings || readings.length === 0) return []

  const textIds = [...new Set(readings.map((reading) => reading.text_id))]
  const { data: texts, error: textsError } = await supabase
    .from('texts')
    .select('id, title, grade, level')
    .in('id', textIds)

  if (textsError) throw textsError

  const textById = new Map((texts ?? []).map((text) => [text.id, text]))

  return readings.map((reading) => {
    const text = textById.get(reading.text_id)
    return {
      id: reading.id,
      textId: reading.text_id,
      textTitle: text?.title ?? 'Texto',
      grade: text?.grade ?? 0,
      level: text?.level ?? 0,
      status: reading.status,
      ppm: reading.ppm,
      accuracy: reading.accuracy,
      fluencyScore: reading.fluency_score,
      durationSec: reading.duration_sec,
      createdAt: reading.created_at,
      errorMessage: reading.error_message,
    }
  })
}
