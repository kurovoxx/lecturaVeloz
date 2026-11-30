// server/entries/report-pdf.ts
import { createClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { z as z2 } from "zod";

// server/lib/env.ts
import { z } from "zod";
var envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_AUDIO_BUCKET: z.string().min(1).default("readings"),
  SPEECH_PROVIDER: z.enum(["groq"]).default("groq"),
  GROQ_API_KEY: z.string().min(1),
  GROQ_STT_MODEL: z.string().min(1).default("whisper-large-v3"),
  GROQ_STT_LANGUAGE: z.string().min(2).default("es"),
  GROQ_STT_TIMEOUT_MS: z.coerce.number().int().positive().default(45e3),
  MAX_AUDIO_SIZE_MB: z.coerce.number().int().positive().default(25),
  MAX_AUDIO_DURATION_SEC: z.coerce.number().int().positive().default(180),
  ANALYZE_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(20)
});
var cached = null;
function getEnv() {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join(".")).filter(Boolean).join(", ");
    throw new Error(`Variables de entorno inv\xE1lidas o faltantes: ${missing}`);
  }
  cached = parsed.data;
  return cached;
}

// server/lib/errors.ts
var ApiError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
  status;
  code;
};

// server/entries/report-pdf.ts
var bodySchema = z2.object({
  courseId: z2.string().uuid(),
  month: z2.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
});
function parseBody(body) {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError(400, "invalid_json", "El cuerpo debe ser JSON v\xE1lido.");
  }
}
function extractBearer(value) {
  const header = Array.isArray(value) ? value[0] : value;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}
