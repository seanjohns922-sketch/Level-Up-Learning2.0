-- Account deletion, part 2: identity audit records may be removed during an account deletion.
--
-- 20261216120000 failed live with "Identity audit records are immutable": the audit table's trigger
-- (20260812100000) refuses every update and delete, and adding a home child writes one, so no home
-- child could be deleted and the whole deletion rolled back (nothing was removed).
-- While delete_my_parent_account has switched on the transaction-local setting reliq.account_deletion,
-- the trigger lets through deletes of this family's records and the one update the sign-in's deletion
-- makes to other records (actor_user_id set to null, as its foreign key says); anything else, and
-- anything at any other time, is still refused. Browsers can't set it: only that function does, and only for its own transaction.
-- Also: explorer codes are now removed from the end of each replacement chain, so codes made in the
-- same moment can't block each other (the first version deleted them by time, which could tie).
-- Data: none changed. Safe to run more than once.

begin;

create or replace function public.reject_identity_audit_mutation()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('reliq.account_deletion', true) = 'on' then
    -- This family's records go with them.
    if tg_op = 'DELETE' then return old; end if;
    -- Records about other children keep everything but who did it (the sign-in being deleted).
    if new.actor_user_id is null and to_jsonb(new) - 'actor_user_id' = to_jsonb(old) - 'actor_user_id' then return new; end if;
  end if;
  raise exception 'Identity audit records are immutable' using errcode = '42501';
end;
$$;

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
  update public.students set user_id = null where user_id = v_user;

  delete from auth.users where id = v_user;

  return jsonb_build_object('deleted', true, 'childrenDeleted', v_deleted, 'childrenUnlinked', v_unlinked);
end;
$$;
revoke all on function public.delete_my_parent_account(text) from public, anon;
grant execute on function public.delete_my_parent_account(text) to authenticated;

commit;
