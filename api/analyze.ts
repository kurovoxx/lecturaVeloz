import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type {
  AnalysisMetrics,
  AnalysisResult,
  AnalysisWord,
} from '../src/features/reading/analysis-types'
import type { Database } from '../src/types/database'
import {
  alignWords,
  buildExpectedWords,
  buildSentencePpm,
  toSpokenWords,
} from '../server/lib/align'
import { getEnv } from '../server/lib/env'
import { ApiError } from '../server/lib/errors'
import { aggregatePhonemeErrors, annotatePhonemes } from '../server/lib/phonemes'
import { checkRateLimit } from '../server/lib/rate-limit'
import { countsAsCorrect, scoreReading } from '../server/lib/scoring'
import { createSpeechProvider } from '../server/lib/speech'
import { SpeechProviderError } from '../server/lib/speech/provider'
import { getAdminClient, getPublicClient } from '../server/lib/supabase'

const MAX_EXPECTED_WORDS = 1000
const MAX_SPOKEN_WORDS = 2000
const PROCESSING_TIMEOUT_MS = 10 * 60_000

const bodySchema = z.object({
  readingId: z.string().uuid(),
  audioPath: z.string().min(1).max(512),
})

type AdminClient = SupabaseClient<Database>

export interface AnalyzeHttpInput {
  method: string
  authorization?: string | string[]
  body: unknown
}

export interface AnalyzeHttpResult {
  status: number
  body: unknown
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') return body
  try {
    return JSON.parse(body)
  } catch {
    throw new ApiError(400, 'invalid_json', 'El cuerpo debe ser JSON válido.')
  }
}

function extractBearer(value: string | string[] | undefined): string | null {
  const header = Array.isArray(value) ? value[0] : value
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

function mimeTypeFromPath(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    webm: 'audio/webm',
    m4a: 'audio/mp4',
    mp4: 'audio/mp4',
    aac: 'audio/aac',
    ogg: 'audio/ogg',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
  }
  return map[extension] ?? 'audio/webm'
}

async function getTargetPpm(admin: AdminClient, studentId: string): Promise<number> {
  const { data: profile } = await admin
    .from('profiles')
    .select('course_id')
    .eq('id', studentId)
    .maybeSingle()

  if (!profile?.course_id) return 0

  const { data: goal } = await admin
    .from('course_goals')
    .select('target_ppm')
    .eq('course_id', profile.course_id)
    .maybeSingle()

  return goal?.target_ppm ?? 0
}

async function loadExistingResult(
  admin: AdminClient,
  readingId: string,
): Promise<AnalysisResult> {
  const { data: reading, error: readingError } = await admin
    .from('readings')
    .select(
      'id, student_id, text_id, duration_sec, ppm, accuracy, pronunciation_score, intonation_score, pauses_score, fluency_score',
    )
    .eq('id', readingId)
    .maybeSingle()

  if (readingError || !reading) {
    throw new ApiError(404, 'reading_not_found', 'No encontramos tu lectura.')
  }

  const [textResult, wordsResult, sentencesResult, errorsResult] = await Promise.all([
    admin.from('texts').select('body').eq('id', reading.text_id).maybeSingle(),
    admin
      .from('reading_words')
      .select('position, expected, heard, status, start_ms, end_ms, phoneme_tag')
      .eq('reading_id', readingId)
      .order('position', { ascending: true }),
    admin
      .from('reading_sentences')
      .select('position, ppm')
      .eq('reading_id', readingId)
      .order('position', { ascending: true }),
    admin.from('phoneme_errors').select('phoneme_tag, count').eq('reading_id', readingId),
  ])

  if (
    textResult.error ||
    wordsResult.error ||
    sentencesResult.error ||
    errorsResult.error
  ) {
    throw new ApiError(500, 'result_lookup_failed', 'No pudimos cargar tu resultado.')
  }

  const text = textResult.data
  const words = wordsResult.data
  const sentences = sentencesResult.data
  const errors = errorsResult.data

  const expected = text ? buildExpectedWords(text.body) : []
  const sentenceByPosition = new Map(
    expected.map((word) => [word.position, word.sentenceIndex]),
  )
  const mappedWords: AnalysisWord[] = (words ?? []).map((word) => ({
    position: word.position,
    expected: word.expected,
    heard: word.heard,
    status: word.status,
    startMs: word.start_ms,
    endMs: word.end_ms,
    phonemeTag: word.phoneme_tag,
    sentenceIndex: sentenceByPosition.get(word.position) ?? 0,
  }))

  const metrics: AnalysisMetrics = {
    ppm: Number(reading.ppm ?? 0),
    accuracy: Number(reading.accuracy ?? 0),
    pronunciationScore: reading.pronunciation_score ?? 0,
    intonationScore: reading.intonation_score ?? 0,
    pausesScore: reading.pauses_score ?? 0,
    fluencyScore: reading.fluency_score ?? 0,
  }

  return {
    readingId,
    status: 'done',
    metrics,
    words: mappedWords,
    sentences: (sentences ?? []).map((sentence) => ({
      position: sentence.position,
      ppm: Number(sentence.ppm),
    })),
    phonemeErrors: (errors ?? []).map((error) => ({
      phonemeTag: error.phoneme_tag,
      count: Number(error.count),
    })),
    durationSec: Number(reading.duration_sec ?? 0),
    correctWords: mappedWords.filter((word) => countsAsCorrect(word.status)).length,
    totalWords: mappedWords.length,
    longPauses: mappedWords.filter((word) => word.status === 'long_pause').length,
    targetPpm: await getTargetPpm(admin, reading.student_id),
  }
}

