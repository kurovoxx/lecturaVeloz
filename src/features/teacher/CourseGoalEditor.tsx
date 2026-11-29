import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input } from '@/components/ui/Field'
import { saveCourseGoal } from './api'

interface CourseGoalEditorProps {
  courseId: string
  targetPpm: number
}

export function CourseGoalEditor({ courseId, targetPpm }: CourseGoalEditorProps) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(String(targetPpm))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setValue(String(targetPpm))
    setSaved(false)
  }, [courseId, targetPpm])

  const mutation = useMutation({
    mutationFn: (target: number) => saveCourseGoal(courseId, target),
    onSuccess: () => {
      setSaved(true)
      void queryClient.invalidateQueries({ queryKey: ['teacher-report', courseId] })
      void queryClient.invalidateQueries({ queryKey: ['teacher-courses'] })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const target = Number(value)

    if (!Number.isInteger(target) || target < 20 || target > 250) {
      setError('La meta debe ser un número entero entre 20 y 250 PPM.')
      return
    }

    setError(null)
    setSaved(false)
    mutation.mutate(target)
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="text-base font-extrabold text-ink">Meta del curso</h2>
        <p className="text-xs font-semibold text-muted">
          Se usa para medir el avance de tus estudiantes en los reportes.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <Field
          label="Palabras por minuto (PPM)"
          htmlFor="course-target-ppm"
          error={error ?? undefined}
        >
          <div className="flex gap-2">
            <Input
              id="course-target-ppm"
              type="number"
              min={20}
              max={250}
              step={1}
              inputMode="numeric"
              value={value}
              aria-invalid={Boolean(error)}
              onChange={(event) => {
                setValue(event.target.value)
                setError(null)
                setSaved(false)
              }}
            />
            <Button
              type="submit"
              size="sm"
              fullWidth={false}
              loading={mutation.isPending}
              className="shrink-0"
            >
              Guardar
            </Button>
          </div>
        </Field>

        {saved ? <Alert variant="success">Meta actualizada.</Alert> : null}
        {mutation.isError ? (
          <Alert variant="error">
            {mutation.error instanceof Error
              ? mutation.error.message
              : 'No pudimos guardar la meta.'}
          </Alert>
        ) : null}
      </form>
    </Card>
  )
}
