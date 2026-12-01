// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261201170000_finish_level.sql, 20261202090000_next_level_without_pretest.sql and
// 20261202120000_level6_pretest_continues.sql, in that order, with the live functions that save a test.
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
// 4 passed only their pre-test, 5 had already been at the next level, 6 had already passed it too, 7 passed
// Level 7, 8 passed Level 8, and 9 had only been waiting for the next level's pre-test.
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
SELECT place(7, 'number', 'Year 7'), place(8, 'number', 'Year 8'), place(9, 'number', 'Year 4'), place(9, 'number', 'Year 5', '[]', false);
UPDATE student_realm_progress SET placement_complete = false WHERE student_id = kid(9) AND working_level = 'Year 5';
SELECT place(5, 'space', 'Year 4', '[3, 5]', false), place(6, 'space', 'Year 2', '[1]', false);
UPDATE student_realm_progress SET unlocked_legends = '["earlier"]', pretest_score = 60 WHERE student_id = kid(5) AND working_level = 'Year 4';
UPDATE student_realm_progress SET status = 'PASSED', posttest_score = 90 WHERE student_id = kid(6) AND working_level = 'Year 2';
SELECT sit(1, 'number', 'Prep', 'posttest', 85), sit(2, 'number', 'Year 2', 'posttest', 84), sit(3, 'number', 'Year 6', 'posttest', 100),
  sit(4, 'number', 'Year 2', 'pretest', 90, 'Year 3'), sit(5, 'space', 'Year 3', 'posttest', 95), sit(6, 'space', 'Year 1', 'posttest', 95),
  sit(7, 'number', 'Year 7', 'posttest', 90), sit(8, 'number', 'Year 8', 'posttest', 90), sit(9, 'number', 'Year 4', 'posttest', 90);
SELECT ok(level_of(1, 'number') = 'Prep', 'before: a pass left the student waiting');
CREATE TABLE before_fix AS SELECT * FROM student_realm_progress;
`;

// Between the two migrations, 1 is waiting for a pre-test. A teacher has since reopened 20's Level 7 pre-test.
const between = `
SELECT ok((SELECT NOT placement_complete FROM student_realm_progress WHERE student_id = kid(1) AND is_current), 'the first migration asked for a pre-test');
SELECT place(20, 'number', 'Year 6', '[1]', false), place(20, 'number', 'Year 7');
UPDATE student_realm_progress SET status = 'PASSED', posttest_score = 90 WHERE student_id = kid(20) AND working_level = 'Year 6';
UPDATE student_realm_progress SET placement_complete = false WHERE student_id = kid(20) AND is_current;
-- At Level 6: 21 passed the pre-test and waited, 22 scored 84%, 23 is part way through, 24 passed it but has Level 7 work.
SELECT place(21, 'space', 'Year 6'), place(22, 'space', 'Year 6'), place(23, 'space', 'Year 6'), place(24, 'space', 'Year 6'), place(24, 'space', 'Year 7', '[4]', false);
SELECT sit(21, 'space', 'Year 6', 'pretest', 85), sit(22, 'space', 'Year 6', 'pretest', 84), sit(24, 'space', 'Year 6', 'pretest', 100);
UPDATE student_realm_progress SET unlocked_legends = '["kept"]' WHERE student_id = kid(21);
`;

const tests = `
-- A student starts a level at Week 1 of every week, with no pre-test.
CREATE FUNCTION started(n integer, p_realm text) RETURNS boolean LANGUAGE sql AS $$
  SELECT p.status = 'ASSIGNED_PROGRAM' AND p.placement_complete AND p.current_week = 1 AND p.assigned_week = 1
    AND p.pretest_score IS NULL AND p.optional_weeks = '[]' AND p.required_weeks = (
      SELECT jsonb_agg(w ORDER BY w) FROM generate_series(1, realm_program_week_count(p_realm, p.working_level)) w)
    AND realm_week_is_playable(kid(n), p_realm, p.working_level, p.program_key, 1)
    AND NOT realm_week_is_playable(kid(n), p_realm, p.working_level, p.program_key, 2)
  FROM student_realm_progress p WHERE p.student_id = kid(n) AND p.realm_id = p_realm AND p.is_current $$;

