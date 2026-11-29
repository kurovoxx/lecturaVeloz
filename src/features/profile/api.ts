import { supabase } from '@/lib/supabase/client'
import type {
  Course,
  CourseWithSchool,
  Grade,
  ProfileWithCourse,
  Section,
} from '@/types/database'

export const PROFILE_SELECT =
  '*, courses!profiles_course_id_fkey(*, schools(id, name), course_goals(*))'

function fallbackName(email: string | undefined): string {
  if (!email) return 'Estudiante'
  const local = email.split('@')[0] ?? ''
  return local.replace(/[._-]+/g, ' ').trim() || 'Estudiante'
}

async function createMissingProfile(userId: string): Promise<ProfileWithCourse> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError

  const user = authData.user
  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>
  const fullName =
    typeof metadata.full_name === 'string' && metadata.full_name.trim().length > 0
      ? metadata.full_name.trim()
      : fallbackName(user?.email)

  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: userId,
      full_name: fullName,
      avatar: '🧑‍🎓',
    })
    .select(PROFILE_SELECT)
    .single()

  if (error) throw error
  return data as unknown as ProfileWithCourse
}

export async function fetchProfile(userId: string): Promise<ProfileWithCourse> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  if (!data) return createMissingProfile(userId)
  return data as unknown as ProfileWithCourse
}

export interface ProfilePatch {
  full_name?: string
  avatar?: string
  course_id?: string | null
  school_id?: string | null
}

export async function updateProfile(
  userId: string,
  patch: ProfilePatch,
): Promise<ProfileWithCourse> {
  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single()

  if (error) throw error
  return data as unknown as ProfileWithCourse
}

export async function fetchCourses(): Promise<CourseWithSchool[]> {
  const { data, error } = await supabase
    .from('courses')
    .select('*, schools(id, name)')
    .order('grade', { ascending: true })
    .order('section', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as CourseWithSchool[]
}

export async function fetchTeacherCourses(
  teacherId: string,
): Promise<CourseWithSchool[]> {
  const { data, error } = await supabase
    .from('courses')
    .select('*, schools(id, name)')
    .eq('teacher_id', teacherId)
    .order('grade', { ascending: true })
    .order('section', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as CourseWithSchool[]
}

export async function findCourse(grade: Grade, section: Section): Promise<Course | null> {
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('grade', grade)
    .eq('section', section)
    .maybeSingle()

  if (error) throw error
  return (data as Course | null) ?? null
}

export async function assignStudentCourse(
  userId: string,
  course: Course,
): Promise<ProfileWithCourse> {
  return updateProfile(userId, {
    course_id: course.id,
    school_id: course.school_id,
  })
}
