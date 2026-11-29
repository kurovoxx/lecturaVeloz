import {
  SpeechProviderError,
  type SpeechProvider,
  type TranscriptionResult,
} from './provider'

interface GroqProviderOptions {
  apiKey: string
  model: string
  timeoutMs: number
}

interface GroqVerboseResponse {
  text?: string
  language?: string
  duration?: number
  words?: Array<{ word?: string; start?: number; end?: number }>
}

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a'
  if (mimeType.includes('aac')) return 'aac'
  if (mimeType.includes('ogg')) return 'ogg'
  if (mimeType.includes('wav')) return 'wav'
  if (mimeType.includes('mpeg')) return 'mp3'
  return 'webm'
}

export function parseGroqVerboseResponse(payload: unknown): TranscriptionResult {
  const response = (payload ?? {}) as GroqVerboseResponse
  const text = typeof response.text === 'string' ? response.text.trim() : ''
  const words = (response.words ?? [])
    .map((word) => ({
      word: typeof word.word === 'string' ? word.word.trim() : '',
      start: Number(word.start),
      end: Number(word.end),
    }))
    .filter(
      (word) =>
        word.word.length > 0 &&
        Number.isFinite(word.start) &&
        Number.isFinite(word.end) &&
        word.end >= word.start,
    )

  if (!text || words.length === 0) {
    throw new SpeechProviderError(
      'La transcripción no devolvió palabras con tiempos.',
      502,
      'empty_transcription',
    )
  }

  return {
    text,
    words,
    language: response.language,
    durationSec:
      typeof response.duration === 'number' && Number.isFinite(response.duration)
        ? response.duration
        : undefined,
  }
}

function buildFormData(
  audio: ArrayBuffer,
  mimeType: string,
  model: string,
  language: string,
): FormData {
  const form = new FormData()
  const blob = new Blob([audio], { type: mimeType || 'audio/webm' })
  form.append('file', blob, `audio.${extensionForMimeType(mimeType)}`)
  form.append('model', model)
  form.append('language', language)
  form.append('response_format', 'verbose_json')
  form.append('temperature', '0')
  form.append('timestamp_granularities[]', 'word')
  return form
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: { message?: string } }
    return payload.error?.message ?? `HTTP ${response.status}`
  } catch {
    return `HTTP ${response.status}`
  }
}

export function createGroqProvider({
  apiKey,
  model,
  timeoutMs,
}: GroqProviderOptions): SpeechProvider {
  return {
    name: 'groq',
    async transcribe({ audio, mimeType, language }) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch(GROQ_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}` },
            body: buildFormData(audio, mimeType, model, language),
            signal: AbortSignal.timeout(timeoutMs),
          })

          if (response.ok) {
            const payload = await response.json()
            return parseGroqVerboseResponse(payload)
          }

          const detail = await readErrorDetail(response)
          if ((response.status === 429 || response.status >= 500) && attempt < 2) {
            await delay(600 * 2 ** attempt)
            continue
          }

          throw new SpeechProviderError(
            `Groq no pudo transcribir el audio: ${detail}`,
            response.status,
            'provider_error',
          )
        } catch (error) {
          if (error instanceof SpeechProviderError) throw error
          if (attempt < 2) {
            await delay(600 * 2 ** attempt)
            continue
          }
        }
      }

      throw new SpeechProviderError(
        'No pudimos conectar con el servicio de transcripción.',
        502,
        'network_error',
      )
    },
  }
}
