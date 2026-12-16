-- Moving a class's children from school to home when their school stops using RELIQ
-- (first use: Cobram 3/4J, whose families link their children from late January 2027).
--
-- 1. platform_owner_move_class_to_home ends each child's school ties (enrolments,
--    memberships, school access), so the parent manages the child like any home
--    learner, and keeps every lesson, XP point and reward. Children a parent has
--    already linked get Home access straight away.
-- 2. confirm_parent_child_link switches Home access on when the child it links has no
--    school ties, so a parent who links after the move needs no extra step.
--
-- Nothing changes for a child still at school, and nothing runs until the platform
-- owner moves a class.
--
-- Rollback: re-run the confirm_parent_child_link and is_home_only_student definitions
-- from 20260812110000 and 20261201100000, then
--   drop function public.platform_owner_move_class_to_home(uuid, text);
--   drop function public.get_platform_admin_school_classes(uuid);
--   drop function public.grant_free_home_access(uuid, text);
--   drop function public.student_has_school_ties(uuid);

begin;

/** True while any school still holds the child: a current school access, school membership or class enrolment. */
create or replace function public.student_has_school_ties(p_student_id uuid)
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
        and entitlement.access_source = 'school'
        and entitlement.status = 'active'
        and entitlement.starts_at <= now()
        and (entitlement.ends_at is null or entitlement.ends_at >= now())
    )
    or exists (
      select 1
      from public.student_school_memberships membership
      where membership.student_id = p_student_id
        and membership.status = 'active'
        and membership.ended_at is null
    )
    or exists (
      select 1
      from public.class_enrollments enrolment
      where enrolment.student_id = p_student_id
        and enrolment.status = 'active'
        and enrolment.ended_at is null
    );
$$;

-- The same rule as 20261201100000_home_realms_not_yet.sql, now sharing the check above.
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
    and not public.student_has_school_ties(p_student_id);
$$;

/** Free Home access, the same as a parent switching it on. Never touches a paid subscription. Returns true when it changed anything. */
create or replace function public.grant_free_home_access(p_student_id uuid, p_note text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.student_access_entitlements (
    student_id, access_source, status, billing_status, starts_at, notes, created_by, updated_by
  ) values (
    p_student_id, 'home', 'active', 'free', now(), p_note, auth.uid(), auth.uid()
  )
  on conflict (student_id) where access_source = 'home' do update set
    status = 'active', billing_status = 'free', ends_at = null,
    updated_by = auth.uid(), updated_at = now()
  where student_access_entitlements.status <> 'active'
    and student_access_entitlements.billing_provider is null
    and student_access_entitlements.subscription_reference is null
  returning id into v_id;

  if v_id is null then
    return false;
  end if;
  insert into public.student_identity_audit_events (actor_user_id, action, student_id, after_state)
  values (auth.uid(), 'home_access_activated', p_student_id,
    jsonb_build_object('entitlementId', v_id, 'billingStatus', 'free', 'note', p_note));
  return true;
end;
$$;

-- As in 20260812110000_platform_admin_pa4_safety_hardening.sql, plus Home access for a
-- child no school holds any more.
create or replace function public.confirm_parent_child_link(
  p_explorer_code text,
  p_student_pin text,
  p_relationship text default 'guardian'
)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare v_preview jsonb; v_student_id uuid; v_link_id uuid; v_pin text:=trim(coalesce(p_student_pin,''));
begin
  v_preview:=public.preview_parent_child_link(p_explorer_code);
  v_student_id:=(v_preview->>'studentId')::uuid;
  if v_pin!~'^[0-9]{4}$' or not exists(
    select 1 from public.students student where student.id=v_student_id and (
      student.pin=v_pin or exists(select 1 from public.student_access_credentials credential
        where credential.student_id=student.id and credential.credential_type='pin'
          and credential.credential_secret=v_pin and credential.revoked_at is null
          and (credential.expires_at is null or credential.expires_at>now())))
  ) then
    insert into public.parent_link_attempts(parent_user_id,code_fingerprint,outcome)
    values(auth.uid(),encode(extensions.digest(public.normalise_explorer_code(p_explorer_code),'sha256'),'hex'),'pin_not_matched');
    return jsonb_build_object(
      'linked',false,
      'status','not_matched',
      'message','The child details could not be verified.'
    );
  end if;
  insert into public.parent_student_links(parent_user_id,student_id,relationship,status,link_method,approved_at,approved_by,ended_at,updated_at)
  values(auth.uid(),v_student_id,coalesce(nullif(trim(p_relationship),''),'guardian'),'active','explorer_code_and_pin',now(),auth.uid(),null,now())
  on conflict(parent_user_id,student_id) do update set relationship=excluded.relationship,status='active',link_method='explorer_code_and_pin',
    approved_at=now(),approved_by=auth.uid(),ended_at=null,updated_at=now() returning id into v_link_id;
  insert into public.parent_link_attempts(parent_user_id,code_fingerprint,outcome)
  values(auth.uid(),encode(extensions.digest(public.normalise_explorer_code(p_explorer_code),'sha256'),'hex'),'linked');
  insert into public.student_identity_audit_events(actor_user_id,action,student_id,after_state)
  values(auth.uid(),'parent_linked',v_student_id,jsonb_build_object('linkId',v_link_id,'relationship',p_relationship,'method','explorer_code_and_pin'));
  if not public.student_has_school_ties(v_student_id) then
    perform public.grant_free_home_access(v_student_id,'Linked by a parent after leaving school');
  end if;
  return v_preview||jsonb_build_object('linked',true,'linkId',v_link_id);
end;
$$;

/** A school's classes with how many children are in each and how many a parent has linked, for "Move class to home". */
create or replace function public.get_platform_admin_school_classes(p_school_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'classId', class.id,
      'name', class.name,
      'academicYear', year.calendar_year,
      'students', counts.students,
      'parentLinked', counts.parent_linked
    ) order by year.calendar_year desc, class.name)
    from public.classes class
    left join public.academic_years year on year.id = class.academic_year_id
    cross join lateral (
      select
        count(distinct enrolment.student_id)::integer as students,
        count(distinct enrolment.student_id) filter (where exists (
          select 1 from public.parent_student_links link
          where link.student_id = enrolment.student_id and link.status = 'active'
        ))::integer as parent_linked
      from public.class_enrollments enrolment
      join public.students student on student.id = enrolment.student_id and student.archived_at is null
      where enrolment.class_id = class.id
        and enrolment.status = 'active'
        and enrolment.ended_at is null
    ) counts
    where class.school_id = p_school_id
      and counts.students > 0
  ), '[]'::jsonb);