-- Everyone waiting on a passed post-test moved on. Nobody else did.
SELECT ok(level_of(1, 'number') = 'Year 1' AND level_of(2, 'number') = 'Year 2' AND level_of(3, 'number') = 'Year 7'
  AND level_of(4, 'number') = 'Year 3' AND level_of(5, 'space') = 'Year 4' AND level_of(6, 'space') = 'Year 3'
  AND level_of(7, 'number') = 'Year 8' AND level_of(8, 'number') = 'Year 8' AND level_of(9, 'number') = 'Year 5', 'students already waiting');
SELECT ok(started(1, 'number') AND started(3, 'number') AND started(6, 'space') AND started(7, 'number') AND started(9, 'number'), 'they start at Week 1');
SELECT ok((SELECT NOT placement_complete FROM student_realm_progress WHERE student_id = kid(4) AND is_current), 'a new student who passes a pre-test still takes the next one');
SELECT ok(level_of(20, 'number') = 'Year 7' AND (SELECT NOT placement_complete FROM student_realm_progress WHERE student_id = kid(20) AND is_current), 'a reopened pre-test stays open');
-- A Level 6 pre-test pass goes on to the Level 7 pre-test. Other Level 6 students stay where they were.
SELECT ok(level_of(21, 'space') = 'Year 7' AND (SELECT NOT placement_complete AND program_key = 'year7-starpath' AND unlocked_legends = '["kept"]'
  FROM student_realm_progress WHERE student_id = kid(21) AND is_current), 'waiting on a Level 6 pre-test');
SELECT ok(level_of(22, 'space') = 'Year 6' AND level_of(23, 'space') = 'Year 6', 'other Level 6 students');
SELECT ok(level_of(24, 'space') = 'Year 7' AND (SELECT placement_complete AND required_weeks = '[4]'
  FROM student_realm_progress WHERE student_id = kid(24) AND is_current), 'earlier Level 7 work is kept');
SELECT ok(NOT EXISTS (SELECT 1 FROM before_fix b LEFT JOIN student_realm_progress p USING (id)
  WHERE b.placement_complete AND (p.status, p.posttest_score, p.pretest_score, p.required_weeks, p.assigned_week, p.placement_complete)
    IS DISTINCT FROM (b.status, b.posttest_score, b.pretest_score, b.required_weeks, b.assigned_week, b.placement_complete)
    OR NOT p.unlocked_legends @> b.unlocked_legends), 'nothing already saved was changed or lost');
SELECT ok(p.program_key = 'year1-number' AND p.school_year_level = 'Year 4'
  AND p.unlocked_legends = '["reliq-Prep"]', 'the new level keeps the RELIQ')
  FROM student_realm_progress p WHERE p.student_id = kid(1) AND p.is_current;
SELECT ok(p.placement_complete AND p.required_weeks = '[3, 5]' AND p.pretest_score = 60
  AND p.unlocked_legends @> '["earlier", "reliq-Year 3"]' AND jsonb_array_length(p.unlocked_legends) = 2, 'earlier work at the next level is kept')
  FROM student_realm_progress p WHERE p.student_id = kid(5) AND p.is_current;
DROP TABLE before_fix;

-- Every pass from Ground to Level 7 starts the next level, in every realm. 84% doesn't, and a retry can.
DO $$ DECLARE realm text; step integer; levels text[] := ARRAY['Prep','Year 1','Year 2','Year 3','Year 4','Year 5','Year 6','Year 7','Year 8']; BEGIN
  FOREACH realm IN ARRAY ARRAY['number','measurement','space','statistics','pattern','chance'] LOOP
    PERFORM place(10, realm, realm_first_level(realm));
    FOR step IN array_position(levels, realm_first_level(realm))..8 LOOP
      PERFORM ok(level_of(10, realm) = levels[step], realm || ' reaches ' || levels[step]);
      PERFORM sit(10, realm, levels[step], 'posttest', 84);
      PERFORM ok(level_of(10, realm) = levels[step], realm || ' stays after 84%');
      PERFORM sit(10, realm, levels[step], 'posttest', 85);
      PERFORM ok(level_of(10, realm) = levels[step + 1] AND started(10, realm), realm || ' starts ' || levels[step + 1]);
    END LOOP;
    PERFORM sit(10, realm, 'Year 8', 'posttest', 100);
    PERFORM ok(level_of(10, realm) = 'Year 8' AND (SELECT status = 'PASSED' FROM student_realm_progress
      WHERE student_id = kid(10) AND realm_id = realm AND is_current), realm || ' finishes at Level 8');
  END LOOP;
