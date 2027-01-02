-- XP integrity (audit 2 January 2027; rules agreed with Sean the same day).
--
-- Closes the holes a read-only audit found in how XP is paid. Amounts are unchanged: lesson 40 the first
-- time, weekly quiz 60 on the first pass, streaks, daily quests, week +100, level +1000, battles +15 / +60,
-- realm quests +25 and Realm Master +500.
--
-- 1. Internal helpers. The XP and progress writers below are called only from inside security-definer
--    functions. They are revoked again from public, anon and authenticated (every overload; safe to re-run),
--    so no browser session can pay itself XP or write progress directly. check.sql
--    (scripts/production-parity-sql.mjs) now reports any of them a browser role can run.
-- 2. save_student_realm_progress_secure (from 20260910170000): p_data can no longer set pre-test or post-test
--    results or is_current; working_level and program_key must be the student's current row; status,
--    placement_complete, the required / optional week plans and the current / assigned week may only be sent
--    unchanged (a different value is refused: only the server's own pathways change them). Unlocked legends
--    are merged, never removed. The app's saveStudentProgressState sends only the fields it is given.
-- 3. complete_realm_lesson (from 20261117120000): every finish is saved as completed (the app's flag is
--    ignored), and "paid before" also looks for a lesson_completion ledger row for the same realm, level,
--    week and lesson, so a device sending completed=false can't be paid again and again.
-- 4. complete_realm_quiz (from 20261117120000): p_quiz_id must be the week's quiz id
--    (y<level number>-<realm>-w<week>-quiz, as lib/student-progress-sync.ts builds it); the pass is decided
--    here from score and total (score >= ceil(total * 0.8), lib/assessment-rules.ts; no questions, no pass)
--    and saved with the attempt, with the server's score, total and percent; "passed before" and "first
--    attempt" are keyed on realm, level and week (any quiz id), plus the quiz_completion ledger.
-- 5. claim_xp_rewards_secure (from 20261127130000): level cleared (+1000) pays only for a PASSED post-test:
--    a student_realm_assessments 'posttest' row scoring 85%+ (lib/assessment-rules.ts) saved (created_at) in
--    the last 7 days. student_realm_progress.posttest_completed_at is no longer read. Week-cleared and
--    accuracy bonuses skip parent-skipped weeks, which earn no XP (20261117120000).
-- 6. Battles (from 20261126150000): play XP is paid only once BOTH players have finished (so the
--    challenger's is paid when the friend finishes), then the win. Each player's battle XP is paid under a
--    per-student lock (student, 'battle'), taken in id order, before the daily-limit check, so battles
--    finishing at once can't pass the limit. Limits unchanged (school: 3 in school hours, 8 a day; home: 10
--    a day), judged when the XP is paid. A score sent after expires_at is refused (the battle expires).
--    create_battle_secure checks realm and mode. get_battles_secure also returns 'xp', what this student has
--    been paid for the battle.
-- 7. Realm quests (Sean, 2 Jan 2027): each realm pays at most ONE realm quest a Melbourne day (pick one of
--    its three), so at most 6 a day across the 6 realms. complete_realm_quest_secure (from 20261208120000)
--    refuses a second, different quest in a realm that day; asking again for the one already done still pays
--    nothing. Any lesson finished in the realm that day still opens it. Badges and Realm Master (a badge in
--    all six realms) are unchanged: they never needed all three quests.
--
-- Schema: none. Data: none changed. Grants: unchanged for every replaced function (create or replace keeps
-- them); step 1 only revokes.
-- Needs: 20261230100000_free_basics.sql and everything before it.
-- Rollback: re-run the create or replace blocks for save_student_realm_progress_secure from
-- 20260910170000_release_chance_hollow_live_realm.sql; complete_realm_lesson and complete_realm_quiz from
-- 20261117120000_parent_week_skips.sql; claim_xp_rewards_secure from 20261127130000_xp_quests_and_milestones.sql;
-- create_battle_secure, get_battles_secure and submit_battle_score_secure from 20261126150000_battles.sql;
-- complete_realm_quest_secure from 20261208120000_realm_quests.sql. Step 1 needs no rollback (those helpers
-- were never meant to be granted). XP already paid stays in the ledger.

begin;

-- 1. Internal helpers: no browser role may run them. ------------------------------------------------------
do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        'award_student_economy_xp', 'apply_completion_xp', 'xp_reward_pay', 'pay_battle_xp',
        'battle_xp_open', 'battles_allowed', 'gem_award_core', 'chronorok_buy_xp',
        'learning_streak_state', 'learning_streak_milestone_xp', 'learning_streak_summary',
        'xp_accuracy_bonus', 'xp_daily_quest_list', 'xp_daily_quests', 'xp_first_lesson_attempts',
        'xp_quest_progress', 'xp_quest_reward', 'xp_quest_target', 'xp_quest_visit_from',
        'realm_quest_list', 'realm_quest_lesson', 'realm_quest_state',
        'save_realm_lesson_attempt', 'save_realm_weekly_quiz_attempt', 'save_realm_assessment',
        'save_student_realm_progress', 'upsert_student_activity_daily', 'open_level_after_posttest',
        'is_parent_skipped_week',
        'save_student_progress_state', 'save_lesson_progress', 'save_weekly_quiz_progress',
        'save_posttest_progress', 'save_pretest_progress', 'save_lesson_completion'
      ])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;

