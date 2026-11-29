import { supabase } from '@/lib/supabase/client'
import type { Grade, ReadingText } from '@/types/database'

export async function fetchTextsForGrade(grade: Grade): Promise<ReadingText[]> {
  const { data, error } = await supabase
    .from('texts')
    .select('*')
    .eq('grade', grade)
    .eq('archived', false)
    .order('level', { ascending: true })
    .order('title', { ascending: true })

  if (error) throw error
  return (data ?? []) as ReadingText[]
}

export async function fetchTextById(id: string): Promise<ReadingText | null> {
  const { data, error } = await supabase
    .from('texts')
    .select('*')
    .eq('id', id)
    .eq('archived', false)
    .maybeSingle()

  if (error) throw error
  return (data as ReadingText | null) ?? null
}
