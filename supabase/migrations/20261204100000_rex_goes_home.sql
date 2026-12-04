-- Better ways to send Rex home (Sean 2026-12-04).
--
-- 1. Taming him sends him home: 5 right answers end the visit straight away (he used to follow the
--    explorer until they finished a lesson).
-- 2. Finishing a lesson sends him home whether or not he was tamed (it only ended tamed visits).
-- 3. Teachers and parents can call him home: call_rex_home_secure ends open visits for a whole class
--    or for named students. The caller must manage each student's class, or be a parent actively
--    linked to the student, or nothing is ended.
--
-- Functions: tame_rex_secure and rex_leaves_after_lesson are replaced with the same signatures, so
--   grants and the trigger stay. tame_rex_secure only also sets cleared_at; its XP rules (50 XP, 8 paid
--   visits a Melbourne day) are unchanged. New call_rex_home_secure(class, student ids), granted to
--   authenticated only.
-- Data: tamed visits still waiting for a lesson are ended now. No XP changes.
-- Schema: none changed. Needs 20261125150000_rex_visits.sql and 20261125170000_rex_chosen_students.sql.
-- Rollback: re-run tame_rex_secure from 20261125170000_rex_chosen_students.sql and
--   rex_leaves_after_lesson from 20261125150000_rex_visits.sql; drop function
--   public.call_rex_home_secure(uuid, uuid[]). Visits ended here stay ended.

begin;

create or replace function public.tame_rex_secure(p_student_id uuid, p_visit_id uuid, p_correct integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rex_xp constant integer := 50;          -- set here; lib/rex.ts shows the same
  rex_questions constant integer := 5;
  rex_paid_per_day constant integer := 8;
  paid_today integer;
  inserted_count integer;
begin
  perform public.assert_student_write(p_student_id);
  if coalesce(p_correct, 0) < rex_questions then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtext(p_student_id::text), hashtext('rex'));
  -- Tamed, he goes home.
  update public.rex_visits set tamed_at = now(), cleared_at = now()
  where id = p_visit_id and student_id = p_student_id and cleared_at is null and tamed_at is null;
  if not found then
    return 0;
  end if;

  select count(*) into paid_today
  from public.student_economy_transactions
  where student_id = p_student_id
    and source_type = 'rex'
    and created_at >= (date_trunc('day', timezone('Australia/Melbourne', now())) at time zone 'Australia/Melbourne');
  if paid_today >= rex_paid_per_day then
    return 0; -- tamed, but today's Rex XP is used up
  end if;

  insert into public.student_economy_transactions(student_id, transaction_type, xp_delta, source_type, source_key, metadata)
  values (p_student_id, 'earn', rex_xp, 'rex', 'rex:' || p_visit_id::text, jsonb_build_object('questions', rex_questions))
  on conflict (student_id, source_type, source_key) do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then
    return 0;
  end if;
  insert into public.student_economy_wallets(student_id, xp_earned)
  values (p_student_id, rex_xp)
  on conflict (student_id) do update set
    xp_earned = public.student_economy_wallets.xp_earned + excluded.xp_earned,
    updated_at = now();
  return rex_xp;
end;
$$;
revoke all on function public.tame_rex_secure(uuid, uuid, integer) from public;
grant execute on function public.tame_rex_secure(uuid, uuid, integer) to anon, authenticated;

-- Finishing a lesson sends Rex home, tamed or not.
create or replace function public.rex_leaves_after_lesson()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.activity_type = 'lesson' then
    update public.rex_visits set cleared_at = now()
    where student_id = new.student_id and cleared_at is null;
  end if;
  return new;
end;
$$;
revoke all on function public.rex_leaves_after_lesson() from public, anon, authenticated;

-- A teacher calls him home from their class or chosen students; a parent from their child.
create or replace function public.call_rex_home_secure(p_class_id uuid default null, p_student_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  ended integer := 0;
begin
  if p_class_id is not null then
    if not public.can_manage_class(p_class_id) then
      raise exception 'Class access required' using errcode = '42501';
    end if;
    update public.rex_visits v set cleared_at = now()
    from public.students s
    where s.id = v.student_id and s.class_id = p_class_id and v.cleared_at is null;
  elsif coalesce(array_length(p_student_ids, 1), 0) > 0 then
    if exists (
      select 1 from unnest(p_student_ids) as picked(id)
      left join public.students s on s.id = picked.id
      where s.id is null
        or not (
          public.can_manage_class(s.class_id)
          or exists (
            select 1 from public.parent_student_links link
            where link.parent_user_id = auth.uid() and link.student_id = s.id and link.status = 'active'
          )
        )
    ) then
      raise exception 'Student access required' using errcode = '42501';
    end if;
    update public.rex_visits v set cleared_at = now()
    where v.student_id = any(p_student_ids) and v.cleared_at is null;
  else
    raise exception 'Choose a class or students';
  end if;
  get diagnostics ended = row_count;
  return ended;
end;
$$;
revoke all on function public.call_rex_home_secure(uuid, uuid[]) from public, anon;
grant execute on function public.call_rex_home_secure(uuid, uuid[]) to authenticated;

-- Tamed visits still waiting for a lesson go home now.
update public.rex_visits set cleared_at = now()
where cleared_at is null and tamed_at is not null;

commit;

notify pgrst, 'reload schema';
