// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261203100000_one_battle_switch_per_student.sql: one battle switch per student, shared by
// teachers and parents (the latest change wins), teachers pick students like Send Rex, and classes that
// had battles off keep them off for their students.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-battle-switch-${process.pid}`;
function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', timeout: 120000 });
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// Class 900 had battles on; class 901 had them off; class 902 belongs to another teacher.
const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
CREATE TABLE classes(id uuid PRIMARY KEY, battles_enabled boolean NOT NULL DEFAULT true);
CREATE TABLE students(id uuid PRIMARY KEY, class_id uuid REFERENCES classes(id), battles_enabled boolean NOT NULL DEFAULT true, archived_at timestamptz);
-- Fixture convention: the teacher manages classes 900 and 901 only.
CREATE FUNCTION can_manage_class(p uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT p IN ('${id(900)}', '${id(901)}') $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
INSERT INTO classes VALUES ('${id(900)}', true), ('${id(901)}', false), ('${id(902)}', true);
INSERT INTO students(id, class_id, battles_enabled, archived_at) VALUES
  ('${id(1)}', '${id(900)}', true, NULL), ('${id(2)}', '${id(900)}', false, NULL),
  ('${id(3)}', '${id(901)}', true, NULL), ('${id(4)}', '${id(902)}', true, NULL),
  ('${id(5)}', NULL, true, NULL), ('${id(6)}', '${id(900)}', true, now());
`;

const tests = `
-- Nobody gains battles: class 901's students are now off, and every class switch is back on.
DO $$BEGIN
  IF (SELECT battles_enabled FROM students WHERE id = '${id(3)}') THEN RAISE EXCEPTION 'student in a class with battles off still on'; END IF;
  IF NOT (SELECT battles_enabled FROM students WHERE id = '${id(1)}') OR (SELECT battles_enabled FROM students WHERE id = '${id(2)}') THEN RAISE EXCEPTION 'other students changed'; END IF;
  IF EXISTS (SELECT 1 FROM classes WHERE NOT battles_enabled) THEN RAISE EXCEPTION 'a class switch is still off'; END IF;
END$$;

-- The student's own switch decides; archived and unknown students can't battle; home students can.
DO $$BEGIN
  IF NOT battles_allowed('${id(1)}') OR battles_allowed('${id(2)}') OR NOT battles_allowed('${id(5)}') THEN RAISE EXCEPTION 'battles_allowed ignores the student switch'; END IF;
  IF battles_allowed('${id(6)}') OR battles_allowed('${id(99)}') THEN RAISE EXCEPTION 'archived or unknown student allowed'; END IF;
  UPDATE classes SET battles_enabled = false WHERE id = '${id(900)}';
  IF NOT battles_allowed('${id(1)}') THEN RAISE EXCEPTION 'the old class switch is still read'; END IF;
  UPDATE classes SET battles_enabled = true WHERE id = '${id(900)}';
END$$;

-- Teachers pick students; only changed students count; the latest change wins.
DO $$DECLARE n integer; BEGIN
  n := set_students_battles_secure(ARRAY['${id(1)}', '${id(2)}']::uuid[], false);
  IF n <> 1 OR battles_allowed('${id(1)}') THEN RAISE EXCEPTION 'teacher off: % changed', n; END IF;
  UPDATE students SET battles_enabled = true WHERE id = '${id(1)}'; -- the parent switches it back on at home
  IF NOT battles_allowed('${id(1)}') THEN RAISE EXCEPTION 'parent change lost'; END IF;
  n := set_students_battles_secure(ARRAY['${id(1)}']::uuid[], false);
  IF n <> 1 OR battles_allowed('${id(1)}') THEN RAISE EXCEPTION 'teacher change after the parent lost'; END IF;
END$$;

-- A student in someone else's class, a home student or an unknown id: refused, and nothing changes.
DO $$BEGIN
  BEGIN PERFORM set_students_battles_secure(ARRAY['${id(2)}', '${id(4)}']::uuid[], true); RAISE EXCEPTION 'other class allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM set_students_battles_secure(ARRAY['${id(5)}']::uuid[], false); RAISE EXCEPTION 'home student allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM set_students_battles_secure(ARRAY['${id(99)}']::uuid[], false); RAISE EXCEPTION 'unknown student allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM set_students_battles_secure(ARRAY[]::uuid[], false); RAISE EXCEPTION 'empty list allowed';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  BEGIN PERFORM set_students_battles_secure(ARRAY['${id(2)}']::uuid[], NULL); RAISE EXCEPTION 'no on or off allowed';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  IF (SELECT battles_enabled FROM students WHERE id = '${id(2)}') OR NOT (SELECT battles_enabled FROM students WHERE id = '${id(4)}') THEN RAISE EXCEPTION 'a refused call changed something'; END IF;
END$$;

-- The whole-class switch (older pages) sets every current student, not archived ones or other classes.
DO $$BEGIN
  PERFORM set_class_battles_secure('${id(900)}', true);
  IF NOT (battles_allowed('${id(1)}') AND battles_allowed('${id(2)}')) THEN RAISE EXCEPTION 'class on missed a student'; END IF;
  PERFORM set_class_battles_secure('${id(900)}', false);
  IF battles_allowed('${id(1)}') OR battles_allowed('${id(2)}') OR NOT (SELECT battles_enabled FROM students WHERE id = '${id(6)}') THEN RAISE EXCEPTION 'class off wrong'; END IF;
  IF NOT battles_allowed('${id(4)}') THEN RAISE EXCEPTION 'class off reached another class'; END IF;
  BEGIN PERFORM set_class_battles_secure('${id(902)}', false); RAISE EXCEPTION 'other class switch allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END$$;

-- Students (anon) can't call the teacher functions or the helper.
SET ROLE anon;
DO $$BEGIN PERFORM set_students_battles_secure(ARRAY['${id(1)}']::uuid[], true); RAISE EXCEPTION 'anon set students'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM set_class_battles_secure('${id(900)}', true); RAISE EXCEPTION 'anon set class'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM battles_allowed('${id(1)}'); RAISE EXCEPTION 'anon helper'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;
SET ROLE authenticated;
DO $$BEGIN PERFORM battles_allowed('${id(1)}'); RAISE EXCEPTION 'authenticated helper'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;
`;

try {
  docker(['run', '--detach', '--name', container, '--network', 'none', '--memory', '512m', '-e', 'POSTGRES_PASSWORD=fictional-only', 'postgres:17-alpine']);
  let ready = false;
  for (let i = 0; i < 40; i++) {
    if (spawnSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) { ready = true; break; }
    await new Promise((r) => setTimeout(r, 500));
  }
  assert(ready);
  const psql = ['exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'];
  docker(psql, fixture);
  docker(psql, readFileSync('supabase/migrations/20261203100000_one_battle_switch_per_student.sql', 'utf8'));
  docker(psql, tests);
  console.log('PASS battle switch: one switch per student shared by teacher and parent (latest change wins), teachers pick students in their own classes only, classes with battles off stay off, students cannot call the teacher functions.');
} finally {
  docker(['rm', '-f', container]);
}
