-- ============================================================
-- LECTURA VELOZ — Fase 7
-- Metas diarias/semanales, racha, medallas y resumen de logros.
-- Ejecutar después de 0002_phase2_texts_readings.sql y 0004.
-- ============================================================

-- ------------------------------------------------------------
-- Racha actual: días consecutivos con al menos una lectura analizada.
-- Si la última lectura fue ayer, la racha sigue viva hasta el final del día.
-- ------------------------------------------------------------
create or replace function public.student_streak(target_student uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with days as (
    select distinct (r.created_at at time zone 'America/Santiago')::date as day
    from public.readings r
    where r.student_id = target_student
      and r.status = 'done'
  ),
  today as (
    select (now() at time zone 'America/Santiago')::date as day
  ),
  last_day as (
    select max(d.day) as day from days d
  ),
  chain as (
    select d.day, (row_number() over (order by d.day desc) - 1)::integer as offset
    from days d
    cross join last_day l
    cross join today t
    where l.day is not null
      and l.day >= t.day - 1
  )
  select coalesce(count(*), 0)::integer
  from chain c
  cross join last_day l
  where c.day = l.day - c.offset;
$$;

revoke all on function public.student_streak(uuid)
  from public, anon, authenticated;

-- ------------------------------------------------------------
-- Metas: diaria = lecturas de hoy; semanal = +5% sobre la mejor
-- marca reciente (o la meta del curso si aún no hay lecturas).
-- ------------------------------------------------------------
create or replace function public.ensure_student_goals(target_student uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'America/Santiago')::date;
  v_week_start date := date_trunc('week', now() at time zone 'America/Santiago')::date;
  v_grade smallint;
  v_course_target integer;
  v_daily_target integer;
  v_weekly_baseline numeric;
  v_weekly_target integer;
  v_daily_progress integer;
  v_weekly_progress integer;
begin
  if target_student is null then
    return;
  end if;

  if not exists (select 1 from public.profiles where id = target_student) then
    return;
  end if;

  select c.grade, cg.target_ppm
  into v_grade, v_course_target
  from public.profiles p
  left join public.courses c on c.id = p.course_id
  left join public.course_goals cg on cg.course_id = p.course_id
  where p.id = target_student;

  v_daily_target := case
    when v_grade is null then 1
    when v_grade <= 2 then 1
    when v_grade <= 4 then 2
    else 3
  end;

  select count(*)::integer
  into v_daily_progress
  from public.readings r
  where r.student_id = target_student
    and r.status = 'done'
    and (r.created_at at time zone 'America/Santiago')::date = v_today;

  select coalesce(max(r.ppm), 0)::integer
  into v_weekly_progress
  from public.readings r
  where r.student_id = target_student
    and r.status = 'done'
    and (r.created_at at time zone 'America/Santiago')::date >= v_week_start;

  select coalesce(
    max(r.ppm) filter (
      where r.status = 'done'
        and (r.created_at at time zone 'America/Santiago')::date < v_week_start
        and r.created_at >= now() - interval '30 days'
    ),
    v_course_target,
    60
  )
  into v_weekly_baseline
  from public.readings r
  where r.student_id = target_student;

  if v_weekly_baseline is null or v_weekly_baseline <= 0 then
    v_weekly_baseline := 60;
  end if;
  v_weekly_target := greatest(1, round(v_weekly_baseline * 1.05)::integer);

  insert into public.goals (student_id, kind, target, progress, period_start)
  values (target_student, 'daily', v_daily_target, v_daily_progress, v_today)
  on conflict (student_id, kind, period_start)
  do update set target = excluded.target, progress = excluded.progress;

  insert into public.goals (student_id, kind, target, progress, period_start)
  values (target_student, 'weekly', v_weekly_target, v_weekly_progress, v_week_start)
  on conflict (student_id, kind, period_start)
  do update set target = excluded.target, progress = excluded.progress;
end;
$$;

revoke all on function public.ensure_student_goals(uuid)
  from public, anon, authenticated;

-- ------------------------------------------------------------
-- Medallas: se otorgan una vez y no se pierden.
-- ------------------------------------------------------------
create or replace function public.award_student_badges(target_student uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_done integer;
  v_pause_master integer;
  v_streak integer;
  v_has_r_words boolean;
  v_r_clean boolean;
  v_fluency boolean;
begin
  if target_student is null then
    return;
  end if;

  if not exists (select 1 from public.profiles where id = target_student) then
    return;
  end if;

  select count(*)::integer
  into v_done
  from public.readings r
  where r.student_id = target_student
    and r.status = 'done';

  select count(*)::integer
  into v_pause_master
  from public.readings r
  where r.student_id = target_student
    and r.status = 'done'
    and r.pauses_score >= 80;

  v_streak := public.student_streak(target_student);

  select exists (
    select 1
    from public.reading_words rw
    join public.readings r on r.id = rw.reading_id
    where r.student_id = target_student
      and r.status = 'done'
      and rw.phoneme_tag = 'R'
      and r.id in (
        select r2.id
        from public.readings r2
        where r2.student_id = target_student
          and r2.status = 'done'
        order by r2.created_at desc
        limit 3
      )
  )
  into v_has_r_words;

  select not exists (
    select 1
    from public.phoneme_errors pe
    where pe.student_id = target_student
      and pe.phoneme_tag = 'R'
      and pe.reading_id in (
        select r.id
        from public.readings r
        where r.student_id = target_student
          and r.status = 'done'
        order by r.created_at desc
        limit 3
      )
  )
  into v_r_clean;

  select exists (
    select 1
    from public.readings r
    join public.profiles p on p.id = r.student_id
    join public.course_goals cg on cg.course_id = p.course_id
    where r.student_id = target_student
      and r.status = 'done'
      and cg.target_ppm > 0
      and r.ppm >= cg.target_ppm
  )
  into v_fluency;

  if v_done >= 3 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'bronze_reader'
    on conflict do nothing;
  end if;

  if v_done >= 10 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'silver_reader'
    on conflict do nothing;
  end if;

  if v_done >= 25 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'gold_reader'
    on conflict do nothing;
  end if;

  if v_pause_master >= 3 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'pause_master'
    on conflict do nothing;
  end if;

  if v_fluency then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'fluency_star'
    on conflict do nothing;
  end if;

  if v_done >= 3 and v_has_r_words and v_r_clean then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'r_master'
    on conflict do nothing;
  end if;

  if v_streak >= 3 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'streak_3'
    on conflict do nothing;
  end if;

  if v_streak >= 7 then
    insert into public.user_badges (user_id, badge_id)
    select target_student, b.id from public.badges b where b.code = 'streak_7'
    on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.award_student_badges(uuid)
  from public, anon, authenticated;

-- ------------------------------------------------------------
-- Orquestador interno y trigger al analizar una lectura.
-- ------------------------------------------------------------
create or replace function public.refresh_student_gamification(target_student uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.ensure_student_goals(target_student);
  perform public.award_student_badges(target_student);
end;
$$;

revoke all on function public.refresh_student_gamification(uuid)
  from public, anon, authenticated;

create or replace function public.handle_reading_gamification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_student_gamification(new.student_id);
  return new;
end;
$$;

revoke all on function public.handle_reading_gamification()
  from public, anon, authenticated;

drop trigger if exists readings_refresh_gamification on public.readings;
create trigger readings_refresh_gamification
after insert or update on public.readings
for each row
when (new.status = 'done')
execute function public.handle_reading_gamification();

-- ------------------------------------------------------------
-- Resumen para la pantalla de logros y el inicio.
-- Devuelve solo datos del usuario autenticado.
-- ------------------------------------------------------------
create or replace function public.get_student_gamification()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid := auth.uid();
  v_today date := (now() at time zone 'America/Santiago')::date;
  v_week_start date := date_trunc('week', now() at time zone 'America/Santiago')::date;
begin
  if v_student is null then
    return null;
  end if;

  perform public.refresh_student_gamification(v_student);

  return jsonb_build_object(
    'goals', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'kind', g.kind,
          'target', g.target,
          'progress', g.progress,
          'period_start', g.period_start
        )
        order by g.kind
      )
      from public.goals g
      where g.student_id = v_student
        and g.period_start in (v_today, v_week_start)
    ), '[]'::jsonb),
    'badges', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', b.id,
          'code', b.code,
          'name', b.name,
          'description', b.description,
          'icon', b.icon,
          'earned_at', ub.earned_at
        )
        order by (ub.earned_at is not null) desc, b.name
      )
      from public.badges b
      left join public.user_badges ub
        on ub.badge_id = b.id
       and ub.user_id = v_student
    ), '[]'::jsonb),
    'streak', public.student_streak(v_student),
    'readings_count', (
      select count(*)::integer
      from public.readings r
      where r.student_id = v_student
        and r.status = 'done'
    ),
    'personal_best', (
      select jsonb_build_object(
        'ppm', round(r.ppm)::integer,
        'reading_id', r.id,
        'text_id', r.text_id,
        'text_title', t.title,
        'created_at', r.created_at
      )
      from public.readings r
      join public.texts t on t.id = r.text_id
      where r.student_id = v_student
        and r.status = 'done'
        and r.ppm is not null
      order by r.ppm desc, r.created_at desc
      limit 1
    ),
    'class_average_ppm', (
      select round(avg(r.ppm))::integer
      from public.readings r
      join public.profiles p on p.id = r.student_id
      join public.profiles me on me.id = v_student
      where p.course_id = me.course_id
        and p.course_id is not null
        and r.status = 'done'
        and r.ppm is not null
    ),
    'class_students_count', coalesce((
      select count(*)::integer
      from public.profiles p
      join public.profiles me on me.id = v_student
      where p.course_id = me.course_id
        and p.course_id is not null
        and p.role = 'student'
    ), 0)
  );
end;
$$;

revoke all on function public.get_student_gamification()
  from public, anon;
grant execute on function public.get_student_gamification()
  to authenticated;
