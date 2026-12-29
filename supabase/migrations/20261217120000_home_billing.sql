-- RELIQ at Home: payment-backed home access, one shared record per family.
--
-- What changes
--   1. public.home_access_accounts: ONE row per parent (family). It holds the plan
--      (1 Child or Family), the provider-neutral subscription state and the one free
--      trial. Stripe feeds it now; Apple App Store and Google Play can feed the same
--      row later through the same service-role functions (provider column).
--   2. public.billing_provider_events: every verified webhook event id, so a repeat
--      delivery is recognised and skipped.
--   3. Each child's existing home row in public.student_access_entitlements is now
--      driven from the family record (new column home_access_account_id). Home login
--      already checks that row, so a lapsed plan stops new sign-ins, and a home-only
--      child is signed out when their access ends.
--   4. create_home_student_for_parent no longer grants free access, and enforces the
--      plan's child limit (1 or 5). activate_free_home_access no longer grants free
--      access: it covers the child under the family's paid plan, or refuses.
--   5. Parent RPCs: get_my_home_billing, parent_refresh_home_access,
--      parent_choose_home_access_child (who keeps access after a downgrade).
--   6. Linking a child (confirm_parent_child_link) and moving a class home
--      (platform_owner_move_class_to_home) give Home access from the family's plan, not
--      free; grant_free_home_access (20261217100000) is dropped.
--   7. delete_my_parent_account refuses while a paid plan is still running (the server
--      cancels it at the provider first) and removes the family's plan record.
--   8. Deleting a parent account only unlinks a child who has ever been at a school
--      (parent_owned_home_children), so their school work is never deleted with it.
--
-- What does NOT change
--   Existing free or complimentary home rows are left exactly as they are (no row is
--   deleted, cancelled or downgraded by this migration). No progress is touched.
--   Ending access only marks the home row expired; the child's work stays.
--
-- Grants / RLS
--   Both new tables: RLS on, no policies, all privileges revoked from public, anon and
--   authenticated. Only SECURITY DEFINER functions touch them.
--   billing_* functions: EXECUTE for service_role only (the server webhook / checkout
--   routes). Parent functions: EXECUTE for authenticated, each checks the parent role.
--   Internal helpers: no client EXECUTE.
--
-- Rollback (restores the free behaviour; keeps billing history tables)
--   Re-run the create_home_student_for_parent definition from
--   20261201130000_home_levels_before_start.sql, the activate_free_home_access
--   definition from 20260812100000_platform_admin_pa4_identity_parent_home.sql, the
--   delete_my_parent_account definition from 20261216140000_account_deletion_user_id.sql,
--   the parent_owned_home_children definition from 20261216120000_parent_delete_account.sql,
--   and every definition in 20261217100000_move_class_to_home.sql (restores
--   grant_free_home_access, confirm_parent_child_link and the class move), then:
--     drop function public.get_my_home_billing();
--     drop function public.parent_refresh_home_access();
--     drop function public.parent_choose_home_access_child(uuid);
--     drop function public.billing_claim_event(text, text, text);
--     drop function public.billing_finish_event(text, text, text);
--     drop function public.billing_get_account(uuid);
--     drop function public.billing_set_customer(uuid, text, text);
--     drop function public.billing_find_parent(text, text, text);
--     drop function public.billing_apply_subscription(uuid, text, text, text, text, text, text, timestamptz, boolean, timestamptz, boolean, text);
--     drop function public.billing_revoke_subscription(text, text, text);
--     drop function public.home_access_sync_account(uuid);
--     drop function public.home_access_recompute_student(uuid);
--     drop function public.home_access_covered_students(uuid);
--     drop function public.home_access_account_grants(public.home_access_accounts);
--     drop function public.home_plan_child_limit(text);
--   Optionally (loses billing history): alter table public.student_access_entitlements
--   drop column home_access_account_id; drop table public.billing_provider_events;
--   drop table public.home_access_accounts;
--
-- Run after 20261217100000_move_class_to_home.sql.

begin;

