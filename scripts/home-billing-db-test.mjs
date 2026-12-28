// Disposable PostgreSQL only: no production connection, credentials or students.
// Checks 20261217120000_home_billing.sql (family plans, webhooks' database side,
// child limits, legacy grants) and 20261217130000_school_hours_home_access.sql
// (school hours by the school's time zone, weekends, holidays, the 4pm lesson grace,
// home access, the flag, sign-in and in-session enforcement, permissions).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const container = `reliq-home-billing-${process.pid}`;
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

// A Saturday night after today: home plans start when they're applied (now), so a fixed
// past date can't show what a plan opens.
const SATURDAY_NIGHT = (() => {
  const day = new Date(Date.now() + 2 * 86_400_000);
  day.setUTCDate(day.getUTCDate() + ((6 - day.getUTCDay() + 7) % 7));
  return `${day.toISOString().slice(0, 10)} 22:00`;
})();
const [P1, P2, P3, P4, P5] = [1, 2, 3, 4, 5].map(id);
const SCHOOL_MEL = id(50); const SCHOOL_PER = id(51); const SCHOOL_HOLS = id(52);
const CLASS_MEL = id(60); const CLASS_PER = id(61); const CLASS_HOLS = id(62);
const LEGACY = id(20); const SHARED = id(21); const SCHOOL_KID = id(22); const PERTH_KID = id(23); const HOLS_KID = id(24); const LONER = id(25);

