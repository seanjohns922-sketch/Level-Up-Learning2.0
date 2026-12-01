-- Finishing a level, Ground to Level 6 (Sean, 1 December 2026).
-- 1. A level's final week has no weekly quiz: the post-test replaces it. Ground to Level 6
--    still needed a quiz there, so a plan that included the final week never finished. Its
--    lessons now finish it, as at Levels 7 and 8. Matches isWeekCompleteForRealm in
--    lib/program-progress.ts.
-- 2. Passing a Ground to Level 5 post-test opens the next level, ready for its pre-test, as
--    passing a pre-test already does. Level 6 students already go on by taking the Level 7 pre-test.
-- 3. A post-test for a level the student has already left is recorded without moving them back.
-- 4. Students already waiting on a passed Ground to Level 5 post-test move on when this runs.
-- Security: open_level_after_posttest can't be called from the app. The other two functions
-- keep their signatures, grants and access checks.
-- Data: step 4 only adds or reopens the next level. Passed levels, scores, RELIQS and any
-- earlier work at the next level are kept. Running this again is safe.
-- Rollback: re-run the 20261128120000 definitions, then drop open_level_after_posttest.
-- Students who have moved on keep their new level.
begin;

-- Moves a student on from a passed Ground to Level 5 post-test. Does nothing otherwise.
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
  end;
  -- 85% is the post-test pass mark (lib/assessment-rules.ts).
  if next_level is null or passed.status <> 'PASSED' or coalesce(passed.posttest_score, 0) < 85 then
    return;
  end if;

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
    true, 'ASSIGNED_PROGRAM', 1, 1, false,
    '[]'::jsonb, '[]'::jsonb, coalesce(passed.unlocked_legends, '[]'::jsonb)
  )
  -- The student has been at this level before, so their work there stays as it was.
  on conflict (student_id, realm_id, working_level) do update set
    is_current = true,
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

-- From 20261128120000_level8_live.sql. The final week's lessons now finish it at every level.
CREATE OR REPLACE FUNCTION public.realm_week_is_playable(p_student_id uuid, p_realm_id text, p_working_level text, p_program_key text, p_week integer)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  progress public.student_realm_progress%rowtype;
  maximum_week integer;
  required_count integer := 0;
  completed_required_count integer := 0;
  first_incomplete_required integer;
  optional_count integer := 0;
begin
  maximum_week := public.realm_program_week_count(p_realm_id, p_working_level);
  if p_week < 1 or p_week > maximum_week then return false; end if;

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

  select count(distinct required_week.value::integer)
  into required_count
  from jsonb_array_elements_text(coalesce(progress.required_weeks, '[]'::jsonb)) as required_week(value)
  where required_week.value ~ '^[0-9]+$'
    and required_week.value::integer between 1 and maximum_week;

  if required_count > 0 then
    select count(distinct required_week.value::integer)
    into completed_required_count
    from jsonb_array_elements_text(coalesce(progress.required_weeks, '[]'::jsonb)) as required_week(value)
    where required_week.value ~ '^[0-9]+$'
      and required_week.value::integer between 1 and maximum_week
      and (exists (
        select 1
        from public.student_weekly_quiz_attempts quiz
        where quiz.student_id = p_student_id
          and quiz.realm_id = p_realm_id
          and quiz.working_level = p_working_level
          and quiz.week = required_week.value::integer
          and quiz.passed
          and quiz.accuracy_percent >= 80
      ) or (required_week.value::integer=maximum_week
        and (select count(distinct lesson.lesson) from public.student_lesson_attempts lesson
          where lesson.student_id=p_student_id and lesson.realm_id=p_realm_id
            and lesson.working_level=p_working_level and lesson.week=maximum_week
            and lesson.lesson between 1 and 3 and lesson.completed)=3));

    if completed_required_count = required_count then return true; end if;

    select min(required_week.value::integer)
    into first_incomplete_required
    from jsonb_array_elements_text(coalesce(progress.required_weeks, '[]'::jsonb)) as required_week(value)
    where required_week.value ~ '^[0-9]+$'
      and required_week.value::integer between 1 and maximum_week
      and not (exists (
        select 1
        from public.student_weekly_quiz_attempts quiz
        where quiz.student_id = p_student_id
          and quiz.realm_id = p_realm_id
          and quiz.working_level = p_working_level
          and quiz.week = required_week.value::integer
          and quiz.passed
          and quiz.accuracy_percent >= 80
      ) or (required_week.value::integer=maximum_week
        and (select count(distinct lesson.lesson) from public.student_lesson_attempts lesson
          where lesson.student_id=p_student_id and lesson.realm_id=p_realm_id
            and lesson.working_level=p_working_level and lesson.week=maximum_week
            and lesson.lesson between 1 and 3 and lesson.completed)=3));

    return exists (
      select 1
      from jsonb_array_elements_text(coalesce(progress.required_weeks, '[]'::jsonb)) as required_week(value)
      where required_week.value ~ '^[0-9]+$'
        and required_week.value::integer = p_week
        and (
          required_week.value::integer = first_incomplete_required
          or required_week.value::integer <= coalesce(progress.assigned_week, 1)
          or exists (
            select 1
            from public.student_weekly_quiz_attempts quiz
            where quiz.student_id = p_student_id
              and quiz.realm_id = p_realm_id
              and quiz.working_level = p_working_level
              and quiz.week = p_week
              and quiz.passed
              and quiz.accuracy_percent >= 80
          )
        )
    );
  end if;

  select count(distinct optional_week.value::integer)
  into optional_count
  from jsonb_array_elements_text(coalesce(progress.optional_weeks, '[]'::jsonb)) as optional_week(value)
  where optional_week.value ~ '^[0-9]+$'
    and optional_week.value::integer between 1 and maximum_week;

  if optional_count = maximum_week then return true; end if;
  return p_week = least(maximum_week, greatest(1, coalesce(progress.assigned_week, 1)));
