import { describe, expect, it } from 'vitest'
import { currentMonth, isMonth, monthRange } from './report-range'

describe('report-range', () => {
  it('calcula el primer y último día del mes', () => {
    expect(monthRange('2026-11')).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      label: expect.any(String),
    })
  })

  it('considera años bisiestos', () => {
    expect(monthRange('2024-02')).toMatchObject({
      from: '2024-02-01',
      to: '2024-02-29',
    })
  })

  it('valida el formato de mes', () => {
    expect(isMonth('2026-01')).toBe(true)
    expect(isMonth('2026-12')).toBe(true)
    expect(isMonth('2026-13')).toBe(false)
    expect(isMonth('26-01')).toBe(false)
    expect(isMonth('')).toBe(false)
  })

  it('genera el mes actual en formato YYYY-MM', () => {
    expect(currentMonth()).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
  })
})
