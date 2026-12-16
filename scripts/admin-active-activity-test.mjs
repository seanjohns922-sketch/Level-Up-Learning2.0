// Admin "active" counts: a student who signs in and plays counts as active, even without finishing a lesson.
// Applies the migration inside a transaction on the local reliq-scale-local database and rolls everything back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const MIGRATION = "supabase/migrations/20261216150000_admin_active_means_used_reliq.sql";
const migration = readFileSync(MIGRATION, "utf8");

// 1. Source checks. ---------------------------------------------------------------------------
assert.match(migration, /revoke all on function public\.platform_admin_student_activity\(\) from public, anon, authenticated;/, "the helper is granted to no one");
for (const fn of ["get_platform_admin_operations_snapshot", "get_platform_admin_engagement_snapshot", "get_platform_admin_school_summaries_pa2", "get_platform_admin_home_users", "search_platform_admin_users"]) {
  const start = migration.indexOf(`FUNCTION public.${fn}(`);
  assert.ok(start > 0, `${fn} is replaced`);
  const end = migration.indexOf("$function$;", start);
  const definition = migration.slice(start, end);
  assert.match(definition, /is_platform_owner\(\)/, `${fn} still checks the platform owner`);
  assert.match(definition, /platform_admin_student_activity\(\)/, `${fn} counts every sighting`);
}
assert.match(migration, /'No recent learning activity'/, "the learning alert stays");
assert.ok(!/delete from|update public\.|insert into public\./i.test(migration), "no data changes");

// 2. Database. --------------------------------------------------------------------------------
const CONTAINER = "supabase_db_reliq-scale-local";
const running = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", CONTAINER], { encoding: "utf8" });
if (running.status !== 0 || running.stdout.trim() !== "true") {
  console.log("Admin active activity: source checks passed. Database checks skipped (local reliq-scale-local is not running).");
  process.exit(0);
}

const body = migration.replace(/^begin;$/m, "").replace(/^commit;$/m, "");
const OWNER = "7e570000-0000-4000-a000-0000000000a1";
const KID = "7e570000-0000-4000-b000-0000000000a1";
const sql = `
begin;
${body}
create function pg_temp.ok(p boolean, label text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', '${OWNER}', 'role', 'authenticated')::text, true) $$;

insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('${OWNER}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'active.owner@example.invalid', '{}', now(), now());
insert into public.user_profiles(user_id, email, display_name, status) values ('${OWNER}', 'active.owner@example.invalid', 'Test Owner', 'active');
insert into public.platform_roles(user_id, role, status) values ('${OWNER}', 'platform_owner', 'active');
insert into public.students(id, display_name, username, pin, school_year_level, working_level, year_level)
  values ('${KID}', 'Hub Only', 'hubonlytest', '1111', 'Year 3', 'Year 3', 'Year 3');
insert into public.student_access_entitlements(student_id, access_source, status, billing_status, starts_at)
  values ('${KID}', 'home', 'active', 'free', now() - interval '20 days');
-- Signed in two days ago and played in the hub yesterday; never finished a lesson.
insert into public.student_access_sessions(student_id, token_hash, expires_at, created_at, last_used_at)
  values ('${KID}', 'active-activity-test', now() + interval '1 day', now() - interval '2 days', now() - interval '2 days');
insert into public.student_hub_presence(student_id, seen_at) values ('${KID}', now() - interval '1 day');

select pg_temp.ok(not has_function_privilege('authenticated', 'public.platform_admin_student_activity()', 'execute'), 'the helper is not granted');
select pg_temp.ok((select array_agg(kind order by kind) from public.platform_admin_student_activity() where student_id = '${KID}') = array['hub', 'sign_in'], 'sign-in and hub are seen');

select pg_temp.as_owner();
select pg_temp.ok((select (row->>'lastActiveAt')::timestamptz > now() - interval '25 hours' from jsonb_array_elements(public.get_platform_admin_home_users()->'students') row where row->>'studentId' = '${KID}'), 'home last active is the hub visit');
select pg_temp.ok((select (public.search_platform_admin_users('hubonlytest', 'student', 'all', 'active_7d', null, 1, 5)->>'total')::integer = 1), 'people search finds them as active this week');
select pg_temp.ok((select (activity->>'active7d')::integer >= 1 and activity ? 'learners7d' from (select public.get_platform_admin_operations_snapshot()->'activity' activity) s), 'admin home counts them and reports finished work separately');
select pg_temp.ok((select bool_and(row ? 'learners7d') from jsonb_array_elements(public.get_platform_admin_engagement_snapshot()->'schools') row), 'every school row has finished work');
rollback;
`;

const result = spawnSync("docker", ["exec", "-i", CONTAINER, "psql", "-X", "-q", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-f", "-"], { input: sql, encoding: "utf8", timeout: 120000 });
if (result.status !== 0) {
  console.error(result.stderr || result.stdout);
  process.exit(1);
}
console.log("Admin active activity passed: source checks and local database checks (all rolled back).");
