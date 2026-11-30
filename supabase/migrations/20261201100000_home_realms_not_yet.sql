-- "Not yet" for Home learners (parent starting levels):
--   1. A parent can leave any later-starting realm on "not-yet", including one that
--      creating the child had already placed at their school year.
--   2. When the child reaches that realm's first level, opening it places them there
--      and their check follows. Before this, the check refused because nothing had placed them.
--   3. Parent placement data includes the child's current level, not just their starting level.
-- School students are unaffected, and no data changes when this runs.

begin;

-- Active Home access, and no school access, membership or class.
create or replace function public.is_home_only_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
      select 1
      from public.student_access_entitlements entitlement
      where entitlement.student_id = p_student_id
        and entitlement.access_source = 'home'
        and entitlement.status = 'active'
        and entitlement.starts_at <= now()
        and (entitlement.ends_at is null or entitlement.ends_at >= now())
    )
    and not exists (
      select 1
      from public.student_access_entitlements entitlement
      where entitlement.student_id = p_student_id
        and entitlement.access_source = 'school'
        and entitlement.status = 'active'
        and entitlement.starts_at <= now()
        and (entitlement.ends_at is null or entitlement.ends_at >= now())
    )
    and not exists (
      select 1
      from public.student_school_memberships membership
      where membership.student_id = p_student_id
        and membership.status = 'active'
        and membership.ended_at is null
    )
    and not exists (
      select 1
      from public.class_enrollments enrolment
      where enrolment.student_id = p_student_id
        and enrolment.status = 'active'
        and enrolment.ended_at is null
    );
$$;

-- The same rule as 20260813070000_home_family_onboarding.sql, now sharing the check above.
create or replace function public.parent_can_manage_home_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.parent_student_links link
      where link.parent_user_id = auth.uid()
        and link.student_id = p_student_id
        and link.status = 'active'
    )
    and public.is_home_only_student(p_student_id);
$$;

-- Whether the child has reached this realm's first level in a realm that starts lower.
-- Realms that start together never open each other. Matches homeRealmIsReady in lib/realm-unlock.ts.
create or replace function public.home_realm_is_ready(p_student_id uuid, p_realm_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.student_realm_progress progress
    where progress.student_id = p_student_id
      and progress.is_current
      and public.curriculum_level_index(public.realm_first_level(progress.realm_id))
        < public.curriculum_level_index(public.realm_first_level(p_realm_id))
      and public.curriculum_level_index(progress.working_level)
        >= public.curriculum_level_index(public.realm_first_level(p_realm_id))
  );
$$;

-- Takes a realm the child hasn't started off their placements, so it waits.
-- Earlier check results stay in student_realm_assessments.
create or replace function public.parent_set_home_realm_not_yet(p_student_id uuid, p_realm_id text)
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
  if coalesce(public.curriculum_level_index(public.realm_first_level(p_realm_id)), 0) = 0 then
    raise exception 'This realm starts at Ground, so it needs a level';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_student_id::text || ':' || p_realm_id, 0));
  if public.home_realm_learning_started(p_student_id, p_realm_id) then
    raise exception 'Starting level cannot change after canonical learning has begun';
  end if;
  if public.home_realm_is_ready(p_student_id, p_realm_id) then
    raise exception 'Your child is ready for this realm, so choose a level';
  end if;
  if exists (
    select 1 from public.student_realm_progress progress
    where progress.student_id = p_student_id and progress.realm_id = p_realm_id
      and coalesce(progress.unlocked_legends, '[]'::jsonb) <> '[]'::jsonb
  ) then
    raise exception 'This realm already has rewards, so it needs a level';
  end if;

  delete from public.student_realm_progress
  where student_id = p_student_id and realm_id = p_realm_id;
  delete from public.student_realm_placement
  where student_id = p_student_id and realm_id = p_realm_id;

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_realm_set_to_not_yet', p_student_id,
    jsonb_build_object('realmId', p_realm_id)
  );
end;
$$;

