import { describe, expect, it } from 'vitest'
import {
  buildSentenceIndexByPosition,
  countCorrectWords,
  phonemeLabel,
  wordFeedbackTone,
  wordStatusLabel,
} from './result-utils'

describe('buildSentenceIndexByPosition', () => {
  it('numera las oraciones según la puntuación', () => {
    expect(buildSentenceIndexByPosition('El perro corre. Rosa lee. ¿Y tú?')).toEqual([
      0, 0, 0, 1, 1, 2, 2,
    ])
  })
})

describe('countCorrectWords', () => {
  it('no cuenta omitidas ni sustituidas', () => {
    expect(
      countCorrectWords([
        { status: 'ok' },
        { status: 'long_pause' },
        { status: 'repeated' },
        { status: 'hesitation' },
        { status: 'omitted' },
        { status: 'substituted' },
      ]),
    ).toBe(4)
  })
})

describe('wordFeedbackTone', () => {
  it('separa errores, pausas y dudas', () => {
    expect(wordFeedbackTone('omitted')).toBe('error')
    expect(wordFeedbackTone('substituted')).toBe('error')
    expect(wordFeedbackTone('long_pause')).toBe('pause')
    expect(wordFeedbackTone('repeated')).toBe('doubt')
    expect(wordFeedbackTone('hesitation')).toBe('doubt')
    expect(wordFeedbackTone('ok')).toBe('ok')
  })
})

describe('etiquetas', () => {
  it('traduce fonemas y estados', () => {
    expect(phonemeLabel('R')).toBe('R inicial')
    expect(phonemeLabel('rr')).toBe('rr')
    expect(wordStatusLabel('long_pause')).toBe('Pausa larga')
    expect(wordStatusLabel('ok')).toBe('Correcta')
  })
})
