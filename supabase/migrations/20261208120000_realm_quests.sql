-- Realm Quests (agreed with Sean 7–8 Dec 2026).
--
-- Each maths realm has three daily realm quests. They open once the student has finished a lesson in that
-- realm that Melbourne day, and reset at midnight (the same day as the daily quests). Number Nexus has the
-- first three (crystal_hunt, banish_fog, help_villager); the other five realms are "coming soon" until their
-- quest ids are added to realm_quest_list() by a later migration.
--   * Each quest pays +25 XP, once per quest per day. No daily cap.
--   * The realm badge is earned by the first realm quest in a realm and grows with the total done there
--     (Explorer 1, Bronze 10, Silver 25, Gold 50, Legendary 100). The stages are worked out on screen
--     from the total this file returns; nothing about stages is stored.
--   * A badge in all six realms makes the student a Realm Master: +500 XP, once ever.
--
-- What counts is worked out here from rows only the server writes:
--   * the opening lesson is a completed student_lesson_attempts row for the realm, saved (created_at) that
--     Melbourne day. Those rows are written only by complete_realm_lesson, a security-definer RPC.
--   * The device says when a quest is finished (as it does for lesson marks); the server checks the quest is
--     one of the realm's quests, that it is today, that the realm is open today, and pays each quest once.
--
-- Schema: one new table, student_realm_quest_completions (student, realm, quest, Melbourne day,
--   completed_at), unique per student/realm/quest/day, deleted with the student. RLS is on with no policies
--   and every table privilege is revoked from anon and authenticated, so the app reaches it only through the
--   functions below. No existing table or column changes.
-- Grants: get_realm_quests_secure (read: the student's own session, their teacher, a linked parent) and
--   complete_realm_quest_secure (write: the student's own session or their teacher; a parent link alone is
--   not enough) are granted to anon and authenticated, as the student login runs under anon with the
--   validated x-student-session header. The helpers are revoked from public, anon and authenticated.
--   All functions are security definer with search_path = public.
-- Data: none changed. XP is paid with the existing ledger helper xp_reward_pay
--   (20261127130000_xp_quests_and_milestones.sql) into student_economy_transactions, one row per reward:
--     realm_quest   'realm_quest:<day>:<realm>:<quest>'   +25
--     realm_master  'realm_master'                        +500 (the row is the "Realm Master" flag)
--   and added to student_economy_wallets.xp_earned, as the daily quests are.
-- Before this file runs, the app finds the two RPCs missing and hides realm quests; nothing else changes.
--
-- Rollback (run in one transaction):
--   begin;
--   drop function if exists public.complete_realm_quest_secure(uuid, text, text, date);
--   drop function if exists public.get_realm_quests_secure(uuid);
--   drop function if exists public.realm_quest_state(uuid, date);
--   drop function if exists public.realm_quest_lesson(uuid, text, date);
--   drop function if exists public.realm_quest_list(text);
--   drop table if exists public.student_realm_quest_completions;
--   commit;
-- XP already paid stays in the ledger and the wallet. To take it back as well (before dropping the table):
--   update public.student_economy_wallets w set xp_earned = w.xp_earned - t.xp, updated_at = now()
--   from (select student_id, sum(xp_delta)::integer as xp from public.student_economy_transactions
--         where source_type in ('realm_quest', 'realm_master') group by student_id) t
--   where w.student_id = t.student_id;
--   delete from public.student_economy_transactions where source_type in ('realm_quest', 'realm_master');
--   (A student who has already spent that XP would fail the wallet's xp_spent <= xp_earned check; leave them.)

begin;

create table if not exists public.student_realm_quest_completions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  realm_id text not null check (realm_id in ('number', 'measurement', 'pattern', 'statistics', 'chance', 'space')),
  quest_id text not null check (quest_id ~ '^[a-z_]{1,40}$'),
  quest_day date not null,
  completed_at timestamptz not null default now(),
  unique (student_id, realm_id, quest_id, quest_day)
);

create index if not exists student_realm_quest_completions_student_idx
  on public.student_realm_quest_completions(student_id, realm_id);

alter table public.student_realm_quest_completions enable row level security;
revoke all on table public.student_realm_quest_completions from public, anon, authenticated;

-- A realm's quests, in the order they are shown. Empty: that realm's quests are coming soon.
create or replace function public.realm_quest_list(p_realm text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case p_realm
    when 'number' then array['crystal_hunt', 'banish_fog', 'help_villager']
    else array[]::text[] end;
$$;

-- The lesson that opened a realm's quests on a day: the last lesson finished in that realm that Melbourne day
-- (its level and week choose the Fog's questions). Null: the realm's quests are still locked that day.
create or replace function public.realm_quest_lesson(p_student_id uuid, p_realm text, p_day date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('level', a.working_level, 'week', a.week, 'lesson', a.lesson)
  from public.student_lesson_attempts a
  where a.student_id = p_student_id and a.realm_id = p_realm and a.completed
    and a.created_at >= p_day::timestamp at time zone 'Australia/Melbourne'
    and a.created_at < (p_day + 1)::timestamp at time zone 'Australia/Melbourne'
  order by a.created_at desc
  limit 1;
$$;

-- Every realm's quests on a day: which are done, whether the realm is open, the lesson that opened it and
-- the realm's all-time total (the badge stage). Plus whether the student is a Realm Master.
create or replace function public.realm_quest_state(p_student_id uuid, p_day date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'day', p_day,
    'xp', 25,
    'masterXp', 500,
    'realms', (
      select jsonb_agg(jsonb_build_object(
        'realm', r.realm,
        'quests', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', q.quest,
            'done', exists (
              select 1 from public.student_realm_quest_completions c
              where c.student_id = p_student_id and c.realm_id = r.realm and c.quest_id = q.quest and c.quest_day = p_day
            )
          ) order by q.n), '[]'::jsonb)
          from unnest(public.realm_quest_list(r.realm)) with ordinality as q(quest, n)
        ),
        'lesson', public.realm_quest_lesson(p_student_id, r.realm, p_day),
        'total', (
          select count(*) from public.student_realm_quest_completions c
          where c.student_id = p_student_id and c.realm_id = r.realm
        )
      ) order by r.n)
      from unnest(array['number', 'measurement', 'pattern', 'statistics', 'chance', 'space']) with ordinality as r(realm, n)
    ),
    'realmMaster', exists (
      select 1 from public.student_economy_transactions t
      where t.student_id = p_student_id and t.source_type = 'realm_master' and t.source_key = 'realm_master'
    )
  );
