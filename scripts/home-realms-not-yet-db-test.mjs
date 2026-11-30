// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261201100000_home_realms_not_yet.sql, then 20261201130000_home_levels_before_start.sql
// on top of it, with the live functions they work with.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-not-yet-${process.pid}`;
function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', timeout: 120000 });
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const migration = (name) => readFileSync(`supabase/migrations/${name}.sql`, 'utf8');

/** One function's definition, taken from the migration that is live for it. */
function liveFunction(file, name) {
  const source = migration(file);
  const start = source.indexOf(`create or replace function public.${name}(`);
  assert(start >= 0, `${name} is not in ${file}`);
  const end = source.indexOf('\n$$;', start);
  assert(end > start, `${name} has no end in ${file}`);
  return source.slice(start, end + 4);
}

const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE TABLE schools(id uuid PRIMARY KEY, name text);
CREATE TABLE students(id uuid PRIMARY KEY, display_name text, first_name text, last_name text, username text, pin text,
  school_year_level text, working_level text, year_level text, class_id uuid, school_id uuid, archived_at timestamptz, identity_status text);
CREATE TABLE student_explorer_codes(student_id uuid, code text, status text);
CREATE TABLE student_access_credentials(student_id uuid, credential_type text, credential_secret text, created_by uuid, revoked_at timestamptz);
CREATE TABLE parent_student_links(parent_user_id uuid, student_id uuid, relationship text, status text, link_method text,
  approved_at timestamptz, approved_by uuid, ended_at timestamptz, updated_at timestamptz);
CREATE TABLE student_access_entitlements(student_id uuid, access_source text, status text, billing_status text,
  starts_at timestamptz, ends_at timestamptz, notes text, created_by uuid, updated_by uuid);
CREATE TABLE student_school_memberships(student_id uuid, status text, ended_at timestamptz);
CREATE TABLE class_enrollments(student_id uuid, status text, ended_at timestamptz);
CREATE TABLE student_identity_audit_events(actor_user_id uuid, action text NOT NULL, student_id uuid, after_state jsonb);
CREATE TABLE student_lesson_attempts(student_id uuid, realm_id text, working_level text, week integer, lesson integer,
  topic_focus text, completed boolean, completed_at timestamptz);
CREATE TABLE student_weekly_quiz_attempts(student_id uuid, realm_id text, completed_at timestamptz);
CREATE TABLE student_realm_assessments(student_id uuid, realm_id text, assessment_type text, completed_at timestamptz);
CREATE TABLE gem_definitions(id text, name text, rarity text, is_active boolean);
CREATE TABLE student_gems(student_id uuid, gem_id text, earned_at timestamptz);
CREATE TABLE student_access_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid, token_hash text,
  expires_at timestamptz, revoked_at timestamptz);
-- The school login is only here so the sign-in limits can wrap both logins.
CREATE FUNCTION student_login_lookup(uuid, text, text) RETURNS TABLE(student_id uuid, display_name text, first_name text, last_name text,
  username text, class_id uuid, school_year_level text, working_level text, year_level text, session_token text)
  LANGUAGE sql AS $$ SELECT NULL::uuid, NULL, NULL, NULL, NULL, NULL::uuid, NULL, NULL, NULL, NULL WHERE false $$;
CREATE TABLE student_realm_placement(student_id uuid, realm_id text, assigned_start_level text NOT NULL, assigned_entry_mode text NOT NULL,
  placement_source text NOT NULL, placement_assigned_by uuid, placement_assigned_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
  PRIMARY KEY(student_id, realm_id));
CREATE TABLE student_realm_progress(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL, class_id uuid, realm_id text NOT NULL,
  program_key text NOT NULL, school_year_level text, working_level text NOT NULL, is_current boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'ASSIGNED_PROGRAM', current_week integer, assigned_week integer, placement_complete boolean NOT NULL DEFAULT false,
  pretest_score integer, pretest_completed_at timestamptz, required_weeks jsonb NOT NULL DEFAULT '[]', optional_weeks jsonb NOT NULL DEFAULT '[]',
  unlocked_legends jsonb NOT NULL DEFAULT '[]', updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id, realm_id, working_level));
