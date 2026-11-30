// server/entries/analyze.ts
import { z as z2 } from "zod";

// server/lib/text.ts
function normalizeWord(word) {
  return word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function tokenizeReading(body) {
  const tokens = [];
  const pattern = /([\p{L}\p{N}]+)([^\p{L}\p{N}]*)/gu;
  for (const match of body.matchAll(pattern)) {
    const word = match[1] ?? "";
    tokens.push({
      word,
      normalized: normalizeWord(word),
      trailing: match[2] ?? ""
    });
  }
  return tokens;
}

// server/lib/align.ts
var LONG_PAUSE_MS = 1200;
function buildExpectedWords(body) {
  let sentenceIndex = 0;
  return tokenizeReading(body).map((token, position) => {
    const expected = {
      raw: token.word,
      normalized: token.normalized,
      position,
      sentenceIndex
    };
    if (/[.!?]/.test(token.trailing)) sentenceIndex += 1;
    return expected;
  });
}
function toSpokenWords(words) {
  return words.map((word) => ({
    raw: word.word,
    normalized: normalizeWord(word.word),
    startMs: Math.max(0, Math.round(Number(word.start) * 1e3)),
    endMs: Math.max(0, Math.round(Number(word.end) * 1e3))
  })).filter((word) => word.normalized.length > 0);
}
function buildOperations(expected, spoken) {
  const rows = expected.length;
  const columns = spoken.length;
  const cost = Array.from(
    { length: rows + 1 },
    () => new Array(columns + 1).fill(0)
  );
  for (let row2 = 0; row2 <= rows; row2 += 1) cost[row2][0] = row2;
  for (let column2 = 0; column2 <= columns; column2 += 1) cost[0][column2] = column2;
  for (let row2 = 1; row2 <= rows; row2 += 1) {
    for (let column2 = 1; column2 <= columns; column2 += 1) {
      const same = expected[row2 - 1].normalized === spoken[column2 - 1].normalized;
      const diagonal = cost[row2 - 1][column2 - 1] + (same ? 0 : 1);
      const deletion = cost[row2 - 1][column2] + 1;
      const insertion = cost[row2][column2 - 1] + 1;
      cost[row2][column2] = Math.min(diagonal, deletion, insertion);
    }
  }
  let row = rows;
  let column = columns;
  const operations = [];
  while (row > 0 || column > 0) {
    if (row > 0 && column > 0) {
      const same = expected[row - 1].normalized === spoken[column - 1].normalized;
      const diagonal = cost[row - 1][column - 1] + (same ? 0 : 1);
      if (cost[row][column] === diagonal) {
        operations.push({
          type: same ? "match" : "sub",
          expected: expected[row - 1],
          spoken: spoken[column - 1]
        });
        row -= 1;
        column -= 1;
        continue;
      }
    }
    if (row > 0 && cost[row][column] === cost[row - 1][column] + 1) {
      operations.push({ type: "del", expected: expected[row - 1] });
      row -= 1;
      continue;
    }
    operations.push({ type: "ins", spoken: spoken[column - 1] });
    column -= 1;
  }
  return operations.reverse();
}
function alignWords(expected, spoken) {
  const operations = buildOperations(expected, spoken);
  const aligned = [];
  let lastSpokenEnd = 0;
  let pendingRepeat = false;
  for (const operation of operations) {
    if (operation.type === "match" || operation.type === "sub") {
      const gap = operation.spoken.startMs - lastSpokenEnd;
      let status = operation.type === "match" ? "ok" : "substituted";
      if (status === "ok" && pendingRepeat) status = "repeated";
      if (status === "ok" && gap > LONG_PAUSE_MS) status = "long_pause";
      pendingRepeat = false;
      aligned.push({
        position: operation.expected.position,
        expected: operation.expected.raw,
        heard: operation.spoken.raw,
        status,
        startMs: operation.spoken.startMs,
        endMs: operation.spoken.endMs,
        phonemeTag: null,
        sentenceIndex: operation.expected.sentenceIndex
      });
      lastSpokenEnd = Math.max(lastSpokenEnd, operation.spoken.endMs);
      continue;
    }
    if (operation.type === "del") {
      pendingRepeat = false;
      aligned.push({
        position: operation.expected.position,
        expected: operation.expected.raw,
        heard: null,
        status: "omitted",
        startMs: null,
        endMs: null,
        phonemeTag: null,
        sentenceIndex: operation.expected.sentenceIndex
      });
      continue;
    }
    const previous = aligned[aligned.length - 1];
    const next = expected[aligned.length];
    const normalized = normalizeWord(operation.spoken.raw);
    if (previous && normalized === normalizeWord(previous.expected)) {
      if (previous.status === "ok" || previous.status === "long_pause") {
        previous.status = "repeated";
      }
    } else if (next && normalized === next.normalized) {
      pendingRepeat = true;
    } else if (previous && previous.status === "ok") {
      previous.status = "hesitation";
    }
    lastSpokenEnd = Math.max(lastSpokenEnd, operation.spoken.endMs);
  }
  return aligned;
}
function buildSentencePpm(aligned, expected) {
  if (expected.length === 0) return [];
  const sentenceCount = Math.max(...expected.map((word) => word.sentenceIndex)) + 1;
  const sentences = [];
  for (let position = 0; position < sentenceCount; position += 1) {
    const words = aligned.filter((word) => word.sentenceIndex === position);
    const correct = words.filter(
      (word) => word.status !== "omitted" && word.status !== "substituted"
    ).length;
    const timed = words.filter((word) => word.startMs !== null && word.endMs !== null);
    const first = timed[0];
    const last = timed[timed.length - 1];
    const durationSec = first && last ? Math.max(0, ((last.endMs ?? 0) - (first.startMs ?? 0)) / 1e3) : 0;
    const ppm = durationSec > 0 ? correct / durationSec * 60 : 0;
    sentences.push({ position, ppm: Math.round(ppm * 100) / 100 });
  }
  return sentences;
}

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

// server/lib/phonemes.ts
function detectPhonemeTags(word) {
  const normalized = normalizeWord(word);
  if (!normalized) return [];
  const tags = [];
  if (normalized.includes("rr")) tags.push("rr");
  if (normalized.startsWith("r")) tags.push("R");
  if (normalized.includes("ch")) tags.push("CH");
  if (normalized.includes("s")) tags.push("S");
  return tags;
}
function choosePhonemeTag(word, focusTag) {
  const tags = detectPhonemeTags(word);
  if (tags.length === 0) return null;
  if (focusTag && tags.includes(focusTag)) {
    return focusTag;
  }
  return tags[0] ?? null;
}
function annotatePhonemes(aligned, focusTag) {
  for (const word of aligned) {
    word.phonemeTag = choosePhonemeTag(word.expected, focusTag);
  }
  return aligned;
}
function aggregatePhonemeErrors(aligned) {
  const counts = /* @__PURE__ */ new Map();
  for (const word of aligned) {
    if (word.status !== "omitted" && word.status !== "substituted") continue;
    if (!word.phonemeTag) continue;
    counts.set(word.phonemeTag, (counts.get(word.phonemeTag) ?? 0) + 1);
  }
  return [...counts.entries()].map(([phonemeTag, count]) => ({ phonemeTag, count })).sort((a, b) => b.count - a.count);
}

// server/lib/rate-limit.ts
var buckets = /* @__PURE__ */ new Map();
function checkRateLimit(userId, limit, windowMs = 36e5, now = Date.now()) {
  const cutoff = now - windowMs;
  const timestamps = (buckets.get(userId) ?? []).filter((timestamp) => timestamp > cutoff);
  if (timestamps.length >= limit) {
    buckets.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  buckets.set(userId, timestamps);
  return true;
}

// server/lib/scoring.ts
function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}
function round2(value) {
  return Math.round(value * 100) / 100;
}
function countsAsCorrect(status) {
  return status !== "omitted" && status !== "substituted";
}
function computePpm(correctWords, durationSec) {
  if (durationSec <= 0) return 0;
  return round2(correctWords / durationSec * 60);
}
function computeAccuracy(aligned) {
  if (aligned.length === 0) return 0;
  const correct = aligned.filter((word) => countsAsCorrect(word.status)).length;
  return round2(correct / aligned.length * 100);
}
function computePausesScore(aligned, durationSec) {
  const longPauses = aligned.filter((word) => word.status === "long_pause").length;
  const hesitations = aligned.filter((word) => word.status === "hesitation").length;
  const repetitions = aligned.filter((word) => word.status === "repeated").length;
  const timed = aligned.filter((word) => word.startMs !== null && word.endMs !== null).sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));
  let silenceMs = 0;
  for (let index = 1; index < timed.length; index += 1) {
    const previousEnd = timed[index - 1]?.endMs ?? 0;
    const currentStart = timed[index]?.startMs ?? 0;
    silenceMs += Math.max(0, currentStart - previousEnd);
  }
  const silenceRatio = durationSec > 0 ? silenceMs / (durationSec * 1e3) : 0;
  const silencePenalty = clamp((silenceRatio - 0.2) * 100, 0, 30);
  const score = 100 - longPauses * 10 - hesitations * 4 - repetitions * 3 - silencePenalty;
  return Math.round(clamp(score));
}
function punctuationPauseScore(aligned) {
  const sentences = /* @__PURE__ */ new Map();
  for (const word of aligned) {
    if (word.startMs === null || word.endMs === null) continue;
    const group = sentences.get(word.sentenceIndex) ?? [];
    group.push(word);
    sentences.set(word.sentenceIndex, group);
  }
  const ordered = [...sentences.entries()].sort(([a], [b]) => a - b).map(([, words]) => words.sort((a, b) => a.position - b.position));
  const deviations = [];
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]?.[ordered[index - 1].length - 1];
    const current = ordered[index]?.[0];
    if (!previous || !current) continue;
    const gap = (current.startMs ?? 0) - (previous.endMs ?? 0);
    deviations.push(Math.abs(gap - 300));
  }
  if (deviations.length === 0) return 85;
  const average = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
  return Math.round(clamp(100 - average / 20));
}
function computeIntonationScore(aligned, sentencePpm) {
  const values = sentencePpm.map((sentence) => sentence.ppm).filter((ppm) => ppm > 0);
  let rhythmScore = 85;
  if (values.length >= 2) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
    const deviation = Math.sqrt(variance);
    const coefficient = mean > 0 ? deviation / mean : 0;
    rhythmScore = clamp(100 - coefficient * 100);
  }
  return Math.round(clamp(rhythmScore * 0.6 + punctuationPauseScore(aligned) * 0.4));
}
function computeFluencyScore(ppm, targetPpm, accuracy) {
  if (targetPpm > 0) return Math.round(clamp(ppm / targetPpm * 100));
  return Math.round(clamp(accuracy));
}
function scoreReading({
  aligned,
  sentencePpm,
  durationSec,
  targetPpm,
  phonemeErrors
}) {
  const totalWords = aligned.length;
  const correctWords = aligned.filter((word) => countsAsCorrect(word.status)).length;
  const longPauses = aligned.filter((word) => word.status === "long_pause").length;
  const ppm = computePpm(correctWords, durationSec);
  const accuracy = computeAccuracy(aligned);
  const phonemeErrorCount = phonemeErrors.reduce((sum, error) => sum + error.count, 0);
  const pronunciationScore = Math.round(
    clamp(accuracy - Math.min(25, phonemeErrorCount * 2))
  );
  const pausesScore = computePausesScore(aligned, durationSec);
  const intonationScore = computeIntonationScore(aligned, sentencePpm);
  const fluencyScore = computeFluencyScore(ppm, targetPpm, accuracy);
  return {
    ppm,
    accuracy,
    pronunciationScore,
    intonationScore,
    pausesScore,
    fluencyScore,
    correctWords,
    totalWords,
    longPauses
  };
}

