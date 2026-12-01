-- Moving up a level has no pre-test (Sean, 2 December 2026). Run after 20261201170000.
-- A pre-test only finds a new student's starting level. A post-test passes a level, and the
-- next one starts at Week 1 with every week assigned. Schools start diagnostics when they choose.
-- 1. Passing a Ground to Level 7 post-test now starts the next level this way. Levels 7 and 8
--    used to begin with a pre-test. Level 8 is the top level.
-- 2. Students 20261201170000 left waiting for a pre-test start their new level.
-- 3. Students already waiting on a passed Level 6 or 7 post-test move on.
-- New students' pre-tests, including a pass that leads to the next level's pre-test, and
-- pre-tests a teacher or parent reopens are unchanged.
-- Security: open_level_after_posttest still can't be called from the app.
-- Data: passed levels, scores, RELIQS and started work are kept. Running this again is safe.
-- Rollback: restore open_level_after_posttest from 20261201170000. Students who have moved
-- on keep their new level.
begin;

-- Moves a student on from a passed Ground to Level 7 post-test. Does nothing otherwise.
create or replace function public.open_level_after_posttest(p_student_id uuid, p_realm_id text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  passed public.student_realm_progress%rowtype;
  next_level text;
  all_weeks jsonb;
begin
  select * into passed
  from public.student_realm_progress progress
  where progress.student_id = p_student_id
    and progress.realm_id = p_realm_id
    and progress.is_current
  for update;

  next_level := case passed.working_level
    when 'Prep' then 'Year 1'
    when 'Year 1' then 'Year 2'
    when 'Year 2' then 'Year 3'
    when 'Year 3' then 'Year 4'
    when 'Year 4' then 'Year 5'
    when 'Year 5' then 'Year 6'
    when 'Year 6' then 'Year 7'
    when 'Year 7' then 'Year 8'
  end;
  -- 85% is the post-test pass mark (lib/assessment-rules.ts).
  if next_level is null or passed.status <> 'PASSED' or coalesce(passed.posttest_score, 0) < 85 then
    return;
  end if;

  select jsonb_agg(week order by week) into all_weeks
  from generate_series(1, public.realm_program_week_count(p_realm_id, next_level)) week;

  update public.student_realm_progress
  set is_current = false, updated_at = now()
  where id = passed.id;

  insert into public.student_realm_progress as next_progress (
    student_id, class_id, realm_id, program_key, school_year_level, working_level,
    is_current, status, current_week, assigned_week, placement_complete,
    required_weeks, optional_weeks, unlocked_legends
  ) values (
    p_student_id, passed.class_id, p_realm_id,
    public.realm_program_key(next_level, p_realm_id), passed.school_year_level, next_level,
    true, 'ASSIGNED_PROGRAM', 1, 1, true,
    all_weeks, '[]'::jsonb, coalesce(passed.unlocked_legends, '[]'::jsonb)
  )
  -- If the student has been at this level before, their work there stays as it was.
  -- If they were only waiting for its pre-test, they start it at Week 1 instead.
  on conflict (student_id, realm_id, working_level) do update set
    is_current = true,
    placement_complete = true,
    current_week = case when next_progress.placement_complete then next_progress.current_week else 1 end,
    assigned_week = case when next_progress.placement_complete then next_progress.assigned_week else 1 end,
    required_weeks = case when next_progress.placement_complete then next_progress.required_weeks else excluded.required_weeks end,
    optional_weeks = case when next_progress.placement_complete then next_progress.optional_weeks else excluded.optional_weeks end,
    class_id = excluded.class_id,
    unlocked_legends = (
      select coalesce(jsonb_agg(distinct legend), '[]'::jsonb)
      from jsonb_array_elements(coalesce(next_progress.unlocked_legends, '[]'::jsonb) || excluded.unlocked_legends) legend
    ),
    updated_at = now();

  -- They may have already passed that level too. Stops at the first one they haven't.
  perform public.open_level_after_posttest(p_student_id, p_realm_id);
end;
$$;

revoke all on function public.open_level_after_posttest(uuid, text) from public, anon, authenticated;

-- Students left waiting for a pre-test by 20261201170000. Before it, a Ground to Level 5
-- post-test never opened the next level, so a pass just below marks them.
update public.student_realm_progress waiting
set placement_complete = true,
    current_week = 1,
    assigned_week = 1,
    required_weeks = (
      select jsonb_agg(week order by week)
      from generate_series(1, public.realm_program_week_count(waiting.realm_id, waiting.working_level)) week
    ),
    optional_weeks = '[]'::jsonb,
    updated_at = now()
where waiting.is_current
  and waiting.status = 'ASSIGNED_PROGRAM'
  and not waiting.placement_complete
  and waiting.pretest_score is null
  and waiting.working_level in ('Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6')
  and exists (
    select 1
    from public.student_realm_progress passed
    where passed.student_id = waiting.student_id
      and passed.realm_id = waiting.realm_id
      and passed.status = 'PASSED'
      and passed.posttest_score >= 85
      and public.curriculum_level_index(passed.working_level) = public.curriculum_level_index(waiting.working_level) - 1
  );

-- Students waiting on a passed post-test. Each call checks the pass again before moving anyone.
do $$
declare
  waiting record;
begin
  for waiting in
    select progress.student_id, progress.realm_id
    from public.student_realm_progress progress
    where progress.is_current
      and progress.status = 'PASSED'
      and progress.posttest_score >= 85
      and progress.working_level <> 'Year 8'
  loop
    perform public.open_level_after_posttest(waiting.student_id, waiting.realm_id);
  end loop;
end;
$$;

commit;
