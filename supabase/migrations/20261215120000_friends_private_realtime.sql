-- Friends live features on private Realtime channels.
--
-- Production allows private channels only (the October screen-sharing lockdown, see
-- docs/SCREEN_SHARING_RETIREMENT.md), so the public channels used for friends were refused: every friend
-- showed NOT ONLINE, KNOCK stayed grey, visitors could not see each other and live battles had no scores.
-- The app now joins these as private channels (lib/battles.ts, lib/world-together.ts) and this lets
-- exactly three channel families through, nothing else:
--   online:<student uuid>  presence  (who is on; only friends know the id; join also reads broadcast)
--   world:<student uuid>   broadcast (explorer positions and knock/answer nudges in one world)
--   battle:<battle uuid>   broadcast (live battle scores)
-- Students sign in with a RELIQ session token, not Supabase Auth, so they join as anon. Who may visit,
-- build or battle is still checked by the *_secure functions; these channels carry only positions,
-- first names, outfits and scores. Screen topics and every other channel stay closed.
-- Safe to run more than once.

begin;

-- p_send: sending (presence track, broadcast send) rather than joining and receiving. Realtime checks
-- broadcast read on every private join, so online: may be read as broadcast but only sends presence.
create or replace function public.is_friends_realtime_message(p_topic text, p_extension text, p_send boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_topic ~ '^online:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then p_extension = 'presence' or (p_extension = 'broadcast' and not p_send)
    when p_topic ~ '^(world|battle):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then p_extension = 'broadcast'
    else false
  end;
$$;
grant execute on function public.is_friends_realtime_message(text, text, boolean) to anon, authenticated;

drop policy if exists "RELIQ friends realtime receive" on realtime.messages;
create policy "RELIQ friends realtime receive"
on realtime.messages for select to anon, authenticated
using (public.is_friends_realtime_message(realtime.topic(), extension, false));

drop policy if exists "RELIQ friends realtime send" on realtime.messages;
create policy "RELIQ friends realtime send"
on realtime.messages for insert to anon, authenticated
with check (public.is_friends_realtime_message(realtime.topic(), extension, true));

-- If the screen-sharing lockdown policies were applied (supabase/manual/screen-sharing-retirement),
-- they deny every send and every receive except Live Class. Restrictive policies win over the ones
-- above, so carve the friends channels out of them, keeping everything else exactly as it was.
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages'
             and policyname = 'RELIQ browser realtime publishing denied') then
    drop policy "RELIQ browser realtime publishing denied" on realtime.messages;
    create policy "RELIQ browser realtime publishing denied"
    on realtime.messages as restrictive for insert to anon, authenticated
    with check (public.is_friends_realtime_message(realtime.topic(), extension, true));
  end if;

  if exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages'
             and policyname = 'RELIQ browser realtime receive boundary') then
    drop policy "RELIQ browser realtime receive boundary" on realtime.messages;
    create policy "RELIQ browser realtime receive boundary"
    on realtime.messages as restrictive for select to anon, authenticated
    using (
      public.is_friends_realtime_message(realtime.topic(), extension, false)
      or (
        extension = 'broadcast'
        and case
          when current_user = 'authenticated'
            and realtime.topic() ~ '^live-class-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then public.can_view_class(substring(realtime.topic() from 12)::uuid)
          else false
        end
      )
    );
  end if;
end;
$$;

commit;
