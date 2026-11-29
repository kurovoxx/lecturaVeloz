import { cn } from '@/lib/utils'
import type { Course, Grade, Section } from '@/types/database'

const grades: Grade[] = [1, 2, 3, 4, 5, 6]
const sections: Section[] = ['A', 'B', 'C']

export interface CoursePickerProps {
  courses: Course[]
  grade: Grade | null
  section: Section | null
  onChange: (grade: Grade, section: Section | null) => void
  disabled?: boolean
}

export function CoursePicker({
  courses,
  grade,
  section,
  onChange,
  disabled = false,
}: CoursePickerProps) {
  const availableSections = grade
    ? sections.filter((candidate) =>
        courses.some((course) => course.grade === grade && course.section === candidate),
      )
    : []

  return (
    <div className="space-y-4">
      <fieldset disabled={disabled}>
        <legend className="mb-2 text-sm font-extrabold text-muted">Curso / grado</legend>
        <div className="grid grid-cols-3 gap-2">
          {grades.map((candidate) => {
            const isActive = candidate === grade
            const hasCourses = courses.some((course) => course.grade === candidate)
            return (
              <button
                key={candidate}
                type="button"
                onClick={() => onChange(candidate, null)}
                aria-pressed={isActive}
                disabled={!hasCourses}
                className={cn(
                  'min-h-11 rounded-xl border-2 px-2 py-2 text-sm font-extrabold transition-colors',
                  isActive
                    ? 'border-teal bg-teal text-white'
                    : 'border-line bg-white text-ink hover:border-teal/50',
                  !hasCourses && 'cursor-not-allowed opacity-40',
                )}
              >
                {candidate}° básico
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset disabled={disabled || !grade}>
        <legend className="mb-2 text-sm font-extrabold text-muted">Sección</legend>
        <div className="grid grid-cols-3 gap-2">
          {sections.map((candidate) => {
            const isActive = candidate === section
            const available = availableSections.includes(candidate)
            return (
              <button
                key={candidate}
                type="button"
                onClick={() => grade && onChange(grade, candidate)}
                aria-pressed={isActive}
                disabled={!available}
                className={cn(
                  'min-h-11 rounded-xl border-2 px-2 py-2 text-sm font-extrabold transition-colors',
                  isActive
                    ? 'border-teal bg-teal text-white'
                    : 'border-line bg-white text-ink hover:border-teal/50',
                  !available && 'cursor-not-allowed opacity-40',
                )}
              >
                {candidate}
              </button>
            )
          })}
        </div>
        {grade && availableSections.length === 0 ? (
          <p className="mt-2 text-xs font-bold text-danger">
            No hay secciones disponibles para este grado.
          </p>
        ) : null}
      </fieldset>
    </div>
  )
}
