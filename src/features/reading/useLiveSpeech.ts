import { useCallback, useEffect, useRef, useState } from 'react'

interface SpeechAlternative {
  transcript: string
}

interface SpeechResult {
  isFinal: boolean
  length: number
  [index: number]: SpeechAlternative
}

interface SpeechResultList {
  length: number
  [index: number]: SpeechResult
}

interface SpeechResultEvent extends Event {
  resultIndex: number
  results: SpeechResultList
}

interface SpeechErrorEvent extends Event {
  error: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: SpeechErrorEvent) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const speechWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null
}

export function useLiveSpeech(lang = 'es-CL') {
  const [supported, setSupported] = useState(() => getSpeechRecognition() !== null)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const activeRef = useRef(false)
  const mountedRef = useRef(true)
  const committedRef = useRef('')
  const transcriptRef = useRef('')
  const restartTimerRef = useRef<number | null>(null)

  useEffect(() => {
    mountedRef.current = true
    const Constructor = getSpeechRecognition()
    if (!Constructor) {
      setSupported(false)
      return
    }

    let recognition: SpeechRecognitionLike
    try {
      recognition = new Constructor()
    } catch {
      setSupported(false)
      return
    }
    recognition.lang = lang
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
      let sessionText = ''
      for (let index = 0; index < event.results.length; index += 1) {
        const alternative = event.results[index]?.[0]
        if (alternative?.transcript) sessionText += `${alternative.transcript} `
      }
      const combined = [committedRef.current, sessionText.trim()]
        .filter(Boolean)
        .join(' ')
        .trim()
      transcriptRef.current = combined
      if (mountedRef.current) setTranscript(combined)
    }

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return

      if (event.error === 'language-not-supported' && recognition.lang !== 'es-ES') {
        recognition.lang = 'es-ES'
        setListening(false)
        return
      }

      const messages: Record<string, string> = {
        'not-allowed': 'Sin permiso para el feedback en vivo. La grabación continúa.',
        'service-not-allowed':
          'El servicio de voz del navegador no está disponible. La grabación continúa.',
        network:
          'El reconocimiento de voz no tiene conexión. La grabación continúa y la analizaremos al final.',
        'language-not-supported':
          'Tu navegador no permite el feedback en vivo en español. La grabación continúa.',
        'audio-capture':
          'No pudimos acceder al micrófono para el feedback en vivo. La grabación continúa.',
      }

      if (mountedRef.current) {
        setError(
          messages[event.error] ??
            'El feedback en vivo se detuvo. La grabación continúa.',
        )
        setListening(false)
      }
      activeRef.current = false
    }

    recognition.onend = () => {
      if (!mountedRef.current) return
      committedRef.current = transcriptRef.current
      setListening(false)
      if (!activeRef.current) return

      restartTimerRef.current = window.setTimeout(() => {
        restartTimerRef.current = null
        if (!activeRef.current || !mountedRef.current) return
        try {
          recognition.start()
          setListening(true)
        } catch (caught) {
          const name = (caught as { name?: string } | null)?.name
          if (name === 'InvalidStateError') {
            setListening(true)
            return
          }
          activeRef.current = false
          if (mountedRef.current) {
            setError('El feedback en vivo se detuvo. La grabación continúa.')
          }
        }
      }, 300)
    }

    recognitionRef.current = recognition
    setSupported(true)

    return () => {
      mountedRef.current = false
      activeRef.current = false
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current)
        restartTimerRef.current = null
      }
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.abort()
      } catch {
        // El reconocimiento ya estaba detenido.
      }
      recognitionRef.current = null
    }
  }, [lang])

  const start = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition) {
      setError('Tu navegador no permite el feedback en vivo. La grabación continúa.')
      return
    }
    setError(null)
    activeRef.current = true
    try {
      recognition.start()
      setListening(true)
    } catch (caught) {
      const name = (caught as { name?: string } | null)?.name
      if (name === 'InvalidStateError') {
        setListening(true)
        return
      }
      activeRef.current = false
      setListening(false)
      setError('No pudimos iniciar el feedback en vivo. La grabación continúa.')
    }
  }, [])

  const stop = useCallback(() => {
    activeRef.current = false
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    const recognition = recognitionRef.current
    if (!recognition) return
    try {
      recognition.stop()
    } catch {
      // Ya estaba detenido.
    }
    setListening(false)
  }, [])

  const reset = useCallback(() => {
    committedRef.current = ''
    transcriptRef.current = ''
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    setTranscript('')
    setError(null)
  }, [])

  return { supported, listening, transcript, error, start, stop, reset }
}