const fixture = `
SET check_function_bodies = off;
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
SET search_path = public, extensions;
CREATE TABLE schools(id uuid PRIMARY KEY, name text);
CREATE TABLE classes(id uuid PRIMARY KEY, school_id uuid REFERENCES schools(id));
CREATE TABLE students(id uuid PRIMARY KEY, display_name text, first_name text, last_name text, username text, pin text,
  school_year_level text, working_level text, year_level text, class_id uuid, school_id uuid, archived_at timestamptz,
  identity_status text, home_levels_pending boolean NOT NULL DEFAULT false);
CREATE TABLE user_profiles(user_id uuid PRIMARY KEY, status text);
CREATE TABLE student_explorer_codes(student_id uuid, code text, status text);
CREATE TABLE student_access_credentials(student_id uuid, credential_type text, credential_secret text, created_by uuid, revoked_at timestamptz);
CREATE TABLE parent_student_links(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_user_id uuid NOT NULL, student_id uuid NOT NULL,
  relationship text, status text NOT NULL DEFAULT 'active', link_method text, approved_at timestamptz, approved_by uuid,
  ended_at timestamptz, updated_at timestamptz, linked_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(parent_user_id, student_id));
-- As live (20260811100000_platform_admin_pa1.sql), less the academic-year links.
CREATE TABLE student_access_entitlements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  access_source text not null check (access_source in ('school', 'home')),
  school_id uuid references schools(id),
  academic_year_id uuid,
  status text not null default 'active' check (status in ('active', 'paused', 'expired', 'revoked')),
  billing_status text not null default 'free' check (billing_status in ('free', 'trial', 'paid', 'complimentary', 'expired')),
  billing_provider text, subscription_reference text, billing_started_at timestamptz, billing_ended_at timestamptz,
  starts_at timestamptz not null default now(), ends_at timestamptz, notes text,
  created_by uuid, updated_by uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((access_source = 'school' and school_id is not null and academic_year_id is not null)
    or (access_source = 'home' and school_id is null and academic_year_id is null)),
  check (ends_at is null or ends_at >= starts_at),
  check ((billing_status in ('free', 'complimentary') and billing_provider is null and subscription_reference is null)
    or billing_status in ('trial', 'paid', 'expired')));
CREATE UNIQUE INDEX student_access_one_home_idx ON student_access_entitlements (student_id) WHERE access_source = 'home';
CREATE TABLE student_access_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid, token_hash text,
  expires_at timestamptz, revoked_at timestamptz, last_used_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE student_identity_audit_events(id bigint generated always as identity, actor_user_id uuid, action text NOT NULL,
  student_id uuid, before_state jsonb, after_state jsonb);
CREATE TABLE class_enrollments(student_id uuid, status text, ended_at timestamptz);
CREATE TABLE student_school_memberships(student_id uuid, status text, starts_at timestamptz DEFAULT now(), ended_at timestamptz);
CREATE TABLE platform_admin_audit_log(id bigint generated always as identity, actor_user_id uuid, action text NOT NULL,
  entity_type text NOT NULL, entity_id text, before_state jsonb, after_state jsonb, reason text, created_at timestamptz default now());

CREATE FUNCTION assert_parent_role() RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Login required' USING errcode = '42501'; END IF; END $$;
CREATE FUNCTION generate_home_student_username(p_first text, p_last text) RETURNS text LANGUAGE sql AS $$
  SELECT lower(p_first || '.' || p_last) $$;
CREATE FUNCTION ensure_student_explorer_code_internal(p_student uuid, p_by uuid) RETURNS text LANGUAGE sql AS $$ SELECT 'RLQ-TEST' $$;
CREATE FUNCTION teacher_owns_class(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION can_view_student(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION can_manage_student(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;

CREATE FUNCTION ok(p boolean, label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF p IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', label; END IF; END $$;
CREATE FUNCTION refuses(p_sql text, p_message text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  BEGIN EXECUTE p_sql; EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE p_message THEN RAISE; END IF; RETURN;
  END;
  RAISE EXCEPTION 'FAILED: not refused: %', p_sql; END $$;
CREATE FUNCTION as_user(p uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', coalesce(p::text, ''), false) $$;
CREATE FUNCTION home_row(p uuid) RETURNS student_access_entitlements LANGUAGE sql AS $$
  SELECT * FROM student_access_entitlements WHERE student_id = p AND access_source = 'home' $$;
CREATE FUNCTION has_home(p uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT coalesce((SELECT status = 'active' FROM student_access_entitlements WHERE student_id = p AND access_source = 'home'), false) $$;
CREATE FUNCTION apply_sub(p_parent uuid, p_sub text, p_plan text, p_status text, p_until interval DEFAULT interval '30 days',
  p_cancel boolean DEFAULT false, p_trial boolean DEFAULT false, p_scheduled text DEFAULT NULL, p_qty int DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT billing_apply_subscription(p_parent, 'stripe', 'cus_' || left(p_parent::text, 8) || right(p_parent::text, 2), p_sub, p_plan, 'month',
    p_status, now() + p_until, p_cancel, CASE WHEN p_trial THEN now() + interval '7 days' END, p_trial, p_scheduled, coalesce(p_qty, case when p_plan = 'child' then 1 else 2 end), case when p_scheduled = 'child' then 1 end) $$;

INSERT INTO auth.users SELECT unnest(ARRAY['${P1}','${P2}','${P3}','${P4}','${P5}']::uuid[]);
INSERT INTO user_profiles SELECT id, 'active' FROM auth.users;
INSERT INTO schools VALUES ('${SCHOOL_MEL}', 'Melbourne PS'), ('${SCHOOL_PER}', 'Perth PS'), ('${SCHOOL_HOLS}', 'Holiday PS');
INSERT INTO classes VALUES ('${CLASS_MEL}', '${SCHOOL_MEL}'), ('${CLASS_PER}', '${SCHOOL_PER}'), ('${CLASS_HOLS}', '${SCHOOL_HOLS}');
INSERT INTO students(id, display_name, username, pin, class_id, school_id, identity_status) VALUES
  ('${LEGACY}', 'Lee Legacy', 'lee.legacy', '1234', null, null, 'active'),
  ('${SHARED}', 'Sam Shared', 'sam.shared', '1234', null, null, 'active'),
  ('${SCHOOL_KID}', 'Mia School', 'mia', '1234', '${CLASS_MEL}', '${SCHOOL_MEL}', 'active'),
  ('${PERTH_KID}', 'Pat Perth', 'pat', '1234', '${CLASS_PER}', '${SCHOOL_PER}', 'active'),
  ('${HOLS_KID}', 'Hal Holiday', 'hal', '1234', '${CLASS_HOLS}', '${SCHOOL_HOLS}', 'active'),
  ('${LONER}', 'Lou Loner', 'lou', '1234', null, null, 'active');
-- A 2026 free grant made before billing.
INSERT INTO student_access_entitlements(student_id, access_source, status, billing_status, notes)
  VALUES ('${LEGACY}', 'home', 'active', 'free', '2026 free Home access');
INSERT INTO parent_student_links(parent_user_id, student_id) VALUES
  ('${P3}', '${LEGACY}'), ('${P4}', '${SHARED}'), ('${P5}', '${SHARED}'), ('${P5}', '${SCHOOL_KID}');
`;

