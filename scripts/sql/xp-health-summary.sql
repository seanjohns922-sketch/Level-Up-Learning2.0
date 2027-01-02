-- RELIQ XP health summary (read-only, one result table).
-- Paste the whole thing into the Supabase SQL Editor and press Run.
-- For detail behind any number, and the list of every XP source and its amount, see
-- scripts/sql/xp-health-check.sql. Times are the server's created_at; parent-skipped
-- weeks (which earn no XP) are left out of the lesson and quiz checks.
with skipped as (
  select student_id, realm_id, working_level, week
  from public.student_progress_overrides where reason = 'parent_skip'
), first_lesson as (
  select a.student_id, a.realm_id, a.working_level, a.week, a.lesson, min(a.created_at) as first_at
  from public.student_lesson_attempts a
  where a.completed
    and not exists (select 1 from skipped k where k.student_id = a.student_id and k.realm_id = a.realm_id
                    and k.working_level = a.working_level and k.week = a.week)
  group by 1, 2, 3, 4, 5
), first_pass as (
  select q.student_id, q.realm_id, q.working_level, q.week, q.quiz_id, min(q.created_at) as first_at
  from public.student_weekly_quiz_attempts q
  where q.passed
    and not exists (select 1 from skipped k where k.student_id = q.student_id and k.realm_id = q.realm_id
                    and k.working_level = q.working_level and k.week = q.week)
  group by 1, 2, 3, 4, 5
), ledger as (
  select student_id,
         sum(xp_delta) filter (where transaction_type = 'earn') as earned,
         -sum(xp_delta) filter (where transaction_type = 'purchase') as spent
  from public.student_economy_transactions group by 1
)
select 1 as n, 'Lesson XP awards, last 7 days' as check_name, count(*)::text as result
  from public.student_economy_transactions where source_type = 'lesson_completion' and created_at > now() - interval '7 days'
union all
select 2, 'Quiz XP awards, last 7 days', count(*)::text
  from public.student_economy_transactions where source_type = 'quiz_completion' and created_at > now() - interval '7 days'
union all
select 3, 'Brain-break XP awards, last 7 days', count(*)::text
  from public.student_economy_transactions where source_type = 'brain_break' and created_at > now() - interval '7 days'
union all
select 4, 'Students who earned XP, last 7 days', count(distinct student_id)::text
  from public.student_economy_transactions
  where transaction_type = 'earn' and xp_delta > 0
    and source_type not in ('opening_balance', 'legacy_global_xp_backfill')
    and created_at > now() - interval '7 days'
union all
select 5, 'Lessons finished (first time, last 7 days)', count(*)::text
  from first_lesson where first_at > now() - interval '7 days'
union all
select 6, 'PROBLEM if > 0: lessons finished in last 7 days with no lesson XP', count(*)::text
  from first_lesson fl
  where fl.first_at > now() - interval '7 days'
    and not exists (
      select 1 from public.student_economy_transactions t
      where t.student_id = fl.student_id and t.source_type = 'lesson_completion'
        and t.metadata->>'realm_id' = fl.realm_id and t.metadata->>'working_level' = fl.working_level
        and (t.metadata->>'week')::int = fl.week and (t.metadata->>'lesson')::int = fl.lesson)
union all
select 7, 'PROBLEM if > 0: quizzes first passed in last 7 days with no quiz XP', count(*)::text
  from first_pass fp
  where fp.first_at > now() - interval '7 days'
    and not exists (
      select 1 from public.student_economy_transactions t
      where t.student_id = fp.student_id and t.source_type = 'quiz_completion'
        and t.metadata->>'quiz_id' = fp.quiz_id)
union all
select 8, 'PROBLEM if > 0: wallets that don''t match the XP ledger', count(*)::text
  from public.student_economy_wallets w left join ledger l on l.student_id = w.student_id
  where w.xp_earned <> coalesce(l.earned, 0) or w.xp_spent <> coalesce(l.spent, 0)
union all
select 9, 'PROBLEM if > 0: single awards above their source''s maximum', count(*)::text
  from public.student_economy_transactions
  where transaction_type = 'earn'
    and xp_delta > case source_type
      when 'lesson_completion' then 40 when 'quiz_completion' then 60 when 'brain_break' then 10 when 'rex' then 50
      when 'learning_streak' then 2000 when 'daily_quest' then 50 when 'lesson_accuracy' then 20
      when 'week_cleared' then 100 when 'level_cleared' then 1000 when 'battle' then 60
      when 'realm_quest' then 25 when 'realm_master' then 500
      else 2147483647 end
union all
select 10, 'Students with any XP', count(*)::text from public.student_economy_wallets where xp_earned > 0
union all
select 11, 'Total XP earned (all time)', coalesce(sum(xp_earned), 0)::text from public.student_economy_wallets
union all
select 12, 'Total XP spent (all time)', coalesce(sum(xp_spent), 0)::text from public.student_economy_wallets
union all
select 13, 'Most XP held by one student', coalesce(max(xp_earned), 0)::text from public.student_economy_wallets
order by 1;
