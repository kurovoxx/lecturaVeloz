const buckets = new Map<string, number[]>()

export function checkRateLimit(
  userId: string,
  limit: number,
  windowMs = 3_600_000,
  now = Date.now(),
): boolean {
  const cutoff = now - windowMs
  const timestamps = (buckets.get(userId) ?? []).filter((timestamp) => timestamp > cutoff)

  if (timestamps.length >= limit) {
    buckets.set(userId, timestamps)
    return false
  }

  timestamps.push(now)
  buckets.set(userId, timestamps)
  return true
}

export function resetRateLimits(): void {
  buckets.clear()
}
