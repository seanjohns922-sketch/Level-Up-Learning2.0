-- The parent overview counts every piece of work in its window (Sean, 2 December 2026).
-- get_parent_child_activity returned only the 15 latest lessons, quizzes and tests. The parent
-- overview builds "This week" and "Going well" from that list, so a busy week was undercounted
-- and a realm not worked on recently could show no score. It now returns up to 1,000 items from
-- the last 28 days. The activity list on screen still shows the latest 4, or 12.
-- Security: unchanged. Parent-only, read-only, same access check, grants kept.
-- Data: nothing is changed. Rollback: re-run the function from 20260918090000.
begin;

-- From 20260918090000_parent_dashboard_activity_and_report.sql, with a higher limit.
create or replace function public.get_parent_child_activity(
  p_student_id uuid,
  p_days integer default 28
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 28), 1), 120);
  v_result jsonb;
begin
  perform public.assert_parent_role();

  if not exists (
    select 1
    from public.parent_student_links link
    where link.parent_user_id = auth.uid()
      and link.student_id = p_student_id
      and link.status = 'active'
  ) then
    raise exception 'Child access denied' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', to_char(activity.activity_date, 'YYYY-MM-DD'),
        'minutes', activity.minutes_active,
        'secondsActive', activity.seconds_active,
        'questions', activity.questions_answered,
        'correct', activity.correct_answers,
        'lessons', activity.lessons_completed,
        'quizzes', activity.quizzes_completed,
        'xp', activity.xp_earned
      ) order by activity.activity_date)
      from public.student_activity_daily activity
      where activity.student_id = p_student_id
        and activity.activity_date > (current_date - v_days)
    ), '[]'::jsonb),
    'feed', coalesce((
      select jsonb_agg(recent.item order by recent.sort_at desc)
      from (
        select item, sort_at
        from (
          select
            jsonb_build_object(
              'kind', 'lesson',
              'realmId', lesson.realm_id,
              'workingLevel', lesson.working_level,
              'label', coalesce(nullif(lesson.topic_focus, ''), 'Lesson ' || lesson.lesson),
              'week', lesson.week,
              'lesson', lesson.lesson,
              'correct', lesson.correct_count,
              'attempted', lesson.total_questions,
              'accuracy', lesson.accuracy_percent,
              'completedAt', lesson.completed_at
            ) item,
            lesson.completed_at sort_at
          from public.student_lesson_attempts lesson
          where lesson.student_id = p_student_id
            and lesson.completed
            and lesson.completed_at > (now() - make_interval(days => v_days))

          union all

          select
            jsonb_build_object(
              'kind', 'quiz',
              'realmId', quiz.realm_id,
              'workingLevel', quiz.working_level,
              'label', 'Week ' || quiz.week || ' Quiz',
              'week', quiz.week,
              'lesson', null,
              'correct', quiz.correct_count,
              'attempted', quiz.total_questions,
              'accuracy', quiz.accuracy_percent,
              'completedAt', quiz.completed_at
            ) item,
            quiz.completed_at sort_at
          from public.student_weekly_quiz_attempts quiz
          where quiz.student_id = p_student_id
            and quiz.completed_at > (now() - make_interval(days => v_days))

          union all

          select
            jsonb_build_object(
              'kind', 'assessment',
              'realmId', assessment.realm_id,
              'workingLevel', assessment.working_level,
              'label', case
                when assessment.assessment_type = 'posttest' then 'Post-Test'
                when assessment.assessment_type = 'pretest' then 'Pre-Test'
                else initcap(replace(assessment.assessment_type, '_', ' '))
              end,
              'week', null,
              'lesson', null,
              'correct', assessment.correct_count,
              'attempted', assessment.total_questions,
              'accuracy', assessment.score_percent,
              'completedAt', assessment.completed_at
            ) item,
            assessment.completed_at sort_at
          from public.student_realm_assessments assessment
          where assessment.student_id = p_student_id
            and assessment.completed_at > (now() - make_interval(days => v_days))
        ) all_activity
        order by sort_at desc
        -- Covers the whole window, so "This week" and "Going well" count every piece of work.
        limit 1000
      ) recent
    ), '[]'::jsonb)
  ) into v_result;

  return coalesce(v_result, jsonb_build_object('days', '[]'::jsonb, 'feed', '[]'::jsonb));
end;
$$;

-- Printable progress report. Mirrors the shape the school Learning Journey
-- uses (get_student_learning_journey) so the parent document can show the same
-- Ground -> Level 6 ladder per realm, with pre/post evidence for growth.

revoke all on function public.get_parent_child_activity(uuid, integer) from public, anon;
grant execute on function public.get_parent_child_activity(uuid, integer) to authenticated;

commit;
