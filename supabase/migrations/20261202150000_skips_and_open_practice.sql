-- Skipped weeks count as finished, and a failed post-test opens the whole level (Sean, 2 December 2026).
-- Run after 20261202120000.
-- 1. A week a parent skips, or a teacher moves a student on from, now counts as finished on the
--    server, as it already does in the app (teacherAdvancedWeeks in lib/program-progress.ts).
--    Before this, a student who only needed some weeks couldn't save work after a skip.
-- 2. When a student only needs some weeks, their saved week moves to the next one they need.
--    With Weeks 3, 7 and 10, finishing or skipping Week 3 leads to Week 7, not Week 4. So
--    parents and teachers see the right week, and the next skip is used on it.
-- 3. A failed post-test already opens every week. Its lessons can now be done in any order.
--    A quiz still needs its week's three lessons, but no quiz is needed to retry the post-test.
-- Schema: no new tables or columns. Adds a trigger on student_realm_progress.
-- Security: the new functions can't be called from the app. realm_week_is_playable and the two
-- save checks keep their signatures, grants and access checks. The quiz one is unchanged.
-- Data: step 2 is applied to current plans. Only current_week and assigned_week change, and
-- only forwards. Scores, work, skips and plans are kept. Running this again is safe.
-- Rollback: drop trg_move_to_next_needed_week, then restore realm_week_is_playable from
-- 20261201170000 and enforce_realm_lesson_sequence from 20260910170000, then drop the new
-- functions. Weeks that have moved forward stay there.
begin;

-- Matches isWeekCompleteForRealm, plus skipped and teacher-advanced weeks.
create or replace function public.realm_week_is_finished(
  p_student_id uuid, p_realm_id text, p_working_level text, p_week integer
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.student_progress_overrides moved_on
    where moved_on.student_id = p_student_id
      and moved_on.realm_id = p_realm_id
      and moved_on.working_level = p_working_level
      and moved_on.week = p_week
  ) or exists (
    select 1 from public.student_weekly_quiz_attempts quiz
    where quiz.student_id = p_student_id
      and quiz.realm_id = p_realm_id
      and quiz.working_level = p_working_level
      and quiz.week = p_week
      and quiz.passed
      and quiz.accuracy_percent >= 80
  ) or (
    -- The final week has no quiz, so its lessons finish it.
    p_week = public.realm_program_week_count(p_realm_id, p_working_level)
    and (
      select count(distinct lesson.lesson) from public.student_lesson_attempts lesson
      where lesson.student_id = p_student_id
        and lesson.realm_id = p_realm_id
        and lesson.working_level = p_working_level
        and lesson.week = p_week
        and lesson.lesson between 1 and 3
        and lesson.completed
    ) = 3
  );
$$;

-- A saved list of weeks, without repeats or weeks outside the level.
create or replace function public.realm_plan_weeks(p_weeks jsonb, p_week_count integer)
returns integer[]
language sql
immutable
set search_path = public
as $$
  select coalesce(array_agg(distinct week.value::integer), '{}')
  from jsonb_array_elements_text(coalesce(p_weeks, '[]'::jsonb)) as week(value)
  where case when week.value ~ '^[0-9]{1,3}$' then week.value::integer between 1 and p_week_count else false end;
$$;

-- No required weeks and every week optional: how a failed post-test is saved.
create or replace function public.realm_practice_is_open(p_progress public.student_realm_progress)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_progress.status = 'ASSIGNED_PROGRAM'
    and p_progress.placement_complete
    and cardinality(public.realm_plan_weeks(p_progress.required_weeks, level.week_count)) = 0
    and cardinality(public.realm_plan_weeks(p_progress.optional_weeks, level.week_count)) = level.week_count
  from (select public.realm_program_week_count(p_progress.realm_id, p_progress.working_level) as week_count) level;
$$;

