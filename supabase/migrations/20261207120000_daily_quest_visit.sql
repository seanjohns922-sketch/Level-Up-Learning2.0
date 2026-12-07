-- Daily quests: "Visit a friend's world" replaces "Answer Rex's questions" (Sean, 2026-12-07).
--
-- Rex now only comes when a grown-up sends him, so the Rex quest was often impossible. The fun quest
-- (slot 3) is now chosen from:
--   at home, or in class at the weekend ... battle, visit, build
--   in class on a school day ............... battle, visit
-- minus 'battle' where battles are off (battles_allowed) and minus 'visit' where friends are off
-- (friends_allowed). If nothing is left, slot 3 is a second learning quest, never the same as slot 2.
-- "visit" (+20, once) is done when a friend let the student into their world that Melbourne day:
-- a student_world_visits row with this student as visitor, answered_at that day and status 'inside' or
-- 'ended' (so knocks that were declined, ran out or were cancelled don't count).
-- Rex still pays his own XP (rex_visits / 'rex' ledger rows are untouched); he is just not a quest.
--
-- Switch-over: xp_quest_visit_from() holds the first Melbourne day of the new pool, fixed when this file
-- first runs as the day AFTER it runs. Today's quests therefore don't change mid-day, and running the file
-- again keeps the first date. Days before it keep the old pool, so 'rex' stays a valid quest id and its
-- progress is still counted for them.
--
-- Schema: one new helper function, xp_quest_visit_from(). No tables or columns change.
-- Grants: unchanged. create or replace keeps the existing grants on the replaced functions; the new helper
--   is revoked from public, anon and authenticated like the other quest helpers. All stay security definer
--   with search_path = public where they were before.
-- Data: none changed. Rewards already paid under 'quest:<day>:rex' stay in the ledger and stay valid.
-- Rollback (run in one transaction):
--   begin;
--   -- 1. Re-run the three function bodies xp_quest_reward, xp_daily_quest_list and xp_quest_progress from
--   --    20261127130000_xp_quests_and_milestones.sql (the 'create or replace function' blocks only).
--   -- 2. drop function if exists public.xp_quest_visit_from();
--   commit;
--   Visit quests already paid ('quest:<day>:visit') stay in the ledger; they are ordinary daily_quest rows.

begin;

-- The first day of the new pool, fixed at the first run (tomorrow in Melbourne). Not changed by a re-run.
do $do$
begin
  if to_regprocedure('public.xp_quest_visit_from()') is null then
    execute format($fn$
      create function public.xp_quest_visit_from()
      returns date
      language sql
      immutable
      set search_path = public
      as $body$ select %L::date $body$
    $fn$, (timezone('Australia/Melbourne', now()))::date + 1);
  end if;
end
$do$;

create or replace function public.xp_quest_reward(p_quest text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case p_quest
    when 'lesson' then 30 when 'two_lessons' then 30 when 'sharp_lesson' then 30 when 'two_realms' then 30
    when 'battle' then 20 when 'visit' then 20 when 'build' then 20
    -- Days before the switch-over only.
    when 'rex' then 20
    else 0 end;
$$;

-- The day's three quests: always a lesson, one more learning quest, one fun quest.
create or replace function public.xp_daily_quest_list(p_student_id uuid, p_day date)
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_seed bigint := abs(hashtext(p_student_id::text || ':' || p_day::text)::bigint);
  v_learning constant text[] := array['two_lessons', 'sharp_lesson', 'two_realms'];
  v_school_day boolean;
  v_fun text[];
begin
  select s.class_id is not null and extract(isodow from p_day) <= 5 into v_school_day
  from public.students s where s.id = p_student_id;
  v_school_day := coalesce(v_school_day, false);

  if p_day < public.xp_quest_visit_from() then
    -- The old pool, unchanged, so a day's quests never change once it has started.
    v_fun := case when v_school_day then array['battle', 'rex'] else array['battle', 'rex', 'build'] end;
    if not public.battles_allowed(p_student_id) then
      v_fun := array_remove(v_fun, 'battle');
    end if;
  else
    -- In class on a school day the fun quest stays out of the world builder.
    v_fun := case when v_school_day then array['battle', 'visit'] else array['battle', 'visit', 'build'] end;
    if not public.battles_allowed(p_student_id) then
      v_fun := array_remove(v_fun, 'battle');
    end if;
    if not public.friends_allowed(p_student_id) then
      v_fun := array_remove(v_fun, 'visit');
    end if;
  end if;

  if coalesce(cardinality(v_fun), 0) = 0 then
    -- Nothing fun is allowed: a second learning quest, different from slot 2.
    return array['lesson', v_learning[1 + v_seed % 3], v_learning[1 + (v_seed + 1) % 3]];
  end if;
  return array['lesson', v_learning[1 + v_seed % 3], v_fun[1 + (v_seed / 3) % cardinality(v_fun)]];
end;
$$;

-- How far a student is through one quest on a day.
create or replace function public.xp_quest_progress(p_student_id uuid, p_quest text, p_day date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := p_day::timestamp at time zone 'Australia/Melbourne';
  v_to timestamptz := (p_day + 1)::timestamp at time zone 'Australia/Melbourne';
  v_count integer;
begin
  if p_quest in ('lesson', 'two_lessons') then
    select count(*) into v_count from public.student_economy_transactions t
    where t.student_id = p_student_id and t.transaction_type = 'earn' and t.source_type = 'lesson_completion'
      and t.created_at >= v_from and t.created_at < v_to;
  elsif p_quest = 'two_realms' then
    select count(distinct t.metadata->>'realm_id') into v_count from public.student_economy_transactions t
    where t.student_id = p_student_id and t.transaction_type = 'earn' and t.source_type = 'lesson_completion'
      and t.created_at >= v_from and t.created_at < v_to;
  elsif p_quest = 'sharp_lesson' then
    select count(*) into v_count from public.xp_first_lesson_attempts(p_student_id, v_from, v_to) a
    where a.total >= 5 and a.correct * 100 >= a.total * 80;
  elsif p_quest = 'battle' then
    select count(*) into v_count from public.student_battles b
    where b.status = 'finished' and p_student_id in (b.challenger_id, b.opponent_id)
      and b.finished_at >= v_from and b.finished_at < v_to;
  elsif p_quest = 'visit' then
    -- Let in by the friend (LOOK or BUILD): still inside, or the visit has since ended.
    select count(*) into v_count from public.student_world_visits v
    where v.visitor_id = p_student_id and v.status in ('inside', 'ended') and v.answered_at is not null
      and v.answered_at >= v_from and v.answered_at < v_to;
  elsif p_quest = 'rex' then
    -- Days before the switch-over only.
    select count(*) into v_count from public.student_economy_transactions t
    where t.student_id = p_student_id and t.transaction_type = 'earn' and t.source_type = 'rex'
      and t.created_at >= v_from and t.created_at < v_to;
  elsif p_quest = 'build' then
    select count(*) into v_count from public.student_economy_transactions t
    where t.student_id = p_student_id and t.transaction_type = 'purchase'
      and t.created_at >= v_from and t.created_at < v_to;
  end if;
  return least(coalesce(v_count, 0), public.xp_quest_target(p_quest));
end;
$$;

revoke all on function public.xp_quest_visit_from() from public, anon, authenticated;

commit;
