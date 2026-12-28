-- One writer per parent across all server instances. The lease outlasts the
-- plan route's 120-second execution limit and recovers after a crashed worker.
create table if not exists public.billing_plan_change_locks (
  parent_user_id uuid primary key,
  owner_token uuid not null,
  expires_at timestamptz not null
);
alter table public.billing_plan_change_locks enable row level security;
revoke all on public.billing_plan_change_locks from public, anon, authenticated;
grant select, insert, update, delete on public.billing_plan_change_locks to service_role;

create or replace function public.billing_try_plan_change(p_parent uuid, p_token uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.billing_plan_change_locks as held (parent_user_id, owner_token, expires_at)
    values (p_parent, p_token, clock_timestamp() + interval '5 minutes')
  on conflict (parent_user_id) do update
    set owner_token = excluded.owner_token, expires_at = excluded.expires_at
    where held.expires_at <= clock_timestamp();
  return found;
end;
$$;

create or replace function public.billing_release_plan_change(p_parent uuid, p_token uuid)
returns void language sql security invoker set search_path = '' as $$
  delete from public.billing_plan_change_locks
    where parent_user_id = p_parent and owner_token = p_token;
$$;

revoke execute on function public.billing_try_plan_change(uuid,uuid), public.billing_release_plan_change(uuid,uuid) from public, anon, authenticated;
grant execute on function public.billing_try_plan_change(uuid,uuid), public.billing_release_plan_change(uuid,uuid) to service_role;
