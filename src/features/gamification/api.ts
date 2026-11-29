import { supabase } from '@/lib/supabase/client'
import type { GamificationSummary } from '@/types/database'

export async function fetchGamification(): Promise<GamificationSummary> {
  const { data, error } = await supabase.rpc('get_student_gamification')

  if (error) throw error
  if (!data) throw new Error('No pudimos cargar tus logros.')

  return data
}
