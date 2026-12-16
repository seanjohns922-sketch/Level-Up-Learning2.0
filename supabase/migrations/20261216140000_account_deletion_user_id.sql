-- Account deletion, part 3: the live students table has no user_id column.
--
-- delete_my_parent_account (20261216130000) cleared students.user_id before deleting the sign-in, and
-- failed live with "column user_id does not exist" (the whole deletion rolled back, nothing removed).
-- It now clears that column only where it exists. Nothing else changes.
-- Data: none changed. Safe to run more than once.

begin;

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
  -- Identity audit records are otherwise immutable; this transaction may remove this family's.
  perform set_config('reliq.account_deletion', 'on', true);

  select coalesce(array_agg(id), '{}') into v_children from public.parent_owned_home_children(v_user) id;

  -- History that blocks deleting these children. A revoked explorer code points at its replacement
  -- (on delete restrict, not deferrable), so codes go from the end of each chain: those nothing points at.
  loop
    delete from public.student_explorer_codes explorer
    where explorer.student_id = any(v_children)
      and not exists (select 1 from public.student_explorer_codes other where other.replacement_code_id = explorer.id);
    exit when not found;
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
  -- Older databases had students.user_id (auth.users, no delete rule); the live one doesn't.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'students' and column_name = 'user_id') then
    execute 'update public.students set user_id = null where user_id = $1' using v_user;
  end if;

  delete from auth.users where id = v_user;

  return jsonb_build_object('deleted', true, 'childrenDeleted', v_deleted, 'childrenUnlinked', v_unlinked);
end;
$$;
revoke all on function public.delete_my_parent_account(text) from public, anon;
grant execute on function public.delete_my_parent_account(text) to authenticated;

commit;