-- 2. save_student_realm_progress_secure: from 20260910170000_release_chance_hollow_live_realm.sql, plus the
--    server-only fields. -----------------------------------------------------------------------------------
create or replace function public.save_student_realm_progress_secure(
  p_student_id uuid,
  p_class_id uuid,
  p_realm_id text,
  p_program_key text,
  p_school_year_level text,
  p_working_level text,
  p_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actual_class_id uuid;
  current_row public.student_realm_progress%rowtype;
  current_json jsonb;
  -- Test results and the current flag are never taken from the app.
  requested jsonb := coalesce(p_data, '{}'::jsonb)
    - array['pretest_score', 'pretest_completed_at', 'posttest_score', 'posttest_completed_at', 'is_current'];
  guarded text;
begin
  perform public.assert_student_access(p_student_id);
  select s.class_id into actual_class_id from public.students s where s.id = p_student_id;
  if p_class_id is distinct from actual_class_id or p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance') then
    raise exception 'Student context does not match';
  end if;

  select * into current_row
  from public.student_realm_progress progress
  where progress.student_id = p_student_id and progress.realm_id = p_realm_id and progress.is_current
  for update;
  -- Only the server's pathways (assessments, parent and teacher tools) place a student or change the level.
  if current_row.id is null
    or current_row.working_level is distinct from p_working_level
    or current_row.program_key is distinct from p_program_key then
    raise exception 'Only the server changes a student''s level' using errcode = '42501';
  end if;

  -- Placement and the week plan: a value sent must match the server's row.
  current_json := to_jsonb(current_row);
  foreach guarded in array array['status', 'placement_complete', 'required_weeks', 'optional_weeks', 'current_week', 'assigned_week'] loop
    if requested ? guarded and jsonb_typeof(requested->guarded) <> 'null'
      and requested->guarded is distinct from current_json->guarded then
      raise exception 'Only the server changes a student''s placement or week plan' using errcode = '42501';
    end if;
  end loop;

  -- save_student_realm_progress fills a missing field with its default, so the server's values go with it.
  perform public.save_student_realm_progress(
    p_student_id, actual_class_id, p_realm_id, p_program_key,
    p_school_year_level, p_working_level,
    jsonb_build_object(
      'is_current', true,
      'status', current_row.status,
      'placement_complete', current_row.placement_complete,
      'required_weeks', current_row.required_weeks,
      'optional_weeks', current_row.optional_weeks,
      'current_week', current_row.current_week,
      'assigned_week', current_row.assigned_week,
      'unlocked_legends', (
        select coalesce(jsonb_agg(distinct legend), '[]'::jsonb)
        from jsonb_array_elements(
          coalesce(current_row.unlocked_legends, '[]'::jsonb)
          || case when jsonb_typeof(requested->'unlocked_legends') = 'array' then requested->'unlocked_legends' else '[]'::jsonb end
        ) legend
      )
    )
  );
end;
$$;

-- 3. complete_realm_lesson: from 20261117120000_parent_week_skips.sql, plus the server's completed flag and
--    the ledger check. ---------------------------------------------------------------------------------------
create or replace function public.complete_realm_lesson(
  p_student_id uuid,
  p_class_id uuid,
  p_realm_id text,
  p_program_key text,
  p_school_year_level text,
  p_working_level text,
  p_week integer,
  p_lesson integer,
  p_lesson_id text,
  p_completion_key uuid,
  p_attempt jsonb default '{}'::jsonb,
  p_xp integer default 40
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  lesson_xp constant integer := 40; -- set here; p_xp from the app is ignored
  inserted_count integer;
  actual_class_id uuid;
  reward_eligible boolean;
  questions_answered integer := greatest(coalesce(nullif(p_attempt->>'questionsAnswered', '')::integer, 0), 0);
  correct_answers integer := greatest(coalesce(nullif(p_attempt->>'correctAnswers', '')::integer, 0), 0);
  -- Every finish is saved as completed; the app's flag is not trusted.
  saved_attempt jsonb := coalesce(p_attempt, '{}'::jsonb) || jsonb_build_object('completed', true);
begin
  perform public.assert_student_access(p_student_id);
  select s.class_id into actual_class_id from public.students s where s.id = p_student_id;
  if p_class_id is distinct from actual_class_id or p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance') then
    raise exception 'Student context does not match';
  end if;

  insert into public.student_completion_receipts(student_id, realm_id, activity_type, completion_key)
  values (p_student_id, p_realm_id, 'lesson', p_completion_key)
  on conflict do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then return false; end if;

  -- Serialize different browser/session keys for the same logical lesson.
  perform pg_advisory_xact_lock(
    hashtext(p_student_id::text),
    hashtext(concat_ws(':', p_realm_id, p_working_level, p_week::text, p_lesson::text))
  );

  -- Pays once per lesson: not if it was finished before or paid before (the ledger), and never in a
  -- parent-skipped week, which is not a learning day either.
  select not exists (
    select 1
    from public.student_lesson_attempts sla
    where sla.student_id = p_student_id
      and sla.realm_id = p_realm_id
      and sla.working_level = p_working_level
      and sla.week = p_week
      and sla.lesson = p_lesson
      and sla.completed
  ) and not exists (
    select 1
    from public.student_economy_transactions paid
    where paid.student_id = p_student_id
      and paid.source_type = 'lesson_completion'
      and paid.metadata->>'realm_id' = p_realm_id
      and paid.metadata->>'working_level' = p_working_level
      and paid.metadata->>'week' = p_week::text
      and paid.metadata->>'lesson' = p_lesson::text
  ) and not public.is_parent_skipped_week(p_student_id, p_realm_id, p_working_level, p_week)
  into reward_eligible;

  perform public.save_realm_lesson_attempt(
    p_student_id, actual_class_id, p_realm_id, p_program_key, p_school_year_level,
    p_working_level, p_week, p_lesson, p_lesson_id, saved_attempt
  );

  if reward_eligible then
    perform public.apply_completion_xp(
      p_student_id,
      actual_class_id,
      questions_answered,
      least(correct_answers, questions_answered),
      1,
      0,
      lesson_xp,
      'lesson_completion',
      p_completion_key::text,
      jsonb_build_object(
        'realm_id', p_realm_id,
        'program_key', p_program_key,
        'working_level', p_working_level,
        'week', p_week,
        'lesson', p_lesson,
        'lesson_id', p_lesson_id,
        'reward_attempt', 1
      )
    );
  else
    perform public.upsert_student_activity_daily(
      p_student_id,
      actual_class_id,
      (timezone('Australia/Melbourne', now()))::date,
      questions_answered,
      least(correct_answers, questions_answered),
      0,
      0,
      0,
      0
    );
  end if;

  return reward_eligible;
end;
$$;

-- 4. complete_realm_quiz: from 20261117120000_parent_week_skips.sql, plus the quiz id check, the server's pass
--    and the week-level "passed before". ---------------------------------------------------------------------
create or replace function public.complete_realm_quiz(
  p_student_id uuid,
  p_class_id uuid,
  p_realm_id text,
  p_program_key text,
  p_school_year_level text,
  p_working_level text,
  p_week integer,
  p_quiz_id text,
  p_completion_key uuid,
  p_attempt jsonb default '{}'::jsonb,
  p_xp integer default 0
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  quiz_pass_xp constant integer := 60;   -- set here; p_xp from the app is ignored
  quiz_pass_percent constant integer := 80; -- lib/assessment-rules.ts weekly quiz pass mark
  inserted_count integer;
  actual_class_id uuid;
  first_attempt boolean;
  passed_before boolean;
  this_passed boolean;
  skipped_week boolean;
  reward_eligible boolean;
  questions_answered integer := greatest(coalesce(nullif(p_attempt->>'total', '')::integer, 0), 0);
  correct_answers integer := least(
    greatest(coalesce(nullif(p_attempt->>'score', '')::integer, 0), 0),
    greatest(coalesce(nullif(p_attempt->>'total', '')::integer, 0), 0)
  );
  -- The week's quiz id, as lib/student-progress-sync.ts quizIdForRealm builds it (Ground is y0).
  expected_quiz_id text := format(
    'y%s-%s-w%s-quiz',
    coalesce(nullif(regexp_replace(coalesce(p_working_level, ''), '\D', '', 'g'), '')::integer, 0),
    p_realm_id,
    p_week
  );
  saved_attempt jsonb;
begin
  perform public.assert_student_access(p_student_id);
  select s.class_id into actual_class_id from public.students s where s.id = p_student_id;
  if p_class_id is distinct from actual_class_id or p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance') then
    raise exception 'Student context does not match';
  end if;
  if p_quiz_id is distinct from expected_quiz_id then
    raise exception 'Quiz does not match this week' using errcode = '22023';
  end if;

  insert into public.student_completion_receipts(student_id, realm_id, activity_type, completion_key)
  values (p_student_id, p_realm_id, 'quiz', p_completion_key)
  on conflict do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then return false; end if;

  perform pg_advisory_xact_lock(
    hashtext(p_student_id::text),
    hashtext(concat_ws(':', p_realm_id, p_working_level, p_week::text, p_quiz_id))
  );

  -- One quiz a week: earlier attempts and passes count whatever quiz id they were saved under, and a
  -- quiz_completion ledger row for the week means it was paid.
  select
    not exists (
      select 1 from public.student_weekly_quiz_attempts swqa
      where swqa.student_id = p_student_id and swqa.realm_id = p_realm_id
        and swqa.working_level = p_working_level and swqa.week = p_week
    ),
    exists (
      select 1 from public.student_weekly_quiz_attempts swqa
      where swqa.student_id = p_student_id and swqa.realm_id = p_realm_id
        and swqa.working_level = p_working_level and swqa.week = p_week
        and swqa.passed
    ) or exists (
      select 1 from public.student_economy_transactions paid
      where paid.student_id = p_student_id
        and paid.source_type = 'quiz_completion'
        and paid.metadata->>'realm_id' = p_realm_id
        and paid.metadata->>'working_level' = p_working_level
        and paid.metadata->>'week' = p_week::text
    )
  into first_attempt, passed_before;
  skipped_week := public.is_parent_skipped_week(p_student_id, p_realm_id, p_working_level, p_week);

  -- The pass is decided here: score >= ceil(total * 80%) (lib/assessment-rules.ts weeklyQuizMinimumCorrect).
  this_passed := questions_answered > 0
    and correct_answers >= ceil(questions_answered * quiz_pass_percent / 100.0);
  -- Pays once: the first time this week's quiz is passed. A parent-skipped week pays nothing.
  reward_eligible := this_passed and not passed_before and not skipped_week;

  -- The saved attempt carries the server's marks, so reports and the next week agree with the XP.
  saved_attempt := coalesce(p_attempt, '{}'::jsonb) || jsonb_build_object(
    'passed', this_passed,
    'correct_count', correct_answers,
    'total_questions', questions_answered,
    'accuracy_percent', case when questions_answered > 0 then round(100.0 * correct_answers / questions_answered)::integer else 0 end
  );

  perform public.save_realm_weekly_quiz_attempt(
    p_student_id, actual_class_id, p_realm_id, p_program_key, p_school_year_level,
    p_working_level, p_week, p_quiz_id, saved_attempt
  );

  if reward_eligible then
    perform public.apply_completion_xp(
      p_student_id,
      actual_class_id,
      questions_answered,
      correct_answers,
      0,
      case when first_attempt then 1 else 0 end,
      quiz_pass_xp,
      'quiz_completion',
      p_completion_key::text,
      jsonb_build_object(
        'realm_id', p_realm_id,
        'program_key', p_program_key,
        'working_level', p_working_level,
        'week', p_week,
        'quiz_id', p_quiz_id,
        'reward', 'first_pass'
      )
    );
  else
    -- Activity still counts every attempt's questions; a quiz counts as
    -- completed on its first attempt, as before, except in a parent-skipped
    -- week, which is never a learning day.
    perform public.upsert_student_activity_daily(
      p_student_id,
      actual_class_id,
      (timezone('Australia/Melbourne', now()))::date,
      questions_answered,
      correct_answers,
      0,
      case when first_attempt and not skipped_week then 1 else 0 end,
      0,
      0
    );
  end if;

  return reward_eligible;
end;
$$;

-- 5. claim_xp_rewards_secure: from 20261127130000_xp_quests_and_milestones.sql, plus the passed post-test and
--    no bonuses for parent-skipped weeks. ------------------------------------------------------------------
create or replace function public.claim_xp_rewards_secure(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Australia/Melbourne', now()))::date;
  v_quests jsonb;
  v_quest jsonb;
  v_row record;
  v_xp integer;
  v_total integer := 0;
  v_awarded jsonb := '[]'::jsonb;
  posttest_pass_percent constant integer := 85; -- lib/assessment-rules.ts posttestPassPercent
begin
  perform public.assert_student_write(p_student_id);
  perform pg_advisory_xact_lock(hashtext(p_student_id::text), hashtext('xp_rewards'));

  -- Daily quests.
  v_quests := public.xp_daily_quests(p_student_id, v_today);
  for v_quest in select * from jsonb_array_elements(v_quests) loop
    continue when not (v_quest->>'done')::boolean;
    v_xp := (v_quest->>'xp')::integer;
    if public.xp_reward_pay(p_student_id, 'daily_quest', format('quest:%s:%s', v_today, v_quest->>'id'), v_xp, jsonb_build_object('day', v_today, 'quest', v_quest->>'id')) then
      v_total := v_total + v_xp;
      v_awarded := v_awarded || jsonb_build_array(jsonb_build_object('kind', 'quest', 'quest', v_quest->>'id', 'xp', v_xp));
    end if;
  end loop;
  if not exists (select 1 from jsonb_array_elements(v_quests) q where not (q->>'done')::boolean)
    and public.xp_reward_pay(p_student_id, 'daily_quest', format('quest:%s:all', v_today), 50, jsonb_build_object('day', v_today, 'quest', 'all')) then
    v_total := v_total + 50;
    v_awarded := v_awarded || jsonb_build_array(jsonb_build_object('kind', 'quests_all', 'xp', 50));
  end if;

  -- Accuracy on first-time lessons from the last 7 days (none in a parent-skipped week).
  for v_row in select * from public.xp_first_lesson_attempts(p_student_id, now() - interval '7 days', now() + interval '1 minute') loop
    v_xp := public.xp_accuracy_bonus(v_row.correct, v_row.total);
    continue when v_xp = 0;
    continue when public.is_parent_skipped_week(p_student_id, v_row.realm_id, v_row.working_level, v_row.week);
    if public.xp_reward_pay(p_student_id, 'lesson_accuracy', format('accuracy:%s:%s:%s:%s', v_row.realm_id, v_row.working_level, v_row.week, v_row.lesson), v_xp,
      jsonb_build_object('realm', v_row.realm_id, 'level', v_row.working_level, 'week', v_row.week, 'lesson', v_row.lesson, 'correct', v_row.correct, 'total', v_row.total)) then
      v_total := v_total + v_xp;
      v_awarded := v_awarded || jsonb_build_array(jsonb_build_object('kind', 'accuracy', 'xp', v_xp, 'perfect', v_row.correct >= v_row.total));
    end if;
  end loop;

  -- Weeks cleared: all 3 lessons done, the last of them in the last 7 days (not a parent-skipped week).
  for v_row in
    select a.realm_id, a.working_level, a.week
    from public.xp_first_lesson_attempts(p_student_id, '-infinity', now() + interval '1 minute') a
    group by a.realm_id, a.working_level, a.week
    having count(distinct a.lesson) >= 3 and max(a.saved_at) >= now() - interval '7 days'
  loop
    continue when public.is_parent_skipped_week(p_student_id, v_row.realm_id, v_row.working_level, v_row.week);
    if public.xp_reward_pay(p_student_id, 'week_cleared', format('week:%s:%s:%s', v_row.realm_id, v_row.working_level, v_row.week), 100,
      jsonb_build_object('realm', v_row.realm_id, 'level', v_row.working_level, 'week', v_row.week)) then
      v_total := v_total + 100;
      v_awarded := v_awarded || jsonb_build_array(jsonb_build_object('kind', 'week', 'xp', 100, 'realm', v_row.realm_id, 'level', v_row.working_level, 'week', v_row.week));
    end if;
  end loop;

  -- Levels cleared: the end-of-level test PASSED (85%+), saved by the server in the last 7 days.
  for v_row in
    select distinct a.realm_id, a.working_level
    from public.student_realm_assessments a
    where a.student_id = p_student_id
      and a.assessment_type = 'posttest'
      and a.score_percent >= posttest_pass_percent
      and a.created_at >= now() - interval '7 days'
  loop
    if public.xp_reward_pay(p_student_id, 'level_cleared', format('level:%s:%s', v_row.realm_id, v_row.working_level), 1000,
      jsonb_build_object('realm', v_row.realm_id, 'level', v_row.working_level)) then
      v_total := v_total + 1000;
      v_awarded := v_awarded || jsonb_build_array(jsonb_build_object('kind', 'level', 'xp', 1000, 'realm', v_row.realm_id, 'level', v_row.working_level));
    end if;
  end loop;

  if v_total > 0 then
    insert into public.student_economy_wallets(student_id, xp_earned)
    values (p_student_id, v_total)
    on conflict (student_id) do update set
      xp_earned = public.student_economy_wallets.xp_earned + excluded.xp_earned,
      updated_at = now();
  end if;

  return jsonb_build_object('day', v_today, 'quests', v_quests, 'bonusXp', 50, 'awarded', v_awarded);
end;
$$;

-- 6. Battles: from 20261126150000_battles.sql. -------------------------------------------------------------
create or replace function public.create_battle_secure(p_student_id uuid, p_friend_id uuid, p_realm text, p_mode text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  battle public.student_battles;
begin
  perform public.assert_student_write(p_student_id);
  if p_realm is null or p_realm not in ('number', 'measurement', 'pattern', 'statistics', 'space', 'chance')
    or p_mode is null or p_mode not in ('live', 'turns') then
    raise exception 'Pick a realm and a battle type' using errcode = '22023';
  end if;
  if (public.friendship_between(p_student_id, p_friend_id)).status is distinct from 'accepted' then
    raise exception 'You can only battle friends' using errcode = '42501';
  end if;
  if not public.battles_allowed(p_student_id) or not public.battles_allowed(p_friend_id) then
    raise exception 'Battles are switched off' using errcode = '42501';
  end if;
  if (select count(*) from public.student_battles where challenger_id = p_student_id and status in ('invited', 'active')) >= 10 then
    raise exception 'Finish some battles first' using errcode = '22023';
  end if;
  insert into public.student_battles(challenger_id, opponent_id, realm, mode, status, expires_at)
  values (p_student_id, p_friend_id, p_realm, p_mode, case when p_mode = 'turns' then 'active' else 'invited' end,
          now() + case when p_mode = 'live' then interval '2 minutes' else interval '2 days' end)
  returning * into battle;
  return jsonb_build_object('id', battle.id, 'seed', battle.seed, 'status', battle.status);
end;
$$;

/** My battles: invites, ones waiting for me or my friend, and recent results. Old ones run out here. */
create or replace function public.get_battles_secure(p_student_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  perform public.assert_student_write(p_student_id);
  update public.student_battles set status = 'expired'
  where (challenger_id = p_student_id or opponent_id = p_student_id) and status in ('invited', 'active') and expires_at <= now();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', b.id, 'realm', b.realm, 'mode', b.mode, 'status', b.status, 'seed', b.seed,
      'iChallenged', b.challenger_id = p_student_id,
      'friendId', case when b.challenger_id = p_student_id then b.opponent_id else b.challenger_id end,
      'friendName', public.friend_label(case when b.challenger_id = p_student_id then b.opponent_id else b.challenger_id end),
      'myScore', case when b.challenger_id = p_student_id then b.challenger_score else b.opponent_score end,
      -- The friend's score only shows once the battle is over (or live, where both play at once).
      'friendScore', case when b.status = 'finished' then (case when b.challenger_id = p_student_id then b.opponent_score else b.challenger_score end) end,
      'won', case when b.status = 'finished' then (b.winner_id = p_student_id) end,
      'draw', b.status = 'finished' and b.winner_id is null,
      -- The XP this battle paid me (playing + winning): paid once both have finished.
      'xp', coalesce((
        select sum(t.xp_delta)::integer from public.student_economy_transactions t
        where t.student_id = p_student_id and t.source_type = 'battle'
          and t.source_key in ('battle:' || b.id || ':play:' || p_student_id, 'battle:' || b.id || ':win')
      ), 0),
      'expiresAt', b.expires_at, 'createdAt', b.created_at
    ) order by b.created_at desc)
    from (
      select * from public.student_battles
      where (challenger_id = p_student_id or opponent_id = p_student_id)
        and (status in ('invited', 'active') or created_at > now() - interval '7 days')
      order by created_at desc limit 30
    ) b
  ), '[]'::jsonb);
end;
$$;

/** A player finishes their 20 questions. Once both have: +15 each for playing (within limits), +60 to the winner. */
create or replace function public.submit_battle_score_secure(p_student_id uuid, p_battle_id uuid, p_correct integer, p_level integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  play_xp constant integer := 15;   -- lib/battles.ts shows the same
  win_xp constant integer := 60;
  battle public.student_battles;
  paid integer := 0;
  player_paid integer;
  is_challenger boolean;
  player uuid;
begin
  perform public.assert_student_write(p_student_id);
  perform pg_advisory_xact_lock(hashtext(p_battle_id::text), hashtext('battle'));
  select * into battle from public.student_battles where id = p_battle_id for update;
  if battle.id is null or p_student_id not in (battle.challenger_id, battle.opponent_id) then
    raise exception 'Not your battle' using errcode = '42501';
  end if;
  if battle.status <> 'active' then return jsonb_build_object('status', battle.status, 'xp', 0); end if;
  -- Too late: the battle has run out, so this score doesn't count.
  if battle.expires_at <= now() then
    update public.student_battles set status = 'expired' where id = p_battle_id;
    return jsonb_build_object('status', 'expired', 'xp', 0);
  end if;
  is_challenger := battle.challenger_id = p_student_id;
  if (is_challenger and battle.challenger_score is not null) or (not is_challenger and battle.opponent_score is not null) then
    return jsonb_build_object('status', battle.status, 'xp', 0);
  end if;

  update public.student_battles
  set challenger_score = case when is_challenger then least(greatest(coalesce(p_correct, 0), 0), 20) else challenger_score end,
      challenger_level = case when is_challenger then least(greatest(coalesce(p_level, 0), 0), 8) else challenger_level end,
      opponent_score = case when not is_challenger then least(greatest(coalesce(p_correct, 0), 0), 20) else opponent_score end,
      opponent_level = case when not is_challenger then least(greatest(coalesce(p_level, 0), 0), 8) else opponent_level end
  where id = p_battle_id
  returning * into battle;

  -- XP waits until both have played.
  if battle.challenger_score is not null and battle.opponent_score is not null then
    update public.student_battles
    set status = 'finished', finished_at = now(),
        winner_id = case when challenger_score > opponent_score then challenger_id when opponent_score > challenger_score then opponent_id end
    where id = p_battle_id
    returning * into battle;

    -- Each player's battle XP is paid under their own lock, taken in id order, so battles finishing at once
    -- can neither deadlock nor both slip under the daily limit.
    for player in select unnest(array[battle.challenger_id, battle.opponent_id]) order by 1 loop
      perform pg_advisory_xact_lock(hashtext(player::text), hashtext('battle'));
    end loop;
    for player in select unnest(array[battle.challenger_id, battle.opponent_id]) order by 1 loop
      if public.battle_xp_open(player) then
        player_paid := public.pay_battle_xp(player, play_xp, 'battle:' || p_battle_id || ':play:' || player, p_battle_id);
        if player = p_student_id then paid := paid + player_paid; end if;
      end if;
    end loop;

    -- The win pays only if the winner earned XP for playing this battle (so the daily limit holds).
    if battle.winner_id is not null and exists (
      select 1 from public.student_economy_transactions
      where student_id = battle.winner_id and source_type = 'battle' and source_key = 'battle:' || p_battle_id || ':play:' || battle.winner_id
    ) then
      player_paid := public.pay_battle_xp(battle.winner_id, win_xp, 'battle:' || p_battle_id || ':win', p_battle_id);
      if battle.winner_id = p_student_id then paid := paid + player_paid; end if;
    end if;
  end if;

  return jsonb_build_object(
    'status', battle.status, 'xp', paid,
    'myScore', case when is_challenger then battle.challenger_score else battle.opponent_score end,
    'friendScore', case when battle.status = 'finished' then (case when is_challenger then battle.opponent_score else battle.challenger_score end) end,
    'won', case when battle.status = 'finished' then battle.winner_id = p_student_id end,
    'draw', battle.status = 'finished' and battle.winner_id is null
  );
end;
$$;

-- 7. complete_realm_quest_secure: from 20261208120000_realm_quests.sql, plus one realm quest a day per realm.
create or replace function public.complete_realm_quest_secure(p_student_id uuid, p_realm text, p_quest text, p_day date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Australia/Melbourne', now()))::date;
  v_inserted integer;
  v_quest_xp integer := 0;
  v_master boolean := false;
  v_badged integer;
begin
  perform public.assert_student_write(p_student_id);
  if p_day is distinct from v_today then
    raise exception 'That realm quest was for another day' using errcode = '22023';
  end if;
  if p_quest is null or not (p_quest = any(public.realm_quest_list(p_realm))) then
    raise exception 'Unknown realm quest' using errcode = '22023';
  end if;
  if public.realm_quest_lesson(p_student_id, p_realm, v_today) is null then
    raise exception 'Realm quests open after a lesson in this realm today' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_student_id::text), hashtext('realm_quests'));

  -- One realm quest a day in each realm (Sean, 2 Jan 2027): the realm's other quests wait for tomorrow.
  if exists (
    select 1 from public.student_realm_quest_completions c
    where c.student_id = p_student_id and c.realm_id = p_realm and c.quest_day = v_today and c.quest_id <> p_quest
  ) then
    raise exception 'One realm quest a day in each realm. More tomorrow!' using errcode = '22023';
  end if;

  insert into public.student_realm_quest_completions(student_id, realm_id, quest_id, quest_day)
  values (p_student_id, p_realm, p_quest, v_today)
  on conflict (student_id, realm_id, quest_id, quest_day) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 and public.xp_reward_pay(p_student_id, 'realm_quest', format('realm_quest:%s:%s:%s', v_today, p_realm, p_quest), 25,
    jsonb_build_object('day', v_today, 'realm', p_realm, 'quest', p_quest)) then
    v_quest_xp := 25;
  end if;

  select count(distinct c.realm_id) into v_badged from public.student_realm_quest_completions c
  where c.student_id = p_student_id and c.realm_id in ('number', 'measurement', 'pattern', 'statistics', 'chance', 'space');
  if v_badged >= 6 and public.xp_reward_pay(p_student_id, 'realm_master', 'realm_master', 500, jsonb_build_object('day', v_today)) then
    v_master := true;
  end if;

  if v_quest_xp > 0 or v_master then
    insert into public.student_economy_wallets(student_id, xp_earned)
    values (p_student_id, v_quest_xp + case when v_master then 500 else 0 end)
    on conflict (student_id) do update set
      xp_earned = public.student_economy_wallets.xp_earned + excluded.xp_earned,
      updated_at = now();
  end if;

  return jsonb_build_object(
    'state', public.realm_quest_state(p_student_id, v_today),
    'awarded', jsonb_build_object('realm', p_realm, 'quest', p_quest, 'xp', v_quest_xp, 'realmMaster', v_master, 'masterXp', case when v_master then 500 else 0 end)
  );
end;
$$;

commit;
