import { describe, expect, it } from 'vitest'
import type { TeacherCourseReport } from '../src/types/database'
import { buildPdf } from './entries/report-pdf'

const report: TeacherCourseReport = {
  course: {
    id: '00000000-0000-0000-0000-000000000001',
    grade: 4,
    section: 'A',
    school_name: 'Colegio Demo',
    join_code: 'ABC123',
    target_ppm: 90,
  },
  summary: {
    average_ppm: 82,
    readings_count: 12,
    students_count: 5,
    active_students: 4,
    students_meeting_goal: 2,
  },
  weekly: [
    { week_start: '2026-11-02', average_ppm: 78, readings_count: 4 },
    { week_start: '2026-11-09', average_ppm: 84, readings_count: 5 },
  ],
  students: [
    {
      id: '00000000-0000-0000-0000-000000000002',
      full_name: 'María José Núñez',
      avatar: '👧',
      readings_count: 4,
      average_ppm: 91,
      best_ppm: 102,
      last_reading_at: '2026-11-20T15:00:00Z',
      meets_goal: true,
      phoneme_errors: [{ phoneme_tag: 'R', readings_with_errors: 3, error_count: 5 }],
    },
    {
      id: '00000000-0000-0000-0000-000000000003',
      full_name: 'Pedro Ramírez',
      avatar: '👦',
      readings_count: 3,
      average_ppm: 70,
      best_ppm: 75,
      last_reading_at: '2026-11-18T15:00:00Z',
      meets_goal: false,
      phoneme_errors: [],
    },
  ],
  from: '2026-11-01',
  to: '2026-11-30',
}

describe('report-pdf', () => {
  it('genera un PDF con encabezado válido', async () => {
    const pdf = await buildPdf(report, 'noviembre de 2026')
    const header = new TextDecoder().decode(pdf.slice(0, 5))

    expect(header).toBe('%PDF-')
    expect(pdf.length).toBeGreaterThan(1_000)
  })
})
