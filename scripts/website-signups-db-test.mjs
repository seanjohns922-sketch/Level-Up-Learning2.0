// Disposable PostgreSQL only: no production connection, credentials or people.
// Checks the reliq.au sign-up rules in 20261127100000_website_signups.sql, the
// deletion rules in 20261130120000_website_signup_retention.sql and the saved
// names in 20261201150000_website_signup_names.sql.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-website-signups-${process.pid}`;
function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', timeout: 120000 });
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}

const fixture = `
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- Like Supabase: new tables and functions are open to these roles unless a migration closes them.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
-- Stand-in for pg_cron, which this image doesn't include.
CREATE SCHEMA cron; CREATE TABLE cron.job(jobname text PRIMARY KEY, schedule text, command text);
CREATE FUNCTION cron.schedule(text, text, text) RETURNS bigint LANGUAGE sql AS 'INSERT INTO cron.job VALUES ($1, $2, $3); SELECT 1::bigint';
`;

// Rows from before the second migration: one still subscribed, one flagged as unsubscribed, one enquiry.
const before = `
INSERT INTO website_signups(list, email, unsubscribe_token, unsubscribed_at) VALUES
  ('store', 'old@example.com', '00000000-0000-4000-8000-000000000001', null),
  ('store', 'gone@example.com', '00000000-0000-4000-8000-000000000002', now());
INSERT INTO website_signups(list, email, full_name, school_name, unsubscribed_at) VALUES ('school_enquiry', 'gone@example.com', 'G', 'G School', now());
`;

