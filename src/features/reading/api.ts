import { env } from '@/lib/env'
import { supabase } from '@/lib/supabase/client'
import type { AnalysisResult } from './analysis-types'
import { buildAudioPath } from './audio-utils'

export interface SaveRecordingInput {
  userId: string
  textId: string
  blob: Blob
  mimeType: string
  durationMs: number
}

export interface SavedRecording {
  readingId: string
  audioPath: string
}

export async function saveRecording({
  userId,
  textId,
  blob,
  mimeType,
  durationMs,
}: SaveRecordingInput): Promise<SavedRecording> {
  if (blob.size === 0) {
    throw new Error('La grabación quedó vacía. Inténtalo de nuevo.')
  }

  const readingId = crypto.randomUUID()
  const contentType = mimeType || 'audio/webm'
  const audioPath = buildAudioPath(userId, readingId, contentType)

  const { error: uploadError } = await supabase.storage
    .from(env.audioBucket)
    .upload(audioPath, blob, {
      contentType,
      upsert: false,
      cacheControl: '3600',
    })

  if (uploadError) {
    throw new Error(uploadError.message)
  }

  const { data, error } = await supabase
    .from('readings')
    .insert({
      id: readingId,
      student_id: userId,
      text_id: textId,
      audio_path: audioPath,
      duration_sec: Number((durationMs / 1000).toFixed(2)),
      status: 'pending',
    })
    .select('id, audio_path')
    .single()

  if (error) {
    await supabase.storage.from(env.audioBucket).remove([audioPath])
    throw new Error(error.message)
  }

  return { readingId: data.id, audioPath: data.audio_path ?? audioPath }
}

export async function analyzeReading(
  readingId: string,
  audioPath: string,
): Promise<AnalysisResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ readingId, audioPath }),
  })

  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : 'No pudimos analizar tu lectura. Inténtalo de nuevo.'
    throw new Error(message)
  }

  return payload as AnalysisResult
}
