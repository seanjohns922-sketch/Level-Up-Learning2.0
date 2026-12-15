-- Platform admin: home-user insights, real usage time and audited student controls (overnight review 2026-12-15).
--
-- 1. Usage time. Until now the only stored time was student_activity_daily.seconds_active, written by the
--    lesson, session, pre-test and post-test pages. Nothing recorded time in the hub, the worlds or menus,
--    and nothing recorded sessions. New table student_usage_sessions holds one row per app session: when
--    it started, when it was last seen, and focused seconds split into learning / play / other, plus a
--    coarse device class. The app sends one heartbeat a minute while a signed-in student is using it
--    (components/UsageHeartbeat.tsx) through record_student_usage_secure. The server never credits more
--    seconds than have passed since the last heartbeat, caps each heartbeat at 120 seconds, and only
--    counts a student's own sign-in session (teachers and parents viewing a child are never counted).
--    A session that has been quiet for 30 minutes is closed; the app then starts a new one.
--
-- 2. Insights. get_platform_admin_home_insights returns per-child daily facts for every child who has
--    ever had home access, the home parent accounts (including parents who never added a child) and
--    waiting-list counts. The admin page aggregates them (lib/admin/home-insights.ts).
--    get_platform_admin_student_insights returns one student's last 28 days, activity timeline and the
--    current state of every switch the admin can change.
--
-- 3. Controls. Six owner-only commands, each writing platform_admin_audit_log with before and after
--    state and a required reason: home access (status, billing label, end date), battle and friend
--    switches, sign-in reset (sign out everywhere, clear a login lock-out, optional new 4-digit code),
--    archive / restore, starting level (only before learning starts in that realm, as for parents and
--    teachers), and current week (pointer only; learning records are never changed).
--
-- 4. Search. search_platform_admin_users now finds home parents who signed up but never added a child.
--
-- Schema: new table public.student_usage_sessions (RLS on, no policies, no client grants).
-- Grants: record_student_usage_secure to anon and authenticated (student sessions run as anon with the
--   validated x-student-session header). Every get_platform_admin_* and platform_owner_* function here
--   is granted to authenticated only and refuses anyone who is not the platform owner. The two helpers
--   are not granted.
-- Data: none changed. Safe to run more than once.
-- Rollback: drop the eleven new functions below and table public.student_usage_sessions, and re-run
--   search_platform_admin_users from 20260811170000_platform_admin_pa3_operations_growth.sql. Nothing else
--   depends on them; the app treats a missing heartbeat function as "not tracked" and keeps working.

begin;

create table if not exists public.student_usage_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  client_key uuid not null,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  learning_seconds integer not null default 0 check (learning_seconds >= 0),
  play_seconds integer not null default 0 check (play_seconds >= 0),
  other_seconds integer not null default 0 check (other_seconds >= 0),
  device text not null default 'unknown' check (device in ('ipad', 'tablet', 'phone', 'computer', 'unknown')),
  unique (student_id, client_key),
  check (last_seen_at >= started_at)
);
create index if not exists student_usage_sessions_student_idx on public.student_usage_sessions (student_id, started_at desc);
create index if not exists student_usage_sessions_started_idx on public.student_usage_sessions (started_at desc);

alter table public.student_usage_sessions enable row level security;
revoke all on public.student_usage_sessions from public, anon, authenticated;

comment on table public.student_usage_sessions is
  'One row per student app session: focused seconds by area and a coarse device class. Written only by record_student_usage_secure.';

-- Students. -------------------------------------------------------------------------------------------

/** One heartbeat from a signed-in student's app. Returns ok, new_session (start a new key) or ignored. */
create or replace function public.record_student_usage_secure(
  p_student_id uuid,
  p_client_key uuid,
  p_area text,
  p_seconds integer,
  p_device text
)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_seconds integer := least(greatest(coalesce(p_seconds, 0), 0), 120);
  v_device text := case when p_device in ('ipad', 'tablet', 'phone', 'computer') then p_device else 'unknown' end;
  v_session public.student_usage_sessions%rowtype;
  v_credit integer;
begin
  perform public.assert_student_write(p_student_id);
  -- Only the student's own sign-in counts; an adult looking at a child's page is not the child's time.
  if public.request_student_session_token() is null then
    return 'ignored';
  end if;
  if p_client_key is null then
    raise exception 'A session key is required';
  end if;
  if p_area not in ('learning', 'play', 'other') then
    raise exception 'Unknown area';
  end if;

  select * into v_session
  from public.student_usage_sessions
  where student_id = p_student_id and client_key = p_client_key
  for update;

  if v_session.id is null then
    insert into public.student_usage_sessions (
      student_id, client_key, started_at, last_seen_at, device,
      learning_seconds, play_seconds, other_seconds
    ) values (
      p_student_id, p_client_key, now() - make_interval(secs => v_seconds), now(), v_device,
      case when p_area = 'learning' then v_seconds else 0 end,
      case when p_area = 'play' then v_seconds else 0 end,
      case when p_area = 'other' then v_seconds else 0 end
    )
    on conflict (student_id, client_key) do nothing;
    return 'ok';
  end if;

  if v_session.last_seen_at < now() - interval '30 minutes' then
    return 'new_session';
  end if;

  -- Never more than the time that has really passed (plus a little network slack).
  v_credit := least(v_seconds, ceil(extract(epoch from now() - v_session.last_seen_at))::integer + 5);
  update public.student_usage_sessions
  set last_seen_at = now(),
      device = case when device = 'unknown' then v_device else device end,
      learning_seconds = learning_seconds + case when p_area = 'learning' then v_credit else 0 end,
      play_seconds = play_seconds + case when p_area = 'play' then v_credit else 0 end,
      other_seconds = other_seconds + case when p_area = 'other' then v_credit else 0 end
  where id = v_session.id;
  return 'ok';
