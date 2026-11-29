import { createClient } from '@supabase/supabase-js'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { z } from 'zod'
import type { Database, TeacherCourseReport } from '../src/types/database'
import { getEnv } from '../server/lib/env'
import { ApiError } from '../server/lib/errors'

const bodySchema = z.object({
  courseId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
})

export interface ReportPdfHttpInput {
  method: string
  authorization?: string | string[]
  body: unknown
}

export interface ReportPdfHttpResult {
  status: number
  body: Uint8Array | { error: string; code: string }
  contentType: string
  filename?: string
}

function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') return body
  try {
    return JSON.parse(body)
  } catch {
    throw new ApiError(400, 'invalid_json', 'El cuerpo debe ser JSON válido.')
  }
}

function extractBearer(value: string | string[] | undefined): string | null {
  const header = Array.isArray(value) ? value[0] : value
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

function safeText(value: string): string {
  return value
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^\t\n\r\x20-\x7E\u00A0-\u00FF]/g, '')
}

function fitText(value: string, font: PDFFont, size: number, maxWidth: number): string {
  const safe = safeText(value)
  if (font.widthOfTextAtSize(safe, size) <= maxWidth) return safe
  let text = safe
  while (text.length > 0 && font.widthOfTextAtSize(`${text}...`, size) > maxWidth) {
    text = text.slice(0, -1)
  }
  return `${text}...`
}

function wrapText(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = safeText(value).split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines.length > 0 ? lines : ['']
}

interface PdfContext {
  doc: PDFDocument
  page: PDFPage
  y: number
  font: PDFFont
  bold: PDFFont
  pageWidth: number
  pageHeight: number
  margin: number
}

function newPage(ctx: PdfContext): void {
  ctx.page = ctx.doc.addPage([ctx.pageWidth, ctx.pageHeight])
  ctx.y = ctx.pageHeight - ctx.margin
}

function ensureSpace(ctx: PdfContext, height: number): void {
  if (ctx.y - height < ctx.margin + 20) newPage(ctx)
}

function drawText(
  ctx: PdfContext,
  value: string,
  options: {
    x?: number
    size?: number
    bold?: boolean
    color?: ReturnType<typeof rgb>
    maxWidth?: number
  } = {},
): void {
  const size = options.size ?? 10
  const font = options.bold ? ctx.bold : ctx.font
  const x = options.x ?? ctx.margin
  const maxWidth = options.maxWidth ?? ctx.pageWidth - ctx.margin * 2
  const text = fitText(value, font, size, maxWidth)
  ctx.page.drawText(text, {
    x,
    y: ctx.y,
    size,
    font,
    color: options.color ?? rgb(0.06, 0.17, 0.23),
  })
}

function drawHeading(ctx: PdfContext, value: string): void {
  ensureSpace(ctx, 34)
  ctx.y -= 18
  drawText(ctx, value, { size: 13, bold: true, color: rgb(0.12, 0.64, 0.54) })
  ctx.y -= 6
  ctx.page.drawLine({
    start: { x: ctx.margin, y: ctx.y },
    end: { x: ctx.pageWidth - ctx.margin, y: ctx.y },
    thickness: 0.8,
    color: rgb(0.86, 0.91, 0.89),
  })
  ctx.y -= 12
}

function drawRow(ctx: PdfContext, values: string[], widths: number[]): void {
  ensureSpace(ctx, 18)
  let x = ctx.margin
  values.forEach((value, index) => {
    const width = widths[index] ?? 80
    drawText(ctx, value, { x, size: 9, maxWidth: width - 6 })
    x += width
  })
  ctx.y -= 14
}

