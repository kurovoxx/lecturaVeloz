import { getEnv } from '../env'
import { createGroqProvider } from './groq'
import type { SpeechProvider } from './provider'

export function createSpeechProvider(): SpeechProvider {
  const env = getEnv()

  switch (env.SPEECH_PROVIDER) {
    case 'groq':
      return createGroqProvider({
        apiKey: env.GROQ_API_KEY,
        model: env.GROQ_STT_MODEL,
        timeoutMs: env.GROQ_STT_TIMEOUT_MS,
      })
  }

  throw new Error(`Proveedor de voz no soportado: ${env.SPEECH_PROVIDER}`)
}
