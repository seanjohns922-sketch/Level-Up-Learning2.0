-- Realm Quests in all six realms (Sean, 8 Dec 2026).
--
-- 20261208120000_realm_quests.sql opened the realm quests with Number Nexus only; the other five realms showed
-- "Realm quests coming soon" because realm_quest_list() listed no quests for them. This file lists their quests,
-- three per realm in a fixed mix (one explore quest of the realm's own, Banish the Fog, help a villager):
--   number       crystal_hunt,   banish_fog, help_villager   (unchanged)
--   measurement  beat_the_clock, banish_fog, help_villager
--   pattern      sealed_gate,    banish_fog, help_villager
--   statistics   explorer_map,   banish_fog, help_villager
--   chance       clover_hunt,    banish_fog, help_villager
--   space        star_hunt,      banish_fog, help_villager
-- The rules are the same everywhere and unchanged: a realm's quests open after a lesson in THAT realm that
-- Melbourne day (realm_quest_lesson), +25 XP once per quest per day, the first quest in a realm earns its badge,
-- and a badge in all six realms pays the Realm Master +500 once (complete_realm_quest_secure, unchanged).
--
-- Schema: none. Only public.realm_quest_list(text) is replaced (create or replace, same signature, same
--   language sql / immutable / search_path = public). No table, column, policy or other function changes.
-- Grants: unchanged. realm_quest_list stays revoked from public, anon and authenticated (it is reached only
--   through the security-definer RPCs); the revoke is repeated below because create or replace keeps the
--   existing privileges anyway. get_realm_quests_secure and complete_realm_quest_secure keep their grants.
-- Data: none changed. Students simply see, and can be paid for, the five new realms' quests from now on.
--   student_realm_quest_completions.quest_id already accepts any '^[a-z_]{1,40}$' id.
-- Before this file runs, the app shows those five realms as "coming soon" (it shows only quests the server
-- lists), so the app release and this file can go out in either order.
--
-- Rollback (back to Number Nexus only; nothing else to undo):
--   create or replace function public.realm_quest_list(p_realm text)
--   returns text[] language sql immutable set search_path = public as $$
--     select case p_realm
--       when 'number' then array['crystal_hunt', 'banish_fog', 'help_villager']
--       else array[]::text[] end;
--   $$;
--   revoke all on function public.realm_quest_list(text) from public, anon, authenticated;
-- Completions and XP already earned in the five realms stay in the ledger and still count towards badges and
-- Realm Master; to take them back too, see the XP rollback notes in 20261208120000_realm_quests.sql and limit
-- them to realm_id <> 'number'.

begin;

-- A realm's quests, in the order they are shown.
create or replace function public.realm_quest_list(p_realm text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case p_realm
    when 'number' then array['crystal_hunt', 'banish_fog', 'help_villager']
    when 'measurement' then array['beat_the_clock', 'banish_fog', 'help_villager']
    when 'pattern' then array['sealed_gate', 'banish_fog', 'help_villager']
    when 'statistics' then array['explorer_map', 'banish_fog', 'help_villager']
    when 'chance' then array['clover_hunt', 'banish_fog', 'help_villager']
    when 'space' then array['star_hunt', 'banish_fog', 'help_villager']
    else array[]::text[] end;
$$;

revoke all on function public.realm_quest_list(text) from public, anon, authenticated;

commit;
