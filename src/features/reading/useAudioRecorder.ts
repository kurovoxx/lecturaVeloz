import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MAX_RECORDING_SECONDS,
  describeMediaError,
  pickAudioMimeType,
  type MediaErrorCode,
} from './audio-utils'

export type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'stopped' | 'error'

export interface RecordingResult {
  blob: Blob
  mimeType: string
  durationMs: number
}

export interface RecorderError {
  code: MediaErrorCode
  message: string
}

export interface UseAudioRecorderOptions {
  maxDurationMs?: number
}

export function useAudioRecorder({
  maxDurationMs = MAX_RECORDING_SECONDS * 1000,
}: UseAudioRecorderOptions = {}) {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [error, setError] = useState<RecorderError | null>(null)
  const [result, setResult] = useState<RecordingResult | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef(0)
  const mountedRef = useRef(true)
  const startingRef = useRef(false)

  const cleanup = useCallback((updateState = true) => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined)
      audioContextRef.current = null
    }
    if (updateState && mountedRef.current) setAnalyser(null)
  }, [])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
  }, [])

  const reset = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    recorderRef.current = null
    chunksRef.current = []
    cleanup()
    setError(null)
    setResult(null)
    setElapsedMs(0)
    setStatus('idle')
  }, [cleanup])

  const start = useCallback(async () => {
    if (startingRef.current || recorderRef.current) return
    startingRef.current = true

    setError(null)
    setResult(null)
    setElapsedMs(0)
    setStatus('requesting')

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(describeMediaError({ name: 'NotSupportedError' }))
      setStatus('error')
      startingRef.current = false
      return
    }

    if (typeof MediaRecorder === 'undefined') {
      setError(describeMediaError({ name: 'NotSupportedError' }))
      setStatus('error')
      startingRef.current = false
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream
      const mimeType = pickAudioMimeType()
      let recorder: MediaRecorder
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream)
      } catch {
        recorder = new MediaRecorder(stream)
      }
      recorderRef.current = recorder
      chunksRef.current = []

      try {
        const context = new AudioContext()
        audioContextRef.current = context
        if (context.state === 'suspended') {
          await context.resume().catch(() => undefined)
        }
        const source = context.createMediaStreamSource(stream)
        const node = context.createAnalyser()
        node.fftSize = 256
        node.smoothingTimeConstant = 0.8
        source.connect(node)
        setAnalyser(node)
      } catch {
        const context = audioContextRef.current
        audioContextRef.current = null
        if (context) void context.close().catch(() => undefined)
        setAnalyser(null)
      }

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }

      recorder.onerror = (event) => {
        const mediaError = (event as Event & { error?: DOMException }).error
        if (!mountedRef.current) return
        setError(describeMediaError(mediaError))
        setStatus('error')
        cleanup()
      }

      recorder.onstop = () => {
        const durationMs = Date.now() - startedAtRef.current
        const finalMimeType = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: finalMimeType })
        chunksRef.current = []
        cleanup()
        if (!mountedRef.current) return
        setElapsedMs(durationMs)
        setStatus('stopped')
        setResult({ blob, mimeType: finalMimeType, durationMs })
      }

      startedAtRef.current = Date.now()
      recorder.start(250)
      setStatus('recording')

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current
        if (mountedRef.current) setElapsedMs(elapsed)
        if (elapsed >= maxDurationMs && recorder.state === 'recording') {
          recorder.stop()
        }
      }, 200)
    } catch (caught) {
      cleanup()
      if (!mountedRef.current) return
      setError(describeMediaError(caught))
      setStatus('error')
    } finally {
      startingRef.current = false
    }
  }, [cleanup, maxDurationMs])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }
      cleanup(false)
    }
  }, [cleanup])

  return {
    status,
    elapsedMs,
    error,
    result,
    analyser,
    start,
    stop,
    reset,
  }
}
