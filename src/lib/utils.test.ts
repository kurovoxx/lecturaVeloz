import { describe, expect, it } from 'vitest'
import { cn, formatCourse, formatGrade, getInitials, pluralize } from './utils'

describe('formatGrade / formatCourse', () => {
  it('formatea el grado en español de Chile', () => {
    expect(formatGrade(3)).toBe('3° básico')
  })

  it('incluye la sección', () => {
    expect(formatCourse(1, 'B')).toBe('1° básico B')
  })
})

describe('getInitials', () => {
  it('toma las dos primeras iniciales', () => {
    expect(getInitials('Sofía González')).toBe('SG')
  })

  it('tolera espacios extra', () => {
    expect(getInitials('  tomás   muñoz  ')).toBe('TM')
  })
})

describe('pluralize', () => {
  it('elige singular y plural', () => {
    expect(pluralize(1, 'palabra', 'palabras')).toBe('palabra')
    expect(pluralize(0, 'palabra', 'palabras')).toBe('palabras')
    expect(pluralize(2, 'palabra', 'palabras')).toBe('palabras')
  })
})

describe('cn', () => {
  it('resuelve conflictos de Tailwind', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4')
  })
})
