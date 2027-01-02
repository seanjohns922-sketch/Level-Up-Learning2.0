-- RELIQ XP health check (read-only).
-- Paste into the Supabase SQL Editor and run. Nothing here changes data:
-- every statement is a SELECT. Each section returns one result table; run them
-- one at a time if the editor only shows the last result.
--
-- Every XP source (ledger student_economy_transactions, transaction_type 'earn'; the server sets every amount):
--   lesson_completion  40     the first time each lesson is finished (none in a parent-skipped week)
--   quiz_completion    60     the first time each week's quiz is passed (80%+; none in a parent-skipped week)
--   brain_break        <= 10  per brain break
--   rex                50     taming Rex
--   learning_streak    100 / 500 / 750 / 1000 / 2000 on streak days 3 / 5 / 10 / 20 / 30, then 500 every 5th day
--   daily_quest        30 / 30 / 20 for the three quests, 50 for all three
--   lesson_accuracy    10 or 20 on a first-time lesson (80%+ / all right)
--   week_cleared       100    all 3 lessons of a week
--   level_cleared      1000   a PASSED post-test (85%+)
--   battle             15 for playing, 60 for winning; paid once both players have finished
--   realm_quest        25     one realm quest a day in each realm
--   realm_master       500    once ever, a badge in all six realms
--   opening_balance / legacy_global_xp_backfill: one-off starting balances
-- and spent in the Marketplace (transaction_type 'purchase').
-- Times are the server's created_at (a device sets completed_at).

-- 1. Is XP firing? XP earned per day and source, last 21 days (Melbourne time).
select (timezone('Australia/Melbourne', created_at))::date as day,
       source_type,
       count(*) as awards,
       count(distinct student_id) as students,
       sum(xp_delta) as xp
from public.student_economy_transactions
where transaction_type = 'earn'
  and created_at > now() - interval '21 days'
group by 1, 2
order by 1 desc, 2;

-- 2. Lessons finished vs lesson XP paid, per day, last 21 days.
--    first_completions should equal lesson_xp_awards. A gap means lessons
--    were finished without XP being banked. Parent-skipped weeks (no XP) are left out.
with first_completion as (
  select a.student_id, a.realm_id, a.working_level, a.week, a.lesson, min(a.created_at) as first_at
  from public.student_lesson_attempts a
  where a.completed
    and not exists (select 1 from public.student_progress_overrides skip
                    where skip.student_id = a.student_id and skip.realm_id = a.realm_id and skip.working_level = a.working_level
                      and skip.week = a.week and skip.reason = 'parent_skip')
  group by 1, 2, 3, 4, 5
), lesson_xp as (
  select (timezone('Australia/Melbourne', created_at))::date as day, count(*) as awards
  from public.student_economy_transactions
  where source_type = 'lesson_completion' and created_at > now() - interval '21 days'
  group by 1
)
select (timezone('Australia/Melbourne', fc.first_at))::date as day,
       count(*) as first_completions,
       coalesce(max(lx.awards), 0) as lesson_xp_awards
from first_completion fc
left join lesson_xp lx on lx.day = (timezone('Australia/Melbourne', fc.first_at))::date
where fc.first_at > now() - interval '21 days'
group by 1
order by 1 desc;

-- 3. Students who finished a lesson in the last 21 days but have no lesson XP
--    for it (should be empty; parent-skipped weeks are left out).
with first_completion as (
  select a.student_id, a.realm_id, a.working_level, a.week, a.lesson, min(a.created_at) as first_at
  from public.student_lesson_attempts a
  where a.completed
    and not exists (select 1 from public.student_progress_overrides skip
                    where skip.student_id = a.student_id and skip.realm_id = a.realm_id and skip.working_level = a.working_level
                      and skip.week = a.week and skip.reason = 'parent_skip')
  group by 1, 2, 3, 4, 5
)
select fc.student_id, s.display_name, fc.realm_id, fc.working_level, fc.week, fc.lesson, fc.first_at
from first_completion fc
join public.students s on s.id = fc.student_id
where fc.first_at > now() - interval '21 days'
  and not exists (
    select 1 from public.student_economy_transactions t
    where t.student_id = fc.student_id
      and t.source_type = 'lesson_completion'
      and t.metadata->>'realm_id' = fc.realm_id
      and t.metadata->>'working_level' = fc.working_level
      and (t.metadata->>'week')::int = fc.week
      and (t.metadata->>'lesson')::int = fc.lesson
  )
order by fc.first_at desc
limit 200;

