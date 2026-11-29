import { describe, expect, it } from 'vitest'
import { checkRateLimit, resetRateLimits } from './rate-limit'

describe('checkRateLimit', () => {
  it('permite hasta el límite dentro de la ventana', () => {
    resetRateLimits()
    const now = 1_000_000
    expect(checkRateLimit('user-1', 2, 60_000, now)).toBe(true)
    expect(checkRateLimit('user-1', 2, 60_000, now + 1)).toBe(true)
    expect(checkRateLimit('user-1', 2, 60_000, now + 2)).toBe(false)
  })

  it('libera cupo al pasar la ventana', () => {
    resetRateLimits()
    const now = 2_000_000
    expect(checkRateLimit('user-2', 1, 60_000, now)).toBe(true)
    expect(checkRateLimit('user-2', 1, 60_000, now + 30_000)).toBe(false)
    expect(checkRateLimit('user-2', 1, 60_000, now + 61_000)).toBe(true)
  })

  it('separa los límites por usuario', () => {
    resetRateLimits()
    const now = 3_000_000
    expect(checkRateLimit('user-a', 1, 60_000, now)).toBe(true)
    expect(checkRateLimit('user-b', 1, 60_000, now)).toBe(true)
  })
})
