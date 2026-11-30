-- Home learners can't start until a parent confirms their starting levels.
--   1. Creating a child no longer places them at their school year.
--   2. Home sign-in is refused, after a correct password, until the levels are confirmed.
--   3. The first confirmation must cover every realm, in one step.
--   4. Parent Home and the child's placement data say when levels are still needed.
--   5. Existing children with no chosen levels and no work are asked for them too. They
--      keep their data, and are signed out until their parent confirms.
-- School students and Home learners who have started are unaffected.
-- Run after 20261201100000_home_realms_not_yet.sql.

begin;

alter table public.students
  add column if not exists home_levels_pending boolean not null default false;

-- A child at a school, or one who has already started learning, is never held back.
create or replace function public.home_levels_needed(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
      select 1 from public.students student
      where student.id = p_student_id and student.home_levels_pending
    )
    and public.is_home_only_student(p_student_id)
    and not exists (
      select 1 from public.student_lesson_attempts attempt where attempt.student_id = p_student_id
      union all
      select 1 from public.student_weekly_quiz_attempts attempt where attempt.student_id = p_student_id
    );
$$;

revoke all on function public.home_levels_needed(uuid) from public, anon, authenticated;

-- From 20260918120000_home_all_realms_and_cross_realm_unlock.sql, without any placements.
create or replace function public.create_home_student_for_parent(
  p_first_name text,
  p_last_name text,
  p_school_year_level text,
  p_working_level text,
  p_pin text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_first_name text := nullif(trim(p_first_name), '');
  v_last_name text := nullif(trim(p_last_name), '');
  v_student_id uuid := gen_random_uuid();
  v_username text;
  v_explorer_code text;
begin
  perform public.assert_parent_role();
  if v_first_name is null or v_last_name is null then
    raise exception 'First and last name are required';
  end if;
  if length(v_first_name) > 60 or length(v_last_name) > 60 then
    raise exception 'Student name is too long';
  end if;
  if p_school_year_level not in ('Prep','Year 1','Year 2','Year 3','Year 4','Year 5','Year 6') then
    raise exception 'Invalid school year level';
  end if;
  if p_working_level not in ('Prep','Year 1','Year 2','Year 3','Year 4','Year 5','Year 6') then
    raise exception 'Invalid working level';
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then
    raise exception 'PIN must contain exactly four digits';
  end if;

  v_username := public.generate_home_student_username(v_first_name, v_last_name);

  insert into public.students (
    id, display_name, first_name, last_name, username, pin,
    school_year_level, working_level, year_level, class_id, school_id,
    home_levels_pending
  ) values (
    v_student_id, v_first_name || ' ' || v_last_name, v_first_name, v_last_name,
    v_username, p_pin, p_school_year_level, p_working_level, p_school_year_level,
    null, null, true
  );

  insert into public.student_access_credentials (
    student_id, credential_type, credential_secret, created_by
  ) values (v_student_id, 'pin', p_pin, auth.uid());

  v_explorer_code := public.ensure_student_explorer_code_internal(v_student_id, auth.uid());

  insert into public.parent_student_links (
    parent_user_id, student_id, relationship, status, link_method,
    approved_at, approved_by, ended_at, updated_at
  ) values (
    auth.uid(), v_student_id, 'guardian', 'active', 'parent_created_home_student',
    now(), auth.uid(), null, now()
  );

  insert into public.student_access_entitlements (
    student_id, access_source, status, billing_status, starts_at, notes,
    created_by, updated_by
  ) values (
    v_student_id, 'home', 'active', 'free', now(),
    '2026 free Home access - parent-created Home learner', auth.uid(), auth.uid()
  );

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_student_created', v_student_id,
    jsonb_build_object(
      'username', v_username,
      'schoolYearLevel', p_school_year_level,
      'workingLevel', p_working_level,
      'homeAccess', true
    )
  );

  return jsonb_build_object(
    'studentId', v_student_id,
    'displayName', v_first_name || ' ' || v_last_name,
    'username', v_username,
    'explorerCode', v_explorer_code,
    'schoolYearLevel', p_school_year_level,
    'workingLevel', p_working_level,
    'seededRealms', '[]'::jsonb,
    'homeAccess', true
  );
