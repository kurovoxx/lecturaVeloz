-- ============================================================
-- LECTURA VELOZ — Fase 2
-- Textos, lecturas, desglose, errores de fonemas, medallas y metas.
-- Ejecutar después de 0001_phase1_auth_profiles.sql.
-- ============================================================

-- ------------------------------------------------------------
-- Helpers de autorización (security definer para evitar recursión RLS)
-- ------------------------------------------------------------
create or replace function public.current_course_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select course_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_teacher_of_course(target_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.courses c
    where c.id = target_course
      and c.teacher_id = auth.uid()
  );
$$;

create or replace function public.is_teacher_of_student(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.courses c on c.id = p.course_id
    where p.id = target_student
      and c.teacher_id = auth.uid()
  );
$$;

create or replace function public.can_access_student(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_student = auth.uid()
      or public.is_teacher_of_student(target_student);
$$;

revoke all on function public.current_course_id() from public;
revoke all on function public.is_teacher_of_course(uuid) from public;
revoke all on function public.is_teacher_of_student(uuid) from public;
revoke all on function public.can_access_student(uuid) from public;

grant execute on function public.current_course_id() to authenticated;
grant execute on function public.is_teacher_of_course(uuid) to authenticated;
grant execute on function public.is_teacher_of_student(uuid) to authenticated;
grant execute on function public.can_access_student(uuid) to authenticated;

-- ------------------------------------------------------------
-- Textos
-- ------------------------------------------------------------
create table if not exists public.texts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  grade smallint not null check (grade between 1 and 6),
  level smallint not null default 1 check (level between 1 and 3),
  focus_tag text,
  created_by uuid references public.profiles(id) on delete set null,
  course_id uuid references public.courses(id) on delete cascade,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint texts_body_not_empty check (length(trim(body)) > 0),
  constraint texts_title_not_empty check (length(trim(title)) > 0)
);

create index if not exists texts_grade_idx on public.texts(grade);
create index if not exists texts_course_id_idx on public.texts(course_id);
create index if not exists texts_focus_tag_idx on public.texts(focus_tag);
create index if not exists texts_archived_idx on public.texts(archived);

drop trigger if exists texts_set_updated_at on public.texts;
create trigger texts_set_updated_at
before update on public.texts
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Lecturas
-- ------------------------------------------------------------
create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  text_id uuid not null references public.texts(id) on delete restrict,
  audio_path text,
  duration_sec numeric(7, 2) check (duration_sec is null or duration_sec >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'done', 'failed')),
  ppm numeric(6, 2) check (ppm is null or ppm >= 0),
  accuracy numeric(5, 2) check (accuracy is null or (accuracy >= 0 and accuracy <= 100)),
  pronunciation_score smallint
    check (pronunciation_score is null or (pronunciation_score between 0 and 100)),
  intonation_score smallint
    check (intonation_score is null or (intonation_score between 0 and 100)),
  pauses_score smallint
    check (pauses_score is null or (pauses_score between 0 and 100)),
  fluency_score smallint
    check (fluency_score is null or (fluency_score between 0 and 100)),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists readings_student_id_idx on public.readings(student_id);
create index if not exists readings_text_id_idx on public.readings(text_id);
create index if not exists readings_created_at_idx on public.readings(created_at desc);
create index if not exists readings_status_idx on public.readings(status);

drop trigger if exists readings_set_updated_at on public.readings;
create trigger readings_set_updated_at
before update on public.readings
for each row execute function public.set_updated_at();

-- Depende de public.readings, por eso se crea después de la tabla.
create or replace function public.can_access_reading(target_reading uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.readings r
    where r.id = target_reading
      and (
        r.student_id = auth.uid()
        or public.is_teacher_of_student(r.student_id)
      )
  );
$$;

revoke all on function public.can_access_reading(uuid) from public;
grant execute on function public.can_access_reading(uuid) to authenticated;

-- ------------------------------------------------------------
-- Desglose por palabra
-- ------------------------------------------------------------
create table if not exists public.reading_words (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid not null references public.readings(id) on delete cascade,
  position integer not null check (position >= 0),
  expected text not null,
  heard text,
  status text not null
    check (status in ('ok', 'omitted', 'substituted', 'repeated', 'long_pause', 'hesitation')),
  start_ms integer check (start_ms is null or start_ms >= 0),
  end_ms integer check (end_ms is null or end_ms >= 0),
  phoneme_tag text,
  unique (reading_id, position)
);

create index if not exists reading_words_reading_id_idx on public.reading_words(reading_id);

-- ------------------------------------------------------------
-- PPM por oración
-- ------------------------------------------------------------
create table if not exists public.reading_sentences (
  reading_id uuid not null references public.readings(id) on delete cascade,
  position integer not null check (position >= 0),
  ppm numeric(6, 2) not null check (ppm >= 0),
  primary key (reading_id, position)
);

-- ------------------------------------------------------------
-- Errores de fonemas
-- ------------------------------------------------------------
create table if not exists public.phoneme_errors (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  reading_id uuid not null references public.readings(id) on delete cascade,
  phoneme_tag text not null,
  count integer not null default 1 check (count > 0),
  created_at timestamptz not null default now()
);