end;
$$;

-- Helpers (not granted). ------------------------------------------------------------------------------

/** The owner check and a trimmed, required reason for every admin change. */
create or replace function public.platform_owner_change_reason(p_reason text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'A reason is required';
  end if;
  if length(v_reason) > 500 then
    raise exception 'Keep the reason under 500 characters';
  end if;
  return v_reason;
end;
$$;

/** Everything an admin control can change on one student, for the audit log and the student page. */
create or replace function public.platform_admin_student_controls(p_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'archived', s.archived_at is not null,
    'archivedAt', s.archived_at,
    'schoolManaged', s.school_id is not null,
    'username', s.username,
    'battlesEnabled', s.battles_enabled,
    'friendsEnabled', s.friends_enabled,
    'friendBuildingEnabled', s.friend_building_enabled,
    'levelsPending', s.home_levels_pending,
    'openSignIns', (
      select count(*) from public.student_access_sessions session
      where session.student_id = s.id and session.revoked_at is null and session.expires_at > now()
    ),
    'signInLockedUntil', (
      select max(throttle.locked_until) from public.student_login_throttles throttle
      where throttle.locked_until > now()
        and throttle.login_key in (
          'home:' || lower(trim(coalesce(s.username, ''))),
          'school:' || coalesce(s.class_id::text, '') || ':' || lower(trim(coalesce(s.display_name, '')))
        )
    ),
    'homeAccess', (
      select jsonb_build_object(
        'status', home.status, 'billingStatus', home.billing_status,
        'startsAt', home.starts_at, 'endsAt', home.ends_at,
        'current', home.status = 'active' and home.starts_at <= now() and (home.ends_at is null or home.ends_at >= now())
      )
      from public.student_access_entitlements home
      where home.student_id = s.id and home.access_source = 'home'
    ),
    'realms', coalesce((
      select jsonb_agg(jsonb_build_object(
        'realmId', progress.realm_id,
        'workingLevel', progress.working_level,
        'currentWeek', coalesce(progress.current_week, progress.assigned_week),
        'weekCount', public.realm_program_week_count(progress.realm_id, progress.working_level),
        'placementComplete', progress.placement_complete,
        'learningStarted', exists (
          select 1 from public.student_lesson_attempts attempt where attempt.student_id = s.id and attempt.realm_id = progress.realm_id
          union all
          select 1 from public.student_weekly_quiz_attempts attempt where attempt.student_id = s.id and attempt.realm_id = progress.realm_id
          union all
          select 1 from public.student_realm_assessments assessment where assessment.student_id = s.id and assessment.realm_id = progress.realm_id
        )
      ) order by progress.realm_id)
      from public.student_realm_progress progress
      where progress.student_id = s.id and progress.is_current
    ), '[]'::jsonb)
  )
  from public.students s
  where s.id = p_student_id;
$$;

-- Insights. -------------------------------------------------------------------------------------------

/**
 * Every child who has ever had home access, with one fact row per Melbourne day that had anything in
 * the last p_days days, the weeks they were active (all time, for cohorts), their realms, parents and
 * streak; every home parent account; and waiting-list counts.
 * Day facts: lm learning minutes (focused time on learning pages), um app minutes from the usage
 * heartbeat with lu learning / pl play / ot other, s sessions started, si sign-ins, l lessons,
 * q quizzes, a tests.
 */
create or replace function public.get_platform_admin_home_insights(p_days integer default 84)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 84), 7), 371);
  v_today date := (timezone('Australia/Melbourne', now()))::date;
  v_from date;
  v_from_at timestamptz;
  v_result jsonb;
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode = '42501';
  end if;
  v_from := v_today - (v_days - 1);
  v_from_at := v_from::timestamp at time zone 'Australia/Melbourne';

  with kids as (
    select s.id, s.display_name, coalesce(s.school_year_level, s.year_level) year_level, s.created_at,
      s.archived_at, s.home_levels_pending, school.name school_name,
      home.status home_status, home.billing_status, home.starts_at, home.ends_at,
      (home.status = 'active' and home.starts_at <= now() and (home.ends_at is null or home.ends_at >= now())) home_current,
      exists (
        select 1 from public.student_access_entitlements e
        where e.student_id = s.id and e.access_source = 'school' and e.status = 'active'
          and e.starts_at <= now() and (e.ends_at is null or e.ends_at >= now())
      ) school_current
    from public.student_access_entitlements home
    join public.students s on s.id = home.student_id
    left join public.schools school on school.id = s.school_id
    where home.access_source = 'home'
      and coalesce(s.identity_status, 'active') = 'active'
  ),
  learning_events as (
    select attempt.student_id, attempt.completed_at at_time, 'l'::text kind
    from public.student_lesson_attempts attempt join kids on kids.id = attempt.student_id
    where attempt.completed
    union all
    select attempt.student_id, attempt.completed_at, 'q'
    from public.student_weekly_quiz_attempts attempt join kids on kids.id = attempt.student_id
    union all
    select assessment.student_id, assessment.completed_at, 'a'
    from public.student_realm_assessments assessment join kids on kids.id = assessment.student_id
  ),
  day_facts as (
    select event.student_id, (timezone('Australia/Melbourne', event.at_time))::date d,
      0 lm, 0 um, 0 lu, 0 pl, 0 ot, 0 s, 0 si,
      (event.kind = 'l')::integer l, (event.kind = 'q')::integer q, (event.kind = 'a')::integer a
    from learning_events event where event.at_time >= v_from_at
    union all
    select daily.student_id, daily.activity_date, daily.seconds_active, 0, 0, 0, 0, 0, 0, 0, 0, 0
    from public.student_activity_daily daily join kids on kids.id = daily.student_id
    where daily.activity_date >= v_from and daily.seconds_active > 0
    union all
    select usage.student_id, (timezone('Australia/Melbourne', usage.started_at))::date, 0,
      usage.learning_seconds + usage.play_seconds + usage.other_seconds,
      usage.learning_seconds, usage.play_seconds, usage.other_seconds, 1, 0, 0, 0, 0
    from public.student_usage_sessions usage join kids on kids.id = usage.student_id
    where usage.started_at >= v_from_at
    union all
    select session.student_id, (timezone('Australia/Melbourne', session.created_at))::date, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0
    from public.student_access_sessions session join kids on kids.id = session.student_id
    where session.created_at >= v_from_at
  ),
  days as (
    select student_id, d,
      round(sum(lm) / 60.0, 1) lm, round(sum(um) / 60.0, 1) um, round(sum(lu) / 60.0, 1) lu,
      round(sum(pl) / 60.0, 1) pl, round(sum(ot) / 60.0, 1) ot,
      sum(s)::integer s, sum(si)::integer si, sum(l)::integer l, sum(q)::integer q, sum(a)::integer a
    from day_facts
    group by student_id, d
  ),
  active_weeks as (
    select student_id, array_agg(distinct week order by week) weeks
    from (
      select student_id, date_trunc('week', timezone('Australia/Melbourne', at_time))::date week from learning_events
      union all
      select daily.student_id, date_trunc('week', daily.activity_date)::date
      from public.student_activity_daily daily join kids on kids.id = daily.student_id where daily.seconds_active > 0
      union all
      select usage.student_id, date_trunc('week', timezone('Australia/Melbourne', usage.started_at))::date
      from public.student_usage_sessions usage join kids on kids.id = usage.student_id
      union all
      select session.student_id, date_trunc('week', timezone('Australia/Melbourne', session.created_at))::date
      from public.student_access_sessions session join kids on kids.id = session.student_id
    ) weeks
    group by student_id
  ),
  seen as (
    select kids.id student_id,
      (select min(at_time) from learning_events e where e.student_id = kids.id) first_learning_at,
      greatest(
        (select max(at_time) from learning_events e where e.student_id = kids.id),
        (select max(last_seen_at) from public.student_usage_sessions u where u.student_id = kids.id),
        (select max(last_used_at) from public.student_access_sessions x where x.student_id = kids.id),
        (select max(seen_at) from public.student_hub_presence h where h.student_id = kids.id),
        (select (max(activity_date) + 1)::timestamp at time zone 'Australia/Melbourne' - interval '1 second'
         from public.student_activity_daily daily where daily.student_id = kids.id and daily.seconds_active > 0)
      ) last_seen_at,
      (select usage.device from public.student_usage_sessions usage
       where usage.student_id = kids.id and usage.started_at >= v_from_at
       group by usage.device order by count(*) desc, max(usage.started_at) desc limit 1) device
    from kids
  ),
  home_parents as (
    select users.id, profile.display_name, coalesce(profile.email, users.email) email, users.created_at,
      users.last_sign_in_at, coalesce(profile.status, 'active') status
    from auth.users users
    left join public.user_profiles profile on profile.user_id = users.id
    where users.raw_user_meta_data->>'role' = 'parent'
      or exists (
        select 1 from public.parent_student_links link join kids on kids.id = link.student_id
        where link.parent_user_id = users.id and link.status = 'active'
      )
  )
  select jsonb_build_object(
    'generatedAt', now(),
    'timezone', 'Australia/Melbourne',
    'today', v_today,
    'fromDate', v_from,
    'usageTrackedSince', (select min(started_at) from public.student_usage_sessions),
    'learningTimeTrackedSince', (select min(activity_date) from public.student_activity_daily where seconds_active > 0),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
        'studentId', kids.id,
        'name', kids.display_name,
        'yearLevel', kids.year_level,
        'createdAt', kids.created_at,
        'archived', kids.archived_at is not null,
        'levelsPending', kids.home_levels_pending,
        'schoolName', kids.school_name,
        'segment', case when kids.school_current then 'school_and_home' else 'home_only' end,
        'homeStatus', kids.home_status,
        'homeCurrent', kids.home_current,
        'billingStatus', kids.billing_status,
        'homeStartedAt', kids.starts_at,
        'homeEndsAt', kids.ends_at,
        'firstLearningAt', seen.first_learning_at,
        'lastSeenAt', seen.last_seen_at,
        'device', seen.device,
        'streak', (select state.streak from public.learning_streak_state(kids.id) state),
        'activeWeeks', coalesce(to_jsonb(active_weeks.weeks), '[]'::jsonb),
        'days', coalesce((
          select jsonb_agg(jsonb_build_object('d', days.d, 'lm', days.lm, 'um', days.um, 'lu', days.lu, 'pl', days.pl,
            'ot', days.ot, 's', days.s, 'si', days.si, 'l', days.l, 'q', days.q, 'a', days.a) order by days.d)
          from days where days.student_id = kids.id
        ), '[]'::jsonb),
        'realms', coalesce((
          select jsonb_agg(jsonb_build_object('realmId', progress.realm_id, 'workingLevel', progress.working_level,
            'currentWeek', coalesce(progress.current_week, progress.assigned_week)) order by progress.realm_id)
          from public.student_realm_progress progress
          where progress.student_id = kids.id and progress.is_current
        ), '[]'::jsonb),
        'parentIds', coalesce((
          select jsonb_agg(link.parent_user_id order by link.linked_at)
          from public.parent_student_links link
          where link.student_id = kids.id and link.status = 'active'
        ), '[]'::jsonb)
      ) order by kids.starts_at desc)
      from kids
      join seen on seen.student_id = kids.id
      left join active_weeks on active_weeks.student_id = kids.id
    ), '[]'::jsonb),
    'parents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId', parent.id, 'name', parent.display_name, 'email', parent.email, 'status', parent.status,
        'createdAt', parent.created_at, 'lastSignInAt', parent.last_sign_in_at
      ) order by parent.created_at desc)
      from home_parents parent
    ), '[]'::jsonb),
    'waitlist', jsonb_build_object(
      'total', (select count(*) from public.website_signups signup where signup.list = 'waitlist'),
      'last7Days', (select count(*) from public.website_signups signup where signup.list = 'waitlist' and signup.created_at >= now() - interval '7 days')
    )
  ) into v_result;

  return v_result;