end;
$$;

-- From 20261201100000_home_realms_not_yet.sql, plus the first-confirmation check.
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

  -- The first confirmation must cover every realm: a chosen level, "not-yet", or
  -- an unplaced realm that can still wait.
  if exists (
    select 1 from public.students student
    where student.id = p_student_id and student.home_levels_pending
  ) then
    if exists (
      select 1
      from unnest(array['number','measurement','space','statistics','pattern','chance']) realm(realm_id)
      where not (p_levels ? realm.realm_id)
        and (
          public.curriculum_level_index(public.realm_first_level(realm.realm_id)) = 0
          or public.home_realm_is_ready(p_student_id, realm.realm_id)
          or exists (
            select 1 from public.student_realm_progress progress
            where progress.student_id = p_student_id
              and progress.realm_id = realm.realm_id
              and progress.is_current
          )
        )
    ) then
      raise exception 'Choose a level for every realm';
    end if;
    update public.students set home_levels_pending = false where id = p_student_id;
  end if;

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_starting_levels_confirmed', p_student_id, p_levels
  );
end;
$$;

-- From 20261201100000_home_realms_not_yet.sql, plus firstName and levelsNeeded.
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
    'firstName', coalesce(nullif(student.first_name, ''), split_part(student.display_name, ' ', 1)),
    'levelsNeeded', public.home_levels_needed(student.id),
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

-- From 20260813133000_parent_snapshot_home_access_usernames.sql, plus levelsNeeded.
create or replace function public.get_parent_home_snapshot()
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

  select jsonb_build_object(
    'children', coalesce(jsonb_agg(jsonb_build_object(
      'studentId', student.id,
      'displayName', student.display_name,
      'firstName', coalesce(nullif(student.first_name,''),split_part(student.display_name,' ',1)),
      'username', student.username,
      'yearLevel', student.year_level,
      'explorerCode', code.code,
      'homeAccess', coalesce(home.status='active',false),
      'levelsNeeded', public.home_levels_needed(student.id),
      'billingStatus', home.billing_status,
      'schoolName', school.name,
      'lastActiveAt', greatest(
        (select max(attempt.completed_at) from public.student_lesson_attempts attempt where attempt.student_id=student.id),
        (select max(attempt.completed_at) from public.student_weekly_quiz_attempts attempt where attempt.student_id=student.id),
        (select max(attempt.completed_at) from public.student_realm_assessments attempt where attempt.student_id=student.id)
      ),
      'realms', coalesce((select jsonb_agg(jsonb_build_object(
        'realmId', progress.realm_id,
        'workingLevel', progress.working_level,
        'currentWeek', progress.current_week,
        'requiredWeeks', progress.required_weeks,
        'optionalWeeks', progress.optional_weeks,
        'status', progress.status,
        'unlockedLegends', coalesce(progress.unlocked_legends,'[]'::jsonb),
        'currentFocus', (select attempt.topic_focus from public.student_lesson_attempts attempt
          where attempt.student_id=student.id and attempt.realm_id=progress.realm_id
            and attempt.working_level=progress.working_level
          order by attempt.completed_at desc limit 1),
        'completedLessons', (select count(*) from (
          select distinct attempt.week, attempt.lesson
          from public.student_lesson_attempts attempt
          where attempt.student_id=student.id and attempt.realm_id=progress.realm_id
            and attempt.working_level=progress.working_level and attempt.completed=true
        ) completed_lessons)
      ) order by progress.realm_id) from public.student_realm_progress progress
        where progress.student_id=student.id and progress.is_current), '[]'::jsonb),
      'gems', coalesce((select jsonb_agg(jsonb_build_object(
        'gemId', definition.id,
        'name', definition.name,
        'earnedAt', gem.earned_at,
        'rarity', definition.rarity
      ) order by gem.earned_at desc)
        from public.student_gems gem
        join public.gem_definitions definition on definition.id=gem.gem_id
        where gem.student_id=student.id and definition.is_active), '[]'::jsonb),
      'recentAchievements', coalesce((select jsonb_agg(item) from (
        select jsonb_build_object(
          'gemId', definition.id,
          'name', definition.name,
          'earnedAt', gem.earned_at,
          'rarity', definition.rarity
        ) item
        from public.student_gems gem
        join public.gem_definitions definition on definition.id=gem.gem_id
        where gem.student_id=student.id and definition.is_active
        order by gem.earned_at desc
        limit 3
      ) recent), '[]'::jsonb)
    ) order by student.display_name), '[]'::jsonb)
  ) into v_result
  from public.parent_student_links link
  join public.students student on student.id=link.student_id
  left join public.schools school on school.id=student.school_id
  left join public.student_explorer_codes code on code.student_id=student.id and code.status='active'
  left join public.student_access_entitlements home on home.student_id=student.id and home.access_source='home'
  where link.parent_user_id=auth.uid() and link.status='active'
    and coalesce(student.identity_status,'active')='active';

  return coalesce(v_result,jsonb_build_object('children','[]'::jsonb));
