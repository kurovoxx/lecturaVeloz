import { useQuery } from '@tanstack/react-query'
import { fetchTeacherTexts } from './api'

export function useTeacherTexts(courseId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-texts', courseId],
    queryFn: () => fetchTeacherTexts(courseId as string),
    enabled: Boolean(courseId),
    staleTime: 30_000,
  })
}
