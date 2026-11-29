import { ProgressBar } from '@/components/ui/ProgressBar'

export interface ScoreBarProps {
  label: string
  value: number
  description: string
  barClassName?: string
}

export function ScoreBar({ label, value, description, barClassName }: ScoreBarProps) {
  const rounded = Math.round(value)
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-extrabold text-ink">{label}</span>
        <span className="text-sm font-extrabold tabular-nums text-ink">{rounded}%</span>
      </div>
      <ProgressBar
        value={value}
        label={`${label}: ${rounded}%`}
        barClassName={barClassName}
      />
      <p className="text-xs font-semibold text-muted">{description}</p>
    </div>
  )
}
