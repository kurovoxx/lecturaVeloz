import { describe, expect, it } from 'vitest'
import { alignWords, buildExpectedWords, toSpokenWords } from './align'
import { annotatePhonemes, aggregatePhonemeErrors } from './phonemes'
import { computeAccuracy, computeFluencyScore, computePpm, scoreReading } from './scoring'

function buildAligned(spoken: Array<[string, number, number]>) {
  const expected = buildExpectedWords('El perro de Rosa corre rápido.')
  return alignWords(
    expected,
    toSpokenWords(spoken.map(([word, start, end]) => ({ word, start, end }))),
  )
}

describe('computePpm', () => {
  it('calcula palabras correctas por minuto', () => {
    expect(computePpm(20, 10)).toBe(120)
    expect(computePpm(60, 30)).toBe(120)
  })

  it('devuelve 0 sin duración', () => {
    expect(computePpm(20, 0)).toBe(0)
  })
})

describe('computeAccuracy', () => {
  it('descuenta omisiones y sustituciones', () => {
    const aligned = buildAligned([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['Rosa', 0.85, 1.1],
      ['corre', 1.15, 1.4],
      ['lento', 1.5, 1.9],
    ])
    expect(computeAccuracy(aligned)).toBe(66.67)
  })
})

describe('computeFluencyScore', () => {
  it('compara el PPM con la meta del curso', () => {
    expect(computeFluencyScore(120, 120, 90)).toBe(100)
    expect(computeFluencyScore(60, 120, 90)).toBe(50)
    expect(computeFluencyScore(240, 120, 90)).toBe(100)
  })
})

describe('scoreReading', () => {
  it('integra métricas y errores de fonemas', () => {
    const aligned = buildAligned([
      ['El', 0, 0.2],
      ['perro', 0.25, 0.6],
      ['de', 0.65, 0.8],
      ['Rosa', 0.85, 1.1],
      ['corre', 1.15, 1.4],
      ['lento', 1.5, 1.9],
    ])
    annotatePhonemes(aligned, 'R')
    const phonemeErrors = aggregatePhonemeErrors(aligned)
    const result = scoreReading({
      aligned,
      sentencePpm: [{ position: 0, ppm: 180 }],
      durationSec: 2,
      targetPpm: 120,
      phonemeErrors,
    })

    expect(result.totalWords).toBe(6)
    expect(result.correctWords).toBe(5)
    expect(result.accuracy).toBe(83.33)
    expect(result.pronunciationScore).toBeLessThan(result.accuracy)
    expect(result.fluencyScore).toBe(100)
  })
})
