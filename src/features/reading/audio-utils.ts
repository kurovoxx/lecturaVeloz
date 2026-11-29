export const MAX_RECORDING_SECONDS = 180

export const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/aac',
  'audio/ogg;codecs=opus',
  'audio/ogg',
] as const

export type MediaErrorCode =
  'unsupported' | 'permission' | 'no-device' | 'busy' | 'unknown'

export interface MediaErrorInfo {
  code: MediaErrorCode
  message: string
}

export function pickAudioMimeType(
  isSupported: (mimeType: string) => boolean = defaultIsTypeSupported,
): string | null {
  return AUDIO_MIME_CANDIDATES.find((mimeType) => isSupported(mimeType)) ?? null
}

function defaultIsTypeSupported(mimeType: string): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mimeType)
  )
}

export function audioExtensionForMimeType(mimeType: string | null | undefined): string {
  const base = (mimeType ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
  if (base.includes('mp4') || base.includes('m4a')) return 'm4a'
  if (base.includes('aac')) return 'aac'
  if (base.includes('ogg')) return 'ogg'
  if (base.includes('wav')) return 'wav'
  if (base.includes('mpeg')) return 'mp3'
  return 'webm'
}

export function buildAudioPath(
  userId: string,
  readingId: string,
  mimeType: string | null | undefined,
): string {
  return `${userId}/${readingId}.${audioExtensionForMimeType(mimeType)}`
}

export function describeMediaError(error: unknown): MediaErrorInfo {
  const name = (error as { name?: string } | null)?.name ?? ''

  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return {
      code: 'permission',
      message:
        'Necesitamos permiso para usar el micrófono. Actívalo en la configuración del navegador y vuelve a intentarlo.',
    }
  }

  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return {
      code: 'no-device',
      message:
        'No encontramos un micrófono conectado. Revisa tu equipo e inténtalo de nuevo.',
    }
  }

  if (name === 'NotReadableError' || name === 'AbortError') {
    return {
      code: 'busy',
      message:
        'El micrófono está siendo usado por otra aplicación. Ciérrala e inténtalo de nuevo.',
    }
  }

  if (
    name === 'NotSupportedError' ||
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return {
      code: 'unsupported',
      message:
        'Tu navegador no permite grabar audio. Prueba con Chrome actualizado en un computador o Chromebook.',
    }
  }

  return {
    code: 'unknown',
    message: 'No pudimos iniciar la grabación. Revisa el micrófono e inténtalo otra vez.',
  }
}
