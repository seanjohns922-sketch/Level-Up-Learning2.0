// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261204100000_rex_goes_home.sql on top of the earlier Rex migrations: taming sends him home
// (XP rules unchanged), a lesson ends any visit, and only the right adults can call him home.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-rex-home-${process.pid}`;
function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', timeout: 120000 });
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}
const migration = (name) => readFileSync(`supabase/migrations/${name}.sql`, 'utf8');

// Classes 1 and 2; the adult (auth.uid) teaches class 1 and is a parent of student 4 (in class 2).
// The student session in test.student covers that student only.
const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '00000000-0000-4000-8000-000000000999'::uuid $$;
CREATE FUNCTION kid(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
CREATE FUNCTION class_of(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid $$;
CREATE TABLE students(id uuid PRIMARY KEY, class_id uuid);
CREATE TABLE parent_student_links(parent_user_id uuid, student_id uuid, status text);
CREATE TABLE student_completion_receipts(student_id uuid, activity_type text);
CREATE TABLE student_economy_transactions(student_id uuid, transaction_type text, xp_delta integer, source_type text,
  source_key text, metadata jsonb, created_at timestamptz DEFAULT now(), UNIQUE(student_id, source_type, source_key));
CREATE TABLE student_economy_wallets(student_id uuid PRIMARY KEY, xp_earned integer, updated_at timestamptz DEFAULT now());
CREATE FUNCTION can_manage_class(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 = class_of(1) $$;
CREATE FUNCTION assert_parent_role() RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION assert_student_write(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  IF current_setting('test.student', true) IS DISTINCT FROM $1::text THEN RAISE EXCEPTION 'Student write access denied' USING errcode = '42501'; END IF; END $$;
CREATE FUNCTION assert_student_read(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN PERFORM assert_student_write($1); END $$;
INSERT INTO students VALUES (kid(1), class_of(1)), (kid(2), class_of(1)), (kid(3), class_of(2)), (kid(4), class_of(2)), (kid(5), class_of(2));
INSERT INTO parent_student_links VALUES (auth.uid(), kid(4), 'active'), (auth.uid(), kid(5), 'revoked');
`;

// Before the new migration: student 1 tamed Rex and is waiting for a lesson; 2, 3 and 4 have him chasing.
const before = `
INSERT INTO rex_visits(student_id, source, tamed_at) VALUES (kid(1), 'teacher', now());
INSERT INTO rex_visits(student_id, source) VALUES (kid(2), 'teacher'), (kid(3), 'teacher'), (kid(4), 'parent');
`;

const tests = `
CREATE FUNCTION ok(p boolean, label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF p IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', label; END IF; END $$;
CREATE FUNCTION open_visit(n integer) RETURNS boolean LANGUAGE sql AS $$ SELECT exists (SELECT 1 FROM rex_visits WHERE student_id = kid(n) AND cleared_at IS NULL) $$;
SELECT ok(NOT open_visit(1), 'a tamed Rex waiting for a lesson went home');
SELECT ok(open_visit(2) AND open_visit(3) AND open_visit(4), 'chasing visits stay');

-- Taming sends him home and pays once.
SELECT set_config('test.student', kid(2)::text, false);
SELECT ok(tame_rex_secure(kid(2), (SELECT id FROM rex_visits WHERE student_id = kid(2) AND cleared_at IS NULL), 4) = 0, 'four right does not tame');
SELECT ok(open_visit(2), 'still chasing after four right');
SELECT ok(tame_rex_secure(kid(2), (SELECT id FROM rex_visits WHERE student_id = kid(2) AND cleared_at IS NULL), 5) = 50, 'five right pays 50 XP');
SELECT ok(NOT open_visit(2), 'tamed Rex goes home');
SELECT ok((SELECT tamed_at IS NOT NULL FROM rex_visits WHERE student_id = kid(2)), 'the visit is recorded as tamed');
SELECT ok(tame_rex_secure(kid(2), (SELECT id FROM rex_visits WHERE student_id = kid(2)), 5) = 0, 'taming again pays nothing');
SELECT ok((SELECT xp_earned FROM student_economy_wallets WHERE student_id = kid(2)) = 50, 'wallet paid once');
SELECT set_config('test.student', '', false);

-- A lesson ends a visit that was never tamed.
INSERT INTO student_completion_receipts VALUES (kid(3), 'weekly_quiz');
SELECT ok(open_visit(3), 'a quiz does not send him home');
INSERT INTO student_completion_receipts VALUES (kid(3), 'lesson');
SELECT ok(NOT open_visit(3), 'a lesson sends an untamed Rex home');

-- Adults calling him home.
INSERT INTO rex_visits(student_id, source) VALUES (kid(1), 'teacher'), (kid(2), 'teacher'), (kid(3), 'teacher'), (kid(5), 'teacher');
DO $$ BEGIN PERFORM call_rex_home_secure(class_of(2), null); RAISE EXCEPTION 'FAILED: another class'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN PERFORM call_rex_home_secure(null, ARRAY[kid(1), kid(3)]); RAISE EXCEPTION 'FAILED: a student outside the class'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN PERFORM call_rex_home_secure(null, ARRAY[kid(5)]); RAISE EXCEPTION 'FAILED: a revoked parent link'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN PERFORM call_rex_home_secure(null, null); RAISE EXCEPTION 'FAILED: nobody named'; EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAILED%' THEN RAISE; END IF; END $$;
SELECT ok(open_visit(1) AND open_visit(3) AND open_visit(5), 'refused calls end nothing');
SELECT ok(call_rex_home_secure(null, ARRAY[kid(4)]) = 1, 'a linked parent calls him home');
SELECT ok(NOT open_visit(4), 'gone from the parent''s child');
SELECT ok(call_rex_home_secure(null, ARRAY[kid(1)]) = 1, 'a teacher calls him home from a chosen student');
SELECT ok(call_rex_home_secure(class_of(1), null) = 1, 'a teacher calls him home from the whole class');
SELECT ok(NOT open_visit(1) AND NOT open_visit(2), 'class 1 is clear');
SELECT ok(open_visit(3) AND open_visit(5), 'class 2 is untouched');
SELECT ok(call_rex_home_secure(class_of(1), null) = 0, 'calling again ends nothing');

-- Grants.
SELECT ok(NOT has_function_privilege('anon', 'call_rex_home_secure(uuid,uuid[])', 'execute'), 'students cannot call him home');
SELECT ok(has_function_privilege('authenticated', 'call_rex_home_secure(uuid,uuid[])', 'execute'), 'adults can call him home');
SELECT ok(has_function_privilege('anon', 'tame_rex_secure(uuid,uuid,integer)', 'execute'), 'students can still tame him');
`;

try {
  docker(['run', '--detach', '--name', container, '--network', 'none', '--memory', '512m', '-e', 'POSTGRES_PASSWORD=fictional-only', 'postgres:17-alpine']);
  let ready = false;
  for (let i = 0; i < 40; i += 1) {
    if (spawnSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) { ready = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(ready, 'PostgreSQL did not start');
  const psql = ['exec', '-i', container, 'psql', '-X', '-q', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', 'SET search_path TO public', '-f', '-'];
  docker(psql, fixture);
  docker(psql, migration('20261125150000_rex_visits'));
  docker(psql, migration('20261125170000_rex_chosen_students'));
  docker(psql, migration('20261130140000_rex_sent_only'));
  docker(psql, before);
  docker(psql, migration('20261204100000_rex_goes_home'));
  docker(psql, migration('20261204100000_rex_goes_home')); // pasting it twice is safe
  docker(psql, tests);
  console.log('Rex goes home (database) passed: taming, lessons, teacher and parent call-home, permissions.');
} finally {
  spawnSync('docker', ['rm', '--force', container]);
}
