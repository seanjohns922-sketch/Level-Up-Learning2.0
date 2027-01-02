// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261208120000_realm_quests.sql (Number Nexus) and then 20261208150000_realm_quests_all_realms.sql (the
// other five realms) under the real student login path: anon with an x-student-session header, checked by the
// real can_write_student / can_access_student_read bodies (copied from their migrations).
// Covers: locked until a lesson in that realm today, each quest paid once, a quest from another day refused,
// another student's session or no session refused, parents read but never write, Realm Master paid once; then,
// for every realm, its own three quests only, each opened only by a lesson in that realm and paid once; then, from
// 20270102100000_xp_integrity.sql, one realm quest a day in each realm (Sean, 2 Jan 2027).
//
// Runs in Docker (postgres:17-alpine). Where Docker does not answer, set PGLITE_MODULE to an installed
// @electric-sql/pglite (its dist/index.js) to run the same SQL in-process instead.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const migration = (name) => readFileSync(`supabase/migrations/${name}.sql`, 'utf8');
/** One `create or replace function public.<name>(` block from a migration, exactly as written there. */
function fn(file, name) {
  const source = migration(file);
  const start = source.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, `${name} in ${file}`);
  const end = source.indexOf('\n$$;', source.indexOf('as $$', start));
  return `${source.slice(start, end + 4)}\n`;
}

const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
GRANT USAGE ON SCHEMA auth, extensions TO anon, authenticated;
-- auth.uid() is the signed-in adult, set per test; extensions.digest stands in for pgcrypto's.
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION extensions.digest(text, text) RETURNS bytea LANGUAGE sql IMMUTABLE AS $$ SELECT sha256(convert_to($1, 'UTF8')) $$;
CREATE FUNCTION kid(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
CREATE TABLE students(id uuid PRIMARY KEY, class_id uuid, archived_at timestamptz, identity_status text DEFAULT 'active');
CREATE TABLE parent_student_links(parent_user_id uuid, student_id uuid, status text);
CREATE TABLE student_access_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES students(id),
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz);
CREATE TABLE student_lesson_attempts(student_id uuid NOT NULL REFERENCES students(id), realm_id text NOT NULL, working_level text NOT NULL,
  week integer NOT NULL, lesson integer NOT NULL, completed boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE student_economy_wallets(student_id uuid PRIMARY KEY REFERENCES students(id), xp_earned integer NOT NULL DEFAULT 0 CHECK (xp_earned >= 0),
  updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE student_economy_transactions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES students(id),
  transaction_type text NOT NULL, xp_delta integer NOT NULL DEFAULT 0, source_type text NOT NULL, source_key text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id, source_type, source_key));
