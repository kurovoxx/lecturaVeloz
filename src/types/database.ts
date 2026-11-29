export type UserRole = 'student' | 'teacher' | 'admin'
export type Grade = 1 | 2 | 3 | 4 | 5 | 6
export type Section = 'A' | 'B' | 'C'

export type School = {
  id: string
  name: string
  created_at: string
}

export type Course = {
  id: string
  school_id: string
  grade: Grade
  section: Section
  teacher_id: string | null
  join_code: string
  created_at: string
}

export type CourseGoal = {
  course_id: string
  target_ppm: number
  updated_at: string
}

export type Profile = {
  id: string
  role: UserRole
  full_name: string
  avatar: string
  school_id: string | null
  course_id: string | null
  created_at: string
  updated_at: string
}

export type TextLevel = 1 | 2 | 3
export type ReadingStatus = 'pending' | 'processing' | 'done' | 'failed'
export type WordStatus =
  'ok' | 'omitted' | 'substituted' | 'repeated' | 'long_pause' | 'hesitation'
export type GoalKind = 'daily' | 'weekly'

export type ReadingText = {
  id: string
  title: string
  body: string
  grade: Grade
  level: TextLevel
  focus_tag: string | null
  created_by: string | null
  course_id: string | null
  archived: boolean
  created_at: string
  updated_at: string
}

export type Reading = {
  id: string
  student_id: string
  text_id: string
  audio_path: string | null
  duration_sec: number | null
  status: ReadingStatus
  ppm: number | null
  accuracy: number | null
  pronunciation_score: number | null
  intonation_score: number | null
  pauses_score: number | null
  fluency_score: number | null
  error_message: string | null
  created_at: string
  updated_at: string
}

export type ReadingWord = {
  id: string
  reading_id: string
  position: number
  expected: string
  heard: string | null
  status: WordStatus
  start_ms: number | null
  end_ms: number | null
  phoneme_tag: string | null
}

export type ReadingSentence = {
  reading_id: string
  position: number
  ppm: number
}

export type PhonemeError = {
  id: string
  student_id: string
  reading_id: string
  phoneme_tag: string
  count: number
  created_at: string
}

export type Badge = {
  id: string
  code: string
  name: string
  description: string
  icon: string | null
  created_at: string
}

export type UserBadge = {
  user_id: string
  badge_id: string
  earned_at: string
}

export type Goal = {
  id: string
  student_id: string
  kind: GoalKind
  target: number
  progress: number
  period_start: string
  created_at: string
}

export type PhonemeRecommendation = {
  phoneme_tag: string
  error_count: number
  readings_with_errors: number
  window_size: number
  text_id: string | null
  text_title: string | null
  text_grade: number | null
  text_level: number | null
  text_focus_tag: string | null
}

export type GamificationGoal = {
  kind: GoalKind
  target: number
  progress: number
  period_start: string
}

export type GamificationBadge = {
  id: string
  code: string
  name: string
  description: string
  icon: string | null
  earned_at: string | null
}

export type GamificationPersonalBest = {
  ppm: number
  reading_id: string
  text_id: string
  text_title: string
  created_at: string
}

export type GamificationSummary = {
  goals: GamificationGoal[]
  badges: GamificationBadge[]
  streak: number
  readings_count: number
  personal_best: GamificationPersonalBest | null
  class_average_ppm: number | null
  class_students_count: number
}

export type TeacherReportCourse = {
  id: string
  grade: Grade
  section: Section
  school_name: string
  join_code: string
  target_ppm: number
}

export type TeacherReportSummary = {
  average_ppm: number
  readings_count: number
  students_count: number
  active_students: number
  students_meeting_goal: number
}

export type TeacherWeeklyPoint = {
  week_start: string
  average_ppm: number | null
  readings_count: number
}

export type TeacherStudentPhonemeError = {
  phoneme_tag: string
  readings_with_errors: number
  error_count: number
}

export type TeacherStudentReport = {
  id: string
  full_name: string
  avatar: string
  readings_count: number
  average_ppm: number | null
  best_ppm: number | null
  last_reading_at: string | null
  meets_goal: boolean
  phoneme_errors: TeacherStudentPhonemeError[]
}

