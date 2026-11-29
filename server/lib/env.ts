import { z } from 'zod'

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_AUDIO_BUCKET: z.string().min(1).default('readings'),
  SPEECH_PROVIDER: z.enum(['groq']).default('groq'),
  GROQ_API_KEY: z.string().min(1),
  GROQ_STT_MODEL: z.string().min(1).default('whisper-large-v3'),
  GROQ_STT_LANGUAGE: z.string().min(2).default('es'),
  GROQ_STT_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
  MAX_AUDIO_SIZE_MB: z.coerce.number().int().positive().default(25),
  MAX_AUDIO_DURATION_SEC: z.coerce.number().int().positive().default(180),
  ANALYZE_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(20),
})

export type ApiEnv = z.infer<typeof envSchema>

let cached: ApiEnv | null = null

export function getEnv(): ApiEnv {
  if (cached) return cached

  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const missing = parsed.error.issues
      .map((issue) => issue.path.join('.'))
      .filter(Boolean)
      .join(', ')
    throw new Error(`Variables de entorno inválidas o faltantes: ${missing}`)
  }

  cached = parsed.data
  return cached
}
