-- Website sign-ups: save the name people give when they join the waitlist.
--
-- The full_name column already exists, but website_join_list only filled it for
-- school enquiries and dropped it for the email lists. It now saves it for every
-- list. Someone already on a list without a name can add one by joining again.
-- The name stays optional here, so the site works whichever is updated first;
-- the site's own form requires it for the waitlist.
--
-- Security: same signature, grants and throttle. The table stays closed to the
-- site's key, and a name that is already saved can't be changed from the site.
-- Data: no existing rows change. Unsubscribing still deletes the whole row.
-- Rollback: restore website_join_list from 20261130120000.

begin;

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
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
  v_token uuid;
begin
  if v_list not in ('waitlist', 'store', 'literacy', 'school_enquiry') then
    raise exception 'Unknown list' using errcode = '22023';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  if v_list = 'school_enquiry' and (
    v_name is null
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
      v_name, nullif(btrim(coalesce(p_role, '')), ''),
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
    -- Someone who joined before names were asked for can add theirs. A saved name never changes.
    update public.website_signups s
    set full_name = v_name, updated_at = now()
    where s.list = v_list and s.email_normalized = v_email
      and s.full_name is null and v_name is not null;
    return query select 'already'::text, null::uuid;
    return;
  end if;

  v_token := public.website_unsubscribe_token(v_email);
  insert into public.website_signups (list, email, full_name, role, source_page, client_key, unsubscribe_token)
  values (v_list, v_email, v_name, nullif(btrim(coalesce(p_role, '')), ''), left(p_source_page, 200), v_client, v_token);
  return query select 'joined'::text, v_token;
end;
$$;

commit;
