import { useQuery } from '@tanstack/react-query'
import { fetchPhonemeRecommendations } from './recommendation-api'

export function usePhonemeRecommendations(studentId: string | undefined) {
  return useQuery({
    queryKey: ['phoneme-recommendations', studentId],
    queryFn: () => fetchPhonemeRecommendations(),
    enabled: Boolean(studentId),
    staleTime: 60_000,
  })
}
