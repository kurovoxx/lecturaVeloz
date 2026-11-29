import { useMemo, useState, type ReactNode } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/features/auth/useAuth'
import { TextCard } from '@/features/texts/TextCard'
import { focusLabel, levelLabel } from '@/features/texts/text-utils'
import { useTextsForGrade } from '@/features/texts/useTexts'
import { cn, formatCourse } from '@/lib/utils'
import type { TextLevel } from '@/types/database'

type LevelFilter = 'all' | TextLevel
type FocusFilter = 'all' | string

function Chip({
  active,
  onClick,
  children,
  tone = 'teal',
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  tone?: 'teal' | 'orange'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-9 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors',
        active
          ? tone === 'orange'
            ? 'border-orange bg-orange text-white'
            : 'border-teal bg-teal text-white'
          : 'border-line bg-white text-muted hover:border-teal/50',
      )}
    >
      {children}
    </button>
  )
}

export function TextLibraryPage() {
  const { profile } = useAuth()
  const grade = profile?.courses?.grade
  const textsQuery = useTextsForGrade(grade)

  const [level, setLevel] = useState<LevelFilter>('all')
  const [focus, setFocus] = useState<FocusFilter>('all')
  const [search, setSearch] = useState('')

  const texts = useMemo(() => textsQuery.data ?? [], [textsQuery.data])

  const focusTags = useMemo(
    () =>
      Array.from(
        new Set(
          texts
            .map((text) => text.focus_tag)
            .filter((tag): tag is string => Boolean(tag)),
        ),
      ).sort(),
    [texts],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return texts.filter((text) => {
      const matchesLevel = level === 'all' || text.level === level
      const matchesFocus = focus === 'all' || text.focus_tag === focus
      const matchesSearch = term.length === 0 || text.title.toLowerCase().includes(term)
      return matchesLevel && matchesFocus && matchesSearch
    })
  }, [texts, level, focus, search])

  return (
    <>
      <PageHeader
        title="Biblioteca"
        subtitle={
          profile?.courses
            ? `Textos de ${formatCourse(profile.courses.grade, profile.courses.section)}`
            : 'Textos para practicar'
        }
      />

      <Field label="Buscar por título" htmlFor="text-search">
        <Input
          id="text-search"
          type="search"
          placeholder="Ej: El perro de Rosa"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>

      <div className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Nivel</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por nivel">
          <Chip active={level === 'all'} onClick={() => setLevel('all')}>
            Todos
          </Chip>
          {[1, 2, 3].map((candidate) => (
            <Chip
              key={candidate}
              active={level === candidate}
              onClick={() => setLevel(candidate as TextLevel)}
            >
              {levelLabel(candidate)}
            </Chip>
          ))}
        </div>
      </div>

      {focusTags.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
            Refuerzo
          </p>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filtrar por refuerzo"
          >
            <Chip active={focus === 'all'} onClick={() => setFocus('all')}>
              Todos
            </Chip>
            {focusTags.map((tag) => (
              <Chip
                key={tag}
                tone="orange"
                active={focus === tag}
                onClick={() => setFocus(tag)}
              >
                {focusLabel(tag)}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      {textsQuery.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-muted">
          <Spinner className="size-5 text-teal" /> Cargando textos…
        </div>
      ) : textsQuery.isError ? (
        <div className="space-y-3">
          <Alert variant="error">
            No pudimos cargar la biblioteca. Inténtalo otra vez.
          </Alert>
          <Button variant="ghost" size="md" onClick={() => void textsQuery.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="🔎"
          title="No encontramos textos"
          description={
            texts.length === 0
              ? 'Tu docente aún no sube textos para este curso.'
              : 'Prueba con otro nivel, refuerzo o búsqueda.'
          }
        />
      ) : (
        <section className="flex flex-col gap-3" aria-label="Textos disponibles">
          <p className="text-sm font-bold text-muted">
            {filtered.length} {filtered.length === 1 ? 'texto' : 'textos'}
          </p>
          {filtered.map((text) => (
            <TextCard key={text.id} text={text} />
          ))}
        </section>
      )}
    </>
  )
}