-- Teachers own class 1 when test.teacher is on; no admin roles here.
CREATE FUNCTION teacher_owns_class(c uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT current_setting('test.teacher', true) = 'on' AND c = '00000000-0000-4000-9000-000000000001'::uuid $$;
CREATE FUNCTION can_view_student(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
CREATE FUNCTION can_manage_student(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
${fn('20260717213000_secure_student_completions', 'request_student_session_token')}
${fn('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'can_access_student_read')}
${fn('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'can_write_student')}
${fn('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'assert_student_read')}
${fn('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'assert_student_write')}
${fn('20261127130000_xp_quests_and_milestones', 'xp_reward_pay')}
REVOKE ALL ON FUNCTION request_student_session_token(), can_access_student_read(uuid), can_write_student(uuid),
  assert_student_read(uuid), assert_student_write(uuid), xp_reward_pay(uuid, text, text, integer, jsonb) FROM public, anon, authenticated;

-- Students 1–3 in class 1, student 4 archived. Sessions: tok-1 (student 1), tok-2 (student 2), old (expired), gone (revoked).
INSERT INTO students(id, class_id) VALUES (kid(1), '00000000-0000-4000-9000-000000000001'), (kid(2), '00000000-0000-4000-9000-000000000001'),
  (kid(3), '00000000-0000-4000-9000-000000000001');
INSERT INTO students(id, class_id, archived_at) VALUES (kid(4), NULL, now());
INSERT INTO student_access_sessions(student_id, token_hash, expires_at, revoked_at) VALUES
  (kid(1), encode(sha256(convert_to('tok-1', 'UTF8')), 'hex'), now() + interval '1 day', NULL),
  (kid(2), encode(sha256(convert_to('tok-2', 'UTF8')), 'hex'), now() + interval '1 day', NULL),
  (kid(1), encode(sha256(convert_to('old', 'UTF8')), 'hex'), now() - interval '1 minute', NULL),
  (kid(1), encode(sha256(convert_to('gone', 'UTF8')), 'hex'), now() + interval '1 day', now()),
  (kid(4), encode(sha256(convert_to('tok-4', 'UTF8')), 'hex'), now() + interval '1 day', NULL);
-- A parent (signed in) linked to student 1.
INSERT INTO parent_student_links VALUES ('00000000-0000-4000-7000-000000000001', kid(1), 'active');
-- Melbourne today and the hour before it began.
CREATE FUNCTION mel_today() RETURNS date LANGUAGE sql STABLE AS $$ SELECT (timezone('Australia/Melbourne', now()))::date $$;
CREATE FUNCTION mel_yesterday_at() RETURNS timestamptz LANGUAGE sql STABLE AS $$ SELECT (mel_today()::timestamp AT TIME ZONE 'Australia/Melbourne') - interval '1 hour' $$;
GRANT EXECUTE ON FUNCTION kid(integer), mel_today(), mel_yesterday_at() TO anon, authenticated;
`;

const tests = `
-- Yesterday's Number Nexus lesson and a Measurelands lesson today do not open Number Nexus today.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson, created_at) VALUES
  (kid(1), 'number', 'Year 3', 2, 3, mel_yesterday_at()), (kid(1), 'measurement', 'Year 3', 1, 1, now());
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson, completed) VALUES (kid(1), 'number', 'Year 3', 4, 1, false);
-- Student 2 has a Number Nexus lesson today.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES (kid(2), 'number', 'Year 4', 5, 2);
-- Student 1 finished Banish the Fog yesterday (from an earlier day: never counts as today's).
INSERT INTO student_realm_quest_completions(student_id, realm_id, quest_id, quest_day) VALUES (kid(1), 'number', 'banish_fog', mel_today() - 1);

-- No session at all.
SET ROLE anon;
DO $$BEGIN PERFORM get_realm_quests_secure(kid(1)); RAISE EXCEPTION 'read without a session'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'write without a session'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
-- No direct table or helper access.
DO $$BEGIN PERFORM 1 FROM student_realm_quest_completions; RAISE EXCEPTION 'table readable by anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN INSERT INTO student_realm_quest_completions(student_id, realm_id, quest_id, quest_day) VALUES (kid(1), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'table writable by anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM realm_quest_state(kid(1), mel_today()); RAISE EXCEPTION 'helper callable by anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM realm_quest_lesson(kid(1), 'number', mel_today()); RAISE EXCEPTION 'helper callable by anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;

-- Expired, revoked and archived-student sessions are refused.
SELECT set_config('request.headers', '{"x-student-session":"old"}', false);
SET ROLE anon;
DO $$BEGIN PERFORM get_realm_quests_secure(kid(1)); RAISE EXCEPTION 'expired session read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;
SELECT set_config('request.headers', '{"x-student-session":"gone"}', false);
SET ROLE anon;
DO $$BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'revoked session wrote'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;
SELECT set_config('request.headers', '{"x-student-session":"tok-4"}', false);
SET ROLE anon;
DO $$BEGIN PERFORM get_realm_quests_secure(kid(4)); RAISE EXCEPTION 'archived student read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;

-- Student 1's own session.
SELECT set_config('request.headers', '{"x-student-session":"tok-1"}', false);
SET ROLE anon;
DO $$DECLARE s jsonb; n jsonb; BEGIN
  s := get_realm_quests_secure(kid(1));
  IF s->>'day' <> mel_today()::text OR jsonb_array_length(s->'realms') <> 6 THEN RAISE EXCEPTION 'state %', s; END IF;
  SELECT r INTO n FROM jsonb_array_elements(s->'realms') r WHERE r->>'realm' = 'number';
  IF (SELECT string_agg(q->>'id', ',') FROM jsonb_array_elements(n->'quests') q) <> 'crystal_hunt,banish_fog,help_villager' THEN RAISE EXCEPTION 'number quests %', n; END IF;
  IF n->'lesson' <> 'null'::jsonb THEN RAISE EXCEPTION 'yesterday''s or an unfinished lesson opened today: %', n; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(n->'quests') q WHERE (q->>'done')::boolean) THEN RAISE EXCEPTION 'yesterday''s quest counted today'; END IF;
  IF (n->>'total')::int <> 1 THEN RAISE EXCEPTION 'total %', n->>'total'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(s->'realms') r WHERE r->>'realm' <> 'number' AND jsonb_array_length(r->'quests') > 0) THEN RAISE EXCEPTION 'other realms have quests'; END IF;
  IF (s->>'realmMaster')::boolean THEN RAISE EXCEPTION 'realm master too early'; END IF;
END$$;
-- Locked: no Number Nexus lesson today. A realm with no quests yet refuses any quest id.
DO $$BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'locked quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END$$;
DO $$BEGIN PERFORM complete_realm_quest_secure(kid(1), 'measurement', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'coming-soon realm paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END$$;
-- Another student's quests, with student 1's session.
DO $$BEGIN PERFORM get_realm_quests_secure(kid(2)); RAISE EXCEPTION 'cross-student read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM complete_realm_quest_secure(kid(2), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'cross-student write'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;

-- Student 1 finishes a Number Nexus lesson today (written by the server).
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES (kid(1), 'number', 'Year 3', 4, 2);
SET ROLE anon;
DO $$DECLARE r jsonb; n jsonb; BEGIN
  n := (SELECT x FROM jsonb_array_elements(get_realm_quests_secure(kid(1))->'realms') x WHERE x->>'realm' = 'number');
  IF n->'lesson' <> '{"level":"Year 3","week":4,"lesson":2}'::jsonb THEN RAISE EXCEPTION 'lesson %', n->'lesson'; END IF;
  -- Wrong day (yesterday's or tomorrow's quest) and unknown quests are refused.
  BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today() - 1); RAISE EXCEPTION 'yesterday''s quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today() + 1); RAISE EXCEPTION 'tomorrow''s quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'free_xp', mel_today()); RAISE EXCEPTION 'unknown quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', NULL, mel_today()); RAISE EXCEPTION 'null quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  -- Paid once, then never again that day.
  r := complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today());
  IF (r->'awarded'->>'xp')::int <> 25 OR (r->'awarded'->>'realmMaster')::boolean THEN RAISE EXCEPTION 'first claim %', r->'awarded'; END IF;
  n := (SELECT x FROM jsonb_array_elements(r->'state'->'realms') x WHERE x->>'realm' = 'number');
  IF NOT (n->'quests'->0->>'done')::boolean OR (n->>'total')::int <> 2 THEN RAISE EXCEPTION 'state after claim %', n; END IF;
  r := complete_realm_quest_secure(kid(1), 'number', 'crystal_hunt', mel_today());
  IF (r->'awarded'->>'xp')::int <> 0 THEN RAISE EXCEPTION 'double claim paid %', r->'awarded'; END IF;
END$$;
RESET ROLE;
DO $$BEGIN
  IF (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(1)) <> 25 THEN RAISE EXCEPTION 'wallet %', (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(1)); END IF;
  IF (SELECT count(*) FROM student_economy_transactions WHERE student_id = kid(1)) <> 1 THEN RAISE EXCEPTION 'ledger rows'; END IF;
  IF NOT EXISTS (SELECT 1 FROM student_economy_transactions WHERE student_id = kid(1) AND source_type = 'realm_quest'
    AND source_key = format('realm_quest:%s:number:crystal_hunt', mel_today()) AND xp_delta = 25) THEN RAISE EXCEPTION 'ledger key'; END IF;
  IF EXISTS (SELECT 1 FROM student_realm_quest_completions WHERE student_id = kid(2)) THEN RAISE EXCEPTION 'cross-student row'; END IF;
END$$;

-- A linked parent reads but cannot complete; with no link they cannot read either.
SELECT set_config('request.headers', '{}', false);
SELECT set_config('test.uid', '00000000-0000-4000-7000-000000000001', false);
SET ROLE authenticated;
DO $$BEGIN
  IF jsonb_array_length(get_realm_quests_secure(kid(1))->'realms') <> 6 THEN RAISE EXCEPTION 'parent read'; END IF;
  BEGIN PERFORM complete_realm_quest_secure(kid(1), 'number', 'banish_fog', mel_today()); RAISE EXCEPTION 'parent wrote'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM get_realm_quests_secure(kid(2)); RAISE EXCEPTION 'unlinked parent read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END$$;
RESET ROLE;
SELECT set_config('test.uid', '', false);

-- Realm Master: badges in the other five realms from earlier days, then a sixth today pays +500 once.
INSERT INTO student_realm_quest_completions(student_id, realm_id, quest_id, quest_day) VALUES
  (kid(1), 'measurement', 'ruler_run', mel_today() - 3), (kid(1), 'pattern', 'peak_path', mel_today() - 3),
  (kid(1), 'statistics', 'tally', mel_today() - 2), (kid(1), 'chance', 'spin', mel_today() - 2);
SELECT set_config('request.headers', '{"x-student-session":"tok-1"}', false);
SET ROLE anon;
DO $$DECLARE r jsonb; BEGIN
  r := complete_realm_quest_secure(kid(1), 'number', 'banish_fog', mel_today());
  IF (r->'awarded'->>'realmMaster')::boolean THEN RAISE EXCEPTION 'realm master with five badges'; END IF;
END$$;
RESET ROLE;
INSERT INTO student_realm_quest_completions(student_id, realm_id, quest_id, quest_day) VALUES (kid(1), 'space', 'star_chart', mel_today() - 1);
SET ROLE anon;
DO $$DECLARE r jsonb; BEGIN
  r := complete_realm_quest_secure(kid(1), 'number', 'help_villager', mel_today());
  IF NOT (r->'awarded'->>'realmMaster')::boolean OR (r->'awarded'->>'xp')::int <> 25 OR (r->'awarded'->>'masterXp')::int <> 500
    OR NOT (r->'state'->>'realmMaster')::boolean THEN RAISE EXCEPTION 'realm master claim %', r->'awarded'; END IF;
  r := complete_realm_quest_secure(kid(1), 'number', 'help_villager', mel_today());
  IF (r->'awarded'->>'realmMaster')::boolean OR (r->'awarded'->>'xp')::int <> 0 THEN RAISE EXCEPTION 'realm master paid twice %', r->'awarded'; END IF;
END$$;
RESET ROLE;

-- Student 2's own session works for student 2, and their teacher can read and complete.
SELECT set_config('request.headers', '{"x-student-session":"tok-2"}', false);
SET ROLE anon;
DO $$BEGIN IF (complete_realm_quest_secure(kid(2), 'number', 'crystal_hunt', mel_today())->'awarded'->>'xp')::int <> 25 THEN RAISE EXCEPTION 'student 2 claim'; END IF; END$$;
RESET ROLE;
SELECT set_config('request.headers', '{}', false);
SET test.teacher = 'on';
SET ROLE authenticated;
DO $$BEGIN IF (complete_realm_quest_secure(kid(2), 'number', 'banish_fog', mel_today())->'awarded'->>'xp')::int <> 25 THEN RAISE EXCEPTION 'teacher claim'; END IF; END$$;
RESET ROLE;
SET test.teacher = 'off';

DO $$BEGIN
  -- 25 (hunt) + 25 (fog) + 25 (villager) + 500 (Realm Master).
  IF (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(1)) <> 575 THEN RAISE EXCEPTION 'wallet %', (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(1)); END IF;
  IF (SELECT count(*) FROM student_economy_transactions WHERE source_type = 'realm_master') <> 1 THEN RAISE EXCEPTION 'realm master rows'; END IF;
  IF (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(2)) <> 50 THEN RAISE EXCEPTION 'student 2 wallet'; END IF;
END$$;
`;

// After 20261208150000: every realm lists its own three quests, opened only by a lesson in that realm today.
const allRealmTests = `
-- Students 5 and 6 in class 1, with their own sessions.
INSERT INTO students(id, class_id) VALUES (kid(5), '00000000-0000-4000-9000-000000000001'), (kid(6), '00000000-0000-4000-9000-000000000001');
INSERT INTO student_access_sessions(student_id, token_hash, expires_at) VALUES
  (kid(5), encode(sha256(convert_to('tok-5', 'UTF8')), 'hex'), now() + interval '1 day'),
  (kid(6), encode(sha256(convert_to('tok-6', 'UTF8')), 'hex'), now() + interval '1 day');
-- Student 6: yesterday's Pattern Peaks lesson and an unfinished Starpath lesson today open nothing.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson, created_at) VALUES (kid(6), 'pattern', 'Year 4', 2, 1, mel_yesterday_at());
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson, completed) VALUES (kid(6), 'space', 'Year 2', 3, 1, false);
CREATE TABLE expected_quests(realm text PRIMARY KEY, n integer, ids text);
INSERT INTO expected_quests VALUES
  ('number', 1, 'crystal_hunt,banish_fog,help_villager'), ('measurement', 2, 'beat_the_clock,banish_fog,help_villager'),
  ('pattern', 3, 'sealed_gate,banish_fog,help_villager'), ('statistics', 4, 'explorer_map,banish_fog,help_villager'),
  ('chance', 5, 'clover_hunt,banish_fog,help_villager'), ('space', 6, 'star_hunt,banish_fog,help_villager');
GRANT SELECT ON expected_quests TO anon;

SELECT set_config('request.headers', '{"x-student-session":"tok-6"}', false);
SET ROLE anon;
DO $$DECLARE s jsonb; BEGIN
  s := get_realm_quests_secure(kid(6));
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(s->'realms') r WHERE r->'lesson' <> 'null'::jsonb) THEN RAISE EXCEPTION 'a realm opened without a finished lesson today: %', s; END IF;
  BEGIN PERFORM complete_realm_quest_secure(kid(6), 'pattern', 'sealed_gate', mel_today()); RAISE EXCEPTION 'yesterday''s lesson opened Pattern Peaks'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(6), 'space', 'star_hunt', mel_today()); RAISE EXCEPTION 'an unfinished lesson opened Starpath'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END$$;
RESET ROLE;

-- Student 5: every realm lists its own three quests, in order, all locked.
SELECT set_config('request.headers', '{"x-student-session":"tok-5"}', false);
SET ROLE anon;
DO $$DECLARE s jsonb; e record; r jsonb; BEGIN
  s := get_realm_quests_secure(kid(5));
  FOR e IN SELECT * FROM expected_quests LOOP
    r := s->'realms'->(e.n - 1);
    IF r->>'realm' <> e.realm THEN RAISE EXCEPTION 'realm order %', r->>'realm'; END IF;
    IF (SELECT string_agg(q->>'id', ',' ORDER BY k) FROM jsonb_array_elements(r->'quests') WITH ORDINALITY AS x(q, k)) <> e.ids THEN RAISE EXCEPTION '% quests %', e.realm, r->'quests'; END IF;
    IF r->'lesson' <> 'null'::jsonb THEN RAISE EXCEPTION '% open without a lesson', e.realm; END IF;
    BEGIN PERFORM complete_realm_quest_secure(kid(5), e.realm, split_part(e.ids, ',', 1), mel_today()); RAISE EXCEPTION '% paid while locked', e.realm; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  END LOOP;
END$$;
RESET ROLE;

-- A Measurelands lesson today opens Measurelands only.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES (kid(5), 'measurement', 'Year 2', 3, 2);
SET ROLE anon;
DO $$DECLARE s jsonb; r jsonb; BEGIN
  s := get_realm_quests_secure(kid(5));
  IF s->'realms'->1->'lesson' <> '{"level":"Year 2","week":3,"lesson":2}'::jsonb THEN RAISE EXCEPTION 'measurement lesson %', s->'realms'->1; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(s->'realms') x WHERE x->>'realm' <> 'measurement' AND x->'lesson' <> 'null'::jsonb) THEN RAISE EXCEPTION 'another realm opened'; END IF;
  -- Another realm's quest, or another realm's explore quest asked for here, is refused.
  BEGIN PERFORM complete_realm_quest_secure(kid(5), 'pattern', 'sealed_gate', mel_today()); RAISE EXCEPTION 'a Measurelands lesson opened Pattern Peaks'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(5), 'measurement', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'Number Nexus quest paid in Measurelands'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(5), 'measurement', 'beat_the_clock', mel_today() - 1); RAISE EXCEPTION 'yesterday''s quest paid'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  -- Another student's quests with student 5's session.
  BEGIN PERFORM complete_realm_quest_secure(kid(6), 'measurement', 'beat_the_clock', mel_today()); RAISE EXCEPTION 'cross-student write'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  r := complete_realm_quest_secure(kid(5), 'measurement', 'beat_the_clock', mel_today());
  IF (r->'awarded'->>'xp')::int <> 25 OR (r->'state'->'realms'->1->>'total')::int <> 1 THEN RAISE EXCEPTION 'measurement claim %', r; END IF;
  IF (complete_realm_quest_secure(kid(5), 'measurement', 'beat_the_clock', mel_today())->'awarded'->>'xp')::int <> 0 THEN RAISE EXCEPTION 'paid twice'; END IF;
END$$;
RESET ROLE;

-- A lesson in each of the other realms, then every quest there: +25 once each. Five badges: no Realm Master yet.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES
  (kid(5), 'pattern', 'Year 3', 1, 1), (kid(5), 'statistics', 'Year 4', 2, 3), (kid(5), 'chance', 'Year 5', 4, 1), (kid(5), 'space', 'Year 1', 5, 2);
SET ROLE anon;
DO $$DECLARE e record; quest text; r jsonb; BEGIN
  FOR e IN SELECT * FROM expected_quests WHERE realm <> 'number' LOOP
    FOREACH quest IN ARRAY string_to_array(e.ids, ',') LOOP
      r := complete_realm_quest_secure(kid(5), e.realm, quest, mel_today());
      IF (r->'awarded'->>'xp')::int <> (CASE WHEN e.realm = 'measurement' AND quest = 'beat_the_clock' THEN 0 ELSE 25 END) THEN RAISE EXCEPTION '% % paid %', e.realm, quest, r->'awarded'; END IF;
      IF (r->'awarded'->>'realmMaster')::boolean THEN RAISE EXCEPTION 'realm master with five badges'; END IF;
      IF (complete_realm_quest_secure(kid(5), e.realm, quest, mel_today())->'awarded'->>'xp')::int <> 0 THEN RAISE EXCEPTION '% % paid twice', e.realm, quest; END IF;
    END LOOP;
    r := get_realm_quests_secure(kid(5))->'realms'->(e.n - 1);
    IF (r->>'total')::int <> 3 OR EXISTS (SELECT 1 FROM jsonb_array_elements(r->'quests') q WHERE NOT (q->>'done')::boolean) THEN RAISE EXCEPTION '% after its quests %', e.realm, r; END IF;
  END LOOP;
  -- Number Nexus is still locked for student 5.
  BEGIN PERFORM complete_realm_quest_secure(kid(5), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'Number Nexus opened by other realms'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END$$;
RESET ROLE;
-- The sixth badge (Number Nexus) makes student 5 a Realm Master.
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES (kid(5), 'number', 'Year 2', 1, 1);
SET ROLE anon;
DO $$DECLARE r jsonb; BEGIN
  r := complete_realm_quest_secure(kid(5), 'number', 'crystal_hunt', mel_today());
  IF NOT (r->'awarded'->>'realmMaster')::boolean OR (r->'awarded'->>'masterXp')::int <> 500 THEN RAISE EXCEPTION 'realm master %', r->'awarded'; END IF;
END$$;
RESET ROLE;
DO $$BEGIN
  -- 5 realms × 3 quests × 25, the Number Nexus hunt 25 and Realm Master 500.
  IF (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(5)) <> 900 THEN RAISE EXCEPTION 'student 5 wallet %', (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(5)); END IF;
  IF (SELECT count(*) FROM student_economy_transactions WHERE student_id = kid(5) AND source_type = 'realm_quest') <> 16 THEN RAISE EXCEPTION 'student 5 ledger rows'; END IF;
  IF EXISTS (SELECT 1 FROM student_realm_quest_completions WHERE student_id = kid(6)) THEN RAISE EXCEPTION 'student 6 rows'; END IF;
  -- realm_quest_list stays off limits to the app roles.
  IF has_function_privilege('anon', 'public.realm_quest_list(text)', 'execute') OR has_function_privilege('authenticated', 'public.realm_quest_list(text)', 'execute') THEN RAISE EXCEPTION 'realm_quest_list granted'; END IF;
END$$;
`;

// After 20270102100000 (Sean, 2 Jan 2027): one realm quest a day in each realm; the other two wait for tomorrow.
const oneADayTests = `
INSERT INTO students(id, class_id) VALUES (kid(7), NULL);
INSERT INTO student_access_sessions(student_id, token_hash, expires_at) VALUES (kid(7), encode(sha256(convert_to('tok-7', 'UTF8')), 'hex'), now() + interval '1 day');
-- Yesterday's Number Nexus quest doesn't count against today.
INSERT INTO student_realm_quest_completions(student_id, realm_id, quest_id, quest_day) VALUES (kid(7), 'number', 'banish_fog', mel_today() - 1);
INSERT INTO student_lesson_attempts(student_id, realm_id, working_level, week, lesson) VALUES (kid(7), 'number', 'Year 3', 1, 1), (kid(7), 'measurement', 'Year 3', 1, 1);
SELECT set_config('request.headers', '{"x-student-session":"tok-7"}', false);
SET ROLE anon;
DO $$DECLARE r jsonb; BEGIN
  r := complete_realm_quest_secure(kid(7), 'number', 'banish_fog', mel_today());
  IF (r->'awarded'->>'xp')::int <> 25 THEN RAISE EXCEPTION 'first number quest %', r->'awarded'; END IF;
  -- The same quest again: nothing more, no error.
  IF (complete_realm_quest_secure(kid(7), 'number', 'banish_fog', mel_today())->'awarded'->>'xp')::int <> 0 THEN RAISE EXCEPTION 'same quest paid twice'; END IF;
  -- The realm's other quests are refused until tomorrow.
  BEGIN PERFORM complete_realm_quest_secure(kid(7), 'number', 'crystal_hunt', mel_today()); RAISE EXCEPTION 'second number quest allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM complete_realm_quest_secure(kid(7), 'number', 'help_villager', mel_today()); RAISE EXCEPTION 'third number quest allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  -- Another realm still has its own quest today.
  IF (complete_realm_quest_secure(kid(7), 'measurement', 'help_villager', mel_today())->'awarded'->>'xp')::int <> 25 THEN RAISE EXCEPTION 'measurement quest'; END IF;
  BEGIN PERFORM complete_realm_quest_secure(kid(7), 'measurement', 'beat_the_clock', mel_today()); RAISE EXCEPTION 'second measurement quest allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END$$;
RESET ROLE;
DO $$BEGIN
  IF (SELECT count(*) FROM student_economy_transactions WHERE student_id = kid(7) AND source_type = 'realm_quest') <> 2 THEN RAISE EXCEPTION 'student 7 ledger rows'; END IF;
  IF (SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(7)) <> 50 THEN RAISE EXCEPTION 'student 7 wallet'; END IF;
  IF (SELECT count(*) FROM student_realm_quest_completions WHERE student_id = kid(7) AND quest_day = mel_today()) <> 2 THEN RAISE EXCEPTION 'student 7 completions'; END IF;
END$$;
`;

const steps = [
  ['fixture', fixture],
  ['migration', migration('20261208120000_realm_quests')],
  // A re-run must be harmless.
  ['migration again', migration('20261208120000_realm_quests')],
  ['tests', tests],
  ['all realms migration', migration('20261208150000_realm_quests_all_realms')],
  ['all realms migration again', migration('20261208150000_realm_quests_all_realms')],
  ['all realms tests', allRealmTests],
  // The one-a-day rule, exactly as the XP integrity migration writes it (twice: a re-run must be harmless).
  ['one a day', fn('20270102100000_xp_integrity', 'complete_realm_quest_secure')],
  ['one a day again', fn('20270102100000_xp_integrity', 'complete_realm_quest_secure')],
  ['one a day tests', oneADayTests],
];

function dockerUp() {
  return spawnSync('docker', ['info'], { encoding: 'utf8', timeout: 8000 }).status === 0;
}

async function runDocker() {
  const container = `reliq-realm-quests-${process.pid}`;
  const docker = (args, input) => {
    const result = spawnSync('docker', args, { input, encoding: 'utf8', timeout: 120000 });
    if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr || result.stdout);
    return result.stdout;
  };
  try {
    docker(['run', '--detach', '--name', container, '--network', 'none', '--memory', '512m', '-e', 'POSTGRES_PASSWORD=fictional-only', 'postgres:17-alpine']);
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) {
      ready = spawnSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0;
      if (!ready) await new Promise((r) => setTimeout(r, 500));
    }
    assert(ready);
    const psql = ['exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'];
    for (const [, sql] of steps) docker(psql, sql);
  } finally {
    spawnSync('docker', ['rm', '-f', container]);
  }
}

async function runPglite(modulePath) {
  const { PGlite } = await import(pathToFileURL(modulePath).href);
  const db = new PGlite();
  try {
    for (const [label, sql] of steps) {
      try { await db.exec(sql); } catch (error) { throw Error(`${label}: ${error.message}`); }
    }
  } finally {
    await db.close();
  }
}

if (dockerUp()) await runDocker();
else if (process.env.PGLITE_MODULE) await runPglite(process.env.PGLITE_MODULE);
else throw Error('Docker is not answering. Set PGLITE_MODULE to @electric-sql/pglite/dist/index.js to run in-process.');
console.log('PASS realm quests: locked until a lesson in that realm today (not yesterday, not another realm, not unfinished), each quest paid +25 once, another day refused, unknown and coming-soon quests refused, no session / expired / revoked / archived / another student refused, parents read only, no direct table or helper access, Realm Master +500 once, teachers can complete; then all six realms: each its own three quests, opened only by a lesson in that realm today, each paid once; then one realm quest a day in each realm (the others refused until tomorrow).');