CREATE UNIQUE INDEX ON student_realm_progress(student_id, realm_id) WHERE is_current;
-- Fixture convention: anyone with a user id is a parent, and a student session covers the student in test.student.
CREATE FUNCTION assert_parent_role() RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Parent access denied' USING errcode = '42501'; END IF; END $$;
CREATE FUNCTION assert_student_access(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  IF current_setting('test.student', true) IS DISTINCT FROM $1::text THEN RAISE EXCEPTION 'Student access denied' USING errcode = '42501'; END IF; END $$;
CREATE FUNCTION generate_home_student_username(text, text) RETURNS text LANGUAGE sql AS $$ SELECT lower($1 || '.' || $2) $$;
CREATE FUNCTION ensure_student_explorer_code_internal(uuid, uuid) RETURNS text LANGUAGE sql AS $$ SELECT 'RLQ-TEST' $$;
GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;
`;

const liveFunctions = [
  ['20260910170000_release_chance_hollow_live_realm', 'realm_first_level'],
  ['20260910170000_release_chance_hollow_live_realm', 'realm_program_key'],
  ['20260915100000_ground_number_measurement_baselines', 'realm_first_level_pretest_enabled'],
  ['20260909120000_enable_entry_level_pretests', 'normalise_first_realm_level_placement'],
  ['20260909120000_enable_entry_level_pretests', 'normalise_first_realm_level_progress'],
  ['20260813070000_home_family_onboarding', 'parent_can_manage_home_student'],
  ['20260813070000_home_family_onboarding', 'home_student_login_lookup'],
  ['20260813070000_home_family_onboarding', 'parent_reset_home_student_pin'],
  ['20260918120000_home_all_realms_and_cross_realm_unlock', 'curriculum_level_index'],
  ['20260918120000_home_all_realms_and_cross_realm_unlock', 'create_home_student_for_parent'],
  ['20261128120000_level8_live', 'parent_change_home_starting_level'],
  ['20261130130000_parent_placement_locks', 'home_realm_learning_started'],
].map(([file, name]) => liveFunction(file, name)).join('\n');

const triggers = `
CREATE TRIGGER normalise_placement BEFORE INSERT OR UPDATE ON student_realm_placement FOR EACH ROW EXECUTE FUNCTION normalise_first_realm_level_placement();
CREATE TRIGGER normalise_progress BEFORE INSERT OR UPDATE ON student_realm_progress FOR EACH ROW EXECUTE FUNCTION normalise_first_realm_level_progress();
REVOKE ALL ON FUNCTION parent_change_home_starting_level(uuid, text, text) FROM public, anon;
`;

const tests = `
-- Helpers: fail with a label, and expect one exact error message.
CREATE FUNCTION ok(p boolean, label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF p IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', label; END IF; END $$;
CREATE FUNCTION refuses(p_sql text, p_message text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  BEGIN EXECUTE p_sql; EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE p_message THEN RAISE; END IF; RETURN;
  END;
  RAISE EXCEPTION 'FAILED: not refused: %', p_sql; END $$;
CREATE FUNCTION level_of(p_student uuid, p_realm text) RETURNS text LANGUAGE sql AS $$
  SELECT working_level FROM student_realm_progress WHERE student_id = p_student AND realm_id = p_realm AND is_current $$;

SELECT set_config('test.uid', '${id(1)}', false);
CREATE TABLE kid AS SELECT (create_home_student_for_parent('Mia', 'Test', 'Year 4', 'Year 4', '1234')->>'studentId')::uuid AS id;
SELECT ok((SELECT count(*) = 6 FROM student_realm_placement p JOIN kid ON kid.id = p.student_id), 'a Year 4 child is placed in all six realms');

-- A Year 4 child working at Level 2, with both later realms waiting. "chance" sorts before the levels that make waiting allowed.
SELECT parent_set_home_realm_levels(kid.id, '{"chance":"not-yet","pattern":"not-yet","number":"Year 2","measurement":"Year 2","space":"Year 2","statistics":"Year 2"}') FROM kid;
SELECT ok(level_of(kid.id, 'number') = 'Year 2' AND NOT EXISTS (
  SELECT 1 FROM student_realm_progress p WHERE p.student_id = kid.id AND p.realm_id IN ('pattern', 'chance')) AND NOT EXISTS (
  SELECT 1 FROM student_realm_placement p WHERE p.student_id = kid.id AND p.realm_id IN ('pattern', 'chance')), 'waiting realms have no placement or progress') FROM kid;
SELECT parent_set_home_realm_levels(kid.id, '{"chance":"not-yet"}') FROM kid;

-- It stays closed at Level 2, whatever the school year.
SELECT set_config('test.student', kid.id::text, false) FROM kid;
SELECT ok(NOT open_home_realm_secure(kid.id, 'pattern') AND level_of(kid.id, 'pattern') IS NULL, 'closed below Level 3') FROM kid;

-- Pattern Peaks and Chance Hollow don't open each other.
SELECT parent_change_home_starting_level(kid.id, 'pattern', 'Year 4') FROM kid;
SELECT ok(NOT open_home_realm_secure(kid.id, 'chance'), 'realms that start together do not open each other') FROM kid;
SELECT parent_set_home_realm_levels(kid.id, '{"pattern":"not-yet"}') FROM kid;

-- All or nothing: a wait that isn't allowed undoes the levels saved with it.
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"number":"Year 3","pattern":"not-yet"}')$q$, kid.id), 'Your child is ready%') FROM kid;
SELECT ok(level_of(kid.id, 'number') = 'Year 2', 'refused change rolls back') FROM kid;
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"number":"not-yet"}')$q$, kid.id), 'This realm starts at Ground%') FROM kid;
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"reading":"not-yet"}')$q$, kid.id), 'This realm starts at Ground%') FROM kid;
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{}')$q$, kid.id), 'At least one realm%') FROM kid;

