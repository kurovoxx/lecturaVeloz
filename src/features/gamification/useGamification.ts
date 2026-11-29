import { useQuery } from '@tanstack/react-query'
import { fetchGamification } from './api'

export function useGamification(studentId: string | undefined) {
  return useQuery({
    queryKey: ['gamification', studentId],
    queryFn: fetchGamification,
    enabled: Boolean(studentId),
    staleTime: 30_000,
  })
}
