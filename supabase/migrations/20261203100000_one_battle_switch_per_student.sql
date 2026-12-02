-- One battle switch per student (Sean 2026-12-03). A student can battle when their own switch is on.
-- Teachers and parents both change that one switch, and the latest change wins: a teacher can switch a
-- student off at school and a parent can switch them back on at home, or the other way round.
-- Teachers pick the whole class or chosen students, like Send Rex.
--
-- Data: students in a class whose class switch was off are switched off, so nobody gains battles from
-- this change; then every class switch is set back on. classes.battles_enabled is no longer read.
-- Functions:
--   battles_allowed reads only the student's switch.
--   set_class_battles_secure(class, on) now sets every current student in the class (kept for older pages).
--   New set_students_battles_secure(student ids, on): the caller must manage the class of every student
--   named, or nothing changes. Returns how many students were changed. Granted to authenticated only.
--   set_child_battles_secure (parents) is unchanged.
-- Needs 20261126150000_battles.sql first.
-- Rollback: re-run battles_allowed and set_class_battles_secure from 20261126150000_battles.sql; drop
-- function public.set_students_battles_secure(uuid[], boolean). Class switches stay on, and students
-- keep their own switches.

begin;

update public.students s
set battles_enabled = false
from public.classes c
where c.id = s.class_id and c.battles_enabled = false and s.battles_enabled;

update public.classes set battles_enabled = true where battles_enabled = false;

comment on column public.classes.battles_enabled is
  'Not read since 20261203100000: each student has one battle switch (students.battles_enabled).';

create or replace function public.battles_allowed(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select s.battles_enabled from public.students s
    where s.id = p_student_id and s.archived_at is null
  ), false);
$$;
revoke all on function public.battles_allowed(uuid) from public, anon, authenticated;

create or replace function public.set_class_battles_secure(p_class_id uuid, p_enabled boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.can_manage_class(p_class_id) then raise exception 'Class access required' using errcode = '42501'; end if;
  update public.students set battles_enabled = p_enabled
  where class_id = p_class_id and archived_at is null;
  return true;
end;
$$;

create or replace function public.set_students_battles_secure(p_student_ids uuid[], p_enabled boolean)
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  changed integer := 0;
begin
  if coalesce(array_length(p_student_ids, 1), 0) = 0 then
    raise exception 'Choose at least one student';
  end if;
  if p_enabled is null then
    raise exception 'Choose on or off';
  end if;
  if exists (
    select 1 from unnest(p_student_ids) as picked(id)
    left join public.students s on s.id = picked.id
    where s.id is null or s.class_id is null or not public.can_manage_class(s.class_id)
  ) then
    raise exception 'Class access required' using errcode = '42501';
  end if;
  update public.students set battles_enabled = p_enabled
  where id = any(p_student_ids) and battles_enabled is distinct from p_enabled;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.set_class_battles_secure(uuid, boolean) from public, anon;
grant execute on function public.set_class_battles_secure(uuid, boolean) to authenticated;
revoke all on function public.set_students_battles_secure(uuid[], boolean) from public, anon;
grant execute on function public.set_students_battles_secure(uuid[], boolean) to authenticated;

commit;
