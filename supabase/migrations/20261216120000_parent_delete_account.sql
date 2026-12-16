-- Parents can delete their own account from inside RELIQ (Apple App Store guideline 5.1.1(v)).
--
-- get_my_account_deletion_preview() lists what deleting would do; delete_my_parent_account('DELETE')
-- does it, in one transaction:
--   * a child only this parent looks after, with no school, is deleted with everything of theirs
--     (progress, gems, XP, world, friends: those rows cascade from students);
--   * a child with a school, or another parent, only loses this parent's link;
--   * then the parent's sign-in (auth.users) is deleted, which cascades their links and profile.
-- Staff and platform accounts are refused: a school removes those.
-- A few history tables block deleting a student or a sign-in (on delete restrict), so their rows for
-- this family are removed first, the way delete_school_student already clears explorer codes.
-- Stripe home subscriptions aren't built yet; when they are, deletion must cancel them first.
-- Data: changes nothing until a parent asks. Safe to run more than once.

begin;

/** The children this parent's deletion removes outright: no school, and no other active parent. */
create or replace function public.parent_owned_home_children(p_parent uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select link.student_id
  from public.parent_student_links link
  join public.students student on student.id = link.student_id
  where link.parent_user_id = p_parent
    and link.status = 'active'
    and student.school_id is null
    and student.class_id is null
    and not exists (
      select 1 from public.parent_student_links other
      where other.student_id = link.student_id and other.parent_user_id <> p_parent and other.status = 'active'
    )
    and not exists (
      select 1 from public.student_access_entitlements entitlement
      where entitlement.student_id = link.student_id and entitlement.access_source = 'school' and entitlement.status = 'active'
    )
    and not exists (
      select 1 from public.student_school_memberships membership
      where membership.student_id = link.student_id and membership.status = 'active' and membership.ended_at is null
    )
    and not exists (
      select 1 from public.class_enrollments enrolment
      where enrolment.student_id = link.student_id and enrolment.status = 'active' and enrolment.ended_at is null
    );
$$;
revoke all on function public.parent_owned_home_children(uuid) from public, anon, authenticated;

/** Staff and platform accounts are removed by their school or by RELIQ, never by themselves here. */
create or replace function public.account_has_staff_role(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.school_memberships m where m.user_id = p_user and m.status = 'active')
    or exists (select 1 from public.class_staff_memberships m where m.user_id = p_user and m.status = 'active')
    or exists (select 1 from public.platform_roles r where r.user_id = p_user and r.status = 'active')
    or exists (select 1 from public.teachers t where t.id = p_user);
$$;
revoke all on function public.account_has_staff_role(uuid) from public, anon, authenticated;

create or replace function public.get_my_account_deletion_preview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'email', (select email from auth.users where id = v_user),
    'staff', public.account_has_staff_role(v_user),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
          'studentId', student.id,
          'firstName', coalesce(student.first_name, student.display_name),
          'displayName', student.display_name,
          'yearLevel', coalesce(student.school_year_level, student.year_level),
          'action', case when owned.id is not null then 'delete' else 'unlink' end
        ) order by student.display_name)
      from public.parent_student_links link
      join public.students student on student.id = link.student_id
      left join lateral (select owned_id as id from public.parent_owned_home_children(v_user) owned_id where owned_id = student.id) owned on true
      where link.parent_user_id = v_user and link.status = 'active'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_account_deletion_preview() from public, anon;
grant execute on function public.get_my_account_deletion_preview() to authenticated;

create or replace function public.delete_my_parent_account(p_confirmation text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_children uuid[];
  v_deleted integer := 0;
  v_unlinked integer := 0;
  v_code record;
begin
  if v_user is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'DELETE' then
    raise exception 'Type DELETE to confirm' using errcode = '22023';
  end if;
  if public.account_has_staff_role(v_user) then
    raise exception 'Staff accounts are removed by your school' using errcode = '42501';
  end if;

  select coalesce(array_agg(id), '{}') into v_children from public.parent_owned_home_children(v_user) id;

  -- History that blocks deleting these children.
  for v_code in
    select explorer.id from public.student_explorer_codes explorer
    where explorer.student_id = any(v_children)
    order by explorer.created_at desc, explorer.id
  loop
    delete from public.student_explorer_codes where id = v_code.id;
  end loop;
  delete from public.student_identity_audit_events where student_id = any(v_children) or related_student_id = any(v_children);
  delete from public.student_identity_link_requests where student_id = any(v_children);
  delete from public.student_identity_merge_requests where survivor_student_id = any(v_children) or duplicate_student_id = any(v_children);
  delete from public.student_pretest_reopen_events where student_id = any(v_children);
  delete from public.student_school_memberships where student_id = any(v_children);
  delete from public.student_school_transfer_events where student_id = any(v_children);
  update public.students set merged_into_student_id = null where merged_into_student_id = any(v_children);

  delete from public.students where id = any(v_children);
  get diagnostics v_deleted = row_count;

  -- Everyone else keeps their child; only this parent's links go (they also cascade with the sign-in).
  delete from public.parent_student_links where parent_user_id = v_user;
  get diagnostics v_unlinked = row_count;

  -- History that blocks deleting the sign-in itself.
  delete from public.student_pretest_reopen_events where reopened_by = v_user;
  delete from public.student_identity_link_requests where requested_by = v_user;
  delete from public.student_identity_merge_requests where requested_by = v_user;
  update public.students set user_id = null where user_id = v_user;

  delete from auth.users where id = v_user;

  return jsonb_build_object('deleted', true, 'childrenDeleted', v_deleted, 'childrenUnlinked', v_unlinked);
end;
$$;
revoke all on function public.delete_my_parent_account(text) from public, anon;
grant execute on function public.delete_my_parent_account(text) to authenticated;

commit;