create table if not exists public.home_access_accounts (
  id uuid primary key default gen_random_uuid(),
  parent_user_id uuid not null unique references auth.users(id) on delete restrict,
  provider text check (provider in ('stripe', 'apple', 'google', 'manual')),
  provider_customer_id text,
  provider_subscription_id text,
  plan text check (plan in ('child', 'family')),
  -- A plan change already booked for the next renewal (a downgrade).
  scheduled_plan text check (scheduled_plan in ('child', 'family')),
  billing_interval text check (billing_interval in ('month', 'year')),
  -- Provider-neutral: trialing / active / past_due grant access; the rest do not.
  status text not null default 'none'
    check (status in ('none', 'trialing', 'active', 'past_due', 'ended', 'revoked')),
  access_until timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_ends_at timestamptz,
  -- One free trial per family, ever.
  trial_used_at timestamptz,
  -- A refunded or disputed subscription never grants access again. A new one can.
  revoked_subscription_id text,
  revoked_reason text,
  -- Who keeps access when the plan allows fewer children than are linked.
  keep_student_id uuid references public.students(id) on delete set null,
  provider_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'none' or plan is not null)
);

create unique index if not exists home_access_accounts_customer_idx
  on public.home_access_accounts (provider, provider_customer_id)
  where provider_customer_id is not null;
create unique index if not exists home_access_accounts_subscription_idx
  on public.home_access_accounts (provider, provider_subscription_id)
  where provider_subscription_id is not null;

create table if not exists public.billing_provider_events (
  provider text not null check (provider in ('stripe', 'apple', 'google')),
  event_id text not null,
  event_type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts integer not null default 1,
  last_error text,
  primary key (provider, event_id)
);

alter table public.home_access_accounts enable row level security;
alter table public.billing_provider_events enable row level security;
revoke all on public.home_access_accounts, public.billing_provider_events
  from public, anon, authenticated;

alter table public.student_access_entitlements
  add column if not exists home_access_account_id uuid
    references public.home_access_accounts(id) on delete set null;
create index if not exists student_access_home_account_idx
  on public.student_access_entitlements (home_access_account_id)
  where home_access_account_id is not null;

-- ---------------------------------------------------------------------------
-- Rules
-- ---------------------------------------------------------------------------

