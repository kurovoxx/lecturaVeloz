export function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export interface MonthRange {
  from: string
  to: string
  label: string
}

export function monthRange(month: string): MonthRange {
  const safeMonth = isMonth(month) ? month : currentMonth()
  const [year, monthNumber] = safeMonth.split('-').map(Number)
  const fromDate = new Date(Date.UTC(year, monthNumber - 1, 1))
  const toDate = new Date(Date.UTC(year, monthNumber, 0))
  const label = new Intl.DateTimeFormat('es-CL', {
    month: 'long',
    year: 'numeric',
  }).format(fromDate)

  return {
    from: fromDate.toISOString().slice(0, 10),
    to: toDate.toISOString().slice(0, 10),
    label,
  }
}