END $$;

-- Sending a saved test again does nothing. A second copy of an old test is kept, but nobody moves back.
SELECT place(11, 'number', 'Year 2');
SELECT ok(sit(11, 'number', 'Year 2', 'posttest', 90, NULL, kid(99)) AND NOT sit(11, 'number', 'Year 2', 'posttest', 90, NULL, kid(99)), 'saved once');
SELECT ok(level_of(11, 'number') = 'Year 3', 'moved once');
SELECT sit(11, 'number', 'Year 2', 'posttest', 20), sit(11, 'number', 'Year 2', 'posttest', 95);
SELECT ok(level_of(11, 'number') = 'Year 3' AND (SELECT count(*) = 3 FROM student_realm_assessments WHERE student_id = kid(11)), 'a late copy is kept without moving them');
-- A new student's pre-tests are unchanged: a pass leads to the next one, and a lower score sets the level.
SELECT place(13, 'number', 'Year 3');
SELECT sit(13, 'number', 'Year 3', 'pretest', 90, 'Year 4');
SELECT ok(level_of(13, 'number') = 'Year 4' AND (SELECT NOT placement_complete FROM student_realm_progress WHERE student_id = kid(13) AND is_current), 'pre-test pass');
-- From Level 6 they go on to 7, then 8, in every realm. A post-test there needs no new test (checked above).
DO $$ DECLARE realm text; BEGIN
  FOREACH realm IN ARRAY ARRAY['number','measurement','space','statistics','pattern','chance'] LOOP
    PERFORM place(14, realm, 'Year 6');
    PERFORM sit(14, realm, 'Year 6', 'pretest', 85, 'Year 7');
    PERFORM ok(level_of(14, realm) = 'Year 7' AND (SELECT NOT placement_complete FROM student_realm_progress
      WHERE student_id = kid(14) AND realm_id = realm AND is_current), realm || ': Level 7 pre-test is next');
    PERFORM sit(14, realm, 'Year 7', 'pretest', 85, 'Year 8');
    PERFORM ok(level_of(14, realm) = 'Year 8' AND (SELECT NOT placement_complete FROM student_realm_progress
      WHERE student_id = kid(14) AND realm_id = realm AND is_current), realm || ': Level 8 pre-test is next');
    PERFORM sit(14, realm, 'Year 8', 'pretest', 40);
    PERFORM ok(level_of(14, realm) = 'Year 8' AND (SELECT placement_complete AND
      jsonb_array_length(required_weeks) = realm_program_week_count(realm, 'Year 8') FROM student_realm_progress
      WHERE student_id = kid(14) AND realm_id = realm AND is_current), realm || ': starts Level 8');
  END LOOP;
END $$;
SELECT sit(13, 'number', 'Year 4', 'pretest', 40);
SELECT ok(level_of(13, 'number') = 'Year 4' AND (SELECT placement_complete FROM student_realm_progress WHERE student_id = kid(13) AND is_current), 'pre-test sets the level');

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
  docker(psql, between);
  docker(psql, migration('20261202090000_next_level_without_pretest'));
  docker(psql, migration('20261202090000_next_level_without_pretest'));
  docker(psql, migration('20261202120000_level6_pretest_continues'));
  docker(psql, migration('20261202120000_level6_pretest_continues'));
  // Pasting all three again, in order, must be safe too.
  docker(psql, migration('20261201170000_finish_level'));
  docker(psql, migration('20261202090000_next_level_without_pretest'));
  docker(psql, migration('20261202120000_level6_pretest_continues'));
  docker(psql, tests);
  console.log('Finishing a level (database) passed: waiting students, all six realms, late copies, week access and permissions.');
} finally {
  spawnSync('docker', ['rm', '--force', container]);
}
