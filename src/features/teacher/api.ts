import { supabase } from '@/lib/supabase/client'
import type {
  CourseGoal,
  Database,
  Grade,
  ReadingText,
  TeacherCourseReport,
  TextLevel,
} from '@/types/database'

export async function fetchTeacherReport(
  courseId: string,
  from?: string,
  to?: string,
): Promise<TeacherCourseReport> {
  const { data, error } = await supabase.rpc('get_teacher_course_report', {
    p_course_id: courseId,
    p_from: from ?? null,
    p_to: to ?? null,
  })

  if (error) throw error
  if (!data) throw new Error('No pudimos cargar el reporte del curso.')
  return data
}

export async function saveCourseGoal(
  courseId: string,
  targetPpm: number,
): Promise<CourseGoal> {
  const { data, error } = await supabase
    .from('course_goals')
    .update({ target_ppm: targetPpm })
    .eq('course_id', courseId)
    .select('*')
    .maybeSingle()

  if (error) throw error
  if (data) return data

  const { data: inserted, error: insertError } = await supabase
    .from('course_goals')
    .insert({ course_id: courseId, target_ppm: targetPpm })
    .select('*')
    .single()

  if (insertError) throw insertError
  return inserted
}

export async function fetchTeacherTexts(courseId: string): Promise<ReadingText[]> {
  const { data, error } = await supabase
    .from('texts')
    .select('*')
    .eq('course_id', courseId)
    .order('archived', { ascending: true })
    .order('updated_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as ReadingText[]
}

export interface TeacherTextInput {
  title: string
  body: string
  grade: Grade
  level: TextLevel
  focus_tag: string | null
  course_id: string
  created_by: string
}

export async function createTeacherText(input: TeacherTextInput): Promise<ReadingText> {
  const { data, error } = await supabase.from('texts').insert(input).select('*').single()

  if (error) throw error
  return data as ReadingText
}

export async function updateTeacherText(
  id: string,
  patch: Database['public']['Tables']['texts']['Update'],
): Promise<ReadingText> {
  const { data, error } = await supabase
    .from('texts')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return data as ReadingText
}

export async function deleteTeacherText(id: string): Promise<void> {
  const { error } = await supabase.from('texts').delete().eq('id', id)
  if (!error) return

  if (error.code === '23503') {
    throw new Error(
      'Este texto ya tiene lecturas de estudiantes y no se puede eliminar. Archívalo para ocultarlo de la biblioteca.',
    )
  }

  throw error
}

export interface ReportDownload {
  blob: Blob
  filename: string
}

export async function downloadMonthlyReport(
  courseId: string,
  month: string,
): Promise<ReportDownload> {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) throw new Error('Inicia sesión para descargar el informe.')

  const response = await fetch('/api/report-pdf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ courseId, month }),
  })

  if (!response.ok) {
    let message = 'No pudimos generar el informe. Inténtalo de nuevo.'
    try {
      const body = (await response.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      // Sin cuerpo JSON; se usa el mensaje genérico.
    }
    throw new Error(message)
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = /filename="?([^"]+)"?/i.exec(disposition)

  return {
    blob,
    filename: match?.[1] ?? `informe-${month}.pdf`,
  }
}
