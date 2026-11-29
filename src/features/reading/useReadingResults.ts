import { useQuery } from '@tanstack/react-query'
import { fetchReadingResult, fetchRecentReadings } from './result-api'

export function useReadingResult(readingId: string | undefined) {
  return useQuery({
    queryKey: ['reading-result', readingId],
    queryFn: () => fetchReadingResult(readingId as string),
    enabled: Boolean(readingId),
    staleTime: 60_000,
  })
}

export function useRecentReadings(studentId: string | undefined, limit = 20) {
  return useQuery({
    queryKey: ['recent-readings', studentId, limit],
    queryFn: () => fetchRecentReadings(studentId as string, limit),
    enabled: Boolean(studentId),
    staleTime: 30_000,
  })
}
