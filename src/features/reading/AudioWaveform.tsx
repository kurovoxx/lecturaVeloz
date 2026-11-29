import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface AudioWaveformProps {
  analyser: AnalyserNode | null
  active: boolean
  className?: string
}

const BAR_COUNT = 48
const GAP = 3
const WIDTH = 600
const HEIGHT = 96

export function AudioWaveform({ analyser, active, className }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null
    const barWidth = Math.max(2, (WIDTH - GAP * (BAR_COUNT - 1)) / BAR_COUNT)
    let frame = 0

    const draw = () => {
      context.clearRect(0, 0, WIDTH, HEIGHT)
      if (analyser && data) analyser.getByteFrequencyData(data)

      for (let index = 0; index < BAR_COUNT; index += 1) {
        const raw =
          analyser && data ? data[Math.floor((index * data.length) / BAR_COUNT)] : 0
        const level = active ? (raw ?? 0) / 255 : 0.06
        const barHeight = Math.max(4, level * HEIGHT * 0.9)
        const x = index * (barWidth + GAP)
        const y = (HEIGHT - barHeight) / 2
        context.fillStyle = active ? (index % 2 === 0 ? '#1FA38A' : '#2F6FDB') : '#CBD5E1'
        context.fillRect(x, y, barWidth, barHeight)
      }

      if (active) frame = requestAnimationFrame(draw)
    }

    draw()
    return () => cancelAnimationFrame(frame)
  }, [analyser, active])

  return (
    <canvas
      ref={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      className={cn('h-24 w-full', className)}
      aria-hidden="true"
    />
  )
}
