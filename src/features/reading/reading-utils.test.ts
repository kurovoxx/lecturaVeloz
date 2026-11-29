import { describe, expect, it } from 'vitest'
import {
  audioExtensionForMimeType,
  buildAudioPath,
  describeMediaError,
  pickAudioMimeType,
} from './audio-utils'
import { alignLiveWords, normalizeWord, tokenizeReading } from './reading-utils'

describe('pickAudioMimeType', () => {
  it('prefiere webm con opus cuando está disponible', () => {
    expect(pickAudioMimeType((mime) => mime.startsWith('audio/webm'))).toBe(
      'audio/webm;codecs=opus',
    )
  })

  it('usa mp4 cuando el navegador no soporta webm', () => {
    expect(pickAudioMimeType((mime) => mime.startsWith('audio/mp4'))).toBe(
      'audio/mp4;codecs=mp4a.40.2',
    )
  })

  it('devuelve null si no hay ningún formato soportado', () => {
    expect(pickAudioMimeType(() => false)).toBeNull()
  })
})

describe('audioExtensionForMimeType', () => {
  it('mapea los formatos habituales', () => {
    expect(audioExtensionForMimeType('audio/webm;codecs=opus')).toBe('webm')
    expect(audioExtensionForMimeType('audio/mp4')).toBe('m4a')
    expect(audioExtensionForMimeType('audio/aac')).toBe('aac')
    expect(audioExtensionForMimeType('audio/ogg')).toBe('ogg')
  })

  it('usa webm como respaldo', () => {
    expect(audioExtensionForMimeType(null)).toBe('webm')
    expect(audioExtensionForMimeType('audio/desconocido')).toBe('webm')
  })
})

describe('buildAudioPath', () => {
  it('guarda el audio en la carpeta del estudiante', () => {
    expect(buildAudioPath('user-1', 'reading-1', 'audio/mp4')).toBe(
      'user-1/reading-1.m4a',
    )
  })
})

describe('describeMediaError', () => {
  it('traduce permisos denegados', () => {
    const info = describeMediaError({ name: 'NotAllowedError' })
    expect(info.code).toBe('permission')
    expect(info.message).toContain('permiso')
  })

  it('traduce micrófono ocupado', () => {
    expect(describeMediaError({ name: 'NotReadableError' }).code).toBe('busy')
  })

  it('traduce ausencia de micrófono', () => {
    expect(describeMediaError({ name: 'NotFoundError' }).code).toBe('no-device')
  })
})

describe('normalizeWord', () => {
  it('ignora mayúsculas, tildes y puntuación', () => {
    expect(normalizeWord('Árbol,')).toBe('arbol')
    expect(normalizeWord('RÁPIDO.')).toBe('rapido')
  })

  it('normaliza la ñ como n para comparar con el reconocimiento', () => {
    expect(normalizeWord('Niño')).toBe('nino')
  })
})

describe('tokenizeReading', () => {
  it('separa palabras y conserva puntuación', () => {
    const tokens = tokenizeReading('El perro de Rosa corre.')
    expect(tokens.map((token) => token.word)).toEqual([
      'El',
      'perro',
      'de',
      'Rosa',
      'corre',
    ])
    expect(tokens[4]?.trailing).toBe('.')
  })
})

describe('alignLiveWords', () => {
  const tokens = tokenizeReading('El perro de Rosa corre rápido.')

  it('avanza con las palabras reconocidas', () => {
    expect(alignLiveWords(tokens, 'El perro de')).toBe(3)
  })

  it('tolera tildes y mayúsculas', () => {
    expect(alignLiveWords(tokens, 'el perro de rosa corre rapido')).toBe(6)
  })

  it('tolera una palabra omitida', () => {
    expect(alignLiveWords(tokens, 'El de Rosa')).toBe(4)
  })

  it('no se pasa del total de palabras', () => {
    expect(alignLiveWords(tokens, 'El perro de Rosa corre rápido y mucho más')).toBe(6)
  })
})
