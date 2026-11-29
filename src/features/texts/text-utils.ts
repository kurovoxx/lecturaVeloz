export function countWords(body: string): number {
  return body
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length
}

export function estimateReadingSeconds(words: number, ppm: number): number | null {
  if (!Number.isFinite(words) || !Number.isFinite(ppm) || ppm <= 0) return null
  return Math.round((words / ppm) * 60)
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function levelLabel(level: number): string {
  return `Nivel ${level}`
}

export function focusLabel(tag: string): string {
  return `Refuerzo ${tag}`
}