-- The first unfinished week the student needs, from p_week on. p_week itself if there isn't one.
create or replace function public.realm_next_needed_week(
  p_progress public.student_realm_progress, p_week integer
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_progress.status = 'ASSIGNED_PROGRAM' and p_progress.placement_complete then coalesce((
      select min(needed.week)
      from unnest(public.realm_plan_weeks(
        p_progress.required_weeks,
        public.realm_program_week_count(p_progress.realm_id, p_progress.working_level)
      )) as needed(week)
      where needed.week >= p_week
        and not public.realm_week_is_finished(
          p_progress.student_id, p_progress.realm_id, p_progress.working_level, needed.week
        )
    ), p_week)
    else p_week
  end;
$$;

create or replace function public.move_to_next_needed_week()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.current_week := public.realm_next_needed_week(new, new.current_week);
  new.assigned_week := public.realm_next_needed_week(new, new.assigned_week);
  return new;
end;
$$;

revoke all on function public.realm_week_is_finished(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.realm_plan_weeks(jsonb, integer) from public, anon, authenticated;
revoke all on function public.realm_practice_is_open(public.student_realm_progress) from public, anon, authenticated;
revoke all on function public.realm_next_needed_week(public.student_realm_progress, integer) from public, anon, authenticated;
revoke all on function public.move_to_next_needed_week() from public, anon, authenticated;

drop trigger if exists trg_move_to_next_needed_week on public.student_realm_progress;
create trigger trg_move_to_next_needed_week
before insert or update on public.student_realm_progress
for each row execute function public.move_to_next_needed_week();

-- From 20261201170000_finish_level.sql, using the rules above. Matches getPlayableWeeks.
create or replace function public.realm_week_is_playable(
  p_student_id uuid, p_realm_id text, p_working_level text, p_program_key text, p_week integer
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  progress public.student_realm_progress%rowtype;
  maximum_week integer := public.realm_program_week_count(p_realm_id, p_working_level);
  required integer[];
  first_unfinished integer;
begin
  if p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance')
    or p_week < 1 or p_week > maximum_week then
    return false;
  end if;

  select * into progress
  from public.student_realm_progress candidate
  where candidate.student_id = p_student_id
    and candidate.realm_id = p_realm_id
    and candidate.working_level = p_working_level
    and candidate.is_current
  limit 1;

  if progress.id is null
    or progress.program_key is distinct from p_program_key
    or progress.status <> 'ASSIGNED_PROGRAM'
    or not progress.placement_complete then
    return false;
  end if;

  required := public.realm_plan_weeks(progress.required_weeks, maximum_week);
  if cardinality(required) = 0 then
    return public.realm_practice_is_open(progress)
      or p_week = least(maximum_week, greatest(1, coalesce(progress.assigned_week, 1)));
  end if;

  select min(needed.week) into first_unfinished
  from unnest(required) as needed(week)
  where not public.realm_week_is_finished(p_student_id, p_realm_id, p_working_level, needed.week);

  -- Every week opens once the required weeks are finished.
  return first_unfinished is null
    or (p_week = any(required) and (
      p_week = first_unfinished
      or p_week <= coalesce(progress.assigned_week, 1)
      or public.realm_week_is_finished(p_student_id, p_realm_id, p_working_level, p_week)
    ));
end;
$$;

-- From 20260910170000_release_chance_hollow_live_realm.sql. Open practice has no lesson order.
create or replace function public.enforce_realm_lesson_sequence()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.lesson not between 1 and 3
    or not public.realm_week_is_playable(
      new.student_id, new.realm_id, new.working_level, new.program_key, new.week
    ) then
    raise exception 'Lesson is locked by the canonical student pathway' using errcode = '42501';
  end if;

  if new.lesson > 1 and not exists (
    select 1
    from public.student_lesson_attempts previous
    where previous.student_id = new.student_id
      and previous.realm_id = new.realm_id
      and previous.working_level = new.working_level
      and previous.week = new.week
      and previous.lesson = new.lesson - 1
      and previous.completed
  ) and not exists (
    select 1
    from public.student_realm_progress progress
    where progress.student_id = new.student_id
      and progress.realm_id = new.realm_id
      and progress.working_level = new.working_level
      and progress.is_current
      and public.realm_practice_is_open(progress)
  ) then
    raise exception 'The previous lesson must be completed first' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Unchanged from 20260910170000, so every rule on saving lessons and quizzes is in one place.
create or replace function public.enforce_realm_quiz_sequence()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  completed_lesson_count integer;
begin
  if not public.realm_week_is_playable(
    new.student_id, new.realm_id, new.working_level, new.program_key, new.week
  ) then
    raise exception 'Quiz is locked by the canonical student pathway' using errcode = '42501';
  end if;

  select count(distinct lesson.lesson)
  into completed_lesson_count
  from public.student_lesson_attempts lesson
  where lesson.student_id = new.student_id
    and lesson.realm_id = new.realm_id
    and lesson.working_level = new.working_level
    and lesson.week = new.week
    and lesson.lesson between 1 and 3
    and lesson.completed;

  if completed_lesson_count < 3 then
    raise exception 'All three lessons must be completed before the quiz' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_realm_lesson_sequence() from public, anon, authenticated;
revoke all on function public.enforce_realm_quiz_sequence() from public, anon, authenticated;

drop trigger if exists trg_enforce_realm_lesson_sequence on public.student_lesson_attempts;
create trigger trg_enforce_realm_lesson_sequence
before insert on public.student_lesson_attempts
for each row execute function public.enforce_realm_lesson_sequence();

drop trigger if exists trg_enforce_realm_quiz_sequence on public.student_weekly_quiz_attempts;
create trigger trg_enforce_realm_quiz_sequence
before insert on public.student_weekly_quiz_attempts
for each row execute function public.enforce_realm_quiz_sequence();

-- Step 2 for current plans. The trigger sets the week.
update public.student_realm_progress progress
set assigned_week = progress.assigned_week
where progress.is_current
  and (progress.current_week, progress.assigned_week) is distinct from (
    public.realm_next_needed_week(progress, progress.current_week),
    public.realm_next_needed_week(progress, progress.assigned_week)
  );

commit;