end;
$$;

-- From 20261126110000_student_login_attempt_limits.sql, plus the levels check. It comes
-- after the password check, so it tells nobody else about the child. Raising also
-- undoes the new session.
create or replace function public.home_student_login_lookup(
  p_username text,
  p_pin text
)
returns table(
  student_id uuid,
  display_name text,
  first_name text,
  last_name text,
  username text,
  class_id uuid,
  school_year_level text,
  working_level text,
  year_level text,
  session_token text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_login_key constant text := 'home:' || lower(trim(coalesce(p_username, '')));
  v_login record;
begin
  perform public.student_login_assert_allowed(v_login_key);
  select login.* into v_login from public.home_student_login_lookup_unthrottled(p_username, p_pin) login;
  if not found then
    perform public.student_login_record_failure(v_login_key);
    return;
  end if;
  if public.home_levels_needed(v_login.student_id) then
    raise exception 'A parent needs to choose starting levels first.'
      using errcode = 'P0001', hint = 'home_levels_needed';
  end if;

  perform public.student_login_clear_failures(v_login_key);
  return query select
    v_login.student_id, v_login.display_name, v_login.first_name, v_login.last_name,
    v_login.username, v_login.class_id, v_login.school_year_level, v_login.working_level,
    v_login.year_level, v_login.session_token;
end;
$$;

-- Children created before this change, whose parent never chose any levels and who
-- haven't done any work.
with unconfirmed as (
  update public.students student
  set home_levels_pending = true
  where not student.home_levels_pending
    and student.archived_at is null
    and public.is_home_only_student(student.id)
    and exists (
      select 1 from public.student_identity_audit_events event
      where event.student_id = student.id and event.action = 'home_student_created'
    )
    and not exists (
      select 1 from public.student_identity_audit_events event
      where event.student_id = student.id
        and event.action in ('home_starting_levels_confirmed', 'home_starting_level_changed')
    )
    and not exists (select 1 from public.student_lesson_attempts attempt where attempt.student_id = student.id)
    and not exists (select 1 from public.student_weekly_quiz_attempts attempt where attempt.student_id = student.id)
    and not exists (select 1 from public.student_realm_assessments attempt where attempt.student_id = student.id)
  returning student.id
)
update public.student_access_sessions session
set revoked_at = now()
from unconfirmed
where session.student_id = unconfirmed.id
  and session.revoked_at is null;

commit;
