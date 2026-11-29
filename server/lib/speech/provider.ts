export interface ProviderWord {
  word: string
  start: number
  end: number
}

export interface TranscriptionResult {
  text: string
  words: ProviderWord[]
  language?: string
  durationSec?: number
}

export interface TranscribeInput {
  audio: ArrayBuffer
  mimeType: string
  language: string
}

export interface SpeechProvider {
  name: string
  transcribe(input: TranscribeInput): Promise<TranscriptionResult>
}

export class SpeechProviderError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message)
    this.name = 'SpeechProviderError'
  }
}