-- 4. Same for weekly quizzes: the first PASSING attempt at each week's quiz in the
--    last 21 days with no quiz XP for that quiz (should be empty; parent-skipped
--    weeks, which earn nothing, are left out).
with first_pass as (
  select q.student_id, q.realm_id, q.working_level, q.week, q.quiz_id, min(q.created_at) as first_at
  from public.student_weekly_quiz_attempts q
  where q.passed
    and not exists (select 1 from public.student_progress_overrides skip
                    where skip.student_id = q.student_id and skip.realm_id = q.realm_id and skip.working_level = q.working_level
                      and skip.week = q.week and skip.reason = 'parent_skip')
  group by 1, 2, 3, 4, 5
)
select fp.student_id, s.display_name, fp.realm_id, fp.working_level, fp.week, fp.quiz_id, fp.first_at
from first_pass fp
join public.students s on s.id = fp.student_id
where fp.first_at > now() - interval '21 days'
  and not exists (
    select 1 from public.student_economy_transactions t
    where t.student_id = fp.student_id
      and t.source_type = 'quiz_completion'
      and t.metadata->>'quiz_id' = fp.quiz_id
  )
order by fp.first_at desc
limit 200;

-- 5. Wallets that don't add up: XP earned/spent on the wallet vs the sum of
--    the transaction ledger (should be empty).
select w.student_id, s.display_name,
       w.xp_earned, coalesce(e.earned, 0) as ledger_earned,
       w.xp_spent, coalesce(p.spent, 0) as ledger_spent
from public.student_economy_wallets w
join public.students s on s.id = w.student_id
left join (select student_id, sum(xp_delta) as earned from public.student_economy_transactions where transaction_type = 'earn' group by 1) e on e.student_id = w.student_id
left join (select student_id, -sum(xp_delta) as spent from public.student_economy_transactions where transaction_type = 'purchase' group by 1) p on p.student_id = w.student_id
where w.xp_earned <> coalesce(e.earned, 0) or w.xp_spent <> coalesce(p.spent, 0)
order by abs(w.xp_earned - coalesce(e.earned, 0)) desc
limit 200;

-- 6. Unusual XP: single awards above that source's maximum, or more than 30
--    brain-break awards for one student in a day (should be empty).
select t.student_id, s.display_name, t.source_type, t.xp_delta, t.source_key, t.created_at
from public.student_economy_transactions t
join public.students s on s.id = t.student_id
where t.transaction_type = 'earn'
  and t.xp_delta > case t.source_type
    when 'lesson_completion' then 40
    when 'quiz_completion' then 60
    when 'brain_break' then 10
    when 'rex' then 50
    when 'learning_streak' then 2000
    when 'daily_quest' then 50
    when 'lesson_accuracy' then 20
    when 'week_cleared' then 100
    when 'level_cleared' then 1000
    when 'battle' then 60
    when 'realm_quest' then 25
    when 'realm_master' then 500
    else 2147483647 end
union all
select bb.student_id, s.display_name, 'brain_break (daily count)', bb.awards::int, bb.day::text, null
from (
  select student_id, (timezone('Australia/Melbourne', created_at))::date as day, count(*) as awards
  from public.student_economy_transactions
  where source_type = 'brain_break'
  group by 1, 2
  having count(*) > 30
) bb
join public.students s on s.id = bb.student_id
order by 6 desc nulls last
limit 200;

-- 6b. Daily limits broken (should be empty): more than one realm quest in a realm on a
--     day, or more than 10 battle plays paid in a day. The one-a-day rule starts with
--     20270102100000_xp_integrity.sql: set the date below to the day it was pasted.
select t.student_id, s.display_name, t.source_type, (timezone('Australia/Melbourne', t.created_at))::date as day,
       t.metadata->>'realm' as realm, count(*) as awards
from public.student_economy_transactions t
join public.students s on s.id = t.student_id
where (t.source_type = 'realm_quest' and t.created_at >= '2027-01-02')
   or (t.source_type = 'battle' and t.source_key like 'battle:%:play:%')
group by 1, 2, 3, 4, 5
having (t.source_type = 'realm_quest' and count(*) > 1) or (t.source_type = 'battle' and count(*) > 10)
order by 4 desc
limit 200;

-- 7. Snapshot: students with any XP, total XP earned and spent, top earners.
select count(*) filter (where xp_earned > 0) as students_with_xp,
       count(*) as wallets,
       sum(xp_earned) as total_earned,
       sum(xp_spent) as total_spent,
       round(avg(xp_earned) filter (where xp_earned > 0)) as avg_earned_per_active_student,
       max(xp_earned) as top_earned
from public.student_economy_wallets;