end;
$$;

/**
 * Moves every child in a class from school to home: their school enrolments, memberships
 * and school access end, they stop showing a school, and a username another child shares
 * is replaced (the home sign-in looks usernames up across every school). Progress is
 * untouched. Children a parent has linked get Home access now; the rest get it when a
 * parent links them.
 */
create or replace function public.platform_owner_move_class_to_home(p_class_id uuid, p_reason text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_reason text := public.platform_owner_change_reason(p_reason);
  v_class public.classes%rowtype;
  v_student public.students%rowtype;
  v_username text;
  v_home boolean;
  v_moved integer := 0;
  v_home_now integer := 0;
  v_renamed jsonb := '[]'::jsonb;
begin
  select * into v_class from public.classes where id = p_class_id;
  if v_class.id is null then
    raise exception 'Class not found';
  end if;

  for v_student in
    select student.*
    from public.students student
    where student.archived_at is null
      and exists (
        select 1 from public.class_enrollments enrolment
        where enrolment.student_id = student.id
          and enrolment.class_id = p_class_id
          and enrolment.status = 'active'
          and enrolment.ended_at is null
      )
    order by student.id
    for update
  loop
    -- Ending an enrolment revokes the school access it gave (sync_school_access_entitlement).
    update public.class_enrollments
    set status = 'ended', ended_at = now(), is_primary = false, updated_at = now()
    where student_id = v_student.id and status = 'active' and ended_at is null;

    update public.student_school_memberships
    set status = 'ended', ended_at = greatest(now(), starts_at)
    where student_id = v_student.id and status = 'active' and ended_at is null;

    update public.student_access_entitlements
    set status = 'revoked', ends_at = greatest(now(), starts_at), updated_by = auth.uid(), updated_at = now()
    where student_id = v_student.id and access_source = 'school' and status = 'active';

    v_username := v_student.username;
    if v_username is null or exists (
      select 1 from public.students other
      where other.id <> v_student.id and lower(other.username) = lower(v_student.username)
    ) then
      v_username := public.generate_home_student_username(
        coalesce(nullif(v_student.first_name, ''), split_part(v_student.display_name, ' ', 1)),
        coalesce(v_student.last_name, '')
      );
      v_renamed := v_renamed || jsonb_build_object('studentId', v_student.id, 'name', v_student.display_name,
        'from', v_student.username, 'to', v_username);
    end if;

    update public.students
    set class_id = null, school_id = null, username = v_username
    where id = v_student.id;

    v_home := exists (
      select 1 from public.parent_student_links link
      where link.student_id = v_student.id and link.status = 'active'
    );
    if v_home then
      perform public.grant_free_home_access(v_student.id, 'Class moved to home');
      v_home_now := v_home_now + 1;
    end if;

    insert into public.student_identity_audit_events (
      actor_user_id, action, student_id, school_id, before_state, after_state, reason
    ) values (
      auth.uid(), 'moved_to_home', v_student.id, v_class.school_id,
      jsonb_build_object('classId', v_class.id, 'schoolId', v_student.school_id, 'username', v_student.username),
      jsonb_build_object('username', v_username, 'homeAccess', v_home),
      v_reason
    );
    v_moved := v_moved + 1;
  end loop;

  perform public.write_platform_admin_audit('class_moved_to_home', 'class', p_class_id::text,
    jsonb_build_object('name', v_class.name, 'schoolId', v_class.school_id),
    jsonb_build_object('moved', v_moved, 'homeAccessNow', v_home_now, 'renamed', v_renamed),
    v_reason);

  return jsonb_build_object('moved', v_moved, 'homeAccessNow', v_home_now, 'renamed', v_renamed);
end;
$$;

revoke all on function public.student_has_school_ties(uuid) from public, anon, authenticated;
revoke all on function public.is_home_only_student(uuid) from public, anon, authenticated;
revoke all on function public.grant_free_home_access(uuid, text) from public, anon, authenticated;
revoke all on function public.get_platform_admin_school_classes(uuid) from public, anon;
revoke all on function public.platform_owner_move_class_to_home(uuid, text) from public, anon;
grant execute on function public.get_platform_admin_school_classes(uuid) to authenticated;
grant execute on function public.platform_owner_move_class_to_home(uuid, text) to authenticated;
grant execute on function public.confirm_parent_child_link(text, text, text) to authenticated;

commit;
