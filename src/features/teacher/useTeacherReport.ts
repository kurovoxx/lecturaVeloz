import { useQuery } from '@tanstack/react-query'
import { fetchTeacherReport } from './api'

export function useTeacherReport(
  courseId: string | undefined,
  from?: string,
  to?: string,
) {
  return useQuery({
    queryKey: ['teacher-report', courseId, from ?? null, to ?? null],
    queryFn: () => fetchTeacherReport(courseId as string, from, to),
    enabled: Boolean(courseId),
    staleTime: 30_000,
  })
}
