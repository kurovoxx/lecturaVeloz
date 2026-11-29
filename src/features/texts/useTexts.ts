import { useQuery } from '@tanstack/react-query'
import type { Grade } from '@/types/database'
import { fetchTextById, fetchTextsForGrade } from './api'

export function useTextsForGrade(grade: Grade | undefined) {
  return useQuery({
    queryKey: ['texts', grade],
    queryFn: () => fetchTextsForGrade(grade as Grade),
    enabled: grade != null,
    staleTime: 2 * 60_000,
  })
}

export function useText(id: string | undefined) {
  return useQuery({
    queryKey: ['text', id],
    queryFn: () => fetchTextById(id as string),
    enabled: Boolean(id),
    staleTime: 2 * 60_000,
  })
}
