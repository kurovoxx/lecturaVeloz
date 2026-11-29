import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../src/types/database'
import { getEnv } from './env'

let adminClient: SupabaseClient<Database> | null = null
let publicClient: SupabaseClient<Database> | null = null

export function getAdminClient(): SupabaseClient<Database> {
  if (!adminClient) {
    const env = getEnv()
    adminClient = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return adminClient
}

export function getPublicClient(): SupabaseClient<Database> {
  if (!publicClient) {
    const env = getEnv()
    publicClient = createClient<Database>(
      env.SUPABASE_URL,
      env.SUPABASE_PUBLISHABLE_KEY,
      {
        auth: { persistSession: false, autoRefreshToken: false },
      },
    )
  }
  return publicClient
}