export async function buildPdf(
  report: TeacherCourseReport,
  monthLabel: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ctx: PdfContext = {
    doc,
    page: doc.addPage([595.28, 841.89]),
    y: 841.89 - 40,
    font,
    bold,
    pageWidth: 595.28,
    pageHeight: 841.89,
    margin: 40,
  }

  const { course, summary, weekly, students } = report
  const courseLabel = `${course.grade}° básico ${course.section}`
  const ink = rgb(0.06, 0.17, 0.23)
  const muted = rgb(0.36, 0.45, 0.5)
  const teal = rgb(0.12, 0.64, 0.54)

  ctx.y -= 8
  drawText(ctx, 'Lectura Veloz', { size: 24, bold: true, color: teal })
  ctx.y -= 28
  drawText(ctx, 'Informe mensual de lectura', { size: 18, bold: true, color: ink })
  ctx.y -= 22
  drawText(ctx, `${courseLabel} · ${course.school_name}`, { size: 11, color: muted })
  ctx.y -= 16
  drawText(ctx, monthLabel, { size: 11, color: muted })
  ctx.y -= 20

  drawHeading(ctx, 'Resumen del curso')
  const summaryRows: Array<[string, string]> = [
    ['Meta del curso', `${course.target_ppm} PPM`],
    ['Promedio del curso', `${summary.average_ppm} PPM`],
    ['Lecturas analizadas', String(summary.readings_count)],
    ['Estudiantes activos', `${summary.active_students} de ${summary.students_count}`],
    ['Cumplen la meta', `${summary.students_meeting_goal} estudiantes`],
  ]
  for (const [label, value] of summaryRows) {
    ensureSpace(ctx, 16)
    drawText(ctx, label, { size: 10, color: muted })
    drawText(ctx, value, {
      x: 260,
      size: 10,
      bold: true,
      maxWidth: ctx.pageWidth - 260 - ctx.margin,
    })
    ctx.y -= 16
  }

  drawHeading(ctx, 'Evolución semanal')
  drawRow(ctx, ['Semana', 'PPM promedio', 'Lecturas'], [180, 180, 155])
  if (weekly.length === 0) {
    drawText(ctx, 'Sin lecturas en el período.', { size: 10, color: muted })
    ctx.y -= 16
  } else {
    for (const point of weekly) {
      drawRow(
        ctx,
        [
          point.week_start,
          point.average_ppm === null ? '-' : `${point.average_ppm} PPM`,
          String(point.readings_count),
        ],
        [180, 180, 155],
      )
    }
  }

  drawHeading(ctx, 'Detalle por estudiante')
  drawRow(
    ctx,
    ['Estudiante', 'Lecturas', 'Promedio', 'Mejor', 'Meta'],
    [200, 70, 80, 70, 95],
  )
  if (students.length === 0) {
    drawText(ctx, 'No hay estudiantes en este curso.', { size: 10, color: muted })
    ctx.y -= 16
  } else {
    for (const student of students) {
      drawRow(
        ctx,
        [
          student.full_name,
          String(student.readings_count),
          student.average_ppm === null ? '-' : `${student.average_ppm}`,
          student.best_ppm === null ? '-' : `${student.best_ppm}`,
          student.meets_goal ? 'Sí' : 'No',
        ],
        [200, 70, 80, 70, 95],
      )
    }
  }

  drawHeading(ctx, 'Dificultades recurrentes por fonema')
  const withErrors = students.filter((student) => student.phoneme_errors.length > 0)
  if (withErrors.length === 0) {
    drawText(ctx, 'Sin dificultades recurrentes en el período.', {
      size: 10,
      color: muted,
    })
    ctx.y -= 16
  } else {
    for (const student of withErrors) {
      ensureSpace(ctx, 34)
      const detail = student.phoneme_errors
        .map(
          (error) =>
            `${error.phoneme_tag} (${error.readings_with_errors} lecturas, ${error.error_count} errores)`,
        )
        .join('; ')
      const lines = wrapText(`${student.full_name}: ${detail}`, font, 9, 515)
      for (const line of lines) {
        ensureSpace(ctx, 14)
        drawText(ctx, line, { size: 9, color: ink, maxWidth: 515 })
        ctx.y -= 13
      }
      ctx.y -= 4
    }
  }

  const pages = doc.getPages()
  const generated = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long' }).format(
    new Date(),
  )
  pages.forEach((page, index) => {
    page.drawText(
      safeText(`Lectura Veloz · ${generated} · Página ${index + 1} de ${pages.length}`),
      {
        x: ctx.margin,
        y: 22,
        size: 8,
        font,
        color: muted,
      },
    )
  })

  return doc.save()
}

async function runReportPdf(input: ReportPdfHttpInput): Promise<ReportPdfHttpResult> {
  if (input.method !== 'POST') {
    throw new ApiError(405, 'method_not_allowed', 'Método no permitido.')
  }

  const token = extractBearer(input.authorization)
  if (!token) {
    throw new ApiError(401, 'unauthorized', 'Inicia sesión para descargar el informe.')
  }

  const parsed = bodySchema.safeParse(parseBody(input.body))
  if (!parsed.success) {
    throw new ApiError(400, 'invalid_body', 'Faltan datos para generar el informe.')
  }

  const env = getEnv()
  const client = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const [year, monthNumber] = parsed.data.month.split('-').map(Number)
  const from = new Date(Date.UTC(year, monthNumber - 1, 1)).toISOString().slice(0, 10)
  const to = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10)

  const { data, error } = await client.rpc('get_teacher_course_report', {
    p_course_id: parsed.data.courseId,
    p_from: from,
    p_to: to,
  })

  if (error) {
    if (error.code === '42501') {
      throw new ApiError(403, 'forbidden', 'No tienes acceso a este curso.')
    }
    if (error.code === 'PGRST301') {
      throw new ApiError(
        401,
        'unauthorized',
        'Tu sesión expiró. Vuelve a iniciar sesión.',
      )
    }
    throw new ApiError(500, 'report_failed', 'No pudimos cargar el reporte del curso.')
  }
  if (!data) {
    throw new ApiError(404, 'report_not_found', 'No encontramos el reporte del curso.')
  }

  const monthLabel = new Intl.DateTimeFormat('es-CL', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))
  const pdf = await buildPdf(data, monthLabel)
  const filename = `informe-${data.course.grade}${data.course.section}-${parsed.data.month}.pdf`

  return {
    status: 200,
    body: pdf,
    contentType: 'application/pdf',
    filename,
  }
}

export async function handleReportPdf(
  input: ReportPdfHttpInput,
): Promise<ReportPdfHttpResult> {
  try {
    return await runReportPdf(input)
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
        contentType: 'application/json',
      }
    }

    console.error('[api/report-pdf]', error)
    return {
      status: 500,
      body: {
        error: 'No pudimos generar el informe. Inténtalo de nuevo.',
        code: 'internal_error',
      },
      contentType: 'application/json',
    }
  }
}

interface ApiRequest {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}

interface ApiResponse {
  status(code: number): ApiResponse
  setHeader(name: string, value: string): void
  send(body: Uint8Array | string | Buffer): void
  json(body: unknown): void
}

export default async function handler(
  request: ApiRequest,
  response: ApiResponse,
): Promise<void> {
  const result = await handleReportPdf({
    method: request.method ?? 'GET',
    authorization: request.headers.authorization,
    body: request.body,
  })

  if (result.status === 200 && result.body instanceof Uint8Array) {
    response.status(200)
    response.setHeader('Content-Type', result.contentType)
    if (result.filename) {
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.filename}"`,
      )
    }
    response.send(Buffer.from(result.body))
    return
  }

  response.status(result.status).json(result.body)
}
