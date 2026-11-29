-- ============================================================
-- LECTURA VELOZ — Fase 8
-- Panel docente: metas editables y reportes agregados por curso.
-- Ejecutar después de 0001 y 0002.
-- ============================================================

-- ------------------------------------------------------------
-- El docente puede crear o actualizar la meta de sus cursos.
-- ------------------------------------------------------------
drop policy if exists "course_goals_insert_teacher_own" on public.course_goals;
create policy "course_goals_insert_teacher_own"
on public.course_goals for insert
to authenticated
with check (public.is_teacher_of_course(course_id));

drop policy if exists "course_goals_update_teacher_own" on public.course_goals;
create policy "course_goals_update_teacher_own"
on public.course_goals for update
to authenticated
using (public.is_teacher_of_course(course_id))
with check (public.is_teacher_of_course(course_id));

grant insert (course_id, target_ppm) on public.course_goals to authenticated;
grant update (target_ppm, updated_at) on public.course_goals to authenticated;

-- ------------------------------------------------------------
-- Reporte agregado de un curso. Solo el docente dueño del curso
-- puede invocarlo. Devuelve resumen, evolución semanal y detalle
-- por estudiante (sin exponer datos de otros cursos).
-- ------------------------------------------------------------
create or replace function public.get_teacher_course_report(
  p_course_id uuid,
  p_from date default null,
  p_to date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from date := coalesce(p_from, (now() at time zone 'America/Santiago')::date - 55);
  v_to date := coalesce(p_to, (now() at time zone 'America/Santiago')::date);
  v_target integer := 0;
  v_course jsonb;
  v_summary jsonb;
  v_weekly jsonb;
  v_students jsonb;
begin
  if p_course_id is null or not public.is_teacher_of_course(p_course_id) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select coalesce(max(cg.target_ppm), 0)
  into v_target
  from public.course_goals cg
  where cg.course_id = p_course_id;

  select jsonb_build_object(
    'id', c.id,
    'grade', c.grade,
    'section', c.section,
    'school_name', s.name,
    'join_code', c.join_code,
    'target_ppm', v_target
  )
  into v_course
  from public.courses c
  join public.schools s on s.id = c.school_id
  where c.id = p_course_id;

  with course_readings as (
    select r.id, r.student_id, r.ppm, r.created_at
    from public.readings r
    join public.profiles p on p.id = r.student_id
    where p.course_id = p_course_id
      and p.role = 'student'
      and r.status = 'done'
      and (r.created_at at time zone 'America/Santiago')::date between v_from and v_to
  )
  select jsonb_build_object(
    'average_ppm', coalesce(round(avg(r.ppm))::integer, 0),
    'readings_count', count(r.id)::integer,
    'students_count', (
      select count(*)::integer
      from public.profiles p
      where p.course_id = p_course_id
        and p.role = 'student'
    ),
    'active_students', count(distinct r.student_id)::integer,
    'students_meeting_goal', (
      select count(*)::integer
      from (
        select r2.student_id, avg(r2.ppm) as avg_ppm
        from course_readings r2
        group by r2.student_id
      ) s
      where v_target > 0
        and s.avg_ppm >= v_target
    )
  )
  into v_summary
  from course_readings r;

  with course_readings as (
    select r.ppm, r.created_at
    from public.readings r
    join public.profiles p on p.id = r.student_id
    where p.course_id = p_course_id
      and p.role = 'student'
      and r.status = 'done'
      and (r.created_at at time zone 'America/Santiago')::date between v_from and v_to
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'week_start', w.week_start,
        'average_ppm', w.average_ppm,
        'readings_count', w.readings_count
      )
      order by w.week_start
    ),
    '[]'::jsonb
  )
  into v_weekly
  from (
    select
      date_trunc('week', (r.created_at at time zone 'America/Santiago'))::date as week_start,
      round(avg(r.ppm))::integer as average_ppm,
      count(*)::integer as readings_count
    from course_readings r
    group by 1
  ) w;

  with course_readings as (
    select r.id, r.student_id, r.ppm, r.created_at
    from public.readings r
    join public.profiles p on p.id = r.student_id
    where p.course_id = p_course_id
      and p.role = 'student'
      and r.status = 'done'
      and (r.created_at at time zone 'America/Santiago')::date between v_from and v_to
  ),
  student_stats as (
    select
      p.id,
      p.full_name,
      p.avatar,
      count(r.id)::integer as readings_count,
      round(avg(r.ppm))::integer as average_ppm,
      round(max(r.ppm))::integer as best_ppm,
      max(r.created_at) as last_reading_at
    from public.profiles p
    left join course_readings r on r.student_id = p.id
    where p.course_id = p_course_id
      and p.role = 'student'
    group by p.id, p.full_name, p.avatar
  ),
  phoneme_stats as (
    select
      pe.student_id,
      pe.phoneme_tag,
      count(distinct pe.reading_id)::integer as readings_with_errors,
      sum(pe.count)::integer as error_count
    from public.phoneme_errors pe
    join course_readings r on r.id = pe.reading_id
    group by pe.student_id, pe.phoneme_tag
    having count(distinct pe.reading_id) >= 3
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', s.id,
        'full_name', s.full_name,
        'avatar', s.avatar,
        'readings_count', s.readings_count,
        'average_ppm', s.average_ppm,
        'best_ppm', s.best_ppm,
        'last_reading_at', s.last_reading_at,
        'meets_goal', (v_target > 0 and coalesce(s.average_ppm, 0) >= v_target),
        'phoneme_errors', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'phoneme_tag', ps.phoneme_tag,
              'readings_with_errors', ps.readings_with_errors,
              'error_count', ps.error_count
            )
            order by ps.readings_with_errors desc, ps.error_count desc
          )
          from phoneme_stats ps
          where ps.student_id = s.id
        ), '[]'::jsonb)
      )
      order by s.full_name
    ),
    '[]'::jsonb
  )
  into v_students
  from student_stats s;

  return jsonb_build_object(
    'course', v_course,
    'summary', v_summary,
    'weekly', v_weekly,
    'students', v_students,
    'from', v_from,
    'to', v_to
  );
end;
$$;

revoke all on function public.get_teacher_course_report(uuid, date, date)
  from public, anon;
grant execute on function public.get_teacher_course_report(uuid, date, date)
  to authenticated;