const tests = `
DO $$BEGIN
  IF EXISTS (SELECT 1 FROM website_signups WHERE email = 'gone@example.com' AND list = 'store') THEN RAISE EXCEPTION 'flagged row kept'; END IF;
  IF NOT EXISTS (SELECT 1 FROM website_signups WHERE email = 'gone@example.com' AND list = 'school_enquiry') THEN RAISE EXCEPTION 'enquiry deleted'; END IF;
  IF NOT website_unsubscribe('00000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'link sent before the migration stopped working'; END IF;
  DELETE FROM website_signups;
  IF (SELECT command FROM cron.job WHERE jobname = 'reliq-website-signup-purge') IS DISTINCT FROM 'select public.website_purge_signups();' THEN RAISE EXCEPTION 'daily job'; END IF;
END$$;
SET ROLE anon;
DO $$BEGIN PERFORM count(*) FROM website_signup_secret; RAISE EXCEPTION 'anon can read the secret'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN INSERT INTO website_list_openings VALUES ('waitlist', '2020-01-01'); RAISE EXCEPTION 'anon can set an opening date'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM website_unsubscribe_token('parent@example.com'); RAISE EXCEPTION 'anon can make tokens'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN PERFORM website_purge_signups(); RAISE EXCEPTION 'anon can purge'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
-- The table itself is closed to the site's key.
DO $$BEGIN PERFORM count(*) FROM website_signups; RAISE EXCEPTION 'anon can read the table'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
DO $$BEGIN INSERT INTO website_signups(list, email) VALUES ('waitlist', 'x@y.au'); RAISE EXCEPTION 'anon can insert'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;

DO $$DECLARE r record; t uuid; BEGIN
  SELECT * INTO r FROM website_join_list('waitlist', '  Parent@Example.COM ', '/families', 'client-a');
  IF r.status <> 'joined' OR r.unsubscribe_token IS NULL THEN RAISE EXCEPTION 'first join: %', r; END IF;
  t := r.unsubscribe_token;
  -- Same address, any case: no second row and no token handed out.
  SELECT * INTO r FROM website_join_list('waitlist', 'parent@example.com', '/', 'client-a');
  IF r.status <> 'already' OR r.unsubscribe_token IS NOT NULL THEN RAISE EXCEPTION 'repeat join leaked: %', r; END IF;
  -- Another list is a separate sign-up.
  SELECT * INTO r FROM website_join_list('store', 'parent@example.com', '/store', 'client-a');
  IF r.status <> 'joined' THEN RAISE EXCEPTION 'store list: %', r; END IF;
  IF r.unsubscribe_token IS DISTINCT FROM t THEN RAISE EXCEPTION 'one address, two tokens: %', r; END IF;
  -- An enquiry from the same address is separate and survives unsubscribing.
  PERFORM website_join_list('school_enquiry', 'parent@example.com', '/schools', 'client-d', 'P', null, 'P School');
  PERFORM website_join_list('waitlist', 'someone.else@example.com', '/', 'client-d');
  IF NOT website_unsubscribe(t) THEN RAISE EXCEPTION 'unsubscribe'; END IF;
  IF website_unsubscribe(t) THEN RAISE EXCEPTION 'second unsubscribe should find nothing'; END IF;
  IF website_unsubscribe(gen_random_uuid()) THEN RAISE EXCEPTION 'unknown token accepted'; END IF;
END$$;

RESET ROLE;
DO $$BEGIN
  IF EXISTS (SELECT 1 FROM website_signups WHERE email = 'parent@example.com' AND list <> 'school_enquiry') THEN RAISE EXCEPTION 'unsubscribe kept the address'; END IF;
  IF NOT EXISTS (SELECT 1 FROM website_signups WHERE email = 'parent@example.com' AND list = 'school_enquiry') THEN RAISE EXCEPTION 'unsubscribe deleted the enquiry'; END IF;
  IF NOT EXISTS (SELECT 1 FROM website_signups WHERE email = 'someone.else@example.com') THEN RAISE EXCEPTION 'unsubscribe touched someone else'; END IF;
  DELETE FROM website_signups;
END$$;
SET ROLE anon;
-- Joining again gives the same link, so an older email can still unsubscribe.
DO $$DECLARE first_token uuid; again uuid; BEGIN
  SELECT j.unsubscribe_token INTO first_token FROM website_join_list('waitlist', 'back@example.com') j;
  PERFORM website_unsubscribe(first_token);
  SELECT j.unsubscribe_token INTO again FROM website_join_list('waitlist', 'Back@example.com') j;
  IF again IS DISTINCT FROM first_token OR NOT website_unsubscribe(first_token) THEN RAISE EXCEPTION 'old link broke after rejoining'; END IF;
  PERFORM website_join_list('waitlist', 'parent@example.com', '/families', 'client-b');
END$$;

-- Validation.
DO $$BEGIN PERFORM website_join_list('waitlist', 'not-an-email'); RAISE EXCEPTION 'bad email accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END$$;
DO $$BEGIN PERFORM website_join_list('secret', 'a@b.au'); RAISE EXCEPTION 'unknown list accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END$$;
DO $$BEGIN PERFORM website_join_list('school_enquiry', 'a@b.au'); RAISE EXCEPTION 'enquiry without school'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END$$;
DO $$BEGIN PERFORM website_join_list('school_enquiry', 'a@b.au', '/schools', 'c', 'Ms J', 'teacher', 'Brightside PS', null, 'XX', 300);
  RAISE EXCEPTION 'bad state accepted'; EXCEPTION WHEN check_violation THEN NULL; END$$;

-- School enquiries always store (they can repeat) with every detail.
DO $$DECLARE r record; BEGIN
  SELECT * INTO r FROM website_join_list('school_enquiry', 'lead@school.edu.au', '/schools', 'client-c',
    'Ms Johnson', 'school_leader', 'Brightside Primary', '03 9000 0000', 'VIC', 350, 'Keen for Term 1');
  IF r.status <> 'received' THEN RAISE EXCEPTION 'enquiry: %', r; END IF;
  SELECT * INTO r FROM website_join_list('school_enquiry', 'lead@school.edu.au', '/schools', 'client-c', 'Ms Johnson', null, 'Brightside Primary');
  IF r.status <> 'received' THEN RAISE EXCEPTION 'repeat enquiry: %', r; END IF;
END$$;

-- Throttle: eight an hour from one sender.
DO $$DECLARE r record; BEGIN
  FOR n IN 1..8 LOOP PERFORM website_join_list('literacy', 'kid' || n || '@spam.au', '/', 'flooder'); END LOOP;
  SELECT * INTO r FROM website_join_list('literacy', 'kid9@spam.au', '/', 'flooder');
  IF r.status <> 'rate_limited' THEN RAISE EXCEPTION 'throttle: %', r; END IF;
END$$;
RESET ROLE;

DO $$BEGIN
  IF (SELECT count(*) FROM website_signups WHERE list = 'waitlist') <> 1 THEN RAISE EXCEPTION 'waitlist rows'; END IF;
  IF (SELECT count(*) FROM website_signups WHERE list = 'school_enquiry') <> 2 THEN RAISE EXCEPTION 'enquiry rows'; END IF;
  IF (SELECT count(*) FROM website_signups WHERE list = 'literacy') <> 8 THEN RAISE EXCEPTION 'throttled row stored'; END IF;
  IF (SELECT email FROM website_signups WHERE list = 'waitlist') IS DISTINCT FROM 'parent@example.com' THEN RAISE EXCEPTION 'email not normalised'; END IF;
  IF (SELECT state || student_count FROM website_signups WHERE list = 'school_enquiry' ORDER BY created_at LIMIT 1) IS DISTINCT FROM 'VIC350' THEN RAISE EXCEPTION 'enquiry details'; END IF;
END$$;

-- Names: saved for the waitlist, optional, added once if missing and never changed.
DELETE FROM website_signups;
SET ROLE anon;
DO $$DECLARE r record; BEGIN
  PERFORM website_join_list('waitlist', 'named@example.com', '/families', 'client-e', '  Sam Lee ');
  SELECT * INTO r FROM website_join_list('waitlist', 'Named@example.com', '/families', 'client-e', 'Someone Else');
  IF r.status <> 'already' OR r.unsubscribe_token IS NOT NULL THEN RAISE EXCEPTION 'repeat join with a name: %', r; END IF;
  PERFORM website_join_list('waitlist', 'early@example.com', '/families', 'client-e');
  PERFORM website_join_list('waitlist', 'early@example.com', '/families', 'client-e', 'Alex Early');
  PERFORM website_join_list('waitlist', 'blank@example.com', '/families', 'client-e', '   ');
END$$;
DO $$BEGIN PERFORM website_join_list('waitlist', 'long@example.com', '/families', 'client-e', repeat('x', 121));
  RAISE EXCEPTION 'long name accepted'; EXCEPTION WHEN check_violation THEN NULL; END$$;
RESET ROLE;
DO $$BEGIN
  IF (SELECT string_agg(email || '=' || coalesce(full_name, '-'), ',' ORDER BY email) FROM website_signups)
    IS DISTINCT FROM 'blank@example.com=-,early@example.com=Alex Early,named@example.com=Sam Lee' THEN RAISE EXCEPTION 'waitlist names'; END IF;
END$$;

-- Daily job: IP hashes go within 30 days; a list goes within 6 months of its own opening date.
DELETE FROM website_signups;
INSERT INTO website_signups(list, email, client_key, created_at) VALUES
  ('waitlist', 'a@example.com', 'old-hash', now() - interval '29 days 1 hour'),
  ('literacy', 'b@example.com', 'new-hash', now() - interval '28 days'),
  ('store', 'c@example.com', null, now() - interval '3 years');
INSERT INTO website_signups(list, email, full_name, school_name) VALUES ('school_enquiry', 'd@example.com', 'D', 'D School');
SELECT website_purge_signups();
DO $$BEGIN
  IF (SELECT count(*) FROM website_signups) <> 4 THEN RAISE EXCEPTION 'deleted before any opening date'; END IF;
  IF (SELECT client_key FROM website_signups WHERE list = 'waitlist') IS NOT NULL THEN RAISE EXCEPTION 'old hash kept'; END IF;
  IF (SELECT client_key FROM website_signups WHERE list = 'literacy') IS NULL THEN RAISE EXCEPTION 'recent hash cleared'; END IF;
END$$;
INSERT INTO website_list_openings VALUES
  ('waitlist', ((timezone('Australia/Melbourne', now()))::date - interval '7 months')::date),
  ('literacy', ((timezone('Australia/Melbourne', now()))::date - interval '5 months')::date);
SELECT website_purge_signups();
DO $$BEGIN
  IF (SELECT string_agg(list, ',' ORDER BY list) FROM website_signups) IS DISTINCT FROM 'literacy,school_enquiry,store' THEN RAISE EXCEPTION 'wrong lists deleted'; END IF;
END$$;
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
  docker(psql, readFileSync('supabase/migrations/20261127100000_website_signups.sql', 'utf8'));
  docker(psql, before);
  const cronExtension = 'create extension if not exists pg_cron with schema pg_catalog;';
  const retention = readFileSync('supabase/migrations/20261130120000_website_signup_retention.sql', 'utf8');
  assert(retention.includes(cronExtension));
  docker(psql, retention.replace(cronExtension, ''));
  docker(psql, readFileSync('supabase/migrations/20261201150000_website_signup_names.sql', 'utf8'));
  docker(psql, tests);
  console.log('PASS website sign-ups: table closed to the site key, one row per address per list, names saved once and never changed, no token leak on repeats, unsubscribe deletes the address from every list but keeps enquiries, old links work after rejoining, IP hashes and opened lists are deleted on time, validation and throttle hold.');
} finally {
  docker(['rm', '-f', container]);
}
