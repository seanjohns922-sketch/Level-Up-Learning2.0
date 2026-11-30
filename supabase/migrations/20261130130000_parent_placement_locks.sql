-- Parent Login & placement:
--   1. Each placement says whether its starting level is locked, so the page can explain it.
--   2. Parents can reopen the check in all six realms. Statistica, Pattern Peaks and
--      Chance Hollow were added after this function and were refused as "Invalid realm".
-- No data changes.

begin;

alter table public.student_pretest_reopen_events
  drop constraint if exists student_pretest_reopen_events_realm_id_check;
alter table public.student_pretest_reopen_events
  add constraint student_pretest_reopen_events_realm_id_check
  check (realm_id in ('number','measurement','space','statistics','pattern','chance'));

-- The same rule parent_change_home_starting_level enforces.
create or replace function public.home_realm_learning_started(p_student_id uuid, p_realm_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.student_lesson_attempts attempt
    where attempt.student_id = p_student_id and attempt.realm_id = p_realm_id
    union all
    select 1 from public.student_weekly_quiz_attempts attempt
    where attempt.student_id = p_student_id and attempt.realm_id = p_realm_id
    union all
    select 1 from public.student_realm_assessments assessment
    where assessment.student_id = p_student_id and assessment.realm_id = p_realm_id
      and assessment.assessment_type = 'posttest'
  );
$$;

revoke all on function public.home_realm_learning_started(uuid, text) from public, anon, authenticated;

create or replace function public.get_parent_home_student_management(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  perform public.assert_parent_role();
  if not exists (
    select 1 from public.parent_student_links link
    where link.parent_user_id = auth.uid()
      and link.student_id = p_student_id
      and link.status = 'active'
  ) then
    raise exception 'Child access denied' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'studentId', student.id,
    'displayName', student.display_name,
    'username', student.username,
    'explorerCode', explorer.code,
    'schoolYearLevel', student.school_year_level,
    'workingLevel', student.working_level,
    'parentManaged', public.parent_can_manage_home_student(student.id),
    'schoolName', school.name,
    'placements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'realmId', placement.realm_id,
        'workingLevel', placement.assigned_start_level,
        'entryMode', placement.assigned_entry_mode,
        'levelLocked', public.home_realm_learning_started(placement.student_id, placement.realm_id)
      ) order by placement.realm_id)
      from public.student_realm_placement placement
      where placement.student_id = student.id
    ), '[]'::jsonb)
  ) into v_result
  from public.students student
  left join public.schools school on school.id = student.school_id
  left join public.student_explorer_codes explorer
    on explorer.student_id = student.id and explorer.status = 'active'
  where student.id = p_student_id
    and student.archived_at is null
    and coalesce(student.identity_status, 'active') = 'active';

  return v_result;
end;
$$;

create or replace function public.parent_reset_home_pretest(
  p_student_id uuid,
  p_realm_id text
)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  perform public.assert_parent_role();
  if not public.parent_can_manage_home_student(p_student_id) then
    raise exception 'Home student management has transferred to the school' using errcode = '42501';
  end if;
  if p_realm_id not in ('number','measurement','space','statistics','pattern','chance') then
    raise exception 'Invalid realm';
  end if;
  if public.home_realm_learning_started(p_student_id, p_realm_id) then
    raise exception 'Pre-test cannot be reset after canonical learning has begun';
  end if;

  update public.student_realm_progress
  set pretest_score = null,
      pretest_completed_at = null,
      required_weeks = '[]'::jsonb,
      optional_weeks = '[]'::jsonb,
      placement_complete = false,
      current_week = null,
      assigned_week = null,
      status = 'ASSIGNED_PROGRAM',
      updated_at = now()
  where student_id = p_student_id
    and realm_id = p_realm_id
    and is_current;

  update public.student_realm_placement
  set assigned_entry_mode = 'pretest', updated_at = now()
  where student_id = p_student_id and realm_id = p_realm_id;

  insert into public.student_pretest_reopen_events (
    student_id, realm_id, reopened_by
  ) values (p_student_id, p_realm_id, auth.uid());

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_pretest_reopened', p_student_id,
    jsonb_build_object(
      'realmId', p_realm_id,
      'assessmentHistoryPreserved', true
    )
  );
end;
$$;

commit;