end;
$$;

/** One student: the last 28 days, a timeline of everything that happened, and the current controls. */
create or replace function public.get_platform_admin_student_insights(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from date := (timezone('Australia/Melbourne', now()))::date - 27;
  v_from_at timestamptz;
  v_result jsonb;
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.students where id = p_student_id) then
    raise exception 'Student not found';
  end if;
  v_from_at := v_from::timestamp at time zone 'Australia/Melbourne';

  with day_facts as (
    select (timezone('Australia/Melbourne', attempt.completed_at))::date d, 0 lm, 0 lu, 0 pl, 0 ot, 0 s, 1 l, 0 q, 0 a
    from public.student_lesson_attempts attempt
    where attempt.student_id = p_student_id and attempt.completed and attempt.completed_at >= v_from_at
    union all
    select (timezone('Australia/Melbourne', attempt.completed_at))::date, 0, 0, 0, 0, 0, 0, 1, 0
    from public.student_weekly_quiz_attempts attempt
    where attempt.student_id = p_student_id and attempt.completed_at >= v_from_at
    union all
    select (timezone('Australia/Melbourne', assessment.completed_at))::date, 0, 0, 0, 0, 0, 0, 0, 1
    from public.student_realm_assessments assessment
    where assessment.student_id = p_student_id and assessment.completed_at >= v_from_at
    union all
    select daily.activity_date, daily.seconds_active, 0, 0, 0, 0, 0, 0, 0
    from public.student_activity_daily daily
    where daily.student_id = p_student_id and daily.activity_date >= v_from and daily.seconds_active > 0
    union all
    select (timezone('Australia/Melbourne', usage.started_at))::date, 0, usage.learning_seconds, usage.play_seconds, usage.other_seconds, 1, 0, 0, 0
    from public.student_usage_sessions usage
    where usage.student_id = p_student_id and usage.started_at >= v_from_at
  ),
  timeline as (
    select attempt.completed_at at_time, 'lesson'::text kind,
      jsonb_build_object('realmId', attempt.realm_id, 'level', attempt.working_level, 'week', attempt.week, 'lesson', attempt.lesson,
        'accuracy', attempt.accuracy_percent,
        'minutes', round(coalesce(attempt.time_spent_seconds, nullif(attempt.summary->>'timeSpentSeconds', '')::numeric) / 60.0, 1)) detail
    from public.student_lesson_attempts attempt
    where attempt.student_id = p_student_id and attempt.completed
    union all
    select attempt.completed_at, 'quiz', jsonb_build_object('realmId', attempt.realm_id, 'level', attempt.working_level, 'week', attempt.week,
      'accuracy', attempt.accuracy_percent, 'passed', attempt.passed)
    from public.student_weekly_quiz_attempts attempt where attempt.student_id = p_student_id
    union all
    select assessment.completed_at, 'test', jsonb_build_object('realmId', assessment.realm_id, 'level', assessment.working_level,
      'type', assessment.assessment_type, 'accuracy', assessment.score_percent, 'passed', assessment.passed)
    from public.student_realm_assessments assessment where assessment.student_id = p_student_id
    union all
    select session.created_at, 'sign_in', jsonb_build_object('revoked', session.revoked_at is not null)
    from public.student_access_sessions session where session.student_id = p_student_id
    union all
    select usage.started_at, 'session', jsonb_build_object('device', usage.device,
      'minutes', round((usage.learning_seconds + usage.play_seconds + usage.other_seconds) / 60.0, 1),
      'learningMinutes', round(usage.learning_seconds / 60.0, 1), 'playMinutes', round(usage.play_seconds / 60.0, 1))
    from public.student_usage_sessions usage where usage.student_id = p_student_id
    union all
    select audit.created_at, 'admin', jsonb_build_object('action', audit.action, 'reason', audit.reason)
    from public.platform_admin_audit_log audit where audit.entity_type = 'student' and audit.entity_id = p_student_id::text
    union all
    select event.created_at, 'account', jsonb_build_object('action', event.action)
    from public.student_identity_audit_events event where event.student_id = p_student_id
  )
  select jsonb_build_object(
    'generatedAt', now(),
    'fromDate', v_from,
    'controls', public.platform_admin_student_controls(p_student_id),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('d', d, 'lm', round(lm / 60.0, 1), 'lu', round(lu / 60.0, 1), 'pl', round(pl / 60.0, 1),
        'ot', round(ot / 60.0, 1), 's', s, 'l', l, 'q', q, 'a', a) order by d)
      from (
        select d, sum(lm) lm, sum(lu) lu, sum(pl) pl, sum(ot) ot, sum(s)::integer s, sum(l)::integer l, sum(q)::integer q, sum(a)::integer a
        from day_facts group by d
      ) grouped
    ), '[]'::jsonb),
    'timeline', coalesce((
      select jsonb_agg(jsonb_build_object('at', at_time, 'kind', kind, 'detail', detail) order by at_time desc)
      from (select * from timeline order by at_time desc limit 80) recent
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Controls. -------------------------------------------------------------------------------------------

/** Sets a child's home access: status, billing label and end date. Creates the record if there is none. */
create or replace function public.platform_owner_set_home_access(
  p_student_id uuid,
  p_status text,
  p_billing_status text,
  p_ends_at timestamptz,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_before jsonb;
  v_after jsonb;
begin
  if p_status not in ('active', 'paused', 'expired', 'revoked') then
    raise exception 'Choose active, paused, expired or revoked';
  end if;
  if p_billing_status not in ('free', 'trial', 'paid', 'complimentary', 'expired') then
    raise exception 'Choose a billing label';
  end if;
  perform 1 from public.students where id = p_student_id for update;
  if not found then
    raise exception 'Student not found';
  end if;
  v_before := public.platform_admin_student_controls(p_student_id);
  if p_ends_at is not null and p_ends_at < coalesce(
    (select starts_at from public.student_access_entitlements where student_id = p_student_id and access_source = 'home'), now()
  ) then
    raise exception 'The end date must be after home access started';
  end if;
  if p_billing_status in ('free', 'complimentary') and exists (
    select 1 from public.student_access_entitlements
    where student_id = p_student_id and access_source = 'home'
      and (billing_provider is not null or subscription_reference is not null)
  ) then
    raise exception 'This child has a payment subscription; change it in the payment provider first';
  end if;

  insert into public.student_access_entitlements (
    student_id, access_source, status, billing_status, starts_at, ends_at, notes, created_by, updated_by
  ) values (
    p_student_id, 'home', p_status, p_billing_status, now(), p_ends_at, 'Set by platform owner', auth.uid(), auth.uid()
  )
  on conflict (student_id) where access_source = 'home' do update set
    status = excluded.status,
    billing_status = excluded.billing_status,
    ends_at = excluded.ends_at,
    updated_by = auth.uid(),
    updated_at = now();

  v_after := public.platform_admin_student_controls(p_student_id);
  perform public.write_platform_admin_audit('student_home_access_set', 'student', p_student_id::text,
    v_before->'homeAccess', v_after->'homeAccess', v_reason);
  return v_after;
end;
$$;

/** Battle and friend switches. A null leaves that switch as it is. Latest change wins, as for teachers and parents. */
create or replace function public.platform_owner_set_student_switches(
  p_student_id uuid,
  p_battles boolean,
  p_friends boolean,
  p_friend_building boolean,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_before jsonb := public.platform_admin_student_controls(p_student_id);
  v_after jsonb;
begin
  if v_before is null then
    raise exception 'Student not found';
  end if;
  if p_battles is null and p_friends is null and p_friend_building is null then
    raise exception 'Nothing to change';
  end if;
  update public.students
  set battles_enabled = coalesce(p_battles, battles_enabled),
      friends_enabled = coalesce(p_friends, friends_enabled),
      friend_building_enabled = coalesce(p_friend_building, friend_building_enabled)
  where id = p_student_id;
  v_after := public.platform_admin_student_controls(p_student_id);
  perform public.write_platform_admin_audit('student_switches_set', 'student', p_student_id::text,
    jsonb_build_object('battles', v_before->'battlesEnabled', 'friends', v_before->'friendsEnabled', 'building', v_before->'friendBuildingEnabled'),
    jsonb_build_object('battles', v_after->'battlesEnabled', 'friends', v_after->'friendsEnabled', 'building', v_after->'friendBuildingEnabled'),
    v_reason);
  return v_after;
end;
$$;

/** Signs the student out everywhere and clears a login lock-out; with a new 4-digit code, replaces it too. */
create or replace function public.platform_owner_reset_student_sign_in(
  p_student_id uuid,
  p_new_pin text,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_pin text := nullif(trim(coalesce(p_new_pin, '')), '');
  v_student public.students%rowtype;
  v_before jsonb;
  v_signed_out integer;
begin
  select * into v_student from public.students where id = p_student_id for update;
  if v_student.id is null then
    raise exception 'Student not found';
  end if;
  if v_pin is not null and v_pin !~ '^[0-9]{4}$' then
    raise exception 'The new code must be exactly four digits';
  end if;
  v_before := public.platform_admin_student_controls(p_student_id);

  update public.student_access_sessions
  set revoked_at = now()
  where student_id = p_student_id and revoked_at is null;
  get diagnostics v_signed_out = row_count;

  delete from public.student_login_throttles
  where login_key in (
    'home:' || lower(trim(coalesce(v_student.username, ''))),
    'school:' || coalesce(v_student.class_id::text, '') || ':' || lower(trim(coalesce(v_student.display_name, '')))
  );

  if v_pin is not null then
    update public.students set pin = v_pin where id = p_student_id;
    update public.student_access_credentials
    set revoked_at = coalesce(revoked_at, now())
    where student_id = p_student_id and credential_type = 'pin' and revoked_at is null;
    insert into public.student_access_credentials (student_id, credential_type, credential_secret, created_by)
    values (p_student_id, 'pin', v_pin, auth.uid());
  end if;

  -- The code itself is never written to the audit log.
  perform public.write_platform_admin_audit('student_sign_in_reset', 'student', p_student_id::text,
    jsonb_build_object('openSignIns', v_before->'openSignIns', 'signInLockedUntil', v_before->'signInLockedUntil'),
    jsonb_build_object('signedOut', v_signed_out, 'lockCleared', true, 'codeChanged', v_pin is not null),
    v_reason);
  return public.platform_admin_student_controls(p_student_id);
end;
$$;

/** Archives (signs out, keeps every record) or restores a student. School students go through the school's own archive. */
create or replace function public.platform_owner_set_student_archived(
  p_student_id uuid,
  p_archived boolean,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_student public.students%rowtype;
  v_before jsonb;
begin
  if p_archived is null then
    raise exception 'Choose archive or restore';
  end if;
  select * into v_student from public.students where id = p_student_id for update;
  if v_student.id is null then
    raise exception 'Student not found';
  end if;
  v_before := public.platform_admin_student_controls(p_student_id);

  if v_student.school_id is not null then
    if p_archived then
      perform public.archive_school_student(v_student.school_id, p_student_id);
    else
      perform public.restore_school_student(v_student.school_id, p_student_id);
    end if;
  else
    update public.students
    set archived_at = case when p_archived then coalesce(archived_at, now()) else null end
    where id = p_student_id;
  end if;
  if p_archived then
    update public.student_access_sessions set revoked_at = now() where student_id = p_student_id and revoked_at is null;
  end if;

  perform public.write_platform_admin_audit(
    case when p_archived then 'student_archived' else 'student_restored' end, 'student', p_student_id::text,
    jsonb_build_object('archived', v_before->'archived'), jsonb_build_object('archived', p_archived), v_reason);
  return public.platform_admin_student_controls(p_student_id);
end;
$$;

/** Changes a realm's starting level. Only before any learning in that realm, the same rule as for parents and teachers. */
create or replace function public.platform_owner_set_starting_level(
  p_student_id uuid,
  p_realm_id text,
  p_level text,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_student public.students%rowtype;
  v_ground boolean;
  v_before jsonb;
begin
  if p_realm_id not in ('number', 'measurement', 'space', 'statistics', 'pattern', 'chance') then
    raise exception 'Unknown realm';
  end if;
  if p_level not in ('Prep', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6', 'Year 7', 'Year 8') then
    raise exception 'Unknown level';
  end if;
  if p_realm_id = 'statistics' and p_level = 'Prep' then
    raise exception 'Statistica starts at Year 1';
  end if;
  if p_realm_id in ('pattern', 'chance') and p_level in ('Prep', 'Year 1', 'Year 2') then
    raise exception 'This realm supports Year 3 to Year 8';
  end if;
  select * into v_student from public.students where id = p_student_id and archived_at is null for update;
  if v_student.id is null then
    raise exception 'Student not found or archived';
  end if;
  if exists (
    select 1 from public.student_lesson_attempts attempt where attempt.student_id = p_student_id and attempt.realm_id = p_realm_id
    union all
    select 1 from public.student_weekly_quiz_attempts attempt where attempt.student_id = p_student_id and attempt.realm_id = p_realm_id
    union all
    select 1 from public.student_realm_assessments assessment where assessment.student_id = p_student_id and assessment.realm_id = p_realm_id
  ) then
    raise exception 'Learning has started in this realm, so the starting level is locked. Move the week instead.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_student_id::text || ':' || p_realm_id, 0));
  v_before := (select realm from jsonb_array_elements(public.platform_admin_student_controls(p_student_id)->'realms') realm
               where realm->>'realmId' = p_realm_id);
  v_ground := p_level = 'Prep' and not public.realm_first_level_pretest_enabled(p_realm_id, p_level);

  update public.student_realm_progress
  set is_current = false, updated_at = now()
  where student_id = p_student_id and realm_id = p_realm_id and is_current and working_level <> p_level;

  insert into public.student_realm_placement (
    student_id, realm_id, assigned_start_level, assigned_entry_mode,
    placement_source, placement_assigned_by, placement_assigned_at, updated_at
  ) values (
    p_student_id, p_realm_id, p_level, case when v_ground then 'ground_week1' else 'pretest' end,
    'platform_owner', auth.uid(), now(), now()
  ) on conflict (student_id, realm_id) do update set
    assigned_start_level = excluded.assigned_start_level,
    assigned_entry_mode = excluded.assigned_entry_mode,
    placement_source = excluded.placement_source,
    placement_assigned_by = excluded.placement_assigned_by,
    placement_assigned_at = now(),
    updated_at = now();

  insert into public.student_realm_progress (
    student_id, class_id, realm_id, program_key, school_year_level, working_level, is_current, status,
    current_week, assigned_week, placement_complete, pretest_score, pretest_completed_at, required_weeks, optional_weeks
  ) values (
    p_student_id, v_student.class_id, p_realm_id, public.realm_program_key(p_level, p_realm_id),
    coalesce(v_student.school_year_level, v_student.year_level), p_level, true, 'ASSIGNED_PROGRAM',
    case when v_ground then 1 end, case when v_ground then 1 end, v_ground, null, null, '[]'::jsonb, '[]'::jsonb
  ) on conflict (student_id, realm_id, working_level) do update set
    is_current = true,
    status = 'ASSIGNED_PROGRAM',
    current_week = excluded.current_week,
    assigned_week = excluded.assigned_week,
    placement_complete = excluded.placement_complete,
    pretest_score = null,
    pretest_completed_at = null,
    required_weeks = '[]'::jsonb,
    optional_weeks = '[]'::jsonb,
    updated_at = now();

  perform public.write_platform_admin_audit('student_starting_level_set', 'student', p_student_id::text,
    v_before, jsonb_build_object('realmId', p_realm_id, 'workingLevel', p_level), v_reason);
  return public.platform_admin_student_controls(p_student_id);
end;
$$;

/** Moves the current week of a placed realm. A pointer only: lessons, quizzes and tests already done are kept. */
create or replace function public.platform_owner_set_current_week(
  p_student_id uuid,
  p_realm_id text,
  p_week integer,
  p_reason text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_progress public.student_realm_progress%rowtype;
  v_weeks integer;
begin
  select * into v_progress
  from public.student_realm_progress
  where student_id = p_student_id and realm_id = p_realm_id and is_current
  for update;
  if v_progress.id is null then
    raise exception 'This student has no current level in that realm';
  end if;
  if v_progress.status <> 'ASSIGNED_PROGRAM' or not v_progress.placement_complete then
    raise exception 'The student must finish placement before the week can move';
  end if;
  v_weeks := public.realm_program_week_count(p_realm_id, v_progress.working_level);
  if p_week is null or p_week < 1 or p_week > v_weeks then
    raise exception 'Choose a week from 1 to %', v_weeks;
  end if;

  update public.student_realm_progress
  set current_week = p_week, assigned_week = p_week, updated_at = now()
  where id = v_progress.id;

  perform public.write_platform_admin_audit('student_week_set', 'student', p_student_id::text,
    jsonb_build_object('realmId', p_realm_id, 'workingLevel', v_progress.working_level,
      'week', coalesce(v_progress.current_week, v_progress.assigned_week)),
    jsonb_build_object('realmId', p_realm_id, 'workingLevel', v_progress.working_level, 'week', p_week),
    v_reason);
  return public.platform_admin_student_controls(p_student_id);
end;
$$;

-- Search. ---------------------------------------------------------------------------------------------

-- From 20260811170000_platform_admin_pa3_operations_growth.sql. A home parent who signed up but has not
-- added a child yet had no parent link and no school role, so search could not find them at all. They
-- are now found as parents, with the segment parent_no_child. Nothing else changes.
create or replace function public.search_platform_admin_users(p_query text default '',p_user_type text default 'all',p_segment text default 'all',p_activity text default 'all',p_school_id uuid default null,p_page integer default 1,p_page_size integer default 25)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_result jsonb; v_query text:=lower(trim(coalesce(p_query,''))); v_page integer:=greatest(p_page,1); v_size integer:=least(greatest(p_page_size,1),100);
begin
  if not public.is_platform_owner() then raise exception 'Platform owner access required' using errcode='42501'; end if;
  with last_activity as (
    select student_id,max(completed_at) completed_at from (
      select student_id,completed_at from public.student_lesson_attempts where completed=true union all
      select student_id,completed_at from public.student_weekly_quiz_attempts union all
      select student_id,completed_at from public.student_realm_assessments
    ) e group by student_id
  ), student_rows as (
    select s.id,'student'::text user_type,s.display_name name,s.username identifier,coalesce(code.code,'') explorer_code,coalesce(code.code_normalised,'') code_normalised,coalesce(s.school_year_level,s.year_level) detail,school.name school_name,array_remove(array[s.school_id],null::uuid) school_ids,
      (select string_agg(distinct class.name,', ' order by class.name) from public.class_enrollments enrolment join public.classes class on class.id=enrolment.class_id where enrolment.student_id=s.id and enrolment.status='active' and enrolment.ended_at is null) class_name,
      exists(select 1 from public.parent_student_links l where l.student_id=s.id and l.status='active') parent_linked,
      case when s.archived_at is not null then 'inactive' when school_ent.student_id is not null and home_ent.student_id is not null then 'school_and_home' when school_ent.student_id is not null then 'school_only' when home_ent.student_id is not null then 'home_only' else 'inactive' end segment,
      s.archived_at is null active,la.completed_at last_activity
    from public.students s left join public.schools school on school.id=s.school_id
    left join lateral(select code.code,code.code_normalised from public.student_explorer_codes code where code.student_id=s.id and code.status='active' order by code.created_at desc limit 1) code on true
    left join lateral(select e.student_id from public.student_access_entitlements e where e.student_id=s.id and e.access_source='school' and e.status='active' limit 1) school_ent on true
    left join lateral(select e.student_id from public.student_access_entitlements e where e.student_id=s.id and e.access_source='home' and e.status='active' limit 1) home_ent on true
    left join last_activity la on la.student_id=s.id
  ), adult_rows as (
    select profile.user_id id,case when (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') then 'parent' else 'educator' end user_type,
      coalesce(profile.display_name,profile.email,'User') name,profile.email identifier,'' explorer_code,'' code_normalised,
      case when (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') then 'Parent' else coalesce((select string_agg(distinct m.role,', ') from public.school_memberships m where m.user_id=profile.user_id),'Educator') end detail,
      coalesce((select string_agg(distinct school.name,', ' order by school.name) from public.school_memberships m join public.schools school on school.id=m.school_id where m.user_id=profile.user_id),(select string_agg(distinct school.name,', ' order by school.name) from public.parent_student_links l join public.students child on child.id=l.student_id left join public.schools school on school.id=child.school_id where l.parent_user_id=profile.user_id)) school_name,
      coalesce((select array_agg(distinct m.school_id) from public.school_memberships m where m.user_id=profile.user_id),(select array_agg(distinct child.school_id) from public.parent_student_links l join public.students child on child.id=l.student_id where l.parent_user_id=profile.user_id and child.school_id is not null),'{}'::uuid[]) school_ids,
      null::text class_name,exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) parent_linked,
      case when exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) then 'parent_linked' when auth_user.raw_user_meta_data->>'role'='parent' then 'parent_no_child' else 'educator' end segment,profile.status='active' active,auth_user.last_sign_in_at last_activity
    from public.user_profiles profile
    left join auth.users auth_user on auth_user.id=profile.user_id
    where (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') or exists(select 1 from public.school_memberships m where m.user_id=profile.user_id)
  ), users as (select * from student_rows union all select * from adult_rows), filtered as (
    select * from users where (p_user_type='all' or user_type=p_user_type)
      and (p_school_id is null or p_school_id=any(school_ids))
      and (p_segment='all' or segment=p_segment or (p_segment='parent_linked' and parent_linked) or (p_segment='no_parent_linked' and user_type='student' and not parent_linked) or (p_segment='home_active' and user_type='student' and segment in ('school_and_home','home_only')) or (p_segment='no_home_access' and user_type='student' and segment in ('school_only','inactive')))
      and (p_activity='all' or (p_activity='active_7d' and last_activity>=now()-interval '7 days') or (p_activity='inactive_14d' and (last_activity is null or last_activity<now()-interval '14 days')) or (p_activity='inactive' and not active))
      and (v_query='' or lower(coalesce(name,'')) like '%'||v_query||'%' or lower(coalesce(identifier,'')) like '%'||v_query||'%' or code_normalised=public.normalise_explorer_code(v_query))
  ), paged as (select * from filtered order by lower(name),id offset (v_page-1)*v_size limit v_size)
  select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'userType',user_type,'name',name,'identifier',identifier,'explorerCode',nullif(explorer_code,''),'detail',detail,'schoolName',school_name,'className',class_name,'segment',segment,'parentLinked',parent_linked,'active',active,'lastActivity',last_activity) order by lower(name),id) from paged),'[]'::jsonb),'total',(select count(*) from filtered),'page',v_page,'pageSize',v_size,'schools',(select coalesce(jsonb_agg(jsonb_build_object('id',school.id,'name',school.name) order by school.name),'[]'::jsonb) from public.schools school where school.status<>'archived')) into v_result;
  return v_result;
end; $$;

-- Grants. ---------------------------------------------------------------------------------------------

revoke all on function public.platform_owner_change_reason(text) from public, anon, authenticated;
revoke all on function public.platform_admin_student_controls(uuid) from public, anon, authenticated;

revoke all on function public.search_platform_admin_users(text, text, text, text, uuid, integer, integer) from public, anon;
grant execute on function public.search_platform_admin_users(text, text, text, text, uuid, integer, integer) to authenticated;

revoke all on function public.record_student_usage_secure(uuid, uuid, text, integer, text) from public;
grant execute on function public.record_student_usage_secure(uuid, uuid, text, integer, text) to anon, authenticated;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'get_platform_admin_home_insights(integer)',
    'get_platform_admin_student_insights(uuid)',
    'platform_owner_set_home_access(uuid,text,text,timestamptz,text)',
    'platform_owner_set_student_switches(uuid,boolean,boolean,boolean,text)',
    'platform_owner_reset_student_sign_in(uuid,text,text)',
    'platform_owner_set_student_archived(uuid,boolean,text)',
    'platform_owner_set_starting_level(uuid,text,text,text)',
    'platform_owner_set_current_week(uuid,text,integer,text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

commit;
