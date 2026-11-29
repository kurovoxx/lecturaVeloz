import { describe, expect, it } from 'vitest'
import {
  alignWords,
  buildExpectedWords,
  buildSentencePpm,
  toSpokenWords,
  type ProviderWord,
} from './align'

function spoken(entries: Array<[string, number, number]>): ProviderWord[] {
  return entries.map(([word, start, end]) => ({ word, start, end }))
}

const expected = buildExpectedWords('El perro de Rosa corre rápido.')

function align(entries: Array<[string, number, number]>) {
  return alignWords(expected, toSpokenWords(spoken(entries)))
}

describe('buildExpectedWords', () => {
  it('numera las palabras y sus oraciones', () => {
    const words = buildExpectedWords('El perro corre. Rosa lee.')
    expect(words.map((word) => word.raw)).toEqual(['El', 'perro', 'corre', 'Rosa', 'lee'])
    expect(words.map((word) => word.sentenceIndex)).toEqual([0, 0, 0, 1, 1])
  })
})

describe('alignWords', () => {
  it('marca todas las palabras correctas', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['de', 0.65, 0.8],
      ['Rosa', 0.85, 1.1],
      ['corre', 1.15, 1.4],
      ['rápido', 1.5, 1.9],
    ])

    expect(result.map((word) => word.status)).toEqual([
      'ok',
      'ok',
      'ok',
      'ok',
      'ok',
      'ok',
    ])
    expect(result[5]?.heard).toBe('rápido')
  })

  it('detecta una palabra omitida', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['Rosa', 0.85, 1.1],
      ['corre', 1.15, 1.4],
      ['rápido', 1.5, 1.9],
    ])

    expect(result.find((word) => word.status === 'omitted')?.expected).toBe('de')
    expect(result).toHaveLength(6)
  })

  it('detecta una sustitución', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['de', 0.65, 0.8],
      ['Rosa', 0.85, 1.1],
      ['corre', 1.15, 1.4],
      ['lento', 1.5, 1.9],
    ])

    const last = result[result.length - 1]
    expect(last?.status).toBe('substituted')
    expect(last?.heard).toBe('lento')
  })

  it('detecta una pausa larga antes de una palabra', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 1.6, 1.9],
      ['de', 1.95, 2.1],
      ['Rosa', 2.15, 2.4],
      ['corre', 2.45, 2.7],
      ['rápido', 2.8, 3.2],
    ])

    expect(result[1]?.status).toBe('long_pause')
  })

  it('detecta una palabra repetida', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['perro', 0.65, 0.9],
      ['de', 1, 1.2],
      ['Rosa', 1.3, 1.5],
      ['corre', 1.6, 1.8],
      ['rápido', 1.9, 2.2],
    ])

    expect(result[1]?.status).toBe('repeated')
  })

  it('detecta una duda con muletilla', () => {
    const result = align([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['eh', 0.65, 0.8],
      ['de', 1, 1.2],
      ['Rosa', 1.3, 1.5],
      ['corre', 1.6, 1.8],
      ['rápido', 1.9, 2.2],
    ])

    expect(result[1]?.status).toBe('hesitation')
  })
})

describe('buildSentencePpm', () => {
  it('calcula el PPM por oración', () => {
    const words = buildExpectedWords('El perro corre. Rosa lee.')
    const result = alignWords(
      words,
      toSpokenWords(
        spoken([
          ['El', 0, 0.2],
          ['perro', 0.25, 0.6],
          ['corre', 0.65, 1.2],
          ['Rosa', 1.5, 1.8],
          ['lee', 1.9, 2.5],
        ]),
      ),
    )

    const sentences = buildSentencePpm(result, words)
    expect(sentences).toHaveLength(2)
    expect(sentences[0]?.ppm).toBe(150)
    expect(sentences[1]?.ppm).toBe(120)
  })
})
