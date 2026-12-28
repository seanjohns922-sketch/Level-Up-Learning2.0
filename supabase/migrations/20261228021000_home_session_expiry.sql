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
    -- A scheduled cutoff can pass without another Stripe event. Match the
    -- school exceptions in home_access_recompute_student, leaving school
    -- sessions subject to the existing learning window.
    and not exists (
      select 1
      from public.student_access_entitlements home
      join public.students student on student.id = home.student_id
      where home.student_id = p_student_id and home.access_source = 'home'
        and home.home_access_account_id is not null
        and (home.status <> 'active' or home.starts_at > now() or home.ends_at <= now())
        and student.class_id is null and student.school_id is null
        and not exists (
          select 1 from public.student_access_entitlements school
          where school.student_id = p_student_id and school.access_source = 'school'
            and school.status = 'active' and school.starts_at <= now()
            and (school.ends_at is null or school.ends_at >= now())
        )
    )
  limit 1;
$$;

-- Use the same exclusive end for new logins. Keep the rate-limiting wrapper.
create or replace function public.home_student_login_lookup_unthrottled(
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
volatile
security definer
set search_path = public
as $$
declare
  v_student public.students%rowtype;
  v_token text;
begin
  select student.* into v_student
  from public.students student
  where lower(trim(student.username)) = lower(trim(p_username))
    and student.pin = trim(p_pin)
    and student.archived_at is null
    and coalesce(student.identity_status, 'active') = 'active'
    and exists (
      select 1 from public.student_access_entitlements entitlement
      where entitlement.student_id = student.id
        and entitlement.access_source = 'home'
        and entitlement.status = 'active'
        and entitlement.starts_at <= now()
        and (entitlement.ends_at is null or entitlement.ends_at > now())
    )
  limit 1;

  if v_student.id is null then
    return;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.student_access_sessions (student_id, token_hash, expires_at)
  values (
    v_student.id,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    now() + interval '30 days'
  );

  return query select
    v_student.id, v_student.display_name, v_student.first_name,
    v_student.last_name, v_student.username, v_student.class_id,
    v_student.school_year_level, v_student.working_level,
    v_student.year_level, v_token;
end;
$$;

revoke all on function public.student_session_for(uuid) from public, anon, authenticated;
revoke all on function public.home_student_login_lookup_unthrottled(text,text) from public, anon, authenticated;
