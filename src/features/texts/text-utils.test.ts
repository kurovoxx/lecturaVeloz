import { describe, expect, it } from 'vitest'
import {
  countWords,
  estimateReadingSeconds,
  focusLabel,
  formatClock,
  levelLabel,
} from './text-utils'

describe('countWords', () => {
  it('cuenta palabras separadas por espacios', () => {
    expect(countWords('El perro de Rosa corre rápido.')).toBe(6)
  })

  it('ignora espacios extra y saltos de línea', () => {
    expect(countWords('  Hola   mundo\n\ny   todos  ')).toBe(4)
  })

  it('devuelve 0 con un texto vacío', () => {
    expect(countWords('   ')).toBe(0)
  })
})

describe('estimateReadingSeconds', () => {
  it('calcula el tiempo según la meta de PPM', () => {
    expect(estimateReadingSeconds(120, 120)).toBe(60)
    expect(estimateReadingSeconds(60, 120)).toBe(30)
  })

  it('devuelve null si la meta no es válida', () => {
    expect(estimateReadingSeconds(100, 0)).toBeNull()
  })
})

describe('formatClock', () => {
  it('formatea segundos como minutos:segundos', () => {
    expect(formatClock(5)).toBe('0:05')
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(-3)).toBe('0:00')
  })
})

describe('etiquetas', () => {
  it('etiqueta nivel y refuerzo', () => {
    expect(levelLabel(2)).toBe('Nivel 2')
    expect(focusLabel('rr')).toBe('Refuerzo rr')
  })
})