-- From 20260918120000_home_all_realms_and_cross_realm_unlock.sql. A level may now be "not-yet".
-- Levels are saved first, so waiting realms are checked against the new levels.
create or replace function public.parent_set_home_realm_levels(
  p_student_id uuid,
  p_levels jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_realm_id text;
  v_level text;
  v_applied integer := 0;
begin
  perform public.assert_parent_role();
  if not public.parent_can_manage_home_student(p_student_id) then
    raise exception 'Home student management has transferred to the school' using errcode = '42501';
  end if;
  if p_levels is null or jsonb_typeof(p_levels) <> 'object' then
    raise exception 'Starting levels must be a realm to level object';
  end if;

  for v_realm_id, v_level in
    select key, value #>> '{}' from jsonb_each(p_levels)
    order by (value #>> '{}') is not distinct from 'not-yet', key
  loop
    if v_level = 'not-yet' then
      perform public.parent_set_home_realm_not_yet(p_student_id, v_realm_id);
    else
      perform public.parent_change_home_starting_level(p_student_id, v_realm_id, v_level);
    end if;
    v_applied := v_applied + 1;
  end loop;

  if v_applied = 0 then
    raise exception 'At least one realm starting level is required';
  end if;

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_starting_levels_confirmed', p_student_id, p_levels
  );
end;
$$;

-- Places a Home learner at the first level of a realm they're now ready for.
-- Returns true when the realm has a placement, and false when it must stay closed.
create or replace function public.open_home_realm_secure(p_student_id uuid, p_realm_id text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_level text := public.realm_first_level(p_realm_id);
  v_school_year_level text;
begin
  perform public.assert_student_access(p_student_id);
  if v_level is null then
    raise exception 'Invalid realm';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_student_id::text || ':' || p_realm_id, 0));
  if exists (
    select 1 from public.student_realm_progress progress
    where progress.student_id = p_student_id and progress.realm_id = p_realm_id and progress.is_current
  ) then
    return true;
  end if;
  if not public.is_home_only_student(p_student_id)
    or not public.home_realm_is_ready(p_student_id, p_realm_id) then
    return false;
  end if;

  select school_year_level into v_school_year_level from public.students where id = p_student_id;

  insert into public.student_realm_placement (
    student_id, realm_id, assigned_start_level, assigned_entry_mode,
    placement_source, placement_assigned_at, updated_at
  ) values (
    p_student_id, p_realm_id, v_level, 'pretest', 'home_unlock', now(), now()
  ) on conflict (student_id, realm_id) do nothing;

  insert into public.student_realm_progress (
    student_id, class_id, realm_id, program_key, school_year_level,
    working_level, is_current, status, placement_complete
  ) values (
    p_student_id, null, p_realm_id, public.realm_program_key(v_level, p_realm_id),
    v_school_year_level, v_level, true, 'ASSIGNED_PROGRAM', false
  ) on conflict (student_id, realm_id, working_level) do update set
    is_current = true, updated_at = now();

  return true;
end;
$$;

-- From 20261130130000_parent_placement_locks.sql, plus currentLevel.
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
        'currentLevel', progress.working_level,
        'entryMode', placement.assigned_entry_mode,
        'levelLocked', public.home_realm_learning_started(placement.student_id, placement.realm_id)
      ) order by placement.realm_id)
      from public.student_realm_placement placement
      left join lateral (
        select current_progress.working_level
        from public.student_realm_progress current_progress
        where current_progress.student_id = placement.student_id
          and current_progress.realm_id = placement.realm_id
          and current_progress.is_current
        order by current_progress.updated_at desc
        limit 1
      ) progress on true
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

revoke all on function public.is_home_only_student(uuid) from public, anon, authenticated;
revoke all on function public.home_realm_is_ready(uuid, text) from public, anon, authenticated;
revoke all on function public.parent_set_home_realm_not_yet(uuid, text) from public, anon, authenticated;
revoke all on function public.open_home_realm_secure(uuid, text) from public, anon, authenticated;
grant execute on function public.open_home_realm_secure(uuid, text) to anon, authenticated;

commit;
