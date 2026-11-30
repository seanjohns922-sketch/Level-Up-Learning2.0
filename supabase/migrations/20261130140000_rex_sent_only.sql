-- Rex only comes when a teacher or parent sends him (Sean 2026-11-30). He no longer wakes by himself
-- after 15 minutes in the hub.
--
-- Function: wake_rex_secure is replaced with the same signature, so its grants stay. It never starts a
--   visit now; it only returns the open one. It stays so hub tabs still on the old version don't fail.
-- Data: open 'timer' visits are ended. Each explorer can have only one open visit, so a leftover one
--   would block Rex when an adult sends him. Visits sent by teachers and parents, finished visits and
--   XP already paid don't change. 'timer' stays an allowed source because past visits use it.
-- Schema: none changed. Needs 20261125150000_rex_visits.sql first.
-- Rollback: re-run wake_rex_secure from 20261125150000_rex_visits.sql and restore the hub timer in the
--   app. Ended timer visits stay ended.

begin;

create or replace function public.wake_rex_secure(p_student_id uuid)
returns table(id uuid, source text, tamed boolean, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_student_write(p_student_id);
  return query
  select v.id, v.source, v.tamed_at is not null, v.created_at
  from public.rex_visits v
  where v.student_id = p_student_id and v.cleared_at is null;
end;
$$;

update public.rex_visits
set cleared_at = now()
where source = 'timer' and cleared_at is null;

commit;
