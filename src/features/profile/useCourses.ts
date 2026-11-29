import { useQuery } from '@tanstack/react-query'
import { fetchCourses } from './api'

export function useCourses() {
  return useQuery({
    queryKey: ['courses'],
    queryFn: fetchCourses,
    staleTime: 5 * 60_000,
  })
}
