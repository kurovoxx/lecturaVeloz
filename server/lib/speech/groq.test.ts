import { describe, expect, it } from 'vitest'
import { parseGroqVerboseResponse } from './groq'
import { SpeechProviderError } from './provider'

describe('parseGroqVerboseResponse', () => {
  it('normaliza palabras y duración', () => {
    const result = parseGroqVerboseResponse({
      text: 'Hola mundo',
      language: 'es',
      duration: 1.4,
      words: [
        { word: 'Hola', start: 0, end: 0.3 },
        { word: ' mundo ', start: 0.4, end: 0.8 },
      ],
    })

    expect(result.words).toEqual([
      { word: 'Hola', start: 0, end: 0.3 },
      { word: 'mundo', start: 0.4, end: 0.8 },
    ])
    expect(result.durationSec).toBe(1.4)
  })

  it('falla si no hay palabras con tiempos', () => {
    expect(() => parseGroqVerboseResponse({ text: 'Hola', words: [] })).toThrow(
      SpeechProviderError,
    )
  })

  it('descarta palabras con tiempos inválidos', () => {
    expect(() =>
      parseGroqVerboseResponse({
        text: 'Hola',
        words: [{ word: 'Hola', start: 1, end: 0 }],
      }),
    ).toThrow(SpeechProviderError)
  })
})
