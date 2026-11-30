# Lectura Veloz

App web para desarrollar la fluidez lectora en educación básica (1° a 6° básico, Chile).
Feedback visual en vivo mientras el estudiante lee y análisis detallado al terminar.

## Estado

- [x] **Fase 1** — Proyecto base, diseño, Auth, perfiles y selección de curso.
- [x] **Fase 2** — Esquema completo, RLS, seed y biblioteca de textos.
- [x] **Fase 3** — Grabación de audio, feedback en vivo y subida a Storage.
- [x] **Fase 4** — `/api/analyze` con Groq/Whisper, alineación y scoring.
- [x] **Fase 5** — Resultados, desglose, gráfico por oración e historial.
- [x] **Fase 6** — Errores recurrentes y recomendaciones por fonema.
- [x] **Fase 7** — Metas, racha, medallas y rankings grupales.
- [x] **Fase 8** — Panel docente: metas, textos y reportes con PDF mensual.
- [ ] Fase 9 — Accesibilidad, privacidad y hardening (fuera del MVP).
- [x] **Deploy MVP** — Configuración de Vercel, SPA, funciones y variables.

## Stack

React + Vite + TypeScript, React Router, TanStack Query, Tailwind CSS, Supabase
(Postgres, Auth, Storage, RLS), funciones serverless en Vercel y Vitest.

## Configuración local

### 1. Dependencias

```bash
npm install
```

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Completa `.env.local`:

- `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`: Project URL y **Publishable key**
  (Dashboard → Settings → API Keys). La publishable reemplaza a la antigua `anon`.
- `VITE_SUPABASE_AUDIO_BUCKET`: nombre del bucket privado de audios (`readings`).
- `SUPABASE_SECRET_KEY`: **Secret key** (solo servidor; nunca en el navegador).
- `SUPABASE_PUBLISHABLE_KEY`: la misma publishable, para verificar JWT en `/api`.
- `GROQ_API_KEY`: `https://console.groq.com/keys` (plan gratuito, sin tarjeta).
- `GROQ_STT_MODEL`: opcional, por defecto `whisper-large-v3`.
- `GROQ_STT_LANGUAGE`: opcional, por defecto `es`.
- `SPEECH_PROVIDER`: opcional, `groq` por defecto.
- `MAX_AUDIO_SIZE_MB`: opcional, por defecto `25`.
- `ANALYZE_RATE_LIMIT_PER_HOUR`: opcional, por defecto `20` análisis por usuario/hora.
- `CRON_SECRET`: genera uno con `openssl rand -hex 32`.

### 3. Base de datos

En Supabase → SQL Editor, ejecuta en orden:

1. `supabase/migrations/0001_phase1_auth_profiles.sql`
2. `supabase/migrations/0002_phase2_texts_readings.sql`
3. `supabase/migrations/0003_phase3_storage_policies.sql`
4. `supabase/migrations/0004_phase6_recommendations.sql`
5. `supabase/migrations/0005_phase7_gamification.sql`
6. `supabase/migrations/0006_phase8_teacher_panel.sql`
7. `supabase/seed.sql`

El seed crea el colegio demo, 18 cursos (1° a 6°, secciones A/B/C), las metas de
PPM, 24 textos de biblioteca (con refuerzo de R, rr, S y CH) y 8 medallas.
Es idempotente: puedes volver a ejecutarlo sin duplicar datos.

Para crear los usuarios de prueba (docente y estudiante) después de aplicar las
migraciones:

```bash
npm run seed:demo
```

Credenciales:

- Docente: `docente@demo.cl` / `Demo1234!` (4° básico A)
- Estudiante: `estudiante@demo.cl` / `Demo1234!` (4° básico A)

### 4. Auth

En Supabase → Authentication → URL Configuration:

- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173/**` y `https://TU-APP.vercel.app/**`

**Desactiva `Confirm email`** en Authentication → Sign In / Providers → Email.
Ahora mismo no hay correo configurado para la app, así que el registro debe entrar
directo. La pantalla "Revisa tu correo" queda solo como respaldo por si más adelante
vuelves a activar la confirmación.

### 5. Storage

Crea un bucket **privado** llamado `readings` (Storage → New bucket). En este proyecto
ya fue creado por API con límite de 25 MB por archivo. La migración `0003` agrega las
políticas para que cada estudiante solo acceda a su carpeta `{user_id}/...`.

### 6. Desarrollo

```bash
npm run dev:all
```

Esto levanta Vite en `http://localhost:5173` y la API local en
`http://localhost:8787`. Vite redirige `/api/*` al servidor local, así que la app
funciona igual que en Vercel. Si solo necesitas la interfaz:

```bash
npm run dev
```

Sin `dev:api`, el análisis final responde error de conexión.

## Scripts

| Comando             | Descripción                      |
| ------------------- | -------------------------------- |
| `npm run dev`       | Solo interfaz (Vite)             |
| `npm run dev:api`   | Solo API local en el puerto 8787 |
| `npm run dev:all`   | Interfaz + API local             |
| `npm run build`     | Typecheck + build de producción  |
| `npm run build:api` | Bundles autónomos de `api/`      |
| `npm run preview`   | Previsualiza el build            |
| `npm run lint`      | ESLint                           |
| `npm run typecheck` | TypeScript estricto              |
| `npm test`          | Vitest                           |
| `npm run format`    | Prettier                         |
| `npm run seed:demo` | Crea docente y estudiante demo   |

## Deploy en Vercel

`vercel.json` ya define el framework Vite, el build, la salida `dist`, el fallback de
rutas SPA, headers básicos y `maxDuration` de las funciones. `.vercelignore` excluye
tests, migraciones y archivos locales del despliegue.

> En el plan Hobby, Vercel limita a 12 funciones por deployment. Por eso `api/` solo
> contiene los dos endpoints generados (`analyze.mjs` y `report-pdf.mjs`).
>
> Vercel no empaqueta de forma fiable los imports relativos que salen de `api/`, lo que
> produce `FUNCTION_INVOCATION_FAILED` en runtime. Para evitarlo, `npm run build:api`
> usa esbuild para inlinear todo el código local en `api/analyze.mjs` y
> `api/report-pdf.mjs`; solo quedan imports de paquetes (`zod`, `@supabase/supabase-js`,
> `pdf-lib`). El código fuente vive en `server/entries/` y `server/lib/`.

1. Sube el repo a GitHub/GitLab e importa el proyecto en Vercel. Detectará Vite; no
   cambies el build (`npm run build`) ni el output (`dist`).
2. Configura estas Environment Variables en Vercel (Production y Preview):

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_AUDIO_BUCKET=readings`
   - `VITE_APP_URL=https://TU-APP.vercel.app`
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_AUDIO_BUCKET=readings`
   - `SPEECH_PROVIDER=groq`
   - `GROQ_API_KEY`
   - `GROQ_STT_MODEL=whisper-large-v3`
   - `GROQ_STT_LANGUAGE=es`
   - `GROQ_STT_TIMEOUT_MS=45000`
   - `MAX_AUDIO_SIZE_MB=25`
   - `MAX_AUDIO_DURATION_SEC=180`
   - `ANALYZE_RATE_LIMIT_PER_HOUR=20`
   - `CRON_SECRET`

3. En Supabase → Authentication → URL Configuration, agrega la URL de producción:

   - Site URL: `https://TU-APP.vercel.app`
   - Redirect URLs: `https://TU-APP.vercel.app/**`
   - Mantén `http://localhost:5173/**` para desarrollo.

4. Aplica las migraciones `0001` a `0006` en el Supabase de producción. No ejecutes
   `npm run seed:demo` en producción salvo que quieras los datos de demostración.
5. Despliega desde el dashboard de Vercel o con CLI:

   ```bash
   npx vercel
   npx vercel --prod
   ```

6. Smoke test recomendado: login, biblioteca, grabar/analizar una lectura, panel
   docente, cambiar la meta, crear un texto y descargar el PDF mensual.
7. Si cambias una variable `VITE_*`, vuelve a desplegar: Vite las inyecta en tiempo de
   build.

## Estructura

```text
src/
  components/layout/   AppShell, navegación, layouts por rol
  components/ui/       Button, Card, Field, ProgressBar, Avatar, Alert…
  features/auth/       AuthProvider, guards de sesión y rol
  features/profile/    API de perfiles, cursos y selector de curso
  features/reading/    Grabación, ondas, Web Speech, resultados y desglose
  features/texts/      API, hooks, tarjeta y utilidades de textos
  lib/                 Supabase client, env, utilidades
  pages/               Landing, login, onboarding, inicio, biblioteca, resultados, docente
  types/               Tipos de base de datos
api/
  analyze.mjs          Bundle autónomo de POST /api/analyze
  report-pdf.mjs       Bundle autónomo de POST /api/report-pdf (informe mensual)
server/
  entries/             Handlers fuente de los endpoints
  lib/                 Alineación, scoring, fonemas, rate limit y proveedor STT
supabase/
  migrations/          Migraciones versionadas
  seed.sql             Colegio, cursos, metas, textos y medallas demo
scripts/
  build-api.mjs        Genera los bundles autónomos de api/
  dev-api.ts           Servidor local de /api/analyze y /api/report-pdf
  seed-demo-users.mjs  Usuarios demo vía Admin API
vercel.json            maxDuration de las funciones de análisis y PDF
```

## Decisiones de arquitectura

- **Feedback en vivo:** Web Speech API (`SpeechRecognition` con `interimResults`) en el
  navegador para resaltar palabras y estimar PPM al instante. El audio se graba en
  paralelo con MediaRecorder y, al terminar, `/api/analyze` con Groq/Whisper calcula el
  resultado definitivo. Web Speech se usa en Chrome/Chromebooks; si no está disponible,
  la app cae a ondas + cronómetro + análisis final.
- **Formatos de audio:** se prefiere WebM/Opus y se hace fallback a MP4/AAC para Safari
  y otros navegadores. El audio se sube al bucket privado antes de crear la lectura.
- **Groq Whisper** (`whisper-large-v3`) entrega timestamps por palabra en español y tiene
  plan gratuito. El proveedor queda detrás de una interfaz `SpeechProvider`.
- **Análisis final:** `POST /api/analyze` recibe `{ readingId, audioPath }`, verifica el
  JWT y la propiedad de la lectura, descarga el audio privado y transcribe con Groq.
  Luego alinea las palabras esperadas con las habladas (Needleman-Wunsch), calcula PPM,
  precisión, pausas, entonación, fluidez y pronunciación, y guarda el desglose en
  `reading_words`, `reading_sentences` y `phoneme_errors`. La lectura pasa a `processing`,
  `done` o `failed`; si ya está `done`, el endpoint devuelve el resultado guardado.
- **Resultados:** la pantalla `/app/leer/:textId/resultado/:readingId` se alimenta desde
  Supabase (RLS), así que se puede recargar o abrir después. Incluye PPM animado, barra
  hacia la meta, puntajes, PPM por oración y texto coloreado. `/app/analisis` lista las
  últimas lecturas con promedio y mejor marca.
- **Panel docente:** metas editables por curso, CRUD y archivo de textos, reporte
  agregado por mes vía RPC `get_teacher_course_report` y descarga PDF con `pdf-lib`.
  El RPC valida que el docente sea dueño del curso y RLS protege los datos.
- **Límites:** 25 MB por audio, 1.000 palabras esperadas, 2.000 palabras transcritas y 20
  análisis por usuario/hora en memoria. El rate limit es por instancia; para producción
  masiva conviene moverlo a una tabla o a Upstash.
- **Claves nuevas de Supabase:** publishable/secret (`sb_...`), no JWT. La secret key
  nunca sale del servidor.

## Seguridad

- RLS activo en todas las tablas.
- El rol no se puede cambiar desde el cliente: solo se otorgan permisos de actualización
  sobre `full_name`, `avatar`, `school_id` y `course_id`.
- Docentes ven únicamente perfiles de estudiantes de sus cursos.
- Audios en bucket privado: cada estudiante solo puede leer, subir o borrar archivos de
  su carpeta `{user_id}/...`.
- `.env.local` está ignorado por git; `.env.example` solo contiene placeholders.
- Privacidad de menores: retención de audios configurable (30 días por defecto) y
  borrado programado en la Fase 9.

## Prueba manual de la Fase 1

1. Regístrate como estudiante.
2. Elige curso y sección (por ejemplo, 3° básico A).
3. Revisa el inicio: saludo, curso y meta de PPM (120 para 3°).
4. Cambia tu avatar o curso desde Perfil.
5. Cierra sesión y vuelve a entrar.
6. Regístrate como docente y verifica que `/docente` esté protegido por rol.

## Prueba manual de la Fase 2

1. Aplica `0002_phase2_texts_readings.sql` y vuelve a ejecutar `seed.sql`.
2. Ejecuta `npm run seed:demo` y entra como `estudiante@demo.cl`.
3. En Inicio deben aparecer los primeros textos de 4° básico.
4. Abre "Ver todos" y prueba los filtros por nivel y refuerzo (R, rr, S, CH).
5. Busca un texto por título y abre su detalle.
6. Verifica que el botón "Comenzar lectura" abra la pantalla de grabación.
7. Entra como `docente@demo.cl` y confirma que el panel docente sigue protegido.

## Prueba manual de la Fase 3

1. Aplica `0003_phase3_storage_policies.sql` en Supabase.
2. Entra como `estudiante@demo.cl` y abre un texto.
3. Presiona "Comenzar lectura" y acepta el permiso del micrófono.
4. Verifica el cronómetro, las ondas y, en Chrome/Chromebook, el PPM aproximado y el
   resaltado de palabras en vivo. La tarjeta muestra la transcripción detectada; si no
   avanza, usa "Reintentar feedback en vivo" (requiere permiso de micrófono).
5. Lee en voz alta y presiona "Detener y guardar".
6. Confirma el mensaje "¡Grabación guardada!".
7. En Supabase → Storage → `readings`, verifica el archivo en `{user_id}/{reading_id}`.
8. En Table Editor → `readings`, verifica la fila con `status = pending` y
   `audio_path` apuntando al archivo.
9. Prueba negar el permiso del micrófono y confirma el mensaje de error.
10. Deja correr una grabación hasta los 3 minutos y verifica el corte automático.

## Prueba manual de la Fase 4

1. Confirma que `.env.local` tenga `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`,
   `GROQ_API_KEY` y `GROQ_STT_MODEL`.
2. Ejecuta `npm run dev:all` y entra como `estudiante@demo.cl` / `Demo1234!`.
3. Abre un texto y graba una lectura de al menos 5 palabras.
4. Al guardar, la pantalla debe pasar por "Analizando tu lectura…" y luego mostrar PPM,
   precisión, fluidez, pronunciación, pausas y entonación.
5. Revisa en Supabase que `readings.status` sea `done`, y que existan filas en
   `reading_words`, `reading_sentences` y `phoneme_errors`.
6. Si repites la llamada para la misma lectura ya analizada, el endpoint devuelve el
   resultado guardado sin volver a transcribir.
7. Si Groq falla, la lectura queda en `failed` con `error_message` y la app ofrece
   "Reintentar análisis" sin volver a subir el audio.
8. Prueba `npm test` para validar alineación, scoring, fonemas, rate limit y parseo de
   Groq.

## Prueba manual de la Fase 5

1. Termina una lectura y confirma que te lleve a
   `/app/leer/{textId}/resultado/{readingId}`.
2. Revisa el PPM animado, la barra hacia la meta y las barras de pronunciación,
   entonación, pausas y fluidez.
3. Mira el gráfico de PPM por oración y el texto palabra por palabra: rojo para errores
   de pronunciación, naranja para pausas largas y azul para repeticiones o dudas.
4. Confirma que el mensaje de feedback sea positivo incluso si hay errores.
5. Entra a **Análisis** en la navegación: debe mostrar tus últimas lecturas, promedio,
   mejor PPM y enlaces al desglose.
6. Recarga la página del resultado: debe cargar de nuevo desde Supabase.
7. Vuelve a inicio y verifica que el reto de hoy muestre tu mejor marca y el enlace al
   último resultado.

## Prueba manual de la Fase 6

1. Aplica `0004_phase6_recommendations.sql` en Supabase.
2. Entra como `estudiante@demo.cl` y realiza al menos 3 lecturas de un texto con
   refuerzo de R, cometiendo errores en palabras con R inicial o `rr`.
3. Vuelve a inicio: debe aparecer la tarjeta **Recomendado para ti** con el sonido
   recurrente, el conteo de lecturas y un texto de refuerzo para tu grado.
4. Presiona **Practicar**: debe abrir el detalle del texto recomendado.
5. Abre el resultado de una de esas lecturas y confirma que la recomendación también
   aparece ahí.
6. Si el fonema deja de fallar en la ventana de las últimas 5 lecturas, la tarjeta debe
   desaparecer.

## Prueba manual de la Fase 7

1. Aplica `0005_phase7_gamification.sql` en Supabase.
2. Entra como `estudiante@demo.cl` y abre **Logros** en la navegación.
3. Verifica la meta diaria, la meta semanal, la racha, tus medallas y tu mejor marca
   personal.
4. Confirma que el promedio de curso se muestra solo como grupo, sin nombres ni
   posiciones individuales.
5. Termina una lectura y vuelve a **Logros**: la meta diaria debe avanzar y, si
   corresponde, deben desbloquearse medallas.
6. Revisa que inicio muestre la tarjeta de racha y el enlace a **Ver mis logros**.

## Prueba manual de la Fase 8

1. Aplica `0006_phase8_teacher_panel.sql` en Supabase.
2. Entra como `docente@demo.cl` y abre el panel docente.
3. Cambia la meta de PPM del curso, guarda y recarga: debe mantenerse.
4. En **Textos**, crea una lectura breve, edítala, archívala y reactívala. Prueba también
   cargar un archivo `.txt` UTF-8.
5. En **Resumen**, revisa el promedio, las lecturas, los estudiantes activos y la
   evolución semanal del período.
6. En **Reportes**, selecciona un estudiante y revisa su detalle, sus últimas lecturas
   y sus dificultades recurrentes por fonema.
7. Descarga el **informe PDF** del mes y confirma que incluya resumen, evolución
   semanal y detalle por estudiante.
8. Verifica que un estudiante no pueda abrir el panel docente ni invocar los reportes.
