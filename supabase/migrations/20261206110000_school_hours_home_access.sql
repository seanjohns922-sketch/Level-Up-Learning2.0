-- School students outside school hours need RELIQ at Home. OFF until switched on.
--
-- Rule (only while platform flag 'school_hours_home_access' is enabled)
--   A student who signs in through a school class may learn Monday to Friday,
--   8:00am to 4:00pm in the SCHOOL'S own time zone, on school days. Outside that
--   (evenings, weekends, school holidays) they need active home access, which comes
--   from a family RELIQ at Home plan (or a legacy free/complimentary home grant).
--   A lesson in progress at 4pm may be finished: a session used in the 15 minutes
--   before 4pm keeps working until 4:45pm.
--   Students with no school are not affected (home logins already need home access).
--   Teachers, parents and admins are not affected.
--
-- Where it is enforced
--   On the server, on every student-session read and write: can_access_student_read
--   and can_write_student (every student RPC and RLS check goes through one of them),
--   and at school sign-in (student_login_lookup). Not just at login.
--   get_student_learning_window_secure tells the app when to show "School's out!".
--
-- School days
--   If a school has rows in school_term_dates for the current calendar year, only
--   weekdays inside those terms are school days. If it has none, every weekday is a
--   school day (holidays are then not enforced for that school).
--
-- Schema
--   New: platform_feature_flags (one row, disabled), school_term_dates,
--   schools.time_zone (default Australia/Melbourne, validated by trigger).
--   Changed: can_access_student_read, can_write_student (session lookup moved to one
--   helper, plus the window check), student_login_lookup (window check after a
--   correct login; raising also undoes the new session).
--   Data: none changed. With the flag off, behaviour is the same as before.
--
-- Grants / RLS
--   New tables: RLS on, no policies, no client privileges.
--   get_student_learning_window_secure: EXECUTE for anon, authenticated (needs a
--   valid x-student-session for that student). Other new functions: no client EXECUTE.
--   Existing grants on the changed functions are kept (create or replace keeps them).
--
-- Switch on (after notice to schools):
--   update public.platform_feature_flags set enabled = true, updated_at = now()
--   where key = 'school_hours_home_access';
-- Switch off: the same with enabled = false. That is the first rollback step.
--
-- Full rollback
--   Re-run can_access_student_read and can_write_student from
--   20260812120000_platform_admin_pa4_parent_read_write_boundary.sql and
--   student_login_lookup from 20261126110000_student_login_attempt_limits.sql, then:
--     drop function public.get_student_learning_window_secure(uuid);
--     drop function public.student_session_window_allows(uuid, timestamptz);
--     drop function public.student_learning_window(uuid, timestamptz, timestamptz);
--     drop function public.student_session_for(uuid);
--     drop function public.platform_flag_enabled(text);
--     drop trigger schools_time_zone_valid on public.schools;
--     drop function public.validate_school_time_zone();
--   Optionally: drop table public.school_term_dates; drop table public.platform_feature_flags;
--   alter table public.schools drop column time_zone;
--
-- Run after 20261206100000_home_billing.sql.

begin;

create table if not exists public.platform_feature_flags (
  key text primary key,
  enabled boolean not null default false,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.platform_feature_flags enable row level security;
revoke all on public.platform_feature_flags from public, anon, authenticated;

insert into public.platform_feature_flags (key, enabled, note)
values ('school_hours_home_access', false,
  'School students outside school hours need RELIQ at Home. Give schools notice before enabling.')
on conflict (key) do nothing;

alter table public.schools
  add column if not exists time_zone text not null default 'Australia/Melbourne';

create or replace function public.validate_school_time_zone()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown time zone: %', new.time_zone;
  end if;
  return new;
end;
$$;

drop trigger if exists schools_time_zone_valid on public.schools;
create trigger schools_time_zone_valid
  before insert or update of time_zone on public.schools
  for each row execute function public.validate_school_time_zone();

create table if not exists public.school_term_dates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index if not exists school_term_dates_school_idx
  on public.school_term_dates (school_id, starts_on);
alter table public.school_term_dates enable row level security;
revoke all on public.school_term_dates from public, anon, authenticated;

create or replace function public.platform_flag_enabled(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select enabled from public.platform_feature_flags where key = p_key), false);
$$;