create index if not exists phoneme_errors_student_id_idx on public.phoneme_errors(student_id);
create index if not exists phoneme_errors_reading_id_idx on public.phoneme_errors(reading_id);
create index if not exists phoneme_errors_tag_idx on public.phoneme_errors(phoneme_tag);

-- ------------------------------------------------------------
-- Medallas
-- ------------------------------------------------------------
create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null,
  icon text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create index if not exists user_badges_user_id_idx on public.user_badges(user_id);

-- ------------------------------------------------------------
-- Metas diarias / semanales
-- ------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('daily', 'weekly')),
  target integer not null check (target > 0),
  progress integer not null default 0 check (progress >= 0),
  period_start date not null,
  created_at timestamptz not null default now(),
  unique (student_id, kind, period_start)
);

create index if not exists goals_student_id_idx on public.goals(student_id);

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
alter table public.texts enable row level security;
alter table public.readings enable row level security;
alter table public.reading_words enable row level security;
alter table public.reading_sentences enable row level security;
alter table public.phoneme_errors enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.goals enable row level security;

-- Textos: disponibles para el estudiante (generales o de su curso)
drop policy if exists "texts_select_available" on public.texts;
create policy "texts_select_available"
on public.texts for select
to authenticated
using (
  not archived
  and (
    course_id is null
    or course_id = public.current_course_id()
    or public.is_teacher_of_course(course_id)
  )
);

-- Textos: el docente ve también los archivados de sus cursos
drop policy if exists "texts_select_teacher_own" on public.texts;
create policy "texts_select_teacher_own"
on public.texts for select
to authenticated
using (public.is_teacher_of_course(course_id));

-- Textos: el docente crea solo para sus cursos
drop policy if exists "texts_insert_teacher_own" on public.texts;
create policy "texts_insert_teacher_own"
on public.texts for insert
to authenticated
with check (
  created_by = auth.uid()
  and course_id is not null
  and public.is_teacher_of_course(course_id)
);

drop policy if exists "texts_update_teacher_own" on public.texts;
create policy "texts_update_teacher_own"
on public.texts for update
to authenticated
using (public.is_teacher_of_course(course_id))
with check (public.is_teacher_of_course(course_id));

drop policy if exists "texts_delete_teacher_own" on public.texts;
create policy "texts_delete_teacher_own"
on public.texts for delete
to authenticated
using (public.is_teacher_of_course(course_id));

-- Lecturas: propias o de estudiantes del docente
drop policy if exists "readings_select_accessible" on public.readings;
create policy "readings_select_accessible"
on public.readings for select
to authenticated
using (public.can_access_student(student_id));

drop policy if exists "readings_insert_own" on public.readings;
create policy "readings_insert_own"
on public.readings for insert
to authenticated
with check (student_id = auth.uid());

-- Palabras y oraciones: accesibles si la lectura es accesible
drop policy if exists "reading_words_select_accessible" on public.reading_words;
create policy "reading_words_select_accessible"
on public.reading_words for select
to authenticated
using (public.can_access_reading(reading_id));

drop policy if exists "reading_sentences_select_accessible" on public.reading_sentences;
create policy "reading_sentences_select_accessible"
on public.reading_sentences for select
to authenticated
using (public.can_access_reading(reading_id));

-- Errores de fonemas: propios o de estudiantes del docente
drop policy if exists "phoneme_errors_select_accessible" on public.phoneme_errors;
create policy "phoneme_errors_select_accessible"
on public.phoneme_errors for select
to authenticated
using (public.can_access_student(student_id));

-- Medallas: catálogo visible para todos los autenticados
drop policy if exists "badges_select_authenticated" on public.badges;
create policy "badges_select_authenticated"
on public.badges for select
to authenticated
using (true);

-- Medallas obtenidas: propias o de estudiantes del docente
drop policy if exists "user_badges_select_accessible" on public.user_badges;
create policy "user_badges_select_accessible"
on public.user_badges for select
to authenticated
using (public.can_access_student(user_id));

-- Metas: propias o de estudiantes del docente
drop policy if exists "goals_select_accessible" on public.goals;
create policy "goals_select_accessible"
on public.goals for select
to authenticated
using (public.can_access_student(student_id));

-- ------------------------------------------------------------
-- Privilegios
-- ------------------------------------------------------------
revoke all on public.texts from anon, authenticated;
grant select, insert, update, delete on public.texts to authenticated;

revoke all on public.readings from anon, authenticated;
grant select, insert on public.readings to authenticated;

revoke all on public.reading_words from anon, authenticated;
grant select on public.reading_words to authenticated;

revoke all on public.reading_sentences from anon, authenticated;
grant select on public.reading_sentences to authenticated;

revoke all on public.phoneme_errors from anon, authenticated;
grant select on public.phoneme_errors to authenticated;

revoke all on public.badges from anon, authenticated;
grant select on public.badges to authenticated;

revoke all on public.user_badges from anon, authenticated;
grant select on public.user_badges to authenticated;

revoke all on public.goals from anon, authenticated;
grant select on public.goals to authenticated;
