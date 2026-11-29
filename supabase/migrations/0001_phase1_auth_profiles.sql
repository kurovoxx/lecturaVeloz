-- ============================================================
-- LECTURA VELOZ — Fase 1
-- Colegios, cursos, perfiles y metas de PPM + RLS
-- Ejecutar en Supabase SQL Editor (o con supabase db push).
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Utilidad: updated_at automático
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------
-- Colegios
-- ------------------------------------------------------------
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Cursos
-- ------------------------------------------------------------
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  grade smallint not null check (grade between 1 and 6),
  section text not null check (section in ('A', 'B', 'C')),
  teacher_id uuid,
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  created_at timestamptz not null default now(),
  unique (school_id, grade, section)
);

-- ------------------------------------------------------------
-- Perfiles (1:1 con auth.users)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  full_name text not null default '',
  avatar text not null default '🧑‍🎓',
  school_id uuid references public.schools(id) on delete set null,
  course_id uuid references public.courses(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- FK diferida: courses.teacher_id -> profiles.id
alter table public.courses
  drop constraint if exists courses_teacher_id_fkey;
alter table public.courses
  add constraint courses_teacher_id_fkey
  foreign key (teacher_id) references public.profiles(id) on delete set null;

-- ------------------------------------------------------------
-- Metas por curso
-- ------------------------------------------------------------
create table if not exists public.course_goals (
  course_id uuid primary key references public.courses(id) on delete cascade,
  target_ppm integer not null check (target_ppm between 20 and 250),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Índices
-- ------------------------------------------------------------
create index if not exists profiles_course_id_idx on public.profiles(course_id);
create index if not exists profiles_school_id_idx on public.profiles(school_id);
create index if not exists courses_school_id_idx on public.courses(school_id);
create index if not exists courses_teacher_id_idx on public.courses(teacher_id);

-- ------------------------------------------------------------
-- Triggers updated_at
-- ------------------------------------------------------------
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists course_goals_set_updated_at on public.course_goals;
create trigger course_goals_set_updated_at
before update on public.course_goals
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Crear perfil automáticamente al registrarse
-- El rol solo puede ser student o teacher; admin queda reservado.
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role text;
  safe_name text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  safe_role := case
    when requested_role in ('student', 'teacher') then requested_role
    else 'student'
  end;

  safe_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if safe_name is null then
    safe_name := nullif(split_part(coalesce(new.email, ''), '@', 1), '');
  end if;
  if safe_name is null then
    safe_name := 'Estudiante';
  end if;

  insert into public.profiles (id, role, full_name, avatar)
  values (new.id, safe_role, safe_name, '🧑‍🎓')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.courses enable row level security;
alter table public.profiles enable row level security;
alter table public.course_goals enable row level security;

-- Colegios: lectura para usuarios autenticados
drop policy if exists "schools_select_authenticated" on public.schools;
create policy "schools_select_authenticated"
on public.schools for select
to authenticated
using (true);

-- Cursos: lectura para usuarios autenticados
drop policy if exists "courses_select_authenticated" on public.courses;
create policy "courses_select_authenticated"
on public.courses for select
to authenticated
using (true);

-- Metas: lectura para usuarios autenticados
drop policy if exists "course_goals_select_authenticated" on public.course_goals;
create policy "course_goals_select_authenticated"
on public.course_goals for select
to authenticated
using (true);

-- Perfiles: cada usuario ve y edita el suyo
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Docente: ve los perfiles de estudiantes de sus cursos
drop policy if exists "profiles_select_teacher_courses" on public.profiles;
create policy "profiles_select_teacher_courses"
on public.profiles for select
to authenticated
using (
  exists (
    select 1
    from public.courses c
    where c.id = profiles.course_id
      and c.teacher_id = auth.uid()
  )
);

-- ------------------------------------------------------------
-- Privilegios por columna
-- Evita que un estudiante se cambie el rol a teacher/admin.
-- ------------------------------------------------------------
revoke all on public.schools from anon, authenticated;
grant select on public.schools to authenticated;

revoke all on public.courses from anon, authenticated;
grant select on public.courses to authenticated;

revoke all on public.course_goals from anon, authenticated;
grant select on public.course_goals to authenticated;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, full_name, avatar) on public.profiles to authenticated;
grant update (full_name, avatar, school_id, course_id) on public.profiles to authenticated;
