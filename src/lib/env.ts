const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Copia .env.example a .env.local y completa los valores.',
  )
}

export const env = {
  supabaseUrl: url,
  supabaseAnonKey: anonKey,
  appUrl: import.meta.env.VITE_APP_URL ?? window.location.origin,
  audioBucket: import.meta.env.VITE_SUPABASE_AUDIO_BUCKET ?? 'readings',
}
