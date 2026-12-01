// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261201170000_finish_level.sql with the live functions that save a test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-finish-level-${process.pid}`;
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
  const start = source.search(new RegExp(`create or replace function public\\.${name}\\s*\\(`, 'i'));
  assert(start >= 0, `${name} is not in ${file}`);
  const quote = source.slice(start).match(/\bas\s+(\$\w*\$)/i);
  const body = start + quote.index + quote[0].length;
  return `${source.slice(start, source.indexOf(quote[1], body))}${quote[1]};`;
}

const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
CREATE TABLE students(id uuid PRIMARY KEY, class_id uuid);
CREATE TABLE classes(id uuid PRIMARY KEY);
CREATE TABLE student_completion_receipts(student_id uuid, realm_id text, activity_type text, completion_key uuid,
  UNIQUE(student_id, realm_id, activity_type, completion_key));
-- Fixture convention: a student session covers the student in test.student.
CREATE FUNCTION assert_student_access(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  IF current_setting('test.student', true) IS DISTINCT FROM $1::text THEN RAISE EXCEPTION 'Student access denied' USING errcode = '42501'; END IF; END $$;
`;

const liveFunctions = [
  ['20260601135000_student_realm_rpcs', 'save_student_realm_progress'],
  ['20260601135000_student_realm_rpcs', 'save_realm_assessment'],
  ['20260910170000_release_chance_hollow_live_realm', 'realm_first_level'],
  ['20260910170000_release_chance_hollow_live_realm', 'realm_program_key'],
  ['20260915100000_ground_number_measurement_baselines', 'realm_first_level_pretest_enabled'],
  ['20260909120000_enable_entry_level_pretests', 'normalise_first_realm_level_progress'],
  ['20260918120000_home_all_realms_and_cross_realm_unlock', 'curriculum_level_index'],
  ['20261128120000_level8_live', 'realm_program_week_count'],
  ['20261128120000_level8_live', 'realm_week_is_playable'],
  ['20261128120000_level8_live', 'complete_realm_assessment'],
].map(([file, name]) => liveFunction(file, name)).join('\n');

// Students who sat their tests before the migration: 1 passed and waited, 2 failed, 3 passed Level 6,
// 4 passed only their pre-test, 5 had already been at the next level, 6 had already passed it too.
const before = `
CREATE TRIGGER normalise_progress BEFORE INSERT OR UPDATE ON student_realm_progress FOR EACH ROW EXECUTE FUNCTION normalise_first_realm_level_progress();
REVOKE ALL ON FUNCTION complete_realm_assessment(uuid, uuid, text, text, text, text, text, uuid, jsonb, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION complete_realm_assessment(uuid, uuid, text, text, text, text, text, uuid, jsonb, jsonb) TO anon, authenticated;
CREATE FUNCTION ok(p boolean, label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF p IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', label; END IF; END $$;
CREATE FUNCTION kid(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
CREATE FUNCTION level_of(n integer, p_realm text) RETURNS text LANGUAGE sql AS $$
  SELECT working_level FROM student_realm_progress WHERE student_id = kid(n) AND realm_id = p_realm AND is_current $$;
-- Places a student at a level, part way through it.
CREATE FUNCTION place(n integer, p_realm text, p_level text, p_weeks jsonb DEFAULT '[1]', p_current boolean DEFAULT true) RETURNS void LANGUAGE sql AS $$
  INSERT INTO students VALUES (kid(n), NULL) ON CONFLICT DO NOTHING;
  INSERT INTO student_realm_progress(student_id, realm_id, program_key, school_year_level, working_level, is_current, placement_complete, assigned_week, required_weeks)
  VALUES (kid(n), p_realm, realm_program_key(p_level, p_realm), 'Year 4', p_level, p_current, true, 1, p_weeks) $$;
-- Saves a test the way the app does.
CREATE FUNCTION sit(n integer, p_realm text, p_level text, p_type text, p_score integer, p_next text DEFAULT NULL,
  p_key uuid DEFAULT gen_random_uuid()) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN
  PERFORM set_config('test.student', kid(n)::text, false);
  RETURN complete_realm_assessment(kid(n), NULL, p_realm, realm_program_key(p_level, p_realm), 'Year 4', p_level, p_type, p_key,
    jsonb_build_object('score_percent', p_score, 'passed', p_score >= 85),
    jsonb_build_object('status', CASE WHEN p_score >= 85 THEN 'PASSED' ELSE 'ASSIGNED_PROGRAM' END, 'placement_complete', p_next IS NULL,
      'current_week', 1, 'assigned_week', 1, 'required_weeks', '[]'::jsonb, 'next_working_level', p_next,
      'unlocked_legends', CASE WHEN p_type = 'posttest' AND p_score >= 85 THEN jsonb_build_array('reliq-' || p_level) ELSE '[]'::jsonb END)); END $$;

SELECT place(1, 'number', 'Prep'), place(2, 'number', 'Year 2'), place(3, 'number', 'Year 6'), place(4, 'number', 'Year 2'), place(5, 'space', 'Year 3'), place(6, 'space', 'Year 1');
SELECT place(5, 'space', 'Year 4', '[3, 5]', false), place(6, 'space', 'Year 2', '[1]', false);
UPDATE student_realm_progress SET unlocked_legends = '["earlier"]', pretest_score = 60 WHERE student_id = kid(5) AND working_level = 'Year 4';
UPDATE student_realm_progress SET status = 'PASSED', posttest_score = 90 WHERE student_id = kid(6) AND working_level = 'Year 2';
SELECT sit(1, 'number', 'Prep', 'posttest', 85), sit(2, 'number', 'Year 2', 'posttest', 84), sit(3, 'number', 'Year 6', 'posttest', 100),
  sit(4, 'number', 'Year 2', 'pretest', 90, 'Year 3'), sit(5, 'space', 'Year 3', 'posttest', 95), sit(6, 'space', 'Year 1', 'posttest', 95);
SELECT ok(level_of(1, 'number') = 'Prep', 'before: a pass left the student waiting');
CREATE TABLE before_fix AS SELECT * FROM student_realm_progress;
`;

const tests = `
-- Only students waiting on a passed Ground to Level 5 post-test moved on.
SELECT ok(level_of(1, 'number') = 'Year 1' AND level_of(2, 'number') = 'Year 2' AND level_of(3, 'number') = 'Year 6'
  AND level_of(4, 'number') = 'Year 3' AND level_of(5, 'space') = 'Year 4' AND level_of(6, 'space') = 'Year 3', 'students already waiting');
SELECT ok(NOT EXISTS (SELECT 1 FROM before_fix b LEFT JOIN student_realm_progress p USING (id)
  WHERE (p.status, p.posttest_score, p.pretest_score, p.required_weeks, p.assigned_week, p.placement_complete)
    IS DISTINCT FROM (b.status, b.posttest_score, b.pretest_score, b.required_weeks, b.assigned_week, b.placement_complete)
    OR NOT p.unlocked_legends @> b.unlocked_legends), 'nothing already saved was changed or lost');
SELECT ok(p.status = 'ASSIGNED_PROGRAM' AND NOT p.placement_complete AND p.program_key = 'year1-number' AND p.school_year_level = 'Year 4'
  AND p.unlocked_legends = '["reliq-Prep"]', 'the next level is ready for its pre-test, with the RELIQ')
  FROM student_realm_progress p WHERE p.student_id = kid(1) AND p.is_current;
SELECT ok(p.placement_complete AND p.required_weeks = '[3, 5]' AND p.pretest_score = 60
  AND p.unlocked_legends @> '["earlier", "reliq-Year 3"]' AND jsonb_array_length(p.unlocked_legends) = 2, 'earlier work at the next level is kept')
  FROM student_realm_progress p WHERE p.student_id = kid(5) AND p.is_current;
DROP TABLE before_fix;

-- Every Ground to Level 5 pass now moves on, in every realm. 84% doesn't, and a retry can.
DO $$ DECLARE realm text; step integer; levels text[] := ARRAY['Prep','Year 1','Year 2','Year 3','Year 4','Year 5','Year 6']; BEGIN
  FOREACH realm IN ARRAY ARRAY['number','measurement','space','statistics','pattern','chance'] LOOP
    PERFORM place(10, realm, realm_first_level(realm));
    FOR step IN array_position(levels, realm_first_level(realm))..6 LOOP
      PERFORM ok(level_of(10, realm) = levels[step], realm || ' reaches ' || levels[step]);
      PERFORM sit(10, realm, levels[step], 'posttest', 84);
      PERFORM ok(level_of(10, realm) = levels[step], realm || ' stays after 84%');
      PERFORM sit(10, realm, levels[step], 'posttest', 85);
      PERFORM ok(level_of(10, realm) = levels[step + 1] AND (SELECT NOT placement_complete FROM student_realm_progress
        WHERE student_id = kid(10) AND realm_id = realm AND is_current), realm || ' opens ' || levels[step + 1]);
      PERFORM sit(10, realm, levels[step + 1], 'pretest', 40);
    END LOOP;
    PERFORM sit(10, realm, 'Year 6', 'posttest', 100);
    PERFORM ok(level_of(10, realm) = 'Year 6', realm || ': Level 7 still starts with its own pre-test');
    PERFORM sit(10, realm, 'Year 7', 'pretest', 40);
    PERFORM ok(level_of(10, realm) = 'Year 7', realm || ' goes on to Level 7');
  END LOOP;
END $$;

-- Sending a saved test again does nothing. A second copy of an old test is kept, but nobody moves back.
SELECT place(11, 'number', 'Year 2');
SELECT ok(sit(11, 'number', 'Year 2', 'posttest', 90, NULL, kid(99)) AND NOT sit(11, 'number', 'Year 2', 'posttest', 90, NULL, kid(99)), 'saved once');
SELECT ok(level_of(11, 'number') = 'Year 3', 'moved once');
SELECT sit(11, 'number', 'Year 2', 'posttest', 20), sit(11, 'number', 'Year 2', 'posttest', 95);
SELECT ok(level_of(11, 'number') = 'Year 3' AND (SELECT count(*) = 3 FROM student_realm_assessments WHERE student_id = kid(11)), 'a late copy is kept without moving them');
-- Passing a pre-test still opens the next level.
SELECT sit(11, 'number', 'Year 3', 'pretest', 90, 'Year 4');
SELECT ok(level_of(11, 'number') = 'Year 4', 'pre-test pass');

-- Weeks: lessons finish the final week, so optional weeks open on the server as they do in the app.
CREATE FUNCTION playable(n integer, p_realm text, p_level text, p_week integer) RETURNS boolean LANGUAGE sql AS $$
  SELECT realm_week_is_playable(kid(n), p_realm, p_level, realm_program_key(p_level, p_realm), p_week) $$;
CREATE FUNCTION lesson(n integer, p_realm text, p_level text, p_week integer, p_lesson integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO student_lesson_attempts(student_id, realm_id, program_key, working_level, week, lesson, lesson_id)
  VALUES (kid(n), p_realm, 'x', p_level, p_week, p_lesson, 'x') $$;
SELECT place(12, 'number', 'Year 3', '[2, 12]');
SELECT ok(NOT playable(12, 'number', 'Year 3', 12), 'the final week waits for Week 2');
SELECT lesson(12, 'number', 'Year 3', 2, n) FROM generate_series(1, 3) n;
SELECT ok(NOT playable(12, 'number', 'Year 3', 12), 'Week 2 still needs its quiz');
INSERT INTO student_weekly_quiz_attempts(student_id, realm_id, program_key, working_level, week, quiz_id, accuracy_percent, passed)
  VALUES (kid(12), 'number', 'x', 'Year 3', 2, 'x', 80, true);
SELECT ok(playable(12, 'number', 'Year 3', 12) AND NOT playable(12, 'number', 'Year 3', 5), 'then the final week opens');
SELECT lesson(12, 'number', 'Year 3', 12, n) FROM generate_series(1, 2) n;
SELECT ok(NOT playable(12, 'number', 'Year 3', 5), 'two lessons are not enough');
SELECT lesson(12, 'number', 'Year 3', 12, 3);
SELECT ok(playable(12, 'number', 'Year 3', 5), 'three lessons finish it');

-- The app can save its own tests, but can't move a student on directly. Another student is refused.
SELECT ok(has_function_privilege('anon', 'complete_realm_assessment(uuid,uuid,text,text,text,text,text,uuid,jsonb,jsonb)', 'execute')
  AND NOT has_function_privilege('anon', 'open_level_after_posttest(uuid,text)', 'execute')
  AND NOT has_function_privilege('authenticated', 'open_level_after_posttest(uuid,text)', 'execute'), 'permissions');
SELECT set_config('test.student', '${id(11)}', false);
SET ROLE anon;
DO $$ BEGIN
  PERFORM complete_realm_assessment('${id(12)}', NULL, 'number', 'year3-number', 'Year 4', 'Year 3', 'posttest', '${id(98)}');
  RAISE EXCEPTION 'FAILED: another student was saved';
EXCEPTION WHEN insufficient_privilege THEN
  IF SQLERRM <> 'Student access denied' THEN RAISE; END IF;
END $$;
RESET ROLE;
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
  // The tables only: the row policies need teacher tables this test doesn't use.
  docker(psql, migration('20260601134000_create_student_realm_tables').split('ALTER TABLE public.student_realm_progress ENABLE ROW LEVEL SECURITY')[0]);
  docker(psql, liveFunctions);
  docker(psql, before);
  // Running it twice must be safe.
  docker(psql, migration('20261201170000_finish_level'));
  docker(psql, migration('20261201170000_finish_level'));
  docker(psql, tests);
  console.log('Finishing a level (database) passed: waiting students, all six realms, late copies, week access and permissions.');
} finally {
  spawnSync('docker', ['rm', '--force', container]);
}
