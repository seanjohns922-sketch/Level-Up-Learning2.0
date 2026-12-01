-- A new student's pre-tests continue past Level 6 (Sean, 2 December 2026).
-- 85% on a pre-test leads to the next level's pre-test. The app stopped at Level 6, so a
-- pass there left the student with nowhere to go. The app now asks for Level 7 itself;
-- this moves on the students already waiting, ready for the Level 7 pre-test.
-- Post-test passes are different: they start the next level (20261202090000).
-- Security: no function, grant or policy changes.
-- Data: only adds or reopens Level 7 for those students. Their Level 6 result and RELIQS,
-- and any earlier work at Level 7, are kept. Running this again is safe.
-- Rollback: none needed. A teacher can still change any level.
begin;

with waiting as (
  update public.student_realm_progress progress
  set is_current = false, updated_at = now()
  where progress.is_current
    and progress.working_level = 'Year 6'
    and progress.status = 'PASSED'
    and progress.pretest_score >= 85
    and coalesce(progress.posttest_score, 0) < 85
  returning progress.*
)
insert into public.student_realm_progress as level7 (
  student_id, class_id, realm_id, program_key, school_year_level, working_level,
  is_current, status, current_week, assigned_week, placement_complete,
  required_weeks, optional_weeks, unlocked_legends
)
select
  waiting.student_id, waiting.class_id, waiting.realm_id,
  public.realm_program_key('Year 7', waiting.realm_id), waiting.school_year_level, 'Year 7',
  true, 'ASSIGNED_PROGRAM', 1, 1, false,
  '[]'::jsonb, '[]'::jsonb, coalesce(waiting.unlocked_legends, '[]'::jsonb)
from waiting
on conflict (student_id, realm_id, working_level) do update set
  is_current = true,
  updated_at = now();

commit;