export type TeacherCourseReport = {
  course: TeacherReportCourse
  summary: TeacherReportSummary
  weekly: TeacherWeeklyPoint[]
  students: TeacherStudentReport[]
  from: string
  to: string
}

export interface CourseWithSchool extends Course {
  schools: Pick<School, 'id' | 'name'> | null
}

export interface ProfileWithCourse extends Profile {
  courses:
    | (Course & {
        schools: Pick<School, 'id' | 'name'> | null
        course_goals: CourseGoal | null
      })
    | null
}

export interface Database {
  public: {
    Tables: {
      schools: {
        Row: School
        Insert: Omit<School, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<Omit<School, 'id'>>
        Relationships: []
      }
      courses: {
        Row: Course
        Insert: Omit<Course, 'id' | 'created_at' | 'join_code'> & {
          id?: string
          created_at?: string
          join_code?: string
        }
        Update: Partial<Omit<Course, 'id'>>
        Relationships: []
      }
      course_goals: {
        Row: CourseGoal
        Insert: Omit<CourseGoal, 'updated_at'> & { updated_at?: string }
        Update: Partial<Omit<CourseGoal, 'course_id'>>
        Relationships: []
      }
      profiles: {
        Row: Profile
        Insert: {
          id: string
          role?: UserRole
          full_name: string
          avatar?: string
          school_id?: string | null
          course_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<Profile, 'id'>>
        Relationships: []
      }
      texts: {
        Row: ReadingText
        Insert: {
          id?: string
          title: string
          body: string
          grade: Grade
          level?: TextLevel
          focus_tag?: string | null
          created_by?: string | null
          course_id?: string | null
          archived?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<ReadingText, 'id'>>
        Relationships: []
      }
      readings: {
        Row: Reading
        Insert: {
          id?: string
          student_id: string
          text_id: string
          audio_path?: string | null
          duration_sec?: number | null
          status?: ReadingStatus
          ppm?: number | null
          accuracy?: number | null
          pronunciation_score?: number | null
          intonation_score?: number | null
          pauses_score?: number | null
          fluency_score?: number | null
          error_message?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<Reading, 'id'>>
        Relationships: []
      }
      reading_words: {
        Row: ReadingWord
        Insert: {
          id?: string
          reading_id: string
          position: number
          expected: string
          heard?: string | null
          status: WordStatus
          start_ms?: number | null
          end_ms?: number | null
          phoneme_tag?: string | null
        }
        Update: Partial<Omit<ReadingWord, 'id'>>
        Relationships: []
      }
      reading_sentences: {
        Row: ReadingSentence
        Insert: ReadingSentence
        Update: Partial<Omit<ReadingSentence, 'reading_id' | 'position'>>
        Relationships: []
      }
      phoneme_errors: {
        Row: PhonemeError
        Insert: {
          id?: string
          student_id: string
          reading_id: string
          phoneme_tag: string
          count?: number
          created_at?: string
        }
        Update: Partial<Omit<PhonemeError, 'id'>>
        Relationships: []
      }
      badges: {
        Row: Badge
        Insert: {
          id?: string
          code: string
          name: string
          description: string
          icon?: string | null
          created_at?: string
        }
        Update: Partial<Omit<Badge, 'id'>>
        Relationships: []
      }
      user_badges: {
        Row: UserBadge
        Insert: {
          user_id: string
          badge_id: string
          earned_at?: string
        }
        Update: Partial<Omit<UserBadge, 'user_id' | 'badge_id'>>
        Relationships: []
      }
      goals: {
        Row: Goal
        Insert: {
          id?: string
          student_id: string
          kind: GoalKind
          target: number
          progress?: number
          period_start: string
          created_at?: string
        }
        Update: Partial<Omit<Goal, 'id'>>
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      get_phoneme_recommendations: {
        Args: {
          p_window?: number
          p_threshold?: number
        }
        Returns: PhonemeRecommendation[]
      }
      get_student_gamification: {
        Args: Record<string, never>
        Returns: GamificationSummary
      }
      get_teacher_course_report: {
        Args: {
          p_course_id: string
          p_from?: string | null
          p_to?: string | null
        }
        Returns: TeacherCourseReport
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