end;
$function$;

-- From 20261128120000_level8_live.sql, plus the two post-test rules above.
create or replace function public.complete_realm_assessment(
  p_student_id uuid,
  p_class_id uuid,
  p_realm_id text,
  p_program_key text,
  p_school_year_level text,
  p_working_level text,
  p_assessment_type text,
  p_completion_key uuid,
  p_attempt jsonb default '{}'::jsonb,
  p_progress jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
  actual_class_id uuid;
  effective_progress jsonb := coalesce(p_progress, '{}'::jsonb);
  assessment_percent integer := coalesce(
    nullif(p_attempt->>'score_percent', '')::integer,
    nullif(p_attempt->>'percent', '')::integer,
    0
  );
  full_program_weeks jsonb;
  later_level text;
begin
  perform public.assert_student_access(p_student_id);
  select student.class_id into actual_class_id
  from public.students student
  where student.id = p_student_id;

  if p_class_id is distinct from actual_class_id
    or p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance')
    or p_assessment_type not in ('pretest', 'posttest') then
    raise exception 'Student context does not match';
  end if;
  perform pg_advisory_xact_lock(
    hashtextextended(
      p_student_id::text || ':' || p_realm_id || ':' ||
      p_working_level || ':' || p_assessment_type,
      0
    )
  );

  if p_assessment_type = 'pretest'
    and assessment_percent < 50
    and nullif(effective_progress->>'next_working_level', '') is null then
    -- Every week of this level's programme (Levels 7 and 8 are longer than the Ground–6 lengths).
    select coalesce(jsonb_agg(week order by week), '[]'::jsonb) into full_program_weeks
    from generate_series(1, public.realm_program_week_count(p_realm_id, p_working_level)) week;
    effective_progress := effective_progress || jsonb_build_object(
      'current_week', 1,
      'assigned_week', 1,
      'required_weeks', full_program_weeks,
      'optional_weeks', '[]'::jsonb
    );
  end if;

  -- Every Ground pre-test records a baseline and starts the full program.
  if p_realm_id in ('number','measurement','space') and p_working_level = 'Prep' and p_assessment_type = 'pretest' then
    effective_progress := effective_progress || jsonb_build_object(
      'status', 'ASSIGNED_PROGRAM', 'placement_complete', true,
      'current_week', 1, 'assigned_week', 1,
      'required_weeks', case when p_realm_id='number' then '[1,2,3,4,5,6,7,8,9,10,11,12]'::jsonb else '[1,2,3,4,5,6,7,8]'::jsonb end,
      'optional_weeks', '[]'::jsonb, 'next_working_level', null
    );
  end if;

  insert into public.student_completion_receipts(
    student_id, realm_id, activity_type, completion_key
  ) values (
    p_student_id, p_realm_id, p_assessment_type, p_completion_key
  )
  on conflict do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then return false; end if;

  -- A post-test from a level the student has since left (such as a second tab) is
  -- still recorded, but must not move them back to it.
  if p_assessment_type = 'posttest' then
    select progress.working_level into later_level
    from public.student_realm_progress progress
    where progress.student_id = p_student_id
      and progress.realm_id = p_realm_id
      and progress.is_current
      and public.curriculum_level_index(progress.working_level) > public.curriculum_level_index(p_working_level);
  end if;

  perform public.save_realm_assessment(
    p_student_id, actual_class_id, p_realm_id, p_program_key, p_school_year_level,
    p_working_level, p_assessment_type, p_attempt
  );
  perform public.save_student_realm_progress(
    p_student_id, actual_class_id, p_realm_id, p_program_key, p_school_year_level,
    p_working_level, effective_progress
  );

  if p_assessment_type = 'pretest'
    and nullif(effective_progress->>'next_working_level', '') is not null then
    perform public.save_student_realm_progress(
      p_student_id,
      actual_class_id,
      p_realm_id,
      public.realm_program_key(effective_progress->>'next_working_level', p_realm_id),
      p_school_year_level,
      effective_progress->>'next_working_level',
      jsonb_build_object(
        'status', 'ASSIGNED_PROGRAM',
        'current_week', 1,
        'assigned_week', 1,
        'placement_complete', false,
        'required_weeks', '[]'::jsonb,
        'optional_weeks', '[]'::jsonb,
        'unlocked_legends', coalesce(effective_progress->'unlocked_legends', '[]'::jsonb)
      )
    );
  end if;

  if later_level is not null then
    update public.student_realm_progress
    set is_current = false
    where student_id = p_student_id and realm_id = p_realm_id and is_current;
    update public.student_realm_progress
    set is_current = true
    where student_id = p_student_id and realm_id = p_realm_id and working_level = later_level;
  elsif p_assessment_type = 'posttest' then
    perform public.open_level_after_posttest(p_student_id, p_realm_id);
  end if;

  return true;
end;
$$;

-- Students already waiting. Each call checks the pass again before moving anyone.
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
      and progress.working_level in ('Prep', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5')
  loop
    perform public.open_level_after_posttest(waiting.student_id, waiting.realm_id);
  end loop;
end;
$$;

commit;