async function runAnalysis(input: AnalyzeHttpInput): Promise<AnalyzeHttpResult> {
  if (input.method !== 'POST') {
    throw new ApiError(405, 'method_not_allowed', 'Método no permitido.')
  }

  const token = extractBearer(input.authorization)
  if (!token) {
    throw new ApiError(401, 'unauthorized', 'Inicia sesión para analizar tu lectura.')
  }

  const parsedBody = bodySchema.safeParse(parseBody(input.body))
  if (!parsedBody.success) {
    throw new ApiError(400, 'invalid_body', 'Faltan datos para analizar la lectura.')
  }

  const env = getEnv()
  const { data: userData, error: userError } = await getPublicClient().auth.getUser(token)
  if (userError || !userData.user) {
    throw new ApiError(401, 'invalid_token', 'Tu sesión expiró. Vuelve a iniciar sesión.')
  }

  const userId = userData.user.id
  if (!checkRateLimit(userId, env.ANALYZE_RATE_LIMIT_PER_HOUR)) {
    throw new ApiError(
      429,
      'rate_limited',
      'Hiciste muchos análisis seguidos. Espera un momento e inténtalo de nuevo.',
    )
  }

  const admin = getAdminClient()
  const { data: reading, error: readingError } = await admin
    .from('readings')
    .select('id, student_id, text_id, audio_path, status, duration_sec, updated_at')
    .eq('id', parsedBody.data.readingId)
    .eq('student_id', userId)
    .maybeSingle()

  if (readingError) {
    throw new ApiError(500, 'reading_lookup_failed', 'No pudimos cargar tu lectura.')
  }
  if (!reading) {
    throw new ApiError(404, 'reading_not_found', 'No encontramos tu lectura.')
  }
  if (!reading.audio_path || reading.audio_path !== parsedBody.data.audioPath) {
    throw new ApiError(400, 'audio_mismatch', 'El audio no corresponde a la lectura.')
  }
  const audioPath = reading.audio_path

  if (reading.status === 'done') {
    return { status: 200, body: await loadExistingResult(admin, reading.id) }
  }

  if (reading.status === 'processing') {
    const updatedAt = new Date(reading.updated_at).getTime()
    if (Date.now() - updatedAt < PROCESSING_TIMEOUT_MS) {
      throw new ApiError(
        409,
        'already_processing',
        'Tu lectura ya se está analizando. Espera un momento.',
      )
    }
  }

  const { error: markError } = await admin
    .from('readings')
    .update({ status: 'processing', error_message: null })
    .eq('id', reading.id)

  if (markError) {
    throw new ApiError(500, 'reading_update_failed', 'No pudimos iniciar el análisis.')
  }

  try {
    const [{ data: text, error: textError }, targetPpm] = await Promise.all([
      admin
        .from('texts')
        .select('id, body, focus_tag')
        .eq('id', reading.text_id)
        .maybeSingle(),
      getTargetPpm(admin, userId),
    ])

    if (textError || !text) {
      throw new ApiError(500, 'text_not_found', 'No encontramos el texto de tu lectura.')
    }

    const { data: audioBlob, error: downloadError } = await admin.storage
      .from(env.SUPABASE_AUDIO_BUCKET)
      .download(audioPath)

    if (downloadError || !audioBlob) {
      throw new ApiError(500, 'audio_download_failed', 'No pudimos descargar tu audio.')
    }
    if (audioBlob.size > env.MAX_AUDIO_SIZE_MB * 1024 * 1024) {
      throw new ApiError(413, 'audio_too_large', 'El audio es demasiado grande.')
    }

    const audio = await audioBlob.arrayBuffer()
    const provider = createSpeechProvider()
    const transcription = await provider.transcribe({
      audio,
      mimeType: audioBlob.type || mimeTypeFromPath(audioPath),
      language: env.GROQ_STT_LANGUAGE,
    })

    const expected = buildExpectedWords(text.body)
    if (expected.length === 0) {
      throw new ApiError(422, 'empty_text', 'El texto no tiene palabras para analizar.')
    }
    if (expected.length > MAX_EXPECTED_WORDS) {
      throw new ApiError(422, 'text_too_long', 'El texto es demasiado largo.')
    }

    const spoken = toSpokenWords(transcription.words)
    if (spoken.length > MAX_SPOKEN_WORDS) {
      throw new ApiError(
        422,
        'transcription_too_long',
        'La transcripción es demasiado larga.',
      )
    }

    const aligned = annotatePhonemes(alignWords(expected, spoken), text.focus_tag)
    const sentencePpm = buildSentencePpm(aligned, expected)
    const phonemeErrors = aggregatePhonemeErrors(aligned)
    const lastWordEnd = spoken[spoken.length - 1]?.endMs ?? 0
    const durationSec =
      transcription.durationSec ??
      (reading.duration_sec && reading.duration_sec > 0
        ? reading.duration_sec
        : lastWordEnd / 1000)
    const score = scoreReading({
      aligned,
      sentencePpm,
      durationSec,
      targetPpm,
      phonemeErrors,
    })

    const [
      { error: deleteWordsError },
      { error: deleteSentencesError },
      { error: deletePhonemesError },
    ] = await Promise.all([
      admin.from('reading_words').delete().eq('reading_id', reading.id),
      admin.from('reading_sentences').delete().eq('reading_id', reading.id),
      admin.from('phoneme_errors').delete().eq('reading_id', reading.id),
    ])

    if (deleteWordsError || deleteSentencesError || deletePhonemesError) {
      throw new ApiError(
        500,
        'previous_result_cleanup_failed',
        'No pudimos actualizar tu análisis.',
      )
    }

    const wordRows = aligned.map((word) => ({
      reading_id: reading.id,
      position: word.position,
      expected: word.expected,
      heard: word.heard,
      status: word.status,
      start_ms: word.startMs,
      end_ms: word.endMs,
      phoneme_tag: word.phonemeTag,
    }))

    if (wordRows.length > 0) {
      const { error } = await admin.from('reading_words').insert(wordRows)
      if (error) {
        throw new ApiError(500, 'words_save_failed', 'No pudimos guardar el desglose.')
      }
    }

    if (sentencePpm.length > 0) {
      const { error } = await admin.from('reading_sentences').insert(
        sentencePpm.map((sentence) => ({
          reading_id: reading.id,
          position: sentence.position,
          ppm: sentence.ppm,
        })),
      )
      if (error) {
        throw new ApiError(500, 'sentences_save_failed', 'No pudimos guardar el ritmo.')
      }
    }

    if (phonemeErrors.length > 0) {
      const { error } = await admin.from('phoneme_errors').insert(
        phonemeErrors.map((error) => ({
          student_id: userId,
          reading_id: reading.id,
          phoneme_tag: error.phonemeTag,
          count: error.count,
        })),
      )
      if (error) {
        throw new ApiError(500, 'phonemes_save_failed', 'No pudimos guardar los fonemas.')
      }
    }

    const { error: updateError } = await admin
      .from('readings')
      .update({
        status: 'done',
        ppm: score.ppm,
        accuracy: score.accuracy,
        pronunciation_score: score.pronunciationScore,
        intonation_score: score.intonationScore,
        pauses_score: score.pausesScore,
        fluency_score: score.fluencyScore,
        duration_sec: round2(durationSec),
        error_message: null,
      })
      .eq('id', reading.id)

    if (updateError) {
      throw new ApiError(500, 'reading_update_failed', 'No pudimos guardar el resultado.')
    }

    const metrics: AnalysisMetrics = {
      ppm: score.ppm,
      accuracy: score.accuracy,
      pronunciationScore: score.pronunciationScore,
      intonationScore: score.intonationScore,
      pausesScore: score.pausesScore,
      fluencyScore: score.fluencyScore,
    }

    const result: AnalysisResult = {
      readingId: reading.id,
      status: 'done',
      metrics,
      words: aligned,
      sentences: sentencePpm,
      phonemeErrors,
      durationSec: round2(durationSec),
      correctWords: score.correctWords,
      totalWords: score.totalWords,
      longPauses: score.longPauses,
      targetPpm,
    }

    return { status: 200, body: result }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error desconocido'
    await admin
      .from('readings')
      .update({ status: 'failed', error_message: message.slice(0, 500) })
      .eq('id', reading.id)

    if (error instanceof ApiError) throw error
    if (error instanceof SpeechProviderError) {
      throw new ApiError(
        502,
        'speech_failed',
        'No pudimos transcribir tu audio. Inténtalo de nuevo.',
      )
    }
    throw error
  }
}

export async function handleAnalyze(input: AnalyzeHttpInput): Promise<AnalyzeHttpResult> {
  try {
    return await runAnalysis(input)
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
      }
    }

    console.error('[api/analyze]', error)
    return {
      status: 500,
      body: {
        error: 'No pudimos analizar tu lectura. Inténtalo de nuevo.',
        code: 'internal_error',
      },
    }
  }
}

interface ApiRequest {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}

interface ApiResponse {
  status(code: number): ApiResponse
  json(body: unknown): void
}

export default async function handler(
  request: ApiRequest,
  response: ApiResponse,
): Promise<void> {
  const result = await handleAnalyze({
    method: request.method ?? 'GET',
    authorization: request.headers.authorization,
    body: request.body,
  })
  response.status(result.status).json(result.body)
}
