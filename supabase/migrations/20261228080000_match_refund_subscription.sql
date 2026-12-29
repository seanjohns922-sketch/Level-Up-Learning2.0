-- Fail closed for old callers. Match both IDs under the same lock as revocation.
drop function if exists public.billing_revoke_subscription(text, text, text);

create or replace function public.billing_revoke_subscription(p_provider text, p_customer_id text, p_subscription_id text, p_reason text)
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
  where provider = p_provider and provider_customer_id = p_customer_id
    and provider_subscription_id = p_subscription_id
  for update;
  if v_account.id is null or v_account.provider_subscription_id is null then return null; end if;

  -- A retry may still need to finish cancellation at Stripe.
  if v_account.status = 'revoked' then return v_account.provider_subscription_id; end if;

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

revoke all on function public.billing_revoke_subscription(text, text, text, text) from public, anon, authenticated;
grant execute on function public.billing_revoke_subscription(text, text, text, text) to service_role;
