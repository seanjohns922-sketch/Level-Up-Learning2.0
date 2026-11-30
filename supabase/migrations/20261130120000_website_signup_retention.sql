-- Website sign-ups: make what is kept match the reliq.au Privacy Policy.
--
--   * Unsubscribing deletes the address from the waitlist, store and literacy
--     lists. It used to only flag the rows. School enquiries are separate and stay.
--   * An address always gets the same unsubscribe token, so after leaving and
--     joining again the link in an older email still works. The token is a hash
--     of the address and a secret that never leaves the database.
--   * A daily job clears the IP hash within 30 days, and deletes a list within
--     6 months of the thing it was waiting for opening. Nothing is deleted from a
--     list until its opening date is recorded, for example at launch:
--       insert into website_list_openings (list, opened_on) values ('waitlist', '2027-01-27');
--
-- Security: the two new tables and the two helper functions are closed to anon and
-- authenticated. website_join_list and website_unsubscribe keep their signatures
-- and grants, so the site works whichever is updated first.
-- Data: deletes list rows already flagged as unsubscribed, then drops the flag
-- column. Other rows keep the token already sent in their confirmation email.
-- Rollback: unschedule 'reliq-website-signup-purge' and restore the functions and
-- column from 20261127100000. Deleted rows cannot be restored.

begin;

create extension if not exists pg_cron with schema pg_catalog;

create table public.website_signup_secret (
  only_row boolean primary key default true check (only_row),
  token_secret text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
insert into public.website_signup_secret default values;
comment on table public.website_signup_secret is
  'One row: the secret behind unsubscribe tokens. Changing it breaks the links in emails already sent to people who later rejoin.';

create table public.website_list_openings (
  list text primary key check (list in ('waitlist', 'store', 'literacy')),
  opened_on date not null
);
comment on table public.website_list_openings is
  'When the thing each list was waiting for opened. The list is deleted within 6 months of this date.';

alter table public.website_signup_secret enable row level security;
alter table public.website_list_openings enable row level security;
revoke all on public.website_signup_secret, public.website_list_openings from public, anon, authenticated;

-- One address can now have the same token on several lists.
alter table public.website_signups drop constraint website_signups_unsubscribe_token_key;
create index website_signups_token_idx on public.website_signups (unsubscribe_token);

delete from public.website_signups where list <> 'school_enquiry' and unsubscribed_at is not null;
alter table public.website_signups drop column unsubscribed_at;

create function public.website_unsubscribe_token(p_email text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select substr(encode(sha256(convert_to(s.token_secret || ':' || lower(btrim(p_email)), 'UTF8')), 'hex'), 1, 32)::uuid
  from public.website_signup_secret s;
$$;

create or replace function public.website_join_list(
  p_list text,
  p_email text,
  p_source_page text default null,
  p_client_key text default null,
  p_full_name text default null,
  p_role text default null,
  p_school_name text default null,
  p_phone text default null,
  p_state text default null,
  p_student_count integer default null,
  p_message text default null
)
returns table (status text, unsubscribe_token uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_list text := btrim(coalesce(p_list, ''));
  v_client text := nullif(btrim(coalesce(p_client_key, '')), '');
  v_token uuid;
begin
  if v_list not in ('waitlist', 'store', 'literacy', 'school_enquiry') then
    raise exception 'Unknown list' using errcode = '22023';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  if v_list = 'school_enquiry' and (
    nullif(btrim(coalesce(p_full_name, '')), '') is null
    or nullif(btrim(coalesce(p_school_name, '')), '') is null
  ) then
    raise exception 'Name and school are required' using errcode = '22023';
  end if;

  -- Throttle: 8 sign-ups an hour from one sender, 300 every 10 minutes site-wide.
  perform pg_advisory_xact_lock(hashtext('website_join_list'));
  if v_client is not null and (
    select count(*) from public.website_signups s
    where s.client_key = v_client and s.created_at > now() - interval '1 hour'
  ) >= 8 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;
  if (
    select count(*) from public.website_signups s
    where s.created_at > now() - interval '10 minutes'
  ) >= 300 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  if v_list = 'school_enquiry' then
    insert into public.website_signups as s (
      list, email, full_name, role, school_name, phone, state, student_count, message, source_page, client_key
    ) values (
      v_list, v_email,
      nullif(btrim(p_full_name), ''), nullif(btrim(coalesce(p_role, '')), ''),
      nullif(btrim(p_school_name), ''), nullif(btrim(coalesce(p_phone, '')), ''),
      nullif(btrim(coalesce(p_state, '')), ''), p_student_count,
      nullif(btrim(coalesce(p_message, '')), ''), left(p_source_page, 200), v_client
    )
    returning s.unsubscribe_token into v_token;
    return query select 'received'::text, v_token;
    return;
  end if;

  if exists (
    select 1 from public.website_signups s where s.list = v_list and s.email_normalized = v_email
  ) then
    return query select 'already'::text, null::uuid;
    return;
  end if;

  v_token := public.website_unsubscribe_token(v_email);
  insert into public.website_signups (list, email, role, source_page, client_key, unsubscribe_token)
  values (v_list, v_email, nullif(btrim(coalesce(p_role, '')), ''), left(p_source_page, 200), v_client, v_token);
  return query select 'joined'::text, v_token;
end;
$$;

create or replace function public.website_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.website_signups s
  where s.list <> 'school_enquiry'
    and s.email_normalized in (
      select t.email_normalized from public.website_signups t
      where t.unsubscribe_token = p_token and t.list <> 'school_enquiry'
    );
  return found;
end;
$$;

comment on function public.website_unsubscribe is
  'Deletes the address that owns this token from the waitlist, store and literacy lists. Returns false when there is nothing to delete. School enquiries stay.';

create function public.website_purge_signups()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The job is daily, so each limit is a day early: never over 30 days or 6 months.
  update public.website_signups
  set client_key = null
  where client_key is not null and created_at < now() - interval '29 days';

  delete from public.website_signups s
  using public.website_list_openings o
  where o.list = s.list
    and (o.opened_on + interval '6 months' - interval '1 day')::date <= (timezone('Australia/Melbourne', now()))::date;
end;
$$;

comment on function public.website_purge_signups is
  'Daily: clears IP hashes within 30 days, and deletes a list within 6 months of its opening date.';

revoke all on function public.website_unsubscribe_token(text) from public, anon, authenticated;
revoke all on function public.website_purge_signups() from public, anon, authenticated;

-- 17:00 UTC is overnight in Australia.
select cron.schedule('reliq-website-signup-purge', '0 17 * * *', 'select public.website_purge_signups();');

commit;