const liveFunctions = [
  liveFunction('20260812100000_platform_admin_pa4_identity_parent_home', 'activate_free_home_access'),
  liveFunction('20261201130000_home_levels_before_start', 'create_home_student_for_parent'),
  liveFunction('20260717213000_secure_student_completions', 'request_student_session_token'),
  liveFunction('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'can_access_student_read'),
  liveFunction('20260812120000_platform_admin_pa4_parent_read_write_boundary', 'can_write_student'),
  liveFunction('20260718100500_fix_student_session_pgcrypto_resolution', 'student_login_lookup'),
  liveFunction('20260813070000_home_family_onboarding', 'home_student_login_lookup'),
].join(';\n') + ';';

const billingTests = `
SET search_path = public, extensions;
SELECT ok(billing_try_plan_change('${P1}', '${P3}'), 'first request wins');
SELECT ok(NOT billing_try_plan_change('${P1}', '${P4}'), 'same parent busy');
SELECT ok(billing_try_plan_change('${P2}', '${P4}'), 'other family can change plan');
UPDATE billing_plan_change_locks SET expires_at = now() - interval '1 second' WHERE parent_user_id = '${P1}';
SELECT ok(billing_try_plan_change('${P1}', '${P5}'), 'recover crashed worker');
SELECT billing_release_plan_change('${P1}', '${P3}');
SELECT ok(NOT billing_try_plan_change('${P1}', '${P3}'), 'late unlock cannot clear new lock');
SELECT billing_release_plan_change('${P1}', '${P5}');
SELECT ok(billing_try_plan_change('${P1}', '${P3}'), 'owner released');
SELECT billing_release_plan_change('${P1}', '${P3}');
SELECT billing_release_plan_change('${P2}', '${P4}');
SELECT ok(NOT has_function_privilege('authenticated','billing_try_plan_change(uuid,uuid)','execute')
 AND NOT has_function_privilege('anon','billing_release_plan_change(uuid,uuid)','execute'), 'service only');
-- Without a plan a child can be added, but gets no access.
SELECT as_user('${P1}');
CREATE TABLE kids(name text PRIMARY KEY, id uuid);
INSERT INTO kids SELECT 'Ava', (create_home_student_for_parent('Ava', 'One', 'Year 3', 'Year 3', '1234')->>'studentId')::uuid;
SELECT ok(NOT has_home((SELECT id FROM kids WHERE name = 'Ava')), 'no plan, no access');
SELECT ok((get_my_home_billing()->>'status') = 'none' AND NOT (get_my_home_billing()->>'hasAccess')::boolean, 'no plan yet');
SELECT refuses(format('SELECT activate_free_home_access(%L)', (SELECT id FROM kids WHERE name = 'Ava')), 'Home access needs a RELIQ at Home plan%');

-- Trial on 1 Child: access on straight away; the trial is remembered.
SELECT as_user(null);
SELECT apply_sub('${P1}', 'sub_1', 'child', 'trialing', interval '7 days', false, true);
SELECT ok((home_row(id)).status = 'active' AND (home_row(id)).billing_status = 'trial' AND (home_row(id)).billing_provider = 'stripe'
  AND (home_row(id)).subscription_reference = 'sub_1' AND (home_row(id)).home_access_account_id IS NOT NULL, 'trial gives access') FROM kids WHERE name = 'Ava';
SELECT ok((SELECT trial_used_at IS NOT NULL FROM home_access_accounts WHERE parent_user_id = '${P1}'), 'trial used');

-- 1 Child covers one: a second child needs the Family plan.
SELECT as_user('${P1}');
SELECT refuses($q$SELECT create_home_student_for_parent('Ben', 'One', 'Year 1', 'Year 1', '1234')$q$, 'Your plan covers one child%');
SELECT ok((get_my_home_billing()->>'plan') = 'child' AND (get_my_home_billing()->>'childLimit')::int = 1
  AND get_my_home_billing()->'coveredStudentIds' = jsonb_build_array((SELECT id FROM kids WHERE name = 'Ava')), 'billing summary');

-- Upgrading keeps the trial; the second child then gets access at once.
SELECT as_user(null);
SELECT apply_sub('${P1}', 'sub_1', 'family', 'trialing', interval '7 days', false, true);
SELECT as_user('${P1}');
INSERT INTO kids SELECT 'Ben', (create_home_student_for_parent('Ben', 'One', 'Year 1', 'Year 1', '1234')->>'studentId')::uuid;
SELECT ok(bool_and(has_home(id)), 'family covers both') FROM kids;
SELECT ok((SELECT count(*) = 1 FROM home_access_accounts WHERE parent_user_id = '${P1}' AND trial_used_at IS NOT NULL), 'one trial, not restarted');

SELECT refuses($q$SELECT create_home_student_for_parent('Third', 'One', 'Year 1', 'Year 1', '1234')$q$, 'Add a licence%');
SELECT refuses($q$SELECT parent_prioritise_home_children(array['${LEGACY}']::uuid[])$q$, 'Child access denied');
SELECT refuses($q$SELECT apply_sub('${P1}', 'sub_1', 'family', 'active', p_qty => 6)$q$, 'Invalid licence count');
-- Renewal: nothing changes. Unchanged state adds no audit noise.
SELECT as_user(null);
SELECT apply_sub('${P1}', 'sub_1', 'family', 'active', interval '30 days');
CREATE TABLE audit_count AS SELECT count(*) AS n FROM platform_admin_audit_log;
UPDATE home_access_accounts SET access_until = date_trunc('second', access_until) WHERE parent_user_id = '${P1}';
SELECT billing_apply_subscription('${P1}', 'stripe', 'cus_00000000' || right('${P1}', 2), 'sub_1', 'family', 'month', 'active',
  (SELECT access_until FROM home_access_accounts WHERE parent_user_id = '${P1}'), false, null, false, null, 2, null);
SELECT ok((SELECT count(*) FROM platform_admin_audit_log) = (SELECT n FROM audit_count), 'unchanged state is quiet');
SELECT ok(bool_and((home_row(id)).billing_status = 'paid'), 'paid after the trial') FROM kids;

-- Failed payment: Stripe retries and access stays on.
SELECT apply_sub('${P1}', 'sub_1', 'family', 'past_due');
SELECT ok(bool_and(has_home(id)), 'past due keeps access') FROM kids;

SELECT ok(bool_and((home_row(id)).ends_at <= now() + interval '168 hours'), 'no extra retry buffer') FROM kids;
SELECT apply_sub('${P1}', 'sub_1', 'family', 'past_due', interval '-1 hour');
SELECT apply_sub('${P1}', 'sub_1', 'family', 'past_due');
SELECT ok(NOT bool_or(has_home(id)), 'late retries cannot restart grace') FROM kids;
-- Cancel: access until the end of the paid period, then off. Progress is kept, home-only children are signed out.
SELECT apply_sub('${P1}', 'sub_1', 'family', 'active', interval '20 days', true);
SELECT ok(bool_and(has_home(id)), 'cancelled keeps access until the end') FROM kids;
INSERT INTO student_access_sessions(student_id, token_hash, expires_at) SELECT id, 'h-' || name, now() + interval '30 days' FROM kids;
SELECT apply_sub('${P1}', 'sub_1', 'family', 'ended', interval '0 days');
SELECT ok(bool_and((home_row(id)).status = 'expired' AND (home_row(id)).billing_status = 'expired'), 'ended turns access off') FROM kids;
SELECT ok(NOT EXISTS (SELECT 1 FROM student_access_sessions WHERE student_id IN (SELECT id FROM kids) AND revoked_at IS NULL), 'signed out');
SELECT ok((SELECT count(*) = 2 FROM students WHERE id IN (SELECT id FROM kids)), 'children are kept');

-- Resubscribe: straight back on. A late event for the old subscription can't end the new one.
SELECT apply_sub('${P1}', 'sub_2', 'family', 'active');
SELECT ok(bool_and(has_home(id)), 'resubscribed') FROM kids;
SELECT ok((apply_sub('${P1}', 'sub_1', 'family', 'ended', interval '0 days')->>'reason') = 'superseded', 'old subscription ignored');
SELECT ok(bool_and(has_home(id)), 'still on') FROM kids;

SELECT ok(billing_revoke_subscription('stripe', 'cus_00000000' || right('${P1}', 2), 'sub_1', 'refund') IS NULL, 'old refund ignored');
SELECT ok(billing_revoke_subscription('stripe', 'cus_00000000' || right('${P1}', 2), 'sub_1', 'dispute') IS NULL, 'old dispute ignored');
SELECT ok(bool_and(has_home(id)), 'historical charge leaves replacement covered') FROM kids;
SELECT ok(to_regprocedure('public.billing_revoke_subscription(text,text,text)') IS NULL, 'no customer-only revocation');
-- Refund or dispute: off, and a late update for that subscription can't switch it back on.
SELECT ok(billing_revoke_subscription('stripe', 'cus_00000000' || right('${P1}', 2), 'sub_2', 'refund') = 'sub_2', 'revoke returns the subscription to cancel');
SELECT ok(NOT bool_or(has_home(id)), 'refund turns access off') FROM kids;
SELECT apply_sub('${P1}', 'sub_2', 'family', 'active');
SELECT ok(NOT bool_or(has_home(id)) AND (SELECT status = 'revoked' FROM home_access_accounts WHERE parent_user_id = '${P1}'), 'revoked stays off') FROM kids;
SELECT ok(billing_revoke_subscription('stripe', 'cus_unknown', 'sub_2', 'dispute') IS NULL, 'unknown customer');
SELECT apply_sub('${P1}', 'sub_3', 'family', 'active');
SELECT ok(bool_and(has_home(id)), 'a new plan after a refund works') FROM kids;

-- Downgrade at renewal: the parent picks who keeps access.
SELECT as_user('${P1}');
SELECT parent_choose_home_access_child((SELECT id FROM kids WHERE name = 'Ben'));
SELECT ok(bool_and(has_home(id)), 'nothing changes before renewal') FROM kids;
SELECT as_user(null);
SELECT apply_sub('${P1}', 'sub_3', 'family', 'active', interval '30 days', false, false, 'child');
SELECT ok((SELECT scheduled_plan = 'child' FROM home_access_accounts WHERE parent_user_id = '${P1}'), 'downgrade booked');
SELECT apply_sub('${P1}', 'sub_3', 'child', 'active');
SELECT ok(has_home((SELECT id FROM kids WHERE name = 'Ben')) AND NOT has_home((SELECT id FROM kids WHERE name = 'Ava')), 'Ben keeps access');
SELECT as_user('${P2}');
SELECT refuses(format('SELECT parent_choose_home_access_child(%L)', (SELECT id FROM kids WHERE name = 'Ava')), 'Child access denied');

-- A family can have five children at most.
SELECT as_user(null);
SELECT apply_sub('${P2}', 'sub_p2', 'family', 'active', p_qty => 5);
SELECT as_user('${P2}');
SELECT create_home_student_for_parent('K' || n, 'Two', 'Year 2', 'Year 2', '1234') FROM generate_series(1, 5) n;
SELECT refuses($q$SELECT create_home_student_for_parent('K6', 'Two', 'Year 2', 'Year 2', '1234')$q$, 'A family can have up to five children.');

CREATE TEMP TABLE chosen AS SELECT id FROM home_access_covered_students((select id from home_access_accounts where parent_user_id = '${P2}')) id order by id desc limit 3;
SELECT parent_prioritise_home_children(array(select id from chosen));
SELECT as_user(null);
SELECT apply_sub('${P2}', 'sub_p2', 'family', 'active', p_qty => 3);
SELECT ok((select count(*) from home_access_covered_students((select id from home_access_accounts where parent_user_id = '${P2}'))) = 3 AND (select bool_and(has_home(id)) from chosen), 'exactly three selected children retain access');
-- Legacy free access is left alone, and isn't free to switch on any more.
SELECT as_user('${P3}');
SELECT parent_refresh_home_access();
SELECT ok((home_row('${LEGACY}')).billing_status = 'free' AND has_home('${LEGACY}'), 'legacy grant untouched');

-- A child with two parents keeps access while either plan covers them.
SELECT as_user(null);
SELECT apply_sub('${P4}', 'sub_p4', 'family', 'active');
SELECT ok(has_home('${SHARED}'), 'shared child covered');
SELECT as_user('${P5}');
SELECT parent_refresh_home_access();
SELECT ok(has_home('${SHARED}'), 'other parent without a plan changes nothing');

-- Parents use their own role: their summary, never the server's functions.
SELECT as_user('${P1}');
SET ROLE authenticated;
SELECT ok((get_my_home_billing()->>'plan') = 'child', 'parent reads their own plan');
SELECT refuses($q$SELECT billing_revoke_subscription('stripe', 'cus_x', 'sub_2', 'refund')$q$, 'permission denied%');
SELECT refuses($q$SELECT * FROM home_access_accounts$q$, 'permission denied%');
RESET ROLE;

-- Webhook events are processed once.
SELECT as_user(null);
SELECT ok(billing_claim_event('stripe', 'evt_1', 'invoice.paid') = 'new', 'first delivery');
SELECT ok(billing_claim_event('stripe', 'evt_1', 'invoice.paid') = 'retry', 'unfinished delivery is retried');
SELECT billing_finish_event('stripe', 'evt_1', 'Stripe timed out');
SELECT ok(billing_claim_event('stripe', 'evt_1', 'invoice.paid') = 'retry', 'failed delivery is retried');
SELECT billing_finish_event('stripe', 'evt_1', null);
SELECT ok(billing_claim_event('stripe', 'evt_1', 'invoice.paid') = 'duplicate', 'processed delivery is skipped');
SELECT ok(billing_find_parent('stripe', null, 'sub_3') = '${P1}' AND billing_find_parent('stripe', 'cus_00000000' || right('${P1}', 2), null) = '${P1}', 'find parent');
SELECT billing_get_account('${P5}');
SELECT billing_set_customer('${P5}', 'stripe', 'cus_p5');
SELECT refuses($q$SELECT billing_set_customer('${P5}', 'stripe', 'cus_other')$q$, 'This family already has a different billing customer');
SELECT refuses($q$SELECT billing_apply_subscription('${P5}', 'stripe', null, 'sub_x', 'gold', 'month', 'active', now(), false, null, false, null, 2, null)$q$, 'Unknown plan');

-- Only the server's service role reaches billing; parents read their own summary.
SELECT ok(has_function_privilege('service_role', 'billing_apply_subscription(uuid,text,text,text,text,text,text,timestamptz,boolean,timestamptz,boolean,text,integer,integer)', 'execute')
  AND NOT has_function_privilege('authenticated', 'billing_apply_subscription(uuid,text,text,text,text,text,text,timestamptz,boolean,timestamptz,boolean,text,integer,integer)', 'execute')
  AND NOT has_function_privilege('anon', 'billing_claim_event(text,text,text)', 'execute')
  AND NOT has_function_privilege('authenticated', 'billing_revoke_subscription(text,text,text,text)', 'execute')
  AND NOT has_function_privilege('authenticated', 'home_access_sync_account(uuid)', 'execute')
  AND has_function_privilege('authenticated', 'get_my_home_billing()', 'execute')
  AND NOT has_function_privilege('anon', 'get_my_home_billing()', 'execute')
  AND has_function_privilege('authenticated', 'create_home_student_for_parent(text,text,text,text,text)', 'execute')
  AND NOT has_table_privilege('authenticated', 'home_access_accounts', 'select')
  AND NOT has_table_privilege('anon', 'billing_provider_events', 'select'), 'billing permissions');
`;

const schoolHoursTests = `
SET search_path = public, extensions;
SELECT as_user(null);
UPDATE schools SET time_zone = 'Australia/Perth' WHERE id = '${SCHOOL_PER}';
SELECT refuses($q$UPDATE schools SET time_zone = 'Mars/Olympus' WHERE id = '${SCHOOL_PER}'$q$, 'Unknown time zone%');
CREATE FUNCTION window_at(p_student uuid, p_local text, p_tz text DEFAULT 'Australia/Melbourne', p_last text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT student_learning_window(p_student, (p_local::timestamp AT TIME ZONE p_tz),
    CASE WHEN p_last IS NULL THEN NULL ELSE p_last::timestamp AT TIME ZONE p_tz END) $$;
CREATE FUNCTION allowed_at(p_student uuid, p_local text, p_tz text DEFAULT 'Australia/Melbourne', p_last text DEFAULT NULL) RETURNS boolean LANGUAGE sql AS $$
  SELECT (window_at(p_student, p_local, p_tz, p_last)->>'allowed')::boolean $$;

-- Off by default: nothing changes.
SELECT ok(window_at('${SCHOOL_KID}', '2026-12-12 22:00')->>'reason' = 'not_enforced', 'flag off');
UPDATE platform_feature_flags SET enabled = true WHERE key = 'school_hours_home_access';

-- Monday 7 December 2026 in Melbourne.
SELECT ok(window_at('${SCHOOL_KID}', '2026-12-07 08:00')->>'reason' = 'school_hours', 'opens at 8am');
SELECT ok(allowed_at('${SCHOOL_KID}', '2026-12-07 15:59'), 'open at 3:59pm');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-07 07:59'), 'closed before 8am');
SELECT ok(window_at('${SCHOOL_KID}', '2026-12-07 16:00')->>'reason' = 'school_closed', 'closed at 4pm');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-07 20:00'), 'closed in the evening');
-- A lesson in progress at 4pm may be finished, but not stretched out.
SELECT ok(window_at('${SCHOOL_KID}', '2026-12-07 16:20', 'Australia/Melbourne', '2026-12-07 15:50')->>'reason' = 'lesson_grace', 'grace after a lesson at 3:50');
SELECT ok(allowed_at('${SCHOOL_KID}', '2026-12-07 16:40', 'Australia/Melbourne', '2026-12-07 16:35'), 'grace while still going');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-07 16:45', 'Australia/Melbourne', '2026-12-07 16:44'), 'grace ends at 4:45');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-07 16:10', 'Australia/Melbourne', '2026-12-07 15:30'), 'no grace if idle before 3:45');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-12 16:10', 'Australia/Melbourne', '2026-12-12 15:55'), 'no grace on a weekend');
-- Weekends.
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-12 10:00') AND NOT allowed_at('${SCHOOL_KID}', '2026-12-13 10:00'), 'weekend closed');
-- Each school's own time zone: 4:30pm in Melbourne is 1:30pm in Perth.
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '2026-12-07 16:30') AND allowed_at('${PERTH_KID}', '2026-12-07 16:30'), 'Perth still at school');
SELECT ok(allowed_at('${PERTH_KID}', '2026-12-07 15:30', 'Australia/Perth') AND NOT allowed_at('${PERTH_KID}', '2026-12-07 16:05', 'Australia/Perth'), 'Perth closes at 4pm Perth time');
SELECT ok(window_at('${PERTH_KID}', '2026-12-07 10:00', 'Australia/Perth')->>'timeZone' = 'Australia/Perth', 'reports the time zone');
-- Holidays, where a school has term dates for the year.
INSERT INTO school_term_dates(school_id, starts_on, ends_on) VALUES ('${SCHOOL_HOLS}', '2026-10-05', '2026-12-18');
SELECT ok(allowed_at('${HOLS_KID}', '2026-12-15 10:00') AND NOT allowed_at('${HOLS_KID}', '2026-12-21 10:00'), 'school holidays closed');
SELECT ok(allowed_at('${SCHOOL_KID}', '2026-12-21 10:00'), 'no term dates: every weekday counts');
-- Home access opens everything; a child with no school isn't affected.
SELECT apply_sub('${P5}', 'sub_p5', 'family', 'active');
SELECT ok(window_at('${SCHOOL_KID}', '${SATURDAY_NIGHT}')->>'reason' = 'home_access', 'home plan opens evenings and weekends');
SELECT ok(window_at('${LONER}', '${SATURDAY_NIGHT}')->>'reason' = 'no_school', 'no school, no school hours');
INSERT INTO student_access_sessions(student_id, token_hash, expires_at) VALUES ('${SCHOOL_KID}', 'mia-hash', now() + interval '30 days');
SELECT apply_sub('${P5}', 'sub_p5', 'family', 'ended', interval '0 days');
SELECT ok(NOT allowed_at('${SCHOOL_KID}', '${SATURDAY_NIGHT}'), 'plan ended: weekend closed again');
SELECT ok(EXISTS (SELECT 1 FROM student_access_sessions WHERE student_id = '${SCHOOL_KID}' AND revoked_at IS NULL), 'a school child is not signed out when home access ends');

-- In a session: today is a holiday for this school, so reads and writes stop.
UPDATE schools SET time_zone = 'UTC' WHERE id = '${SCHOOL_HOLS}';
DELETE FROM school_term_dates;
INSERT INTO school_term_dates(school_id, starts_on, ends_on) SELECT '${SCHOOL_HOLS}', d, d FROM (SELECT CASE WHEN current_date = date_trunc('year', current_date)::date
  THEN current_date + 1 ELSE date_trunc('year', current_date)::date END AS d) day;
INSERT INTO student_access_sessions(student_id, token_hash, expires_at) VALUES ('${HOLS_KID}', encode(extensions.digest('hal-token', 'sha256'), 'hex'), now() + interval '30 days');
SELECT set_config('request.headers', '{"x-student-session":"hal-token"}', false);
SELECT ok(NOT can_access_student_read('${HOLS_KID}') AND NOT can_write_student('${HOLS_KID}'), 'closed session can read nothing');
SELECT ok((get_student_learning_window_secure('${HOLS_KID}')->>'allowed')::boolean = false, 'the app is told school is out');
SELECT ok(NOT can_access_student_read('${SCHOOL_KID}'), 'a session never reaches another student');
SELECT refuses($q$SELECT get_student_learning_window_secure('${SCHOOL_KID}')$q$, 'Student read access denied');
-- The same as the real student role (anon plus the session header).
SET ROLE anon;
SELECT ok((get_student_learning_window_secure('${HOLS_KID}')->>'allowed')::boolean = false, 'anon with the session is told school is out');
SELECT refuses($q$SELECT get_student_learning_window_secure('${SCHOOL_KID}')$q$, 'Student read access denied');
SELECT refuses($q$SELECT student_learning_window('${HOLS_KID}')$q$, 'permission denied%');
SELECT refuses($q$SELECT * FROM student_login_lookup('${CLASS_HOLS}', 'hal', '1234')$q$, 'School''s out!%');
RESET ROLE;
-- Signing in through the class is refused too, after the password check, with no session left behind.
SELECT refuses($q$SELECT * FROM student_login_lookup('${CLASS_HOLS}', 'hal', '1234')$q$, 'School''s out!%');
SELECT ok((SELECT count(*) = 1 FROM student_access_sessions WHERE student_id = '${HOLS_KID}'), 'no new session');
SELECT ok(NOT EXISTS (SELECT 1 FROM student_login_throttles WHERE login_key LIKE 'school:%:hal'), 'a closed school is not a wrong password');
SELECT ok(NOT EXISTS (SELECT 1 FROM student_login_lookup('${CLASS_HOLS}', 'hal', '9999')), 'wrong password still just fails');
-- With home access, the same session works.
INSERT INTO student_access_entitlements(student_id, access_source, status, billing_status) VALUES ('${HOLS_KID}', 'home', 'active', 'complimentary');
SELECT ok(can_access_student_read('${HOLS_KID}') AND can_write_student('${HOLS_KID}'), 'home access opens the session');
DELETE FROM student_access_entitlements WHERE student_id = '${HOLS_KID}' AND access_source = 'home';
-- Switching the flag off restores today's behaviour.
UPDATE platform_feature_flags SET enabled = false WHERE key = 'school_hours_home_access';
SELECT ok(can_access_student_read('${HOLS_KID}') AND can_write_student('${HOLS_KID}'), 'flag off: session works');
SELECT ok(EXISTS (SELECT 1 FROM student_login_lookup('${CLASS_HOLS}', 'hal', '1234') WHERE session_token IS NOT NULL), 'flag off: sign-in works');
SELECT set_config('request.headers', '{}', false);
SELECT ok(NOT can_access_student_read('${HOLS_KID}'), 'no session, no access');

SELECT ok(has_function_privilege('anon', 'get_student_learning_window_secure(uuid)', 'execute')
  AND has_function_privilege('anon', 'student_login_lookup(uuid,text,text)', 'execute')
  AND NOT has_function_privilege('anon', 'student_learning_window(uuid,timestamptz,timestamptz)', 'execute')
  AND NOT has_function_privilege('anon', 'student_session_for(uuid)', 'execute')
  AND NOT has_function_privilege('authenticated', 'can_access_student_read(uuid)', 'execute')
  AND NOT has_table_privilege('anon', 'platform_feature_flags', 'select')
  AND NOT has_table_privilege('authenticated', 'school_term_dates', 'select'), 'school hours permissions');
`;

const sessionExpiryTests = `
BEGIN;
SET search_path = public, extensions;
SELECT as_user(null);
SELECT apply_sub('${P4}', 'sub_p4', 'family', 'past_due', interval '7 days');
SELECT set_config('request.headers', json_build_object('x-student-session', session_token)::text, true)
FROM home_student_login_lookup('sam.shared', '1234');
SELECT ok(can_access_student_read('${SHARED}') AND can_write_student('${SHARED}'), 'existing session during grace');

-- Advance to the cutoff without a billing refresh. Keep the token and active status.
UPDATE student_access_entitlements SET ends_at = now()
WHERE student_id = '${SHARED}' AND access_source = 'home';
SELECT ok(NOT can_access_student_read('${SHARED}') AND NOT can_write_student('${SHARED}'), 'cutoff blocks existing session without a webhook');
SELECT ok(NOT EXISTS (SELECT 1 FROM home_student_login_lookup('sam.shared', '1234')), 'cutoff blocks fresh login');
UPDATE platform_feature_flags SET enabled = true WHERE key = 'school_hours_home_access';
UPDATE student_access_entitlements SET starts_at = now() - interval '8 days', ends_at = now() - interval '1 second'
WHERE student_id = '${SHARED}' AND access_source = 'home';
SELECT ok(NOT can_access_student_read('${SHARED}') AND NOT can_write_student('${SHARED}'), 'no school fallback after grace');
UPDATE platform_feature_flags SET enabled = false WHERE key = 'school_hours_home_access';
INSERT INTO student_access_entitlements(student_id, access_source, school_id, academic_year_id)
VALUES ('${SHARED}', 'school', '${SCHOOL_MEL}', gen_random_uuid());
SELECT ok(can_access_student_read('${SHARED}') AND can_write_student('${SHARED}'), 'independent school grant survives Home expiry');
DELETE FROM student_access_entitlements WHERE student_id = '${SHARED}' AND access_source = 'school';
SELECT apply_sub('${P4}', 'sub_p4', 'family', 'active');
SELECT ok(can_access_student_read('${SHARED}') AND can_write_student('${SHARED}'), 'renewal restores access for an unrevoked session');
SELECT set_config('request.headers', json_build_object('x-student-session', session_token)::text, true)
FROM home_student_login_lookup('lee.legacy', '1234');
SELECT ok(can_access_student_read('${LEGACY}') AND can_write_student('${LEGACY}'), 'legacy session unaffected');
ROLLBACK;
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
  docker(psql, `SET search_path = public, extensions;\n${liveFunctions}`);
  docker(psql, migration('20261126110000_student_login_attempt_limits'));
  // Running each twice must be safe.
  docker(psql, migration('20261217120000_home_billing'));
  docker(psql, migration('20261217120000_home_billing'));
  docker(psql, migration('20261223010000_home_licences'));
  docker(psql, migration('20261223010000_home_licences'));
  docker(psql, migration('20261228080000_match_refund_subscription'));
  docker(psql, migration('20261228080000_match_refund_subscription'));
  docker(psql, migration('20261228100000_home_plan_change_lock'));
  docker(psql, migration('20261228100000_home_plan_change_lock'));
  docker(psql, billingTests);
  docker(psql, migration('20261217130000_school_hours_home_access'));
  docker(psql, migration('20261217130000_school_hours_home_access'));
  docker(psql, migration('20261228021000_home_session_expiry'));
  docker(psql, migration('20261228021000_home_session_expiry'));
  docker(psql, schoolHoursTests);
  docker(psql, sessionExpiryTests);
  console.log('PASS Home billing: no free access, trial once, child limits (1, 5), upgrade keeps the trial, renew, failed payment, cancel, end, resubscribe, superseded and revoked subscriptions, downgrade choice, legacy grants, shared children, event idempotency, permissions.');
  console.log('PASS School hours: off by default, 8am-4pm in each school\'s time zone, weekends, term holidays, 4pm lesson grace, home access, in-session reads/writes, sign-in, flag off restores, permissions.');
} finally {
  spawnSync('docker', ['rm', '-f', container]);
}
