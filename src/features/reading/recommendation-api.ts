import { supabase } from '@/lib/supabase/client'
import type { PhonemeRecommendation } from '@/types/database'

export const RECOMMENDATION_WINDOW = 5
export const RECOMMENDATION_THRESHOLD = 3

export async function fetchPhonemeRecommendations(
  window = RECOMMENDATION_WINDOW,
  threshold = RECOMMENDATION_THRESHOLD,
): Promise<PhonemeRecommendation[]> {
  const { data, error } = await supabase.rpc('get_phoneme_recommendations', {
    p_window: window,
    p_threshold: threshold,
  })

  if (error) throw error

  return (data ?? []).map((row) => ({
    phoneme_tag: row.phoneme_tag,
    error_count: Number(row.error_count),
    readings_with_errors: Number(row.readings_with_errors),
    window_size: Number(row.window_size),
    text_id: row.text_id,
    text_title: row.text_title,
    text_grade: row.text_grade == null ? null : Number(row.text_grade),
    text_level: row.text_level == null ? null : Number(row.text_level),
    text_focus_tag: row.text_focus_tag,
  }))
}