$$;

-- Today's realm quests for a student (their own session, their teacher or a linked parent). Pays nothing.
create or replace function public.get_realm_quests_secure(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_student_read(p_student_id);
  return public.realm_quest_state(p_student_id, (timezone('Australia/Melbourne', now()))::date);
end;
$$;

-- Marks one of today's realm quests done and pays it (+25, once), then the Realm Master reward (+500, once
-- ever) when all six realms have a badge. Asking again for a quest already done pays nothing.
-- p_day is the day the device showed the quest on; a quest from a day that has ended is refused.
create or replace function public.complete_realm_quest_secure(p_student_id uuid, p_realm text, p_quest text, p_day date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Australia/Melbourne', now()))::date;
  v_inserted integer;
  v_quest_xp integer := 0;
  v_master boolean := false;
  v_badged integer;
begin
  perform public.assert_student_write(p_student_id);
  if p_day is distinct from v_today then
    raise exception 'That realm quest was for another day' using errcode = '22023';
  end if;
  if p_quest is null or not (p_quest = any(public.realm_quest_list(p_realm))) then
    raise exception 'Unknown realm quest' using errcode = '22023';
  end if;
  if public.realm_quest_lesson(p_student_id, p_realm, v_today) is null then
    raise exception 'Realm quests open after a lesson in this realm today' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_student_id::text), hashtext('realm_quests'));

  insert into public.student_realm_quest_completions(student_id, realm_id, quest_id, quest_day)
  values (p_student_id, p_realm, p_quest, v_today)
  on conflict (student_id, realm_id, quest_id, quest_day) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 and public.xp_reward_pay(p_student_id, 'realm_quest', format('realm_quest:%s:%s:%s', v_today, p_realm, p_quest), 25,
    jsonb_build_object('day', v_today, 'realm', p_realm, 'quest', p_quest)) then
    v_quest_xp := 25;
  end if;

  select count(distinct c.realm_id) into v_badged from public.student_realm_quest_completions c
  where c.student_id = p_student_id and c.realm_id in ('number', 'measurement', 'pattern', 'statistics', 'chance', 'space');
  if v_badged >= 6 and public.xp_reward_pay(p_student_id, 'realm_master', 'realm_master', 500, jsonb_build_object('day', v_today)) then
    v_master := true;
  end if;

  if v_quest_xp > 0 or v_master then
    insert into public.student_economy_wallets(student_id, xp_earned)
    values (p_student_id, v_quest_xp + case when v_master then 500 else 0 end)
    on conflict (student_id) do update set
      xp_earned = public.student_economy_wallets.xp_earned + excluded.xp_earned,
      updated_at = now();
  end if;

  return jsonb_build_object(
    'state', public.realm_quest_state(p_student_id, v_today),
    'awarded', jsonb_build_object('realm', p_realm, 'quest', p_quest, 'xp', v_quest_xp, 'realmMaster', v_master, 'masterXp', case when v_master then 500 else 0 end)
  );
end;
$$;

revoke all on function public.realm_quest_list(text) from public, anon, authenticated;
revoke all on function public.realm_quest_lesson(uuid, text, date) from public, anon, authenticated;
revoke all on function public.realm_quest_state(uuid, date) from public, anon, authenticated;
revoke all on function public.get_realm_quests_secure(uuid) from public;
revoke all on function public.complete_realm_quest_secure(uuid, text, text, date) from public;
grant execute on function public.get_realm_quests_secure(uuid) to anon, authenticated;
grant execute on function public.complete_realm_quest_secure(uuid, text, text, date) to anon, authenticated;

commit;