-- The parent page reports the current level as well as the starting one.
UPDATE student_realm_progress SET is_current = false WHERE realm_id = 'number';
INSERT INTO student_realm_progress(student_id, realm_id, program_key, working_level) SELECT id, 'number', 'year3-number', 'Year 3' FROM kid;
SELECT ok((SELECT row->>'workingLevel' = 'Year 2' AND row->>'currentLevel' = 'Year 3'
  FROM jsonb_array_elements(get_parent_home_student_management(kid.id)->'placements') row WHERE row->>'realmId' = 'number'), 'current level') FROM kid;

-- Reaching Level 3 opens it at Level 3, not the Year 4 school year, ready for its check. Opening twice is harmless.
SELECT ok(open_home_realm_secure(kid.id, 'pattern') AND open_home_realm_secure(kid.id, 'pattern'), 'opens at Level 3') FROM kid;
SELECT ok((SELECT count(*) = 1 AND bool_and(p.working_level = 'Year 3' AND p.is_current AND NOT p.placement_complete
    AND p.program_key = 'year3-pattern-peaks' AND p.school_year_level = 'Year 4')
  FROM student_realm_progress p WHERE p.student_id = kid.id AND p.realm_id = 'pattern'), 'opened progress') FROM kid;
SELECT ok((SELECT p.assigned_start_level = 'Year 3' AND p.assigned_entry_mode = 'pretest' AND p.placement_source = 'home_unlock'
  FROM student_realm_placement p WHERE p.student_id = kid.id AND p.realm_id = 'pattern'), 'opened placement') FROM kid;
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"pattern":"not-yet"}')$q$, kid.id), 'Your child is ready%') FROM kid;
SELECT refuses(format($q$SELECT open_home_realm_secure(%L, 'reading')$q$, kid.id), 'Invalid realm') FROM kid;

-- Learning or rewards keep a realm in place. Earlier check results survive a wait.
CREATE TABLE kid2 AS SELECT (create_home_student_for_parent('Leo', 'Test', 'Year 1', 'Year 1', '1234')->>'studentId')::uuid AS id;
SELECT parent_set_home_realm_levels(kid2.id, '{"number":"Prep","measurement":"Prep","space":"Prep"}') FROM kid2;
UPDATE student_realm_progress SET unlocked_legends = '["x"]' WHERE student_id = (SELECT id FROM kid2) AND realm_id = 'statistics';
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"statistics":"not-yet"}')$q$, kid2.id), 'This realm already has rewards%') FROM kid2;
UPDATE student_realm_progress SET unlocked_legends = '[]' WHERE student_id = (SELECT id FROM kid2);
INSERT INTO student_lesson_attempts(student_id, realm_id) SELECT id, 'statistics' FROM kid2;
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"statistics":"not-yet"}')$q$, kid2.id), 'Starting level cannot change%') FROM kid2;
DELETE FROM student_lesson_attempts;
INSERT INTO student_realm_assessments(student_id, realm_id, assessment_type) SELECT id, 'statistics', 'pretest' FROM kid2;
SELECT parent_set_home_realm_levels(kid2.id, '{"statistics":"not-yet"}') FROM kid2;
SELECT ok(level_of(kid2.id, 'statistics') IS NULL AND (SELECT count(*) = 1 FROM student_realm_assessments), 'check results are kept') FROM kid2;

