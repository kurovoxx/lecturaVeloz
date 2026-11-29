import { Link } from 'react-router-dom'
import { Tag } from '@/components/ui/Tag'
import { countWords, focusLabel, levelLabel } from './text-utils'
import type { ReadingText } from '@/types/database'

export function TextCard({ text }: { text: ReadingText }) {
  const words = countWords(text.body)

  return (
    <Link
      to={`/app/leer/${text.id}`}
      className="flex w-full items-center gap-3 rounded-[20px] border border-line bg-white p-4 text-left transition-colors hover:border-teal/50"
    >
      <span
        className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mist text-2xl"
        aria-hidden="true"
      >
        {text.focus_tag ? '🎯' : '📖'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-extrabold text-ink">{text.title}</p>
        <p className="text-sm font-semibold text-muted">
          {words} palabras · {levelLabel(text.level)}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {text.focus_tag ? (
            <Tag variant="orange">{focusLabel(text.focus_tag)}</Tag>
          ) : (
            <Tag variant="neutral">Lectura general</Tag>
          )}
        </div>
      </div>
      <span className="text-xl text-muted" aria-hidden="true">
        →
      </span>
    </Link>
  )
}
