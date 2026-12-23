-- Service-only coordination between the Checkout return page and Stripe retries.
-- Rollback after reverting the app: drop function public.claim_home_trial_mail(text,text,boolean);
-- drop table public.home_trial_mail; (loses only short-lived delivery state).
create table public.home_trial_mail (
  session_hash text primary key,
  recipient_hash text not null,
  requested_at timestamptz not null default now(),
  state text not null check (state in ('sending','sent','failed')),
  method text not null check (method in ('code','link'))
);
create index home_trial_mail_recipient on public.home_trial_mail(recipient_hash, requested_at);
alter table public.home_trial_mail enable row level security;
revoke all on public.home_trial_mail from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.home_trial_mail to service_role;

create function public.claim_home_trial_mail(p_session text,p_recipient text,p_resend boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare
  prior public.home_trial_mail%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_recipient, 0));
  delete from public.home_trial_mail where requested_at < now() - interval '25 hours';
  select * into prior from public.home_trial_mail where session_hash=p_session;
  if prior.state='sent' and not p_resend then return prior.method; end if;
  if prior.state='sending' and prior.requested_at > now()-interval '60 seconds' then return 'pending'; end if;
  if exists(select 1 from public.home_trial_mail where recipient_hash=p_recipient and requested_at > now()-interval '60 seconds')
    then return 'wait'; end if;
  insert into public.home_trial_mail(session_hash, recipient_hash, state, method)
    values(p_session,p_recipient,'sending','code')
    on conflict(session_hash) do update set state='sending', requested_at=now();
  return 'send';
end;
$$;
revoke all on function public.claim_home_trial_mail(text,text,boolean) from public, anon, authenticated;
grant execute on function public.claim_home_trial_mail(text,text,boolean) to service_role;