-- Another parent and another student are refused.
SELECT set_config('test.uid', '${id(2)}', false);
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"chance":"not-yet"}')$q$, kid.id), 'Home student management%') FROM kid;
SELECT refuses(format($q$SELECT open_home_realm_secure(%L, 'statistics')$q$, kid2.id), 'Student access denied') FROM kid2;

-- School access of any kind means the school decides, so nothing opens.
SELECT set_config('test.uid', '${id(1)}', false);
INSERT INTO class_enrollments SELECT id, 'active', null FROM kid;
SELECT ok(NOT open_home_realm_secure(kid.id, 'chance') AND NOT parent_can_manage_home_student(kid.id), 'class') FROM kid;
DELETE FROM class_enrollments;
INSERT INTO student_school_memberships SELECT id, 'active', null FROM kid;
SELECT ok(NOT open_home_realm_secure(kid.id, 'chance') AND NOT parent_can_manage_home_student(kid.id), 'school membership') FROM kid;
DELETE FROM student_school_memberships;
INSERT INTO student_access_entitlements(student_id, access_source, status, starts_at) SELECT id, 'school', 'active', now() FROM kid;
SELECT ok(NOT open_home_realm_secure(kid.id, 'chance') AND NOT parent_can_manage_home_student(kid.id), 'school licence') FROM kid;
DELETE FROM student_access_entitlements WHERE access_source = 'school';
SELECT ok(parent_can_manage_home_student(kid.id) AND open_home_realm_secure(kid.id, 'chance'), 'home again') FROM kid;
UPDATE student_access_entitlements SET status = 'ended';
SELECT ok(NOT parent_can_manage_home_student(kid.id), 'no Home access') FROM kid;

-- Only the student function can be called directly.
SELECT ok(has_function_privilege('anon', 'open_home_realm_secure(uuid,text)', 'execute')
  AND NOT has_function_privilege('authenticated', 'parent_set_home_realm_not_yet(uuid,text)', 'execute')
  AND NOT has_function_privilege('anon', 'is_home_only_student(uuid)', 'execute')
  AND NOT has_function_privilege('anon', 'home_realm_is_ready(uuid,text)', 'execute'), 'permissions');
`;

// Children created before the second migration: Old (never set up), Chosen (one level chosen), Busy (has done a
// lesson), Classy (now in a class).
const beforeStart = `
SELECT set_config('test.uid', '${id(3)}', false);
CREATE TABLE old_kids AS SELECT name, (create_home_student_for_parent(name, 'Early', 'Year 4', 'Year 4', '1234')->>'studentId')::uuid AS id
  FROM unnest(ARRAY['Old', 'Chosen', 'Busy', 'Classy']) name;
SELECT parent_change_home_starting_level(id, 'number', 'Year 2') FROM old_kids WHERE name = 'Chosen';
INSERT INTO student_lesson_attempts(student_id, realm_id) SELECT id, 'number' FROM old_kids WHERE name = 'Busy';
INSERT INTO class_enrollments SELECT id, 'active', null FROM old_kids WHERE name = 'Classy';
SELECT ok((SELECT count(*) = 4 FROM old_kids k, home_student_login_lookup(lower(k.name) || '.early', '1234') l WHERE l.session_token IS NOT NULL), 'everyone could sign in before');
`;

const startTests = `
CREATE FUNCTION live_sessions(p_student uuid) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM student_access_sessions WHERE student_id = p_student AND revoked_at IS NULL $$;
CREATE FUNCTION can_sign_in(p_username text) RETURNS boolean LANGUAGE sql AS $$
  SELECT count(*) = 1 FROM home_student_login_lookup(p_username, '1234') WHERE session_token IS NOT NULL AND student_id IS NOT NULL $$;
SELECT set_config('test.uid', '${id(3)}', false);

