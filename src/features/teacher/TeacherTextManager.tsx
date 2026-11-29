import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { Tag } from '@/components/ui/Tag'
import { countWords, focusLabel, levelLabel } from '@/features/texts/text-utils'
import type { Grade, ReadingText, TextLevel } from '@/types/database'
import { createTeacherText, deleteTeacherText, updateTeacherText } from './api'

interface TeacherTextManagerProps {
  courseId: string
  grade: Grade
  userId: string
  texts: ReadingText[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

const FOCUS_OPTIONS = [
  { value: '', label: 'Sin refuerzo específico' },
  { value: 'R', label: 'Refuerzo R' },
  { value: 'rr', label: 'Refuerzo rr' },
  { value: 'S', label: 'Refuerzo S' },
]

export function TeacherTextManager({
  courseId,
  grade,
  userId,
  texts,
  isLoading,
  isError,
  onRetry,
}: TeacherTextManagerProps) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [level, setLevel] = useState<TextLevel>(1)
  const [focusTag, setFocusTag] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function invalidateTexts() {
    void queryClient.invalidateQueries({ queryKey: ['teacher-texts', courseId] })
    void queryClient.invalidateQueries({ queryKey: ['texts'] })
  }

  function resetForm() {
    setTitle('')
    setBody('')
    setLevel(1)
    setFocusTag('')
    setEditingId(null)
    setFormError(null)
    setFileError(null)
  }

  const createMutation = useMutation({
    mutationFn: () =>
      createTeacherText({
        title: title.trim(),
        body: body.trim(),
        grade,
        level,
        focus_tag: focusTag || null,
        course_id: courseId,
        created_by: userId,
      }),
    onSuccess: () => {
      resetForm()
      setNotice('Texto creado y disponible para tus estudiantes.')
      invalidateTexts()
    },
  })

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      updateTeacherText(id, {
        title: title.trim(),
        body: body.trim(),
        level,
        focus_tag: focusTag || null,
      }),
    onSuccess: () => {
      resetForm()
      setNotice('Texto actualizado.')
      invalidateTexts()
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (text: ReadingText) =>
      updateTeacherText(text.id, { archived: !text.archived }),
    onSuccess: () => {
      setNotice('Estado del texto actualizado.')
      invalidateTexts()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTeacherText(id),
    onSuccess: (_data, id) => {
      if (editingId === id) resetForm()
      setNotice('Texto eliminado.')
      invalidateTexts()
    },
  })

  const saving = createMutation.isPending || updateMutation.isPending
  const saveError = createMutation.isError
    ? createMutation.error
    : updateMutation.isError
      ? updateMutation.error
      : null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanTitle = title.trim()
    const cleanBody = body.trim()

    if (cleanTitle.length < 3) {
      setFormError('El título debe tener al menos 3 caracteres.')
      return
    }
    if (countWords(cleanBody) < 10) {
      setFormError('El texto debe tener al menos 10 palabras.')
      return
    }

    setFormError(null)
    setNotice(null)
    createMutation.reset()
    updateMutation.reset()

    if (editingId) {
      updateMutation.mutate(editingId)
    } else {
      createMutation.mutate()
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.txt')) {
      setFileError('Selecciona un archivo .txt.')
      return
    }
    if (file.size > 100_000) {
      setFileError('El archivo supera los 100 KB. Divide el texto en partes.')
      return
    }

    try {
      const content = await file.text()
      if (!content.trim()) {
        setFileError('El archivo está vacío.')
        return
      }
      setBody(content.replace(/\r\n/g, '\n').trim())
      if (!title.trim()) {
        setTitle(
          file.name
            .replace(/\.txt$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim(),
        )
      }
      setFileError(null)
    } catch {
      setFileError('No pudimos leer el archivo. Inténtalo de nuevo.')
    }
  }

  function startEditing(text: ReadingText) {
    setEditingId(text.id)
    setTitle(text.title)
    setBody(text.body)
    setLevel(text.level)
    setFocusTag(text.focus_tag ?? '')
    setFormError(null)
    setFileError(null)
    setNotice(null)
    createMutation.reset()
    updateMutation.reset()
    document.getElementById('teacher-text-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  function handleDelete(text: ReadingText) {
    if (
      window.confirm(
        `¿Eliminar "${text.title}"? Esta acción no se puede deshacer. Si solo quieres ocultarlo, archívalo.`,
      )
    ) {
      deleteMutation.mutate(text.id)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3" id="teacher-text-form">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-ink">
              {editingId ? 'Editar texto' : 'Nuevo texto'}
            </h2>
            <p className="text-xs font-semibold text-muted">
              Crea lecturas para {grade}° básico o carga un archivo .txt.
            </p>
          </div>
          {editingId ? (
            <Button size="sm" variant="ghost" fullWidth={false} onClick={resetForm}>
              Cancelar
            </Button>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Título" htmlFor="teacher-text-title">
            <Input
              id="teacher-text-title"
              value={title}
              maxLength={120}
              placeholder="Ej: El perro de Rosa"
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Nivel" htmlFor="teacher-text-level">
              <Select
                id="teacher-text-level"
                value={level}
                onChange={(event) => setLevel(Number(event.target.value) as TextLevel)}
              >
                <option value={1}>{levelLabel(1)}</option>
                <option value={2}>{levelLabel(2)}</option>
                <option value={3}>{levelLabel(3)}</option>
              </Select>
            </Field>
            <Field label="Refuerzo" htmlFor="teacher-text-focus">
              <Select
                id="teacher-text-focus"
                value={focusTag}
                onChange={(event) => setFocusTag(event.target.value)}
              >
                {FOCUS_OPTIONS.map((option) => (
                  <option key={option.value || 'none'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            label="Cargar archivo .txt"
            htmlFor="teacher-text-file"
            hint="Máximo 100 KB. Se leerá como UTF-8."
            error={fileError ?? undefined}
          >
            <input
              id="teacher-text-file"
              type="file"
              accept=".txt,text/plain"
              onChange={(event) => void handleFile(event)}
              className="block w-full text-sm font-semibold text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-mist file:px-3 file:py-2 file:text-sm file:font-extrabold file:text-ink"
            />
          </Field>

          <Field
            label="Texto"
            htmlFor="teacher-text-body"
            hint={`${countWords(body)} palabras`}
          >
            <Textarea
              id="teacher-text-body"
              value={body}
              rows={8}
              placeholder="Escribe o pega aquí la lectura…"
              onChange={(event) => setBody(event.target.value)}
            />
          </Field>

          {formError ? <Alert variant="error">{formError}</Alert> : null}
          {saveError ? (
            <Alert variant="error">
              {saveError instanceof Error
                ? saveError.message
                : 'No pudimos guardar el texto.'}
            </Alert>
          ) : null}
          {notice ? <Alert variant="success">{notice}</Alert> : null}

          <Button type="submit" size="sm" loading={saving} fullWidth={false}>
            {editingId ? 'Guardar cambios' : 'Crear texto'}
          </Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">Textos del curso</h2>
          <Tag variant="neutral">{texts.length}</Tag>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm font-bold text-muted">
            <Spinner className="size-5 text-teal" /> Cargando textos…
          </div>
        ) : isError ? (
          <div className="space-y-2">
            <Alert variant="error">No pudimos cargar los textos del curso.</Alert>
            <Button size="sm" fullWidth={false} onClick={onRetry}>
              Reintentar
            </Button>
          </div>
        ) : texts.length === 0 ? (
          <p className="py-2 text-sm font-semibold text-muted">
            Aún no hay textos. Crea el primero con el formulario de arriba.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {texts.map((text) => (
              <li key={text.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {text.title}
                    </p>
                    <p className="text-xs font-semibold text-muted">
                      {levelLabel(text.level)}
                      {text.focus_tag ? ` · ${focusLabel(text.focus_tag)}` : ''} ·{' '}
                      {countWords(text.body)} palabras
                    </p>
                  </div>
                  <Tag variant={text.archived ? 'neutral' : 'teal'}>
                    {text.archived ? 'Archivado' : 'Activo'}
                  </Tag>
                </div>
                <p className="line-clamp-2 text-xs font-semibold text-muted">
                  {text.body}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    fullWidth={false}
                    onClick={() => startEditing(text)}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    fullWidth={false}
                    loading={
                      archiveMutation.isPending &&
                      archiveMutation.variables?.id === text.id
                    }
                    onClick={() => archiveMutation.mutate(text)}
                  >
                    {text.archived ? 'Reactivar' : 'Archivar'}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    fullWidth={false}
                    loading={
                      deleteMutation.isPending && deleteMutation.variables === text.id
                    }
                    onClick={() => handleDelete(text)}
                  >
                    Eliminar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {archiveMutation.isError || deleteMutation.isError ? (
          <Alert variant="error">
            {archiveMutation.error instanceof Error
              ? archiveMutation.error.message
              : deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : 'No pudimos actualizar el texto.'}
          </Alert>
        ) : null}
      </Card>
    </div>
  )
}
