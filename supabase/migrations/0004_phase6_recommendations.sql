-- ============================================================
-- LECTURA VELOZ — Fase 6
-- Errores recurrentes por fonema y recomendaciones de refuerzo.
-- Ejecutar después de 0002_phase2_texts_readings.sql.
-- ============================================================

-- Devuelve, para el estudiante autenticado, los fonemas que fallan de forma
-- recurrente en sus últimas N lecturas y el mejor texto de refuerzo disponible
-- para su grado. Se ejecuta con las políticas RLS del usuario que llama.
create or replace function public.get_phoneme_recommendations(
  p_window integer default 5,
  p_threshold integer default 3
)
returns table (
  phoneme_tag text,
  error_count integer,
  readings_with_errors integer,
  window_size integer,
  text_id uuid,
  text_title text,
  text_grade smallint,
  text_level smallint,
  text_focus_tag text
)
language sql
stable
security invoker
set search_path = public
as $$
  with recent as (
    select r.id
    from public.readings r
    where r.student_id = auth.uid()
      and r.status = 'done'
    order by r.created_at desc
    limit greatest(1, least(coalesce(p_window, 5), 20))
  ),
  totals as (
    select count(*)::integer as window_size
    from recent
  ),
  aggregated as (
    select
      pe.phoneme_tag,
      sum(pe.count)::integer as error_count,
      count(distinct pe.reading_id)::integer as readings_with_errors
    from public.phoneme_errors pe
    join recent r on r.id = pe.reading_id
    where pe.student_id = auth.uid()
      and pe.phoneme_tag is not null
      and btrim(pe.phoneme_tag) <> ''
    group by pe.phoneme_tag
    having count(distinct pe.reading_id) >= greatest(1, coalesce(p_threshold, 3))
  ),
  student as (
    select p.course_id, c.grade
    from public.profiles p
    left join public.courses c on c.id = p.course_id
    where p.id = auth.uid()
  )
  select
    a.phoneme_tag,
    a.error_count,
    a.readings_with_errors,
    t.window_size,
    rec.id as text_id,
    rec.title as text_title,
    rec.grade as text_grade,
    rec.level as text_level,
    rec.focus_tag as text_focus_tag
  from aggregated a
  cross join totals t
  cross join student s
  left join lateral (
    select tx.id, tx.title, tx.grade, tx.level, tx.focus_tag
    from public.texts tx
    where not tx.archived
      and tx.focus_tag = a.phoneme_tag
      and (tx.course_id is null or tx.course_id = s.course_id)
    order by
      case when s.grade is not null and tx.grade = s.grade then 0 else 1 end,
      abs(tx.grade - coalesce(s.grade, tx.grade)),
      tx.level,
      tx.title
    limit 1
  ) rec on true
  order by a.readings_with_errors desc, a.error_count desc, a.phoneme_tag;
$$;

revoke all on function public.get_phoneme_recommendations(integer, integer)
  from public, anon;
grant execute on function public.get_phoneme_recommendations(integer, integer)
  to authenticated;