-- Only the child who was never set up is held back, and they're signed out. Nothing of theirs is removed.
SELECT ok((SELECT array_agg(k.name) = ARRAY['Old'] FROM old_kids k JOIN students s USING (id) WHERE s.home_levels_pending), 'only Old is held back');
SELECT ok(bool_and(live_sessions(id) = CASE WHEN name = 'Old' THEN 0 ELSE 1 END), 'only Old is signed out') FROM old_kids;
SELECT ok(count(*) = 6, 'Old keeps their placements') FROM student_realm_placement WHERE student_id = (SELECT id FROM old_kids WHERE name = 'Old');
SELECT refuses($q$SELECT can_sign_in('old.early')$q$, 'A parent needs to choose%');
SELECT ok(can_sign_in('chosen.early') AND can_sign_in('busy.early') AND can_sign_in('classy.early'), 'the others still sign in');

-- A child who already has placements must have all six realms confirmed together.
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"number":"Year 2"}')$q$, id), 'Choose a level for every realm') FROM old_kids WHERE name = 'Old';
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"number":"Year 2","measurement":"Year 2","space":"Year 2","statistics":"Year 2"}')$q$, id), 'Choose a level for every realm') FROM old_kids WHERE name = 'Old';
SELECT ok(level_of(id, 'number') = 'Year 4', 'a refused confirmation saves nothing') FROM old_kids WHERE name = 'Old';
SELECT parent_set_home_realm_levels(id, '{"number":"Year 2","measurement":"Year 2","space":"Year 2","statistics":"Year 2","pattern":"not-yet","chance":"not-yet"}') FROM old_kids WHERE name = 'Old';
SELECT ok(can_sign_in('old.early'), 'Old signs in once confirmed');

-- A new child has no levels, and can't sign in until they're confirmed.
CREATE TABLE new_kid AS SELECT create_home_student_for_parent('Zoe', 'New', 'Year 4', 'Year 4', '1234') AS made;
ALTER TABLE new_kid ADD id uuid; UPDATE new_kid SET id = (made->>'studentId')::uuid;
SELECT ok(made->'seededRealms' = '[]' AND NOT EXISTS (SELECT 1 FROM student_realm_placement p WHERE p.student_id = new_kid.id)
  AND NOT EXISTS (SELECT 1 FROM student_realm_progress p WHERE p.student_id = new_kid.id), 'a new child has no levels') FROM new_kid;
SELECT refuses($q$SELECT can_sign_in('zoe.new')$q$, 'A parent needs to choose%');
SELECT ok(live_sessions(id) = 0, 'a refused sign-in leaves no session') FROM new_kid;
SELECT ok((SELECT (c->>'levelsNeeded')::boolean FROM jsonb_array_elements(get_parent_home_snapshot()->'children') c WHERE c->>'studentId' = new_kid.id::text), 'Parent Home asks for levels') FROM new_kid;
SELECT ok((m->>'levelsNeeded')::boolean AND m->>'firstName' = 'Zoe' AND m->'placements' = '[]', 'levels page') FROM new_kid, get_parent_home_student_management(new_kid.id) m;

-- A wrong password gives nothing away, and still counts towards the lock. A right one doesn't count.
SELECT ok(NOT EXISTS (SELECT 1 FROM home_student_login_lookup('zoe.new', '9999')), 'wrong password');
SELECT refuses($q$SELECT can_sign_in('zoe.new')$q$, 'A parent needs to choose%');
SELECT ok((SELECT failed_count = 1 FROM student_login_throttles WHERE login_key = 'home:zoe.new'), 'only wrong passwords count');

-- Changing one realm at a time never unlocks the child.
SELECT parent_change_home_starting_level(id, 'number', 'Year 2') FROM new_kid;
SELECT refuses($q$SELECT can_sign_in('zoe.new')$q$, 'A parent needs to choose%');
SELECT refuses(format($q$SELECT parent_set_home_realm_levels(%L, '{"number":"Year 3","measurement":"Year 2","space":"Year 2","statistics":"Year 2"}')$q$, id), 'Choose a level for every realm') FROM new_kid;

