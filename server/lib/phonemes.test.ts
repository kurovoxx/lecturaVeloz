import { describe, expect, it } from 'vitest'
import {
  aggregatePhonemeErrors,
  annotatePhonemes,
  choosePhonemeTag,
  detectPhonemeTags,
} from './phonemes'
import { alignWords, buildExpectedWords, toSpokenWords } from './align'

describe('detectPhonemeTags', () => {
  it('detecta R inicial y rr', () => {
    expect(detectPhonemeTags('Rosa')).toContain('R')
    expect(detectPhonemeTags('rápido')).toContain('R')
    expect(detectPhonemeTags('perro')).toContain('rr')
    expect(detectPhonemeTags('carro')).toContain('rr')
  })

  it('detecta S y CH', () => {
    expect(detectPhonemeTags('sapo')).toContain('S')
    expect(detectPhonemeTags('chico')).toContain('CH')
  })

  it('no marca la r intermedia que no es inicial ni rr', () => {
    expect(detectPhonemeTags('tres')).not.toContain('R')
  })
})

describe('choosePhonemeTag', () => {
  it('prioriza el refuerzo del texto', () => {
    expect(choosePhonemeTag('perro', 'rr')).toBe('rr')
    expect(choosePhonemeTag('sapo', 'R')).toBe('S')
  })

  it('devuelve null si no hay patrón', () => {
    expect(choosePhonemeTag('de', null)).toBeNull()
  })
})

describe('aggregatePhonemeErrors', () => {
  it('cuenta solo errores en palabras con patrón', () => {
    const expected = buildExpectedWords('El perro de Rosa corre.')
    const aligned = annotatePhonemes(
      alignWords(
        expected,
        toSpokenWords([
          { word: 'El', start: 0, end: 0.2 },
          { word: 'perro', start: 0.25, end: 0.6 },
          { word: 'de', start: 0.65, end: 0.8 },
          { word: 'cosa', start: 0.85, end: 1.1 },
          { word: 'corre', start: 1.15, end: 1.5 },
        ]),
      ),
      'R',
    )

    const errors = aggregatePhonemeErrors(aligned)
    expect(errors.find((error) => error.phonemeTag === 'R')?.count).toBe(1)
    expect(errors.find((error) => error.phonemeTag === 'rr')).toBeUndefined()
  })
})