// server/lib/speech/provider.ts
var SpeechProviderError = class extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "SpeechProviderError";
  }
  status;
  code;
};

// server/lib/speech/groq.ts
var GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function extensionForMimeType(mimeType) {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "m4a";
  if (mimeType.includes("aac")) return "aac";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mpeg")) return "mp3";
  return "webm";
}
function parseGroqVerboseResponse(payload) {
  const response = payload ?? {};
  const text = typeof response.text === "string" ? response.text.trim() : "";
  const words = (response.words ?? []).map((word) => ({
    word: typeof word.word === "string" ? word.word.trim() : "",
    start: Number(word.start),
    end: Number(word.end)
  })).filter(
    (word) => word.word.length > 0 && Number.isFinite(word.start) && Number.isFinite(word.end) && word.end >= word.start
  );
  if (!text || words.length === 0) {
    throw new SpeechProviderError(
      "La transcripci\xF3n no devolvi\xF3 palabras con tiempos.",
      502,
      "empty_transcription"
    );
  }
  return {
    text,
    words,
    language: response.language,
    durationSec: typeof response.duration === "number" && Number.isFinite(response.duration) ? response.duration : void 0
  };
}
function buildFormData(audio, mimeType, model, language) {
  const form = new FormData();
  const blob = new Blob([audio], { type: mimeType || "audio/webm" });
  form.append("file", blob, `audio.${extensionForMimeType(mimeType)}`);
  form.append("model", model);
  form.append("language", language);
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  form.append("timestamp_granularities[]", "word");
  return form;
}
async function readErrorDetail(response) {
  try {
    const payload = await response.json();
    return payload.error?.message ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}
function createGroqProvider({
  apiKey,
  model,
  timeoutMs
}) {
  return {
    name: "groq",
    async transcribe({ audio, mimeType, language }) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch(GROQ_URL, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}` },
            body: buildFormData(audio, mimeType, model, language),
            signal: AbortSignal.timeout(timeoutMs)
          });
          if (response.ok) {
            const payload = await response.json();
            return parseGroqVerboseResponse(payload);
          }
          const detail = await readErrorDetail(response);
          if ((response.status === 429 || response.status >= 500) && attempt < 2) {
            await delay(600 * 2 ** attempt);
            continue;
          }
          throw new SpeechProviderError(
            `Groq no pudo transcribir el audio: ${detail}`,
            response.status,
            "provider_error"
          );
        } catch (error) {
          if (error instanceof SpeechProviderError) throw error;
          if (attempt < 2) {
            await delay(600 * 2 ** attempt);
            continue;
          }
        }
      }
      throw new SpeechProviderError(
        "No pudimos conectar con el servicio de transcripci\xF3n.",
        502,
        "network_error"
      );
    }
  };
}

// server/lib/speech/index.ts
function createSpeechProvider() {
  const env = getEnv();
  switch (env.SPEECH_PROVIDER) {
    case "groq":
      return createGroqProvider({
        apiKey: env.GROQ_API_KEY,
        model: env.GROQ_STT_MODEL,
        timeoutMs: env.GROQ_STT_TIMEOUT_MS
      });
  }
  throw new Error(`Proveedor de voz no soportado: ${env.SPEECH_PROVIDER}`);
}

// server/lib/supabase.ts
import { createClient } from "@supabase/supabase-js";
var adminClient = null;
var publicClient = null;
function getAdminClient() {
  if (!adminClient) {
    const env = getEnv();
    adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return adminClient;
}
function getPublicClient() {
  if (!publicClient) {
    const env = getEnv();
    publicClient = createClient(
      env.SUPABASE_URL,
      env.SUPABASE_PUBLISHABLE_KEY,
      {
        auth: { persistSession: false, autoRefreshToken: false }
      }
    );
  }
  return publicClient;
}

// server/entries/analyze.ts
var MAX_EXPECTED_WORDS = 1e3;
var MAX_SPOKEN_WORDS = 2e3;
var PROCESSING_TIMEOUT_MS = 10 * 6e4;
var bodySchema = z2.object({
  readingId: z2.string().uuid(),
  audioPath: z2.string().min(1).max(512)
});
function round22(value) {
  return Math.round(value * 100) / 100;
}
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
function mimeTypeFromPath(path) {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  const map = {
    webm: "audio/webm",
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    aac: "audio/aac",
    ogg: "audio/ogg",
    wav: "audio/wav",
    mp3: "audio/mpeg"
  };
  return map[extension] ?? "audio/webm";
}
async function getTargetPpm(admin, studentId) {
  const { data: profile } = await admin.from("profiles").select("course_id").eq("id", studentId).maybeSingle();
  if (!profile?.course_id) return 0;
  const { data: goal } = await admin.from("course_goals").select("target_ppm").eq("course_id", profile.course_id).maybeSingle();
  return goal?.target_ppm ?? 0;
}
async function loadExistingResult(admin, readingId) {
  const { data: reading, error: readingError } = await admin.from("readings").select(
    "id, student_id, text_id, duration_sec, ppm, accuracy, pronunciation_score, intonation_score, pauses_score, fluency_score"
  ).eq("id", readingId).maybeSingle();
  if (readingError || !reading) {
    throw new ApiError(404, "reading_not_found", "No encontramos tu lectura.");
  }
  const [textResult, wordsResult, sentencesResult, errorsResult] = await Promise.all([
    admin.from("texts").select("body").eq("id", reading.text_id).maybeSingle(),
    admin.from("reading_words").select("position, expected, heard, status, start_ms, end_ms, phoneme_tag").eq("reading_id", readingId).order("position", { ascending: true }),
    admin.from("reading_sentences").select("position, ppm").eq("reading_id", readingId).order("position", { ascending: true }),
    admin.from("phoneme_errors").select("phoneme_tag, count").eq("reading_id", readingId)
  ]);
  if (textResult.error || wordsResult.error || sentencesResult.error || errorsResult.error) {
    throw new ApiError(500, "result_lookup_failed", "No pudimos cargar tu resultado.");
  }
  const text = textResult.data;
  const words = wordsResult.data;
  const sentences = sentencesResult.data;
  const errors = errorsResult.data;
  const expected = text ? buildExpectedWords(text.body) : [];
  const sentenceByPosition = new Map(
    expected.map((word) => [word.position, word.sentenceIndex])
  );
  const mappedWords = (words ?? []).map((word) => ({
    position: word.position,
    expected: word.expected,
    heard: word.heard,
    status: word.status,
    startMs: word.start_ms,
    endMs: word.end_ms,
    phonemeTag: word.phoneme_tag,
    sentenceIndex: sentenceByPosition.get(word.position) ?? 0
  }));
  const metrics = {
    ppm: Number(reading.ppm ?? 0),
    accuracy: Number(reading.accuracy ?? 0),
    pronunciationScore: reading.pronunciation_score ?? 0,
    intonationScore: reading.intonation_score ?? 0,
    pausesScore: reading.pauses_score ?? 0,
    fluencyScore: reading.fluency_score ?? 0
  };
  return {
    readingId,
    status: "done",
    metrics,
    words: mappedWords,
    sentences: (sentences ?? []).map((sentence) => ({
      position: sentence.position,
      ppm: Number(sentence.ppm)
    })),
    phonemeErrors: (errors ?? []).map((error) => ({
      phonemeTag: error.phoneme_tag,
      count: Number(error.count)
    })),
    durationSec: Number(reading.duration_sec ?? 0),
    correctWords: mappedWords.filter((word) => countsAsCorrect(word.status)).length,
    totalWords: mappedWords.length,
    longPauses: mappedWords.filter((word) => word.status === "long_pause").length,
    targetPpm: await getTargetPpm(admin, reading.student_id)
  };
}
async function runAnalysis(input) {
  if (input.method !== "POST") {
    throw new ApiError(405, "method_not_allowed", "M\xE9todo no permitido.");
  }
  const token = extractBearer(input.authorization);
  if (!token) {
    throw new ApiError(401, "unauthorized", "Inicia sesi\xF3n para analizar tu lectura.");
  }
  const parsedBody = bodySchema.safeParse(parseBody(input.body));
  if (!parsedBody.success) {
    throw new ApiError(400, "invalid_body", "Faltan datos para analizar la lectura.");
  }
  const env = getEnv();
  const { data: userData, error: userError } = await getPublicClient().auth.getUser(token);
  if (userError || !userData.user) {
    throw new ApiError(401, "invalid_token", "Tu sesi\xF3n expir\xF3. Vuelve a iniciar sesi\xF3n.");
  }
  const userId = userData.user.id;
  if (!checkRateLimit(userId, env.ANALYZE_RATE_LIMIT_PER_HOUR)) {
    throw new ApiError(
      429,
      "rate_limited",
      "Hiciste muchos an\xE1lisis seguidos. Espera un momento e int\xE9ntalo de nuevo."
    );
  }
  const admin = getAdminClient();
  const { data: reading, error: readingError } = await admin.from("readings").select("id, student_id, text_id, audio_path, status, duration_sec, updated_at").eq("id", parsedBody.data.readingId).eq("student_id", userId).maybeSingle();
  if (readingError) {
    throw new ApiError(500, "reading_lookup_failed", "No pudimos cargar tu lectura.");
  }
  if (!reading) {
    throw new ApiError(404, "reading_not_found", "No encontramos tu lectura.");
  }
  if (!reading.audio_path || reading.audio_path !== parsedBody.data.audioPath) {
    throw new ApiError(400, "audio_mismatch", "El audio no corresponde a la lectura.");
  }
  const audioPath = reading.audio_path;
  if (reading.status === "done") {
    return { status: 200, body: await loadExistingResult(admin, reading.id) };
  }
  if (reading.status === "processing") {
    const updatedAt = new Date(reading.updated_at).getTime();
    if (Date.now() - updatedAt < PROCESSING_TIMEOUT_MS) {
      throw new ApiError(
        409,
        "already_processing",
        "Tu lectura ya se est\xE1 analizando. Espera un momento."
      );
    }
  }
  const { error: markError } = await admin.from("readings").update({ status: "processing", error_message: null }).eq("id", reading.id);
  if (markError) {
    throw new ApiError(500, "reading_update_failed", "No pudimos iniciar el an\xE1lisis.");
  }
  try {
    const [{ data: text, error: textError }, targetPpm] = await Promise.all([
      admin.from("texts").select("id, body, focus_tag").eq("id", reading.text_id).maybeSingle(),
      getTargetPpm(admin, userId)
    ]);
    if (textError || !text) {
      throw new ApiError(500, "text_not_found", "No encontramos el texto de tu lectura.");
    }
    const { data: audioBlob, error: downloadError } = await admin.storage.from(env.SUPABASE_AUDIO_BUCKET).download(audioPath);
    if (downloadError || !audioBlob) {
      throw new ApiError(500, "audio_download_failed", "No pudimos descargar tu audio.");
    }
    if (audioBlob.size > env.MAX_AUDIO_SIZE_MB * 1024 * 1024) {
      throw new ApiError(413, "audio_too_large", "El audio es demasiado grande.");
    }
    const audio = await audioBlob.arrayBuffer();
    const provider = createSpeechProvider();
    const transcription = await provider.transcribe({
      audio,
      mimeType: audioBlob.type || mimeTypeFromPath(audioPath),
      language: env.GROQ_STT_LANGUAGE
    });
    const expected = buildExpectedWords(text.body);
    if (expected.length === 0) {
      throw new ApiError(422, "empty_text", "El texto no tiene palabras para analizar.");
    }
    if (expected.length > MAX_EXPECTED_WORDS) {
      throw new ApiError(422, "text_too_long", "El texto es demasiado largo.");
    }
    const spoken = toSpokenWords(transcription.words);
    if (spoken.length > MAX_SPOKEN_WORDS) {
      throw new ApiError(
        422,
        "transcription_too_long",
        "La transcripci\xF3n es demasiado larga."
      );
    }
    const aligned = annotatePhonemes(alignWords(expected, spoken), text.focus_tag);
    const sentencePpm = buildSentencePpm(aligned, expected);
    const phonemeErrors = aggregatePhonemeErrors(aligned);
    const lastWordEnd = spoken[spoken.length - 1]?.endMs ?? 0;
    const durationSec = transcription.durationSec ?? (reading.duration_sec && reading.duration_sec > 0 ? reading.duration_sec : lastWordEnd / 1e3);
    const score = scoreReading({
      aligned,
      sentencePpm,
      durationSec,
      targetPpm,
      phonemeErrors
    });
    const [
      { error: deleteWordsError },
      { error: deleteSentencesError },
      { error: deletePhonemesError }
    ] = await Promise.all([
      admin.from("reading_words").delete().eq("reading_id", reading.id),
      admin.from("reading_sentences").delete().eq("reading_id", reading.id),
      admin.from("phoneme_errors").delete().eq("reading_id", reading.id)
    ]);
    if (deleteWordsError || deleteSentencesError || deletePhonemesError) {
      throw new ApiError(
        500,
        "previous_result_cleanup_failed",
        "No pudimos actualizar tu an\xE1lisis."
      );
    }
    const wordRows = aligned.map((word) => ({
      reading_id: reading.id,
      position: word.position,
      expected: word.expected,
      heard: word.heard,
      status: word.status,
      start_ms: word.startMs,
      end_ms: word.endMs,
      phoneme_tag: word.phonemeTag
    }));
    if (wordRows.length > 0) {
      const { error } = await admin.from("reading_words").insert(wordRows);
      if (error) {
        throw new ApiError(500, "words_save_failed", "No pudimos guardar el desglose.");
      }
    }
    if (sentencePpm.length > 0) {
      const { error } = await admin.from("reading_sentences").insert(
        sentencePpm.map((sentence) => ({
          reading_id: reading.id,
          position: sentence.position,
          ppm: sentence.ppm
        }))
      );
      if (error) {
        throw new ApiError(500, "sentences_save_failed", "No pudimos guardar el ritmo.");
      }
    }
    if (phonemeErrors.length > 0) {
      const { error } = await admin.from("phoneme_errors").insert(
        phonemeErrors.map((error2) => ({
          student_id: userId,
          reading_id: reading.id,
          phoneme_tag: error2.phonemeTag,
          count: error2.count
        }))
      );
      if (error) {
        throw new ApiError(500, "phonemes_save_failed", "No pudimos guardar los fonemas.");
      }
    }
    const { error: updateError } = await admin.from("readings").update({
      status: "done",
      ppm: score.ppm,
      accuracy: score.accuracy,
      pronunciation_score: score.pronunciationScore,
      intonation_score: score.intonationScore,
      pauses_score: score.pausesScore,
      fluency_score: score.fluencyScore,
      duration_sec: round22(durationSec),
      error_message: null
    }).eq("id", reading.id);
    if (updateError) {
      throw new ApiError(500, "reading_update_failed", "No pudimos guardar el resultado.");
    }
    const metrics = {
      ppm: score.ppm,
      accuracy: score.accuracy,
      pronunciationScore: score.pronunciationScore,
      intonationScore: score.intonationScore,
      pausesScore: score.pausesScore,
      fluencyScore: score.fluencyScore
    };
    const result = {
      readingId: reading.id,
      status: "done",
      metrics,
      words: aligned,
      sentences: sentencePpm,
      phonemeErrors,
      durationSec: round22(durationSec),
      correctWords: score.correctWords,
      totalWords: score.totalWords,
      longPauses: score.longPauses,
      targetPpm
    };
    return { status: 200, body: result };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    await admin.from("readings").update({ status: "failed", error_message: message.slice(0, 500) }).eq("id", reading.id);
    if (error instanceof ApiError) throw error;
    if (error instanceof SpeechProviderError) {
      throw new ApiError(
        502,
        "speech_failed",
        "No pudimos transcribir tu audio. Int\xE9ntalo de nuevo."
      );
    }
    throw error;
  }
}
async function handleAnalyze(input) {
  try {
    return await runAnalysis(input);
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code }
      };
    }
    console.error("[api/analyze]", error);
    return {
      status: 500,
      body: {
        error: "No pudimos analizar tu lectura. Int\xE9ntalo de nuevo.",
        code: "internal_error"
      }
    };
  }
}
async function handler(request, response) {
  const result = await handleAnalyze({
    method: request.method ?? "GET",
    authorization: request.headers.authorization,
    body: request.body
  });
  response.status(result.status).json(result.body);
}
export {
  handler as default,
  handleAnalyze
};