-- The live, unrevoked session matching the request's x-student-session header for
-- this student, or null. The one place student sessions are matched.
create or replace function public.student_session_for(p_student_id uuid)
returns public.student_access_sessions
language sql
stable
security definer
set search_path = public
as $$
  select session.*
  from public.student_access_sessions session
  where session.student_id = p_student_id
    and public.request_student_session_token() is not null
    and session.token_hash = encode(extensions.digest(public.request_student_session_token(), 'sha256'), 'hex')
    and session.revoked_at is null
    and session.expires_at > now()
  limit 1;
$$;

-- Whether a student may learn at p_at. p_last_used_at is when their session was last
-- used, for the 4pm lesson grace.
create or replace function public.student_learning_window(
  p_student_id uuid,
  p_at timestamptz default now(),
  p_last_used_at timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c_opens constant time := '08:00';
  c_closes constant time := '16:00';
  c_grace_before constant interval := interval '15 minutes';
  c_grace_after constant interval := interval '45 minutes';
  v_school public.schools%rowtype;
  v_local timestamp;
  v_close timestamp;
  v_school_day boolean;
begin
  if not public.platform_flag_enabled('school_hours_home_access') then
    return jsonb_build_object('allowed', true, 'reason', 'not_enforced');
  end if;

  if exists (
    select 1 from public.student_access_entitlements home
    where home.student_id = p_student_id and home.access_source = 'home'
      and home.status = 'active' and home.starts_at <= p_at
      and (home.ends_at is null or home.ends_at >= p_at)
  ) then
    return jsonb_build_object('allowed', true, 'reason', 'home_access');
  end if;

  select school.* into v_school
  from public.students student
  left join public.classes class on class.id = student.class_id
  join public.schools school on school.id = coalesce(class.school_id, student.school_id)
  where student.id = p_student_id;
  if v_school.id is null then
    return jsonb_build_object('allowed', true, 'reason', 'no_school');
  end if;

  v_local := p_at at time zone v_school.time_zone;
  v_close := v_local::date + c_closes;
  v_school_day := extract(isodow from v_local) <= 5 and (
    not exists (
      select 1 from public.school_term_dates term
      where term.school_id = v_school.id
        and extract(year from term.starts_on) <= extract(year from v_local)
        and extract(year from term.ends_on) >= extract(year from v_local)
    )
    or exists (
      select 1 from public.school_term_dates term
      where term.school_id = v_school.id and v_local::date between term.starts_on and term.ends_on
    )
  );

  if v_school_day and v_local::time >= c_opens and v_local::time < c_closes then
    return jsonb_build_object('allowed', true, 'reason', 'school_hours', 'timeZone', v_school.time_zone,
      'closesAt', v_close at time zone v_school.time_zone);
  end if;

  if v_school_day and v_local >= v_close and v_local < v_close + c_grace_after
    and p_last_used_at is not null
    and (p_last_used_at at time zone v_school.time_zone) >= v_close - c_grace_before then
    return jsonb_build_object('allowed', true, 'reason', 'lesson_grace', 'timeZone', v_school.time_zone,
      'closesAt', (v_close + c_grace_after) at time zone v_school.time_zone);
  end if;

  return jsonb_build_object('allowed', false, 'reason', 'school_closed', 'timeZone', v_school.time_zone);
end;
$$;

-- The per-request check, remembered for the rest of the transaction so row-by-row
-- RLS checks don't repeat it.
create or replace function public.student_session_window_allows(p_student_id uuid, p_last_used_at timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_memo text := current_setting('reliq.learning_window', true);
  v_allowed boolean;
begin
  if v_memo like p_student_id::text || ':%' then
    return split_part(v_memo, ':', 2) = 't';
  end if;
  v_allowed := coalesce((public.student_learning_window(p_student_id, now(), p_last_used_at)->>'allowed')::boolean, false);
  perform set_config('reliq.learning_window', p_student_id::text || ':' || case when v_allowed then 't' else 'f' end, true);
  return v_allowed;
end;
$$;

-- From 20260812120000_platform_admin_pa4_parent_read_write_boundary.sql, with the
-- session match in student_session_for and the school-hours window.
create or replace function public.can_access_student_read(target_student_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  matched_session public.student_access_sessions%rowtype;
begin
  if not exists (
    select 1
    from public.students student
    where student.id = target_student_id
      and student.archived_at is null
      and coalesce(student.identity_status, 'active') = 'active'
  ) then
    return false;
  end if;

  if exists (
    select 1
    from public.students student
    where student.id = target_student_id
      and (
        public.teacher_owns_class(student.class_id)
        or public.can_view_student(student.id)
        or exists (
          select 1
          from public.parent_student_links link
          where link.student_id = student.id
            and link.parent_user_id = auth.uid()
            and link.status = 'active'
        )
      )
  ) then
    return true;
  end if;

  matched_session := public.student_session_for(target_student_id);
  if matched_session.id is null then
    return false;
  end if;
  if not public.student_session_window_allows(target_student_id, matched_session.last_used_at) then
    return false;
  end if;

  update public.student_access_sessions
  set last_used_at = now()
  where id = matched_session.id
    and last_used_at < now() - interval '5 minutes';

  return true;
end;
$$;

create or replace function public.can_write_student(target_student_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  matched_session public.student_access_sessions%rowtype;
begin
  if not exists (
    select 1
    from public.students student
    where student.id = target_student_id
      and student.archived_at is null
      and coalesce(student.identity_status, 'active') = 'active'
  ) then
    return false;
  end if;

  if exists (
    select 1
    from public.students student
    where student.id = target_student_id
      and (
        public.teacher_owns_class(student.class_id)
        or public.can_manage_student(student.id)
      )
  ) then
    return true;
  end if;

  matched_session := public.student_session_for(target_student_id);
  if matched_session.id is null then
    return false;
  end if;
  if not public.student_session_window_allows(target_student_id, matched_session.last_used_at) then
    return false;
  end if;

  update public.student_access_sessions
  set last_used_at = now()
  where id = matched_session.id
    and last_used_at < now() - interval '5 minutes';

  return true;
end;
$$;

-- For the app: whether to show "School's out!". Needs the student's own session.
create or replace function public.get_student_learning_window_secure(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  matched_session public.student_access_sessions%rowtype;
begin
  matched_session := public.student_session_for(p_student_id);
  if matched_session.id is null then
    raise exception 'Student read access denied' using errcode = '42501';
  end if;
  return public.student_learning_window(p_student_id, now(), matched_session.last_used_at);
end;
$$;

-- From 20261126110000_student_login_attempt_limits.sql, plus the window check after
-- a correct login. It comes after the code check, so it tells nobody else anything.
create or replace function public.student_login_lookup(
  p_class_id uuid,
  p_display_name text,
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
  v_login_key constant text := 'school:' || coalesce(p_class_id::text, '') || ':'
    || lower(trim(coalesce(p_display_name, '')));
  v_login record;
begin
  perform public.student_login_assert_allowed(v_login_key);
  select login.* into v_login from public.student_login_lookup_unthrottled(p_class_id, p_display_name, p_pin) login;
  if not found then
    perform public.student_login_record_failure(v_login_key);
    return;
  end if;
  if not coalesce((public.student_learning_window(v_login.student_id)->>'allowed')::boolean, false) then
    raise exception 'School''s out! Ask a grown-up about RELIQ at home.'
      using errcode = 'P0001', hint = 'school_hours_closed';
  end if;

  perform public.student_login_clear_failures(v_login_key);
  return query select
    v_login.student_id, v_login.display_name, v_login.first_name, v_login.last_name,
    v_login.username, v_login.class_id, v_login.school_year_level, v_login.working_level,
    v_login.year_level, v_login.session_token;
end;
$$;

revoke all on function public.validate_school_time_zone() from public, anon, authenticated;
revoke all on function public.platform_flag_enabled(text) from public, anon, authenticated;
revoke all on function public.student_session_for(uuid) from public, anon, authenticated;
revoke all on function public.student_learning_window(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.student_session_window_allows(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.can_access_student_read(uuid) from public, anon, authenticated;
revoke all on function public.can_write_student(uuid) from public, anon, authenticated;
revoke all on function public.get_student_learning_window_secure(uuid) from public;
grant execute on function public.get_student_learning_window_secure(uuid) to anon, authenticated;
revoke all on function public.student_login_lookup(uuid, text, text) from public;
grant execute on function public.student_login_lookup(uuid, text, text) to anon, authenticated;

commit;
