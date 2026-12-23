-- Staging only. Apply after both 17 December billing migrations in a single transaction.
-- Retain legacy flat family limits until reconciliation. No RLS or table grants change.
-- Roll back with the pre-migration snapshot, preserving a copy of licence selections.
begin;
alter table public.home_access_accounts
  add column if not exists licence_count integer check (licence_count between 1 and 5),
  add column if not exists scheduled_quantity integer check (scheduled_quantity between 1 and 4),
  add column if not exists preferred_children uuid[] not null default '{}';
update public.home_access_accounts set licence_count = public.home_plan_child_limit(plan)
where plan is not null and licence_count is null;

create or replace function public.home_access_account_grants(p_account public.home_access_accounts)
returns boolean
language sql
stable
set search_path = public
as $$
  select p_account.status in ('trialing', 'active', 'past_due')
    and (p_account.access_until > now() or (p_account.access_until is null and p_account.provider = 'manual'));
$$;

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
  order by array_position(account.preferred_children, link.student_id) nulls last,
    (link.student_id = account.keep_student_id) desc nulls last,
    link.linked_at, link.student_id
  limit coalesce((select licence_count from public.home_access_accounts where id = p_account_id), 0);
$$;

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
      and v_row.ends_at is not distinct from v_account.access_until then
      return;
    end if;

    insert into public.student_access_entitlements (
      student_id, access_source, status, billing_status, billing_provider,
      subscription_reference, billing_started_at, billing_ended_at, starts_at, ends_at,
      notes, home_access_account_id
    ) values (
      p_student_id, 'home', 'active', v_billing_status, v_provider, v_reference,
      now(), null, now(), v_account.access_until,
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
    'childLimit', coalesce(v_account.licence_count, 0),
    'scheduledQuantity', v_account.scheduled_quantity,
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
    then coalesce(v_account.licence_count, 0) else public.home_plan_child_limit('family') end;
  if v_linked >= v_limit then
    if v_limit < public.home_plan_child_limit('family') then
      if v_limit > 1 then
        raise exception 'Add a licence before adding another child.'
          using errcode = 'P0001', hint = 'home_plan_upgrade_required';
      end if;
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


-- Only reorder already covered children. Never send child identifiers to Stripe.
create or replace function public.parent_prioritise_home_children(p_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare
  account_id uuid;
begin
  perform public.assert_parent_role();
  select id into account_id from public.home_access_accounts where parent_user_id = auth.uid() for update;
  if account_id is null or p_ids is null or cardinality(p_ids) > 5
    or cardinality(p_ids) <> (select count(distinct id) from unnest(p_ids) id)
    or exists (select unnest(p_ids) except select public.home_access_covered_students(account_id)) then
    raise exception 'Child access denied';
  end if;
  update public.home_access_accounts set preferred_children = p_ids, updated_at = now() where id = account_id;
end;
$$;
revoke all on function public.parent_prioritise_home_children(uuid[]) from public, anon;
grant execute on function public.parent_prioritise_home_children(uuid[]) to authenticated;

drop function if exists public.billing_apply_subscription(uuid,text,text,text,text,text,text,timestamptz,boolean,timestamptz,boolean,text);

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
  p_scheduled_plan text,
  p_quantity integer,
  p_scheduled_quantity integer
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
  if p_quantity is null or (p_plan = 'child' and p_quantity <> 1)
    or (p_plan = 'family' and p_quantity not between 2 and 5) then
    raise exception 'Invalid licence count';
  end if;
  if (p_scheduled_plan is null) <> (p_scheduled_quantity is null)
    or p_scheduled_quantity >= p_quantity or p_scheduled_quantity < 1
    or (p_scheduled_plan = 'child') <> (p_scheduled_quantity = 1) then
    raise exception 'Invalid scheduled licence count';
  end if;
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

  -- Repeated failures must never extend a grace period.
  if v_status = 'past_due' then
    if p_access_until is null then raise exception 'Missing grace deadline'; end if;
    p_access_until := least(p_access_until, now() + interval '168 hours');
    if v_account.provider_subscription_id = p_subscription_id and v_account.status = 'past_due' then
      p_access_until := least(v_account.access_until, p_access_until);
    end if;
  end if;

  -- Nightly reconciliation re-sends unchanged state: only re-check the children.
  if v_account.provider = p_provider
    and v_account.provider_subscription_id = p_subscription_id
    and v_account.provider_customer_id is not distinct from coalesce(p_customer_id, v_account.provider_customer_id)
    and v_account.licence_count = p_quantity
    and v_account.scheduled_quantity is not distinct from p_scheduled_quantity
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
    licence_count = p_quantity,
    scheduled_quantity = p_scheduled_quantity,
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
    jsonb_build_object('quantity', v_account.licence_count, 'status', v_account.status, 'plan', v_account.plan,
      'subscription', v_account.provider_subscription_id, 'accessUntil', v_account.access_until),
    jsonb_build_object('quantity', p_quantity, 'status', v_status, 'plan', p_plan, 'subscription', p_subscription_id,
      'accessUntil', p_access_until, 'provider', p_provider));

  perform public.home_access_sync_account(v_account.id);
  return jsonb_build_object('applied', true, 'accountId', v_account.id, 'status', v_status);
end;
$$;

revoke all on function public.billing_apply_subscription(uuid,text,text,text,text,text,text,timestamptz,boolean,timestamptz,boolean,text,integer,integer) from public, anon, authenticated;
grant execute on function public.billing_apply_subscription(uuid,text,text,text,text,text,text,timestamptz,boolean,timestamptz,boolean,text,integer,integer) to service_role;
commit;