-- Unplaced realms may be left out while they can wait, as the app sends them.
SELECT parent_set_home_realm_levels(id, '{"number":"Year 2","measurement":"Year 2","space":"Year 2","statistics":"Year 2"}') FROM new_kid;
SELECT ok(can_sign_in('zoe.new') AND NOT home_levels_needed(id) AND live_sessions(id) = 1, 'signs in once confirmed') FROM new_kid;
SELECT ok(NOT EXISTS (SELECT 1 FROM student_login_throttles WHERE login_key = 'home:zoe.new'), 'a sign-in clears the count');
SELECT ok((SELECT NOT (c->>'levelsNeeded')::boolean FROM jsonb_array_elements(get_parent_home_snapshot()->'children') c WHERE c->>'studentId' = new_kid.id::text), 'Parent Home stops asking') FROM new_kid;
-- After that, one realm can be changed on its own.
SELECT parent_set_home_realm_levels(id, '{"number":"Year 1"}') FROM new_kid;

-- Changing the password signs the child out, and only the new one works.
SELECT parent_reset_home_student_pin(id, '5678') FROM new_kid;
SELECT ok(live_sessions(id) = 0, 'a new password signs them out') FROM new_kid;
SELECT ok(NOT EXISTS (SELECT 1 FROM home_student_login_lookup('zoe.new', '1234')), 'the old password stops working');
SELECT ok(EXISTS (SELECT 1 FROM home_student_login_lookup('zoe.new', '5678') WHERE session_token IS NOT NULL), 'the new password works');
SELECT refuses(format('SELECT parent_reset_home_student_pin(%L, %L)', id, '567'), '%four digits') FROM new_kid;
SELECT set_config('test.uid', '${id(1)}', false);
SELECT refuses(format('SELECT parent_reset_home_student_pin(%L, %L)', id, '9999'), 'Home student management%') FROM new_kid;
SELECT set_config('test.uid', '${id(3)}', false);

-- A school, or work already done, means the child is never held back.
CREATE TABLE moved AS SELECT (create_home_student_for_parent('Kai', 'Moved', 'Year 1', 'Year 1', '1234')->>'studentId')::uuid AS id;
SELECT ok(home_levels_needed(id), 'Kai needs levels') FROM moved;
INSERT INTO class_enrollments SELECT id, 'active', null FROM moved;
SELECT ok(NOT home_levels_needed(id), 'a class decides instead') FROM moved;
DELETE FROM class_enrollments WHERE student_id = (SELECT id FROM moved);
INSERT INTO student_lesson_attempts(student_id, realm_id) SELECT id, 'number' FROM moved;
SELECT ok(NOT home_levels_needed(id) AND can_sign_in('kai.moved'), 'work already done') FROM moved;

SELECT ok(has_function_privilege('anon', 'home_student_login_lookup(text,text)', 'execute')
  AND has_function_privilege('authenticated', 'get_parent_home_snapshot()', 'execute')
  AND NOT has_function_privilege('anon', 'home_levels_needed(uuid)', 'execute')
  AND NOT has_function_privilege('anon', 'home_student_login_lookup_unthrottled(text,text)', 'execute'), 'sign-in permissions');
`;

try {
  docker(['run', '--detach', '--name', container, '--network', 'none', '--memory', '512m', '-e', 'POSTGRES_PASSWORD=fictional-only', 'postgres:17-alpine']);
  let ready = false;
  for (let i = 0; i < 40; i += 1) {
    if (spawnSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) { ready = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(ready, 'PostgreSQL did not start');
  const psql = ['exec', '-i', container, 'psql', '-X', '-q', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'];
  docker(psql, fixture);
  docker(psql, liveFunctions);
  docker(psql, triggers);
  // Running it twice must be safe.
  docker(psql, migration('20261201100000_home_realms_not_yet'));
  docker(psql, migration('20261201100000_home_realms_not_yet'));
  docker(psql, tests);
  docker(psql, migration('20261126110000_student_login_attempt_limits'));
  docker(psql, beforeStart);
  docker(psql, migration('20261201130000_home_levels_before_start'));
  docker(psql, migration('20261201130000_home_levels_before_start'));
  docker(psql, startTests);
  console.log('PASS Not yet: saving, waiting, opening at the first level, all-or-nothing refusals, kept learning and results, school and account boundaries, permissions.');
  console.log('PASS Levels before start: no placements at creation, sign-in refused until every realm is confirmed, earlier children, sign-in limits, password changes, schools and existing learners unaffected.');
} finally {
  spawnSync('docker', ['rm', '-f', container]);
}
