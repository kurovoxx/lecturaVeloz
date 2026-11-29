# ROL

Eres un ingeniero full-stack senior. Vas a construir "LECTURA VELOZ", una app web para desarrollar la fluidez lectora en educación básica (1° a 6° básico, Chile). Trabaja por fases, y al terminar cada una espera mi confirmación antes de seguir.

# REFERENCIA

Adjunto `lectura-veloz-prototipo.html`, un prototipo visual con datos simulados. Replica su diseño, paleta (verde azulado #1FA38A, azul #2F6FDB, naranja #F28C28, tinta #0F2B3A), tipografía Nunito y flujo de pantallas. Reemplaza toda la simulación por funcionalidad real.

# STACK (obligatorio)

- Frontend: React + Vite + TypeScript, React Router, TanStack Query, Tailwind CSS, Recharts para gráficos.
- Backend: Supabase (Postgres, Auth, Storage, Row Level Security).
- Serverless: funciones de Vercel en /api (Node.js + TypeScript) para todo lo que requiera secretos.
- Deploy: Vercel (frontend + funciones). Las migraciones de Supabase se versionan en /supabase/migrations.
- Textos de la interfaz en español (es-CL).

# ROLES

- student: lee, ve su progreso, medallas y ranquing.
- teacher: gestiona cursos, metas y textos, y ve reportes de su curso.
- admin (opcional): gestiona colegios y usuarios.
  No debe existir ningún acceso al panel docente sin autenticación y rol teacher (a diferencia del prototipo).

# FUNCIONALIDADES

## 1. Autenticación y perfil

- Registro e inicio de sesión con Supabase Auth (correo y contraseña; el docente puede crear cuentas de estudiantes por código de curso).
- Perfil: nombre, avatar, curso/grado (1° a 6° básico) y sección (A, B, C).
- Al cambiar de curso se actualizan los textos y la meta de PPM.

## 2. Biblioteca de textos

- Textos filtrados por grado y nivel, con etiqueta opcional de refuerzo fonético (ej: "R", "rr", "S", "CH").
- Los textos se leen de la base de datos, no están escritos en el código.

## 3. Lectura y grabación

- Pantalla con el texto, cronómetro y ondas de audio animadas usando MediaRecorder y Web Audio API (AnalyserNode).
- Manejar permisos de micrófono, errores y navegadores sin soporte (Safari iOS incluido: probar el formato de audio y hacer fallback a mp4/aac si no hay webm).
- Límite de duración (ej: 3 minutos). Sube el audio a Supabase Storage (bucket privado) y llama a la función serverless con la ruta del audio.

## 4. Análisis con IA (función serverless /api/analyze)

- Recibe readingId y audioPath. Valida el JWT de Supabase y que la lectura pertenezca al usuario.
- Descarga el audio con la service role key (nunca expuesta al cliente).
- Transcribe con un proveedor de voz a texto en español de Chile con timestamps por palabra. Deja el proveedor detrás de una interfaz `SpeechProvider` para poder cambiarlo (Google Cloud Speech-to-Text o AWS Transcribe; el proveedor se elige por variable de entorno).
- Alinea la transcripción con el texto original (algoritmo tipo Levenshtein o Needleman-Wunsch a nivel de palabra) y calcula por cada palabra: ok, omitida, sustituida, repetida, pausa larga (silencio mayor a 1.2 s) o duda.
- Calcula: PPM = palabras correctas / minutos de lectura; porcentaje de precisión; PPM por oración; puntajes de pronunciación, entonación (heurística por variación de ritmo/pausas en signos de puntuación), pausas y fluidez (PPM vs. meta del curso).
- Detecta errores de fonemas: si la palabra esperada contiene un patrón objetivo (ej: R inicial o "rr") y fue sustituida u omitida, registra un error de ese fonema.
- Guarda todo en la base (ver esquema) y devuelve el resultado. Es una función con duración máxima configurada en vercel.json; si el análisis tarda más, deja el estado en "processing" y que el cliente haga polling o use Supabase Realtime.
- Maneja el límite de tamaño de las funciones de Vercel: por eso el audio va por Storage y no por el cuerpo de la petición.
- Reintentos, timeouts y mensajes de error claros para el estudiante.

## 5. Resultados y desglose

- Marcador de PPM animado con barra hacia la meta del curso.
- Desglose con barras de porcentaje (pronunciación, entonación, pausas, fluidez).
- Gráfico de PPM por oración.
- Texto palabra por palabra con colores: rojo = error de pronunciación, naranja = pausa larga.
- Mensajes de feedback siempre positivos y constructivos.

## 6. Recomendaciones por errores recurrentes

- Tabla agregada de errores por fonema por estudiante (ventana de las últimas N lecturas).
- Si un fonema falla de forma constante (ej: 3 de las últimas 5 lecturas con errores en R), mostrar la tarjeta "Recomendado para ti" en el inicio y en los resultados, con textos de refuerzo de ese fonema para su grado y botón "Practicar".
- Recomendaciones calculadas en una vista SQL o función, no en el cliente.

## 7. Gamificación

- Metas diarias y semanales generadas según el nivel (ej: "+5% de PPM esta semana").
- Medallero con insignias por hitos (Lector de Bronce, Maestro de las Pausas, etc.), otorgadas por una función o trigger en la base.
- Ranquing "Mejor marca personal" (privado, el más importante) y "Ranquing de clase" solo con promedios grupales. Nunca mostrar al alumno más lento frente al más rápido.
- Racha de días.

## 8. Panel docente

- Selector de curso; meta de PPM editable por curso.
- Subir texto: formulario con título, cuerpo, grado y etiqueta de refuerzo, y carga de archivo .txt (validar tamaño y codificación UTF-8).
- Editar, archivar y eliminar textos.
- Reportes: promedio de PPM del curso, evolución semanal, estudiantes que cumplen la meta, estudiantes con dificultades recurrentes por fonema, y detalle por estudiante.
- Exportar informe mensual en PDF (para docentes y apoderados) generado en una función serverless.

# ESQUEMA DE BASE DE DATOS (Supabase / Postgres)

Crea migraciones SQL para estas tablas, con claves foráneas, índices y timestamps:

- schools(id, name)
- profiles(id = auth.users.id, role, full_name, avatar, school_id, course_id)
- courses(id, school_id, grade smallint, section text, teacher_id, join_code unique)
- course_goals(course_id, target_ppm, updated_at)
- texts(id, title, body, grade, level, focus_tag nullable, created_by, course_id nullable, archived bool)
- readings(id, student_id, text_id, audio_path, duration_sec, status [pending|processing|done|failed], ppm, accuracy, pronunciation_score, intonation_score, pauses_score, fluency_score, created_at)
- reading_words(id, reading_id, position, expected, heard, status, start_ms, end_ms, phoneme_tag nullable)
- reading_sentences(reading_id, position, ppm)
- phoneme_errors(id, student_id, reading_id, phoneme_tag, count)
- badges(id, code, name, description) y user_badges(user_id, badge_id, earned_at)
- goals(id, student_id, kind [daily|weekly], target, progress, period_start)

# SEGURIDAD (RLS obligatoria)

- Activa RLS en todas las tablas.
- Estudiante: solo lee y escribe sus propias lecturas, palabras, errores y medallas.
- Docente: solo lee datos de los estudiantes de sus cursos, y solo crea o edita textos y metas de sus cursos.
- Textos generales: lectura para todos los autenticados.
- Storage: bucket de audios privado; cada estudiante solo accede a su carpeta {user_id}/...
- Las claves service role y las credenciales del proveedor de voz viven solo en variables de entorno de Vercel, nunca en el cliente.
- Validar con Zod todas las entradas de las funciones serverless. Rate limiting básico por usuario en /api/analyze.
- Privacidad de menores: guardar el mínimo de datos personales, definir una política de retención de audios (ej: borrar el audio a los 30 días, conservando solo las métricas) y dejarla implementada como tarea programada.

# ESTRUCTURA DE CARPETAS

/src (components, pages, hooks, lib/supabase, lib/api, types)
/api (analyze.ts, report-pdf.ts, cron-cleanup.ts, lib/speech/{provider.ts, google.ts, aws.ts}, lib/align.ts, lib/scoring.ts)
/supabase (migrations, seed.sql)
vercel.json, .env.example, README.md

# CALIDAD

- TypeScript estricto, ESLint y Prettier.
- Pruebas unitarias (Vitest) para alineación, cálculo de PPM, scoring y detección de fonemas, con ejemplos en español (incluye palabras con R y "rr").
- Pruebas de RLS con casos de acceso permitido y denegado.
- Accesibilidad: contraste AA, navegación por teclado, etiquetas ARIA, tamaños táctiles amplios y diseño mobile-first.
- Estados de carga, vacío y error en todas las pantallas.
- seed.sql con un colegio, un docente, un curso por grado, textos de ejemplo (incluye textos de refuerzo de R) y estudiantes de prueba.

# DEPLOY EN VERCEL

- Variables de entorno en .env.example: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SPEECH_PROVIDER, credenciales del proveedor elegido, CRON_SECRET.
- vercel.json con maxDuration de las funciones y un cron diario para limpieza de audios.
- README con pasos: crear proyecto en Supabase, correr migraciones, configurar Auth y Storage, cargar variables en Vercel y desplegar.

# FASES (ejecuta una por vez)

1. Proyecto base, diseño del prototipo, Auth, perfiles y selección de curso.
2. Esquema SQL, RLS, seed y biblioteca de textos.
3. Grabación de audio y subida a Storage.
4. Función /api/analyze con proveedor de voz, alineación y scoring (con pruebas unitarias).
5. Pantallas de resultados y desglose.
6. Errores recurrentes y recomendaciones por fonema.
7. Gamificación: metas, medallas y ranquings.
8. Panel docente: textos, metas y reportes (más el PDF).
9. Pulido: accesibilidad, privacidad, pruebas y deploy.

# REGLAS DE TRABAJO

- Antes de empezar cada fase, resume en pocas líneas qué vas a hacer y qué archivos tocarás.
- No inventes APIs: si dudas de una librería o del proveedor de voz, dímelo y propón alternativas.
- Si falta una decisión (ej: proveedor de voz o formato de audio), pregúntame antes de asumir.
- Al terminar cada fase, indica cómo probarla y qué falta.