function safeText(value) {
  return value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/[^\t\n\r\x20-\x7E\u00A0-\u00FF]/g, "");
}
function fitText(value, font, size, maxWidth) {
  const safe = safeText(value);
  if (font.widthOfTextAtSize(safe, size) <= maxWidth) return safe;
  let text = safe;
  while (text.length > 0 && font.widthOfTextAtSize(`${text}...`, size) > maxWidth) {
    text = text.slice(0, -1);
  }
  return `${text}...`;
}
function wrapText(value, font, size, maxWidth) {
  const words = safeText(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [""];
}
function newPage(ctx) {
  ctx.page = ctx.doc.addPage([ctx.pageWidth, ctx.pageHeight]);
  ctx.y = ctx.pageHeight - ctx.margin;
}
function ensureSpace(ctx, height) {
  if (ctx.y - height < ctx.margin + 20) newPage(ctx);
}
function drawText(ctx, value, options = {}) {
  const size = options.size ?? 10;
  const font = options.bold ? ctx.bold : ctx.font;
  const x = options.x ?? ctx.margin;
  const maxWidth = options.maxWidth ?? ctx.pageWidth - ctx.margin * 2;
  const text = fitText(value, font, size, maxWidth);
  ctx.page.drawText(text, {
    x,
    y: ctx.y,
    size,
    font,
    color: options.color ?? rgb(0.06, 0.17, 0.23)
  });
}
function drawHeading(ctx, value) {
  ensureSpace(ctx, 34);
  ctx.y -= 18;
  drawText(ctx, value, { size: 13, bold: true, color: rgb(0.12, 0.64, 0.54) });
  ctx.y -= 6;
  ctx.page.drawLine({
    start: { x: ctx.margin, y: ctx.y },
    end: { x: ctx.pageWidth - ctx.margin, y: ctx.y },
    thickness: 0.8,
    color: rgb(0.86, 0.91, 0.89)
  });
  ctx.y -= 12;
}
function drawRow(ctx, values, widths) {
  ensureSpace(ctx, 18);
  let x = ctx.margin;
  values.forEach((value, index) => {
    const width = widths[index] ?? 80;
    drawText(ctx, value, { x, size: 9, maxWidth: width - 6 });
    x += width;
  });
  ctx.y -= 14;
}
async function buildPdf(report, monthLabel) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ctx = {
    doc,
    page: doc.addPage([595.28, 841.89]),
    y: 841.89 - 40,
    font,
    bold,
    pageWidth: 595.28,
    pageHeight: 841.89,
    margin: 40
  };
  const { course, summary, weekly, students } = report;
  const courseLabel = `${course.grade}\xB0 b\xE1sico ${course.section}`;
  const ink = rgb(0.06, 0.17, 0.23);
  const muted = rgb(0.36, 0.45, 0.5);
  const teal = rgb(0.12, 0.64, 0.54);
  ctx.y -= 8;
  drawText(ctx, "Lectura Veloz", { size: 24, bold: true, color: teal });
  ctx.y -= 28;
  drawText(ctx, "Informe mensual de lectura", { size: 18, bold: true, color: ink });
  ctx.y -= 22;
  drawText(ctx, `${courseLabel} \xB7 ${course.school_name}`, { size: 11, color: muted });
  ctx.y -= 16;
  drawText(ctx, monthLabel, { size: 11, color: muted });
  ctx.y -= 20;
  drawHeading(ctx, "Resumen del curso");
  const summaryRows = [
    ["Meta del curso", `${course.target_ppm} PPM`],
    ["Promedio del curso", `${summary.average_ppm} PPM`],
    ["Lecturas analizadas", String(summary.readings_count)],
    ["Estudiantes activos", `${summary.active_students} de ${summary.students_count}`],
    ["Cumplen la meta", `${summary.students_meeting_goal} estudiantes`]
  ];
  for (const [label, value] of summaryRows) {
    ensureSpace(ctx, 16);
    drawText(ctx, label, { size: 10, color: muted });
    drawText(ctx, value, {
      x: 260,
      size: 10,
      bold: true,
      maxWidth: ctx.pageWidth - 260 - ctx.margin
    });
    ctx.y -= 16;
  }
  drawHeading(ctx, "Evoluci\xF3n semanal");
  drawRow(ctx, ["Semana", "PPM promedio", "Lecturas"], [180, 180, 155]);
  if (weekly.length === 0) {
    drawText(ctx, "Sin lecturas en el per\xEDodo.", { size: 10, color: muted });
    ctx.y -= 16;
  } else {
    for (const point of weekly) {
      drawRow(
        ctx,
        [
          point.week_start,
          point.average_ppm === null ? "-" : `${point.average_ppm} PPM`,
          String(point.readings_count)
        ],
        [180, 180, 155]
      );
    }
  }
  drawHeading(ctx, "Detalle por estudiante");
  drawRow(
    ctx,
    ["Estudiante", "Lecturas", "Promedio", "Mejor", "Meta"],
    [200, 70, 80, 70, 95]
  );
  if (students.length === 0) {
    drawText(ctx, "No hay estudiantes en este curso.", { size: 10, color: muted });
    ctx.y -= 16;
  } else {
    for (const student of students) {
      drawRow(
        ctx,
        [
          student.full_name,
          String(student.readings_count),
          student.average_ppm === null ? "-" : `${student.average_ppm}`,
          student.best_ppm === null ? "-" : `${student.best_ppm}`,
          student.meets_goal ? "S\xED" : "No"
        ],
        [200, 70, 80, 70, 95]
      );
    }
  }
  drawHeading(ctx, "Dificultades recurrentes por fonema");
  const withErrors = students.filter((student) => student.phoneme_errors.length > 0);
  if (withErrors.length === 0) {
    drawText(ctx, "Sin dificultades recurrentes en el per\xEDodo.", {
      size: 10,
      color: muted
    });
    ctx.y -= 16;
  } else {
    for (const student of withErrors) {
      ensureSpace(ctx, 34);
      const detail = student.phoneme_errors.map(
        (error) => `${error.phoneme_tag} (${error.readings_with_errors} lecturas, ${error.error_count} errores)`
      ).join("; ");
      const lines = wrapText(`${student.full_name}: ${detail}`, font, 9, 515);
      for (const line of lines) {
        ensureSpace(ctx, 14);
        drawText(ctx, line, { size: 9, color: ink, maxWidth: 515 });
        ctx.y -= 13;
      }
      ctx.y -= 4;
    }
  }
  const pages = doc.getPages();
  const generated = new Intl.DateTimeFormat("es-CL", { dateStyle: "long" }).format(
    /* @__PURE__ */ new Date()
  );
  pages.forEach((page, index) => {
    page.drawText(
      safeText(`Lectura Veloz \xB7 ${generated} \xB7 P\xE1gina ${index + 1} de ${pages.length}`),
      {
        x: ctx.margin,
        y: 22,
        size: 8,
        font,
        color: muted
      }
    );
  });
  return doc.save();
}
async function runReportPdf(input) {
  if (input.method !== "POST") {
    throw new ApiError(405, "method_not_allowed", "M\xE9todo no permitido.");
  }
  const token = extractBearer(input.authorization);
  if (!token) {
    throw new ApiError(401, "unauthorized", "Inicia sesi\xF3n para descargar el informe.");
  }
  const parsed = bodySchema.safeParse(parseBody(input.body));
  if (!parsed.success) {
    throw new ApiError(400, "invalid_body", "Faltan datos para generar el informe.");
  }
  const env = getEnv();
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const [year, monthNumber] = parsed.data.month.split("-").map(Number);
  const from = new Date(Date.UTC(year, monthNumber - 1, 1)).toISOString().slice(0, 10);
  const to = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  const { data, error } = await client.rpc("get_teacher_course_report", {
    p_course_id: parsed.data.courseId,
    p_from: from,
    p_to: to
  });
  if (error) {
    if (error.code === "42501") {
      throw new ApiError(403, "forbidden", "No tienes acceso a este curso.");
    }
    if (error.code === "PGRST301") {
      throw new ApiError(
        401,
        "unauthorized",
        "Tu sesi\xF3n expir\xF3. Vuelve a iniciar sesi\xF3n."
      );
    }
    throw new ApiError(500, "report_failed", "No pudimos cargar el reporte del curso.");
  }
  if (!data) {
    throw new ApiError(404, "report_not_found", "No encontramos el reporte del curso.");
  }
  const monthLabel = new Intl.DateTimeFormat("es-CL", {
    month: "long",
    year: "numeric"
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  const pdf = await buildPdf(data, monthLabel);
  const filename = `informe-${data.course.grade}${data.course.section}-${parsed.data.month}.pdf`;
  return {
    status: 200,
    body: pdf,
    contentType: "application/pdf",
    filename
  };
}
async function handleReportPdf(input) {
  try {
    return await runReportPdf(input);
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
        contentType: "application/json"
      };
    }
    console.error("[api/report-pdf]", error);
    return {
      status: 500,
      body: {
        error: "No pudimos generar el informe. Int\xE9ntalo de nuevo.",
        code: "internal_error"
      },
      contentType: "application/json"
    };
  }
}
async function handler(request, response) {
  const result = await handleReportPdf({
    method: request.method ?? "GET",
    authorization: request.headers.authorization,
    body: request.body
  });
  if (result.status === 200 && result.body instanceof Uint8Array) {
    response.status(200);
    response.setHeader("Content-Type", result.contentType);
    if (result.filename) {
      response.setHeader(
        "Content-Disposition",
        `attachment; filename="${result.filename}"`
      );
    }
    response.send(Buffer.from(result.body));
    return;
  }
  response.status(result.status).json(result.body);
}
export {
  buildPdf,
  handler as default,
  handleReportPdf
};