create or replace function public.home_plan_child_limit(p_plan text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case p_plan when 'child' then 1 when 'family' then 5 else 0 end;
$$;

-- Webhooks can be late; the safety margin only matters if every webhook and the
-- nightly reconciliation fail. Cancel and failed payment are ended by events.
create or replace function public.home_access_account_grants(p_account public.home_access_accounts)
returns boolean
language sql
stable
set search_path = public
as $$
  select p_account.status in ('trialing', 'active', 'past_due')
    and (p_account.access_until is null or p_account.access_until + interval '3 days' > now());
$$;

-- The children a family's plan covers: the chosen child first, then in the order
-- they were linked, up to the plan's limit.
create or replace function public.home_access_covered_students(p_account_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select link.student_id
  from public.home_access_accounts account
  join public.parent_student_links link
    on link.parent_user_id = account.parent_user_id and link.status = 'active'
  join public.students student on student.id = link.student_id
  where account.id = p_account_id
    and public.home_access_account_grants(account)
    and student.archived_at is null
    and coalesce(student.identity_status, 'active') = 'active'
  order by (link.student_id = account.keep_student_id) desc nulls last,
    link.linked_at, link.student_id
  limit public.home_plan_child_limit((select plan from public.home_access_accounts where id = p_account_id));
$$;

-- One child's home row, from every family plan that covers them (a child can have
-- two parents with separate plans). Legacy free or complimentary rows that no plan
-- manages are left alone.
create or replace function public.home_access_recompute_student(p_student_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
  v_row public.student_access_entitlements%rowtype;
  v_billing_status text;
  v_provider text;
  v_reference text;
begin
  select account.* into v_account
  from public.parent_student_links link
  join public.home_access_accounts account on account.parent_user_id = link.parent_user_id
  where link.student_id = p_student_id
    and link.status = 'active'
    and p_student_id in (select public.home_access_covered_students(account.id))
  order by account.access_until desc nulls first, account.created_at
  limit 1;

  select * into v_row from public.student_access_entitlements
  where student_id = p_student_id and access_source = 'home'
  for update;

  if v_account.id is not null then
    if v_account.provider = 'manual' then
      v_billing_status := 'complimentary'; v_provider := null; v_reference := null;
    else
      v_billing_status := case v_account.status when 'trialing' then 'trial' else 'paid' end;
      v_provider := v_account.provider;
      v_reference := v_account.provider_subscription_id;
    end if;

    if v_row.id is not null and v_row.status = 'active'
      and v_row.home_access_account_id is not distinct from v_account.id
      and v_row.billing_status = v_billing_status
      and v_row.subscription_reference is not distinct from v_reference
      and v_row.ends_at is not distinct from v_account.access_until + interval '3 days' then
      return;
    end if;

    insert into public.student_access_entitlements (
      student_id, access_source, status, billing_status, billing_provider,
      subscription_reference, billing_started_at, billing_ended_at, starts_at, ends_at,
      notes, home_access_account_id
    ) values (
      p_student_id, 'home', 'active', v_billing_status, v_provider, v_reference,
      now(), null, now(), v_account.access_until + interval '3 days',
      'RELIQ at Home plan', v_account.id
    )
    on conflict (student_id) where access_source = 'home' do update set
      status = 'active',
      billing_status = excluded.billing_status,
      billing_provider = excluded.billing_provider,
      subscription_reference = excluded.subscription_reference,
      billing_started_at = case
        when student_access_entitlements.status = 'active'
          and student_access_entitlements.home_access_account_id is not null
        then coalesce(student_access_entitlements.billing_started_at, now())
        else now() end,
      billing_ended_at = null,
      starts_at = least(student_access_entitlements.starts_at, now()),
      ends_at = excluded.ends_at,
      notes = excluded.notes,
      home_access_account_id = excluded.home_access_account_id,
      updated_at = now();

    insert into public.student_identity_audit_events (actor_user_id, action, student_id, before_state, after_state)
    values (auth.uid(), 'home_access_billing_changed', p_student_id,
      case when v_row.id is null then null else jsonb_build_object(
        'status', v_row.status, 'billingStatus', v_row.billing_status) end,
      jsonb_build_object('status', 'active', 'billingStatus', v_billing_status,
        'accountId', v_account.id, 'provider', v_account.provider));
    return;
  end if;

  -- Not covered. Only rows a plan manages are ended; legacy grants stay.
  if v_row.id is null or v_row.home_access_account_id is null or v_row.status <> 'active' then
    return;
  end if;

  update public.student_access_entitlements set
    status = 'expired',
    billing_status = 'expired',
    billing_ended_at = now(),
    ends_at = greatest(starts_at, now()),
    updated_at = now()
  where id = v_row.id;

  insert into public.student_identity_audit_events (actor_user_id, action, student_id, before_state, after_state)
  values (auth.uid(), 'home_access_billing_changed', p_student_id,
    jsonb_build_object('status', v_row.status, 'billingStatus', v_row.billing_status),
    jsonb_build_object('status', 'expired', 'billingStatus', 'expired', 'accountId', v_row.home_access_account_id));

  -- A child with no school access left is signed out; one at school keeps learning
  -- there (school hours are a separate, flagged rule).
  if exists (
    select 1 from public.students student
    where student.id = p_student_id and student.class_id is null and student.school_id is null
  ) and not exists (
    select 1 from public.student_access_entitlements school
    where school.student_id = p_student_id and school.access_source = 'school'
      and school.status = 'active' and school.starts_at <= now()
      and (school.ends_at is null or school.ends_at >= now())
  ) then
    update public.student_access_sessions set revoked_at = now()
    where student_id = p_student_id and revoked_at is null;
  end if;
end;
$$;

create or replace function public.home_access_sync_account(p_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_student_id uuid;
begin
  -- Every linked child, plus any child whose row this plan managed before (for
  -- example one whose link has since ended).
  for v_student_id in
    select link.student_id
    from public.home_access_accounts account
    join public.parent_student_links link on link.parent_user_id = account.parent_user_id
    where account.id = p_account_id
    union
    select entitlement.student_id from public.student_access_entitlements entitlement
    where entitlement.home_access_account_id = p_account_id
  loop
    perform public.home_access_recompute_student(v_student_id);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Server-only (service_role): webhooks, checkout, reconciliation
-- ---------------------------------------------------------------------------

-- 'new' to process, 'retry' if an earlier delivery failed part-way, 'duplicate' if
-- it was already processed.
create or replace function public.billing_claim_event(p_provider text, p_event_id text, p_event_type text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_existing public.billing_provider_events%rowtype;
begin
  if coalesce(trim(p_event_id), '') = '' then raise exception 'Event id required'; end if;
  insert into public.billing_provider_events (provider, event_id, event_type)
  values (p_provider, p_event_id, p_event_type)
  on conflict (provider, event_id) do nothing;
  if found then return 'new'; end if;

  select * into v_existing from public.billing_provider_events
  where provider = p_provider and event_id = p_event_id for update;
  if v_existing.processed_at is not null then return 'duplicate'; end if;
  update public.billing_provider_events set attempts = attempts + 1
  where provider = p_provider and event_id = p_event_id;
  return 'retry';
end;
$$;

create or replace function public.billing_finish_event(p_provider text, p_event_id text, p_error text default null)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update public.billing_provider_events set
    processed_at = case when p_error is null then now() else null end,
    last_error = left(p_error, 500)
  where provider = p_provider and event_id = p_event_id;
$$;

-- The family record, created on first use. Only for an active parent account.
create or replace function public.billing_get_account(p_parent_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
begin
  if not exists (
    select 1 from public.user_profiles profile
    where profile.user_id = p_parent_user_id and profile.status = 'active'
  ) then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  insert into public.home_access_accounts (parent_user_id) values (p_parent_user_id)
  on conflict (parent_user_id) do nothing;
  select * into v_account from public.home_access_accounts where parent_user_id = p_parent_user_id;
  return jsonb_build_object(
    'accountId', v_account.id,
    'provider', v_account.provider,
    'customerId', v_account.provider_customer_id,
    'subscriptionId', v_account.provider_subscription_id,
    'status', v_account.status,
    'plan', v_account.plan,
    'hasAccess', public.home_access_account_grants(v_account),
    'trialUsed', v_account.trial_used_at is not null,
    'linkedChildren', (select count(*) from public.parent_student_links link
      join public.students student on student.id = link.student_id
      where link.parent_user_id = p_parent_user_id and link.status = 'active'
        and student.archived_at is null and coalesce(student.identity_status, 'active') = 'active')
  );
end;
$$;

create or replace function public.billing_set_customer(p_parent_user_id uuid, p_provider text, p_customer_id text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update public.home_access_accounts set
    provider = coalesce(provider, p_provider),
    provider_customer_id = p_customer_id,
    updated_at = now()
  where parent_user_id = p_parent_user_id
    and (provider_customer_id is null or provider_customer_id = p_customer_id);
  if not found then raise exception 'This family already has a different billing customer'; end if;
end;
$$;

-- The parent a provider customer or subscription belongs to, if known.
create or replace function public.billing_find_parent(p_provider text, p_customer_id text, p_subscription_id text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select parent_user_id from public.home_access_accounts
  where provider = p_provider
    and ((p_subscription_id is not null and provider_subscription_id = p_subscription_id)
      or (p_customer_id is not null and provider_customer_id = p_customer_id))
  order by (provider_subscription_id = p_subscription_id) desc nulls last
  limit 1;
$$;

-- Applies the provider's current view of one subscription. Callers always pass the
-- state freshly read from the provider, so the order events arrive in doesn't matter.
create or replace function public.billing_apply_subscription(
  p_parent_user_id uuid,
  p_provider text,
  p_customer_id text,
  p_subscription_id text,
  p_plan text,
  p_interval text,
  p_status text,
  p_access_until timestamptz,
  p_cancel_at_period_end boolean,
  p_trial_ends_at timestamptz,
  p_trial_started boolean,
  p_scheduled_plan text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
  v_status text := p_status;
  v_incoming_grants boolean;
begin
  if p_provider not in ('stripe', 'apple', 'google', 'manual') then raise exception 'Unknown provider'; end if;
  if p_plan not in ('child', 'family') then raise exception 'Unknown plan'; end if;
  if p_status not in ('trialing', 'active', 'past_due', 'ended') then raise exception 'Unknown status'; end if;
  if p_scheduled_plan is not null and p_scheduled_plan not in ('child', 'family') then
    raise exception 'Unknown scheduled plan';
  end if;
  if coalesce(trim(p_subscription_id), '') = '' then raise exception 'Subscription id required'; end if;
  -- A deleted parent (account deletion cancels the plan first; late events are ignored).
  if not exists (select 1 from auth.users where id = p_parent_user_id) then
    return jsonb_build_object('applied', false, 'reason', 'unknown_parent');
  end if;

  insert into public.home_access_accounts (parent_user_id) values (p_parent_user_id)
  on conflict (parent_user_id) do nothing;
  select * into v_account from public.home_access_accounts
  where parent_user_id = p_parent_user_id for update;

  if v_account.revoked_subscription_id = p_subscription_id then v_status := 'revoked'; end if;
  v_incoming_grants := v_status in ('trialing', 'active', 'past_due');

  -- An older subscription finishing must not end a newer one that grants access.
  if v_account.provider_subscription_id is not null
    and v_account.provider_subscription_id <> p_subscription_id
    and not v_incoming_grants
    and public.home_access_account_grants(v_account) then
    return jsonb_build_object('applied', false, 'reason', 'superseded');
  end if;

  -- Nightly reconciliation re-sends unchanged state: only re-check the children.
  if v_account.provider = p_provider
    and v_account.provider_subscription_id = p_subscription_id
    and v_account.provider_customer_id is not distinct from coalesce(p_customer_id, v_account.provider_customer_id)
    and v_account.plan = p_plan
    and v_account.billing_interval is not distinct from p_interval
    and v_account.status = v_status
    and v_account.access_until is not distinct from p_access_until
    and v_account.cancel_at_period_end = coalesce(p_cancel_at_period_end, false)
    and v_account.trial_ends_at is not distinct from p_trial_ends_at
    and v_account.scheduled_plan is not distinct from p_scheduled_plan
    and (v_account.trial_used_at is not null or not p_trial_started) then
    perform public.home_access_sync_account(v_account.id);
    return jsonb_build_object('applied', true, 'accountId', v_account.id, 'status', v_status, 'unchanged', true);
  end if;

  update public.home_access_accounts set
    provider = p_provider,
    provider_customer_id = coalesce(p_customer_id, provider_customer_id),
    provider_subscription_id = p_subscription_id,
    plan = p_plan,
    billing_interval = p_interval,
    status = v_status,
    access_until = p_access_until,
    cancel_at_period_end = coalesce(p_cancel_at_period_end, false),
    trial_ends_at = p_trial_ends_at,
    trial_used_at = coalesce(trial_used_at, case when p_trial_started then now() end),
    scheduled_plan = p_scheduled_plan,
    provider_synced_at = now(),
    updated_at = now()
  where id = v_account.id;

  insert into public.platform_admin_audit_log (actor_user_id, action, entity_type, entity_id, before_state, after_state)
  values (null, 'home_billing_synced', 'home_access_account', v_account.id::text,
    jsonb_build_object('status', v_account.status, 'plan', v_account.plan,
      'subscription', v_account.provider_subscription_id, 'accessUntil', v_account.access_until),
    jsonb_build_object('status', v_status, 'plan', p_plan, 'subscription', p_subscription_id,
      'accessUntil', p_access_until, 'provider', p_provider));

  perform public.home_access_sync_account(v_account.id);
  return jsonb_build_object('applied', true, 'accountId', v_account.id, 'status', v_status);
end;
$$;

-- Refund or dispute: access off now. Returns the subscription id so the server can
-- also cancel it at the provider, so the family isn't charged again.
create or replace function public.billing_revoke_subscription(p_provider text, p_customer_id text, p_reason text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
begin
  select * into v_account from public.home_access_accounts
  where provider = p_provider and provider_customer_id = p_customer_id for update;
  if v_account.id is null or v_account.provider_subscription_id is null then return null; end if;

  update public.home_access_accounts set
    status = 'revoked',
    revoked_subscription_id = provider_subscription_id,
    revoked_reason = left(p_reason, 200),
    updated_at = now()
  where id = v_account.id;

  insert into public.platform_admin_audit_log (actor_user_id, action, entity_type, entity_id, before_state, after_state, reason)
  values (null, 'home_billing_revoked', 'home_access_account', v_account.id::text,
    jsonb_build_object('status', v_account.status, 'subscription', v_account.provider_subscription_id),
    jsonb_build_object('status', 'revoked'), left(p_reason, 200));

  perform public.home_access_sync_account(v_account.id);
  return v_account.provider_subscription_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Parent RPCs (authenticated)
-- ---------------------------------------------------------------------------

create or replace function public.get_my_home_billing()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
begin
  perform public.assert_parent_role();
  select * into v_account from public.home_access_accounts where parent_user_id = auth.uid();
  return jsonb_build_object(
    'status', coalesce(v_account.status, 'none'),
    'provider', v_account.provider,
    'plan', v_account.plan,
    'scheduledPlan', v_account.scheduled_plan,
    'interval', v_account.billing_interval,
    'hasAccess', coalesce(public.home_access_account_grants(v_account), false),
    'accessUntil', v_account.access_until,
    'cancelAtPeriodEnd', coalesce(v_account.cancel_at_period_end, false),
    'trialEndsAt', v_account.trial_ends_at,
    'trialUsed', v_account.trial_used_at is not null,
    'hasCustomer', v_account.provider_customer_id is not null,
    'childLimit', public.home_plan_child_limit(v_account.plan),
    'keepStudentId', v_account.keep_student_id,
    'coveredStudentIds', coalesce((select jsonb_agg(covered)
      from public.home_access_covered_students(v_account.id) covered), '[]'::jsonb),
    'linkedChildren', (select count(*) from public.parent_student_links link
      join public.students student on student.id = link.student_id
      where link.parent_user_id = auth.uid() and link.status = 'active'
        and student.archived_at is null and coalesce(student.identity_status, 'active') = 'active')
  );
end;
$$;

-- After linking a child, give them access if the plan has room.
create or replace function public.parent_refresh_home_access()
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account_id uuid;
begin
  perform public.assert_parent_role();
  select id into v_account_id from public.home_access_accounts where parent_user_id = auth.uid();
  if v_account_id is not null then perform public.home_access_sync_account(v_account_id); end if;
end;
$$;

-- Who keeps access once the plan covers fewer children (applies at renewal).
create or replace function public.parent_choose_home_access_child(p_student_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account_id uuid;
begin
  perform public.assert_parent_role();
  if not exists (select 1 from public.parent_student_links where parent_user_id = auth.uid()
    and student_id = p_student_id and status = 'active') then
    raise exception 'Child access denied' using errcode = '42501';
  end if;
  insert into public.home_access_accounts (parent_user_id) values (auth.uid())
  on conflict (parent_user_id) do nothing;
  update public.home_access_accounts set keep_student_id = p_student_id, updated_at = now()
  where parent_user_id = auth.uid() returning id into v_account_id;
  perform public.home_access_sync_account(v_account_id);
end;
$$;

-- Same name and grants as before so older pages keep working, but access now comes
-- only from the family's paid plan.
create or replace function public.activate_free_home_access(p_student_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_account public.home_access_accounts%rowtype;
begin
  perform public.assert_parent_role();
  if not exists (select 1 from public.parent_student_links where parent_user_id = auth.uid()
    and student_id = p_student_id and status = 'active') then
    raise exception 'Child access denied' using errcode = '42501';
  end if;
  select * into v_account from public.home_access_accounts where parent_user_id = auth.uid();
  if v_account.id is not null then perform public.home_access_sync_account(v_account.id); end if;
  if v_account.id is null or p_student_id not in (select public.home_access_covered_students(v_account.id)) then
    raise exception 'Home access needs a RELIQ at Home plan with room for this child.'
      using errcode = 'P0001', hint = 'home_plan_required';
  end if;
  return jsonb_build_object('active', true, 'billingStatus',
    case v_account.status when 'trialing' then 'trial' else 'paid' end);
end;
$$;

-- From 20261201130000_home_levels_before_start.sql: no free access, and the plan's
-- child limit is enforced. The new child gets access straight away if the plan has room.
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
  v_account public.home_access_accounts%rowtype;
  v_linked integer;
  v_limit integer;
  v_home_access boolean;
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

  -- Serialise this family's additions so two at once can't pass the limit.
  insert into public.home_access_accounts (parent_user_id) values (auth.uid())
  on conflict (parent_user_id) do nothing;
  select * into v_account from public.home_access_accounts where parent_user_id = auth.uid() for update;
  select count(*) into v_linked from public.parent_student_links link
  join public.students student on student.id = link.student_id
  where link.parent_user_id = auth.uid() and link.status = 'active'
    and student.archived_at is null and coalesce(student.identity_status, 'active') = 'active';
  v_limit := case when public.home_access_account_grants(v_account)
    then public.home_plan_child_limit(v_account.plan) else public.home_plan_child_limit('family') end;
  if v_linked >= v_limit then
    if v_limit < public.home_plan_child_limit('family') then
      raise exception 'Your plan covers one child. Upgrade to the Family plan to add another.'
        using errcode = 'P0001', hint = 'home_plan_upgrade_required';
    end if;
    raise exception 'A family can have up to five children.'
      using errcode = 'P0001', hint = 'home_plan_full';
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

  perform public.home_access_sync_account(v_account.id);
  v_home_access := exists (
    select 1 from public.student_access_entitlements entitlement
    where entitlement.student_id = v_student_id and entitlement.access_source = 'home'
      and entitlement.status = 'active'
  );

  insert into public.student_identity_audit_events (
    actor_user_id, action, student_id, after_state
  ) values (
    auth.uid(), 'home_student_created', v_student_id,
    jsonb_build_object(
      'username', v_username,
      'schoolYearLevel', p_school_year_level,
      'workingLevel', p_working_level,
      'homeAccess', v_home_access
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
    'homeAccess', v_home_access
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Linking, moving a class home and deleting an account, now plan-aware
-- ---------------------------------------------------------------------------

-- From 20261217100000_move_class_to_home.sql: a linked child gets Home access from
-- the family's plan (if it has room), never free.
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
  -- Home access comes from this family's RELIQ at Home plan, if it has room for the child.
  perform public.home_access_recompute_student(v_student_id);
  return v_preview||jsonb_build_object('linked',true,'linkId',v_link_id);
end;
$$;

-- From 20261217100000_move_class_to_home.sql: moved children get Home access only
-- from a linked family's plan.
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

    -- Home access only from a linked family's plan with room for this child.
    perform public.home_access_recompute_student(v_student.id);
    v_home := exists (
      select 1 from public.student_access_entitlements entitlement
      where entitlement.student_id = v_student.id and entitlement.access_source = 'home'
        and entitlement.status = 'active'
        and (entitlement.ends_at is null or entitlement.ends_at >= now())
    );
    if v_home then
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

-- No callers left: Home access isn't free any more.
drop function if exists public.grant_free_home_access(uuid, text);

-- From 20261216120000_parent_delete_account.sql, plus: a child who has ever been at a school
-- (an enrolment or membership, even an ended one, e.g. a class moved home) is only unlinked
-- when the parent deletes their account, never deleted, so a year of school work is kept.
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
      where membership.student_id = link.student_id
    )
    and not exists (
      select 1 from public.class_enrollments enrolment
      where enrolment.student_id = link.student_id
    );
$$;
revoke all on function public.parent_owned_home_children(uuid) from public, anon, authenticated;

-- From 20261216140000_account_deletion_user_id.sql: refuses while a paid plan is still
-- running, and removes the family's plan record before the sign-in.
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
  v_account_id uuid;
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
  -- A paid plan is cancelled at the provider first (app/api/parent/delete-account), so a
  -- deleted family is never charged again.
  if exists (
    select 1 from public.home_access_accounts account
    where account.parent_user_id = v_user
      and account.provider in ('stripe', 'apple', 'google')
      and account.status in ('trialing', 'active', 'past_due')
  ) then
    raise exception 'Your RELIQ at Home plan is still running. Please try again in a moment.'
      using errcode = 'P0001', hint = 'home_plan_active';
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

  -- The family plan record goes too. Children it covered who stay (school or shared
  -- children) lose that cover; any other family's plan still counts for them.
  update public.home_access_accounts set status = 'ended', updated_at = now()
  where parent_user_id = v_user and plan is not null
  returning id into v_account_id;
  if v_account_id is not null then perform public.home_access_sync_account(v_account_id); end if;
  delete from public.home_access_accounts where parent_user_id = v_user;

  delete from auth.users where id = v_user;

  return jsonb_build_object('deleted', true, 'childrenDeleted', v_deleted, 'childrenUnlinked', v_unlinked);
end;
$$;

revoke all on function public.home_plan_child_limit(text) from public, anon, authenticated;
revoke all on function public.home_access_account_grants(public.home_access_accounts) from public, anon, authenticated;
revoke all on function public.home_access_covered_students(uuid) from public, anon, authenticated;
revoke all on function public.home_access_recompute_student(uuid) from public, anon, authenticated;
revoke all on function public.home_access_sync_account(uuid) from public, anon, authenticated;

revoke all on function public.billing_claim_event(text, text, text) from public, anon, authenticated;
revoke all on function public.billing_finish_event(text, text, text) from public, anon, authenticated;
revoke all on function public.billing_get_account(uuid) from public, anon, authenticated;
revoke all on function public.billing_set_customer(uuid, text, text) from public, anon, authenticated;
revoke all on function public.billing_find_parent(text, text, text) from public, anon, authenticated;
revoke all on function public.billing_apply_subscription(uuid, text, text, text, text, text, text, timestamptz, boolean, timestamptz, boolean, text) from public, anon, authenticated;
revoke all on function public.billing_revoke_subscription(text, text, text) from public, anon, authenticated;
grant execute on function public.billing_claim_event(text, text, text) to service_role;
grant execute on function public.billing_finish_event(text, text, text) to service_role;
grant execute on function public.billing_get_account(uuid) to service_role;
grant execute on function public.billing_set_customer(uuid, text, text) to service_role;
grant execute on function public.billing_find_parent(text, text, text) to service_role;
grant execute on function public.billing_apply_subscription(uuid, text, text, text, text, text, text, timestamptz, boolean, timestamptz, boolean, text) to service_role;
grant execute on function public.billing_revoke_subscription(text, text, text) to service_role;

revoke all on function public.get_my_home_billing() from public, anon;
revoke all on function public.parent_refresh_home_access() from public, anon;
revoke all on function public.parent_choose_home_access_child(uuid) from public, anon;
revoke all on function public.activate_free_home_access(uuid) from public, anon;
revoke all on function public.create_home_student_for_parent(text, text, text, text, text) from public, anon;
grant execute on function public.get_my_home_billing() to authenticated;
grant execute on function public.parent_refresh_home_access() to authenticated;
grant execute on function public.parent_choose_home_access_child(uuid) to authenticated;
grant execute on function public.activate_free_home_access(uuid) to authenticated;
grant execute on function public.create_home_student_for_parent(text, text, text, text, text) to authenticated;
revoke all on function public.confirm_parent_child_link(text, text, text) from public, anon;
revoke all on function public.platform_owner_move_class_to_home(uuid, text) from public, anon;
revoke all on function public.delete_my_parent_account(text) from public, anon;
grant execute on function public.confirm_parent_child_link(text, text, text) to authenticated;
grant execute on function public.platform_owner_move_class_to_home(uuid, text) to authenticated;
grant execute on function public.delete_my_parent_account(text) to authenticated;

commit;
