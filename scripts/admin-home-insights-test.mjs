// Platform admin home insights, usage heartbeat and student controls.
//   1. Pure checks of lib/admin/home-insights.ts and lib/usage-heartbeat.ts (always run).
//   2. Source checks: every admin function refuses non-owners, needs a reason and writes the audit log.
//   3. Database checks against the isolated local Supabase database (reliq-scale-local) inside one
//      transaction that is always rolled back: fictional rows only, nothing is kept. Skipped, with a
//      message, when that local database is not running. Never touches production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  addDays, buildFamilies, childStatus, cohortRetention, familiesNeedingAttention, formatDuration, formatMinutes,
  groupByParents, signupFunnel, totalsFor, weekStart, weeklyTrend,
} from "../lib/admin/home-insights.ts";
import { countedSeconds, deviceClass, usageAreaForPath } from "../lib/usage-heartbeat.ts";
import { namesList, reminderEmail, reminderMailto } from "../lib/admin/reminder-email.ts";

const MIGRATION = "supabase/migrations/20261216120000_admin_home_insights_and_controls.sql";
const migration = readFileSync(MIGRATION, "utf8");

// 1. Pure logic. ----------------------------------------------------------------------------------
const TODAY = "2026-12-15"; // a Tuesday
const day = (d, extra = {}) => ({ d, lm: 0, um: 0, lu: 0, pl: 0, ot: 0, s: 0, si: 0, l: 0, q: 0, a: 0, ...extra });
const child = (id, parents, overrides = {}) => ({
  studentId: id, name: `Child ${id}`, yearLevel: "Year 3", createdAt: "2026-11-01T08:00:00Z", archived: false, levelsPending: false,
  schoolName: null, segment: "home_only", homeStatus: "active", homeCurrent: true, billingStatus: "free",
  homeStartedAt: "2026-11-01T08:00:00Z", homeEndsAt: null, firstLearningAt: "2026-11-02T08:00:00Z", lastSeenAt: "2026-12-14T08:00:00Z",
  device: "ipad", streak: 3, activeWeeks: [], days: [], realms: [], parentIds: parents, ...overrides,
});
const parent = (id, createdAt = "2026-11-01T07:00:00Z") => ({ userId: id, name: `Parent ${id}`, email: `${id}@example.invalid`, status: "active", createdAt, lastSignInAt: null });

assert.equal(weekStart("2026-12-15"), "2026-12-14", "weeks start on Monday");
assert.equal(weekStart("2026-12-14"), "2026-12-14");
assert.equal(weekStart("2026-12-20"), "2026-12-14", "Sunday belongs to the week before it");
assert.equal(addDays("2026-12-01", 30), "2026-12-31");
assert.equal(formatMinutes(0), "0 min");
assert.equal(formatMinutes(59.6), "1 h");
assert.equal(formatMinutes(95), "1 h 35 min");
assert.equal(formatDuration(45.4), "45 min");
assert.equal(formatDuration(71), "1.2 h");
assert.equal(formatDuration(2470), "41 h");

// Totals: only the window counts, and a day shared by two children is one active day.
{
  const a = [day("2026-12-15", { lm: 10, l: 1 }), day("2026-12-09", { lm: 99 }), day("2026-12-08", { lm: 5 })];
  const b = [day("2026-12-15", { pl: 4, um: 6, s: 1 }), day("2026-12-12", { si: 1 })];
  const week = totalsFor([a, b], TODAY, 7);
  assert.equal(week.learningMinutes, 109);
  assert.equal(week.activeDays, 3, "the 15th counts once across both children");
  assert.equal(week.sessions, 1);
  assert.equal(week.playMinutes, 4);
  assert.equal(totalsFor([a], TODAY, 7).learningMinutes, 109, "the 8th is outside seven days ending on the 15th");
  assert.equal(totalsFor([[day(TODAY, { lm: 5, lu: 12 })]], TODAY, 7).learningMinutes, 12, "the two learning trackers are not added: the larger counts");
}

// Status by last seen: under 7 days active, 7 to 13 quiet, 14 or more lapsed, never learnt not started.
assert.equal(childStatus({ firstLearningAt: "x", lastSeenAt: "2026-12-09T01:00:00Z" }, TODAY), "active");
assert.equal(childStatus({ firstLearningAt: "x", lastSeenAt: "2026-12-08T01:00:00Z" }, TODAY), "quiet");
assert.equal(childStatus({ firstLearningAt: "x", lastSeenAt: "2026-12-01T01:00:00Z" }, TODAY), "lapsed");
assert.equal(childStatus({ firstLearningAt: null, lastSeenAt: "2026-12-15T01:00:00Z" }, TODAY), "not_started");

// Households: shared parents join, two parents of one child are one family, unlinked children stand alone.
{
  const { groups, unlinked } = groupByParents([{ id: 1, p: ["mum"] }, { id: 2, p: ["mum", "dad"] }, { id: 3, p: ["dad"] }, { id: 4, p: ["other"] }, { id: 5, p: [] }], (item) => item.p);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((group) => group.items.map((item) => item.id)).sort(), [[1, 2, 3], [4]]);
  assert.deepEqual(unlinked.map((item) => item.id), [5]);
}

// Families, attention and the funnel.
{
  const snapshot = {
    generatedAt: "2026-12-15T01:00:00Z", timezone: "Australia/Melbourne", today: TODAY, fromDate: "2026-09-22",
    usageTrackedSince: "2026-11-25T00:00:00Z", learningTimeTrackedSince: "2026-08-01",
    waitlist: { total: 3, last7Days: 1 },
    parents: [parent("p1"), parent("p2"), parent("p3"), parent("p4", "2026-12-14T07:00:00Z"), parent("p5", "2026-12-01T07:00:00Z")],
    children: [
      child("c1", ["p1"], { days: [day("2026-11-10", { lm: 20 }), day("2026-12-15", { lm: 30, um: 40, lu: 30, pl: 8, ot: 2, s: 2 })], activeWeeks: ["2026-10-26", "2026-11-09", "2026-12-14"] }),
      child("c2", ["p1"], { lastSeenAt: "2026-12-05T08:00:00Z", streak: 7 }),
      child("c3", ["p2"], { lastSeenAt: "2026-12-05T08:00:00Z" }),
      child("c4", ["p3"], { firstLearningAt: null, levelsPending: true, lastSeenAt: null }),
      child("c5", ["p3"], { archived: true }),
    ],
  };
  const families = buildFamilies(snapshot);
  assert.equal(families.length, 5, "three households with children and two parents without a child");
  const p1 = families.find((family) => family.parents[0]?.userId === "p1");
  assert.equal(p1.children.length, 2);
  assert.equal(p1.status, "active", "one active child makes the family active");
  assert.equal(p1.bestStreak, 7);
  assert.equal(p1.week.learningMinutes, 30);
  assert.equal(p1.averageSessionMinutes, 20);
  const p3 = families.find((family) => family.parents[0]?.userId === "p3");
  assert.equal(p3.children.length, 1, "archived children are left out");
  assert.equal(p3.attentionReason, "Starting levels never confirmed");
  const attention = familiesNeedingAttention(families);
  assert.deepEqual(attention.map((family) => family.status), ["quiet", "not_started", "not_started"], "quiet first; a parent who joined yesterday is not chased yet");
  assert.ok(!attention.some((family) => family.parents[0]?.userId === "p4"));
  // Reminder emails: only for families that need attention, written for why they need it.
  assert.equal(reminderEmail(p1), null, "an active family gets no reminder");
  const quiet = reminderEmail(attention[0]);
  assert.ok(quiet.subject.startsWith("We've missed") && quiet.body.includes("10 days"), "a quiet family is told how long it has been");
  assert.match(reminderEmail(p3).body, /confirming their starting levels/);
  const noChild = reminderEmail(attention.find((family) => family.children.length === 0));
  assert.match(noChild.body, /haven't added your child yet/);
  assert.equal(namesList(["Max", "Isla", "Noah"]), "Max, Isla and Noah");
  const link = reminderMailto({ to: ["a@example.invalid"], subject: "Hi & bye", body: "Line 1\nLine 2" });
  assert.equal(link, "mailto:a%40example.invalid?subject=Hi%20%26%20bye&body=Line%201%0ALine%202");
  const funnel = signupFunnel(families, TODAY);
  assert.deepEqual(funnel.map((step) => step.count), [5, 3, 2, 2, 1]);
  const trend = weeklyTrend(snapshot.children, TODAY, 6);
  assert.equal(trend.length, 6);
  assert.equal(trend.at(-1).weekStart, "2026-12-14");
  assert.equal(trend.at(-1).partial, true);
  assert.equal(trend.at(-1).learningMinutes, 30);
  assert.equal(trend.at(-1).activeLearners, 1);
  const cohorts = cohortRetention(families, TODAY, 8);
  const novemberCohort = cohorts.find((row) => row.weekStart === "2026-10-26");
  assert.equal(novemberCohort.families, 3);
  assert.equal(novemberCohort.retention[0], 33, "one of three households active in its first week");
  assert.equal(novemberCohort.retention[7], 33);
  assert.equal(cohorts[0].retention[1], null, "weeks not reached yet are empty, not zero");
}

// Usage heartbeat rules.
assert.equal(usageAreaForPath("/lesson"), "learning");
assert.equal(usageAreaForPath("/statistica/lesson"), "learning");
assert.equal(usageAreaForPath("/level8/quiz"), "learning");
assert.equal(usageAreaForPath("/number-extension"), "learning");
assert.equal(usageAreaForPath("/world"), "play");
assert.equal(usageAreaForPath("/world/battle"), "play");
assert.equal(usageAreaForPath("/wardrobe"), "play");
assert.equal(usageAreaForPath("/home"), "other");
assert.equal(usageAreaForPath("/profile"), "other");
for (const adult of ["/admin", "/admin/home", "/parent", "/parent/children", "/teacher/dashboard", "/school/abc", "/login", "/demo-review/x"]) {
  assert.equal(usageAreaForPath(adult), null, `${adult} is never a child's time`);
}
assert.equal(deviceClass("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/16.6 Safari/605.1.15", 5, 820), "ipad", "iPadOS reports as a Mac with touch");
assert.equal(deviceClass("Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X)", 5, 768), "ipad");
assert.equal(deviceClass("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0, 900), "computer");
assert.equal(deviceClass("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", 5, 390), "phone");
assert.equal(deviceClass("Mozilla/5.0 (Linux; Android 13; SM-X200)", 5, 800), "tablet");
assert.equal(deviceClass("Mozilla/5.0 (Linux; Android 13; Pixel 7) Mobile", 5, 412), "phone");
assert.equal(countedSeconds(15000, true, 1000), 15);
assert.equal(countedSeconds(15000, false, 1000), 0, "hidden tabs do not count");
assert.equal(countedSeconds(15000, true, 180000), 0, "no input for three minutes does not count");
assert.equal(countedSeconds(600000, true, 1000), 30, "a tab woken from sleep counts at most two ticks");

// 2. Source checks. -----------------------------------------------------------------------------
const body = (name) => {
  const start = migration.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, `${name} is defined`);
  return migration.slice(start, migration.indexOf("\n$$;", start));
};
for (const name of ["get_platform_admin_home_insights", "get_platform_admin_student_insights"]) {
  assert.match(body(name), /if not public\.is_platform_owner\(\) then\s+raise exception 'Platform owner access required' using errcode = '42501'/, `${name} refuses non-owners`);
}
const COMMANDS = ["platform_owner_set_home_access", "platform_owner_reset_student_sign_in",
  "platform_owner_set_student_archived", "platform_owner_set_starting_level", "platform_owner_set_current_week"];
assert.ok(!migration.includes("platform_owner_set_student_switches"), "battle and friend switches stay with parents and teachers");
for (const name of COMMANDS) {
  assert.ok(body(name).includes("public.platform_owner_change_reason(p_reason)"), `${name} checks the owner and needs a reason`);
  assert.ok(body(name).includes("public.write_platform_admin_audit("), `${name} writes the audit log`);
  assert.ok(migration.includes(`'${name}(`), `${name} is granted to authenticated only`);
}
assert.ok(body("platform_owner_change_reason").includes("is_platform_owner()"));
{
  const audit = body("platform_owner_reset_student_sign_in").split("write_platform_admin_audit(")[1].split(");")[0];
  assert.ok(audit.includes("'codeChanged', v_pin is not null") && !/v_pin[^ ]|v_pin(?! is not null)/.test(audit), "the audit log records only that the code changed, never the code");
}
assert.ok(body("record_student_usage_secure").includes("public.assert_student_write(p_student_id)"), "heartbeat checks the student");
assert.ok(body("record_student_usage_secure").includes("request_student_session_token() is null"), "adults are never counted as the child");
assert.ok(migration.includes("revoke all on function public.platform_owner_change_reason(text) from public, anon, authenticated"));
assert.ok(migration.includes("revoke all on function public.platform_admin_student_controls(uuid) from public, anon, authenticated"));
assert.ok(migration.includes("alter table public.student_usage_sessions enable row level security"));
assert.ok(migration.includes("revoke all on public.student_usage_sessions from public, anon, authenticated"));

const route = readFileSync("app/api/admin/command/route.ts", "utf8");
for (const name of COMMANDS) assert.ok(route.includes(`"${name}"`), `the admin command route can call ${name}`);
assert.ok(route.includes("runPlatformOwnerCommand<Record<string, unknown>>(rpc"), "student commands go through the owner check");
assert.ok(readFileSync("app/layout.tsx", "utf8").includes("<UsageHeartbeat />"), "the heartbeat is mounted once for the whole app");
assert.ok(readFileSync("components/UsageHeartbeat.tsx", "utf8").includes("useSignedInStudentId()"), "only a real signed-in student is tracked");
const adminPages = ["app/admin/home/page.tsx", "app/admin/users/students/[studentId]/page.tsx", "components/admin/StudentControls.tsx", "components/admin/AdminCharts.tsx"].map((file) => readFileSync(file, "utf8")).join("\n");
assert.ok(!/violet|purple|#7c3aed|#8b5cf6/i.test(adminPages), "adult pages stay black, white and green");

// 3. Database. ----------------------------------------------------------------------------------
const CONTAINER = "supabase_db_reliq-scale-local";
const running = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", CONTAINER], { encoding: "utf8" });
if (running.status !== 0 || running.stdout.trim() !== "true") {
  console.log("Admin home insights: logic and source checks passed. Database checks skipped (local reliq-scale-local is not running).");
  process.exit(0);
}

const sql = `
begin;
create function pg_temp.ok(p boolean, label text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.as_user(p_user uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true),
    set_config('request.headers', '{}', true) $$;
create function pg_temp.as_student(p_token text) returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true),
    set_config('request.headers', json_build_object('x-student-session', p_token)::text, true) $$;
create function pg_temp.refused(p_sql text) returns boolean language plpgsql as $$
  begin execute p_sql; return false; exception when insufficient_privilege then return true; end $$;
create function pg_temp.fails(p_sql text) returns boolean language plpgsql as $$
  begin execute p_sql; return false; exception when others then return true; end $$;

-- Fictional people, all rolled back.
insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('7e570000-0000-4000-a000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner.test@example.invalid', '{}', now(), now()),
  ('7e570000-0000-4000-a000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'parent.test@example.invalid', '{"role":"parent"}', now(), now());
insert into public.user_profiles(user_id, email, display_name, status) values
  ('7e570000-0000-4000-a000-000000000001', 'owner.test@example.invalid', 'Test Owner', 'active'),
  ('7e570000-0000-4000-a000-000000000002', 'parent.test@example.invalid', 'Test Parent', 'active');
insert into public.platform_roles(user_id, role, status) values ('7e570000-0000-4000-a000-000000000001', 'platform_owner', 'active');
insert into public.students(id, display_name, username, pin, school_year_level, working_level, year_level) values
  ('7e570000-0000-4000-b000-000000000001', 'Testy Learner', 'testylearner', '1111', 'Year 3', 'Year 3', 'Year 3');
insert into public.parent_student_links(parent_user_id, student_id, status, link_method) values
  ('7e570000-0000-4000-a000-000000000002', '7e570000-0000-4000-b000-000000000001', 'active', 'parent_created_home_student');
insert into public.student_access_entitlements(student_id, access_source, status, billing_status, starts_at)
  values ('7e570000-0000-4000-b000-000000000001', 'home', 'active', 'free', now() - interval '20 days');
insert into public.student_realm_progress(student_id, realm_id, program_key, working_level, is_current, status, current_week, assigned_week, placement_complete)
  values ('7e570000-0000-4000-b000-000000000001', 'number', 'number:Year 3', 'Year 3', true, 'ASSIGNED_PROGRAM', 2, 2, true);
insert into public.student_access_sessions(student_id, token_hash, expires_at)
  values ('7e570000-0000-4000-b000-000000000001', encode(extensions.digest('test-session-token', 'sha256'), 'hex'), now() + interval '1 day');
insert into public.student_login_throttles(login_key, failed_count, window_started_at, locked_until)
  values ('home:testylearner', 10, now(), now() + interval '10 minutes');

-- Grants: nothing here is open to signed-out visitors except the heartbeat.
select pg_temp.ok(not has_function_privilege('anon', 'public.get_platform_admin_home_insights(integer)', 'execute'), 'anon cannot read insights');
select pg_temp.ok(not has_function_privilege('anon', 'public.platform_owner_set_home_access(uuid,text,text,timestamptz,text)', 'execute'), 'anon cannot change access');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.platform_admin_student_controls(uuid)', 'execute'), 'the controls helper is not granted');
select pg_temp.ok(has_function_privilege('anon', 'public.record_student_usage_secure(uuid,uuid,text,integer,text)', 'execute'), 'students can send a heartbeat');
select pg_temp.ok(not has_table_privilege('anon', 'public.student_usage_sessions', 'select') and not has_table_privilege('authenticated', 'public.student_usage_sessions', 'select'), 'usage rows are not readable directly');

-- A parent (not the owner) is refused everywhere.
select pg_temp.as_user('7e570000-0000-4000-a000-000000000002');
select pg_temp.ok(pg_temp.refused('select public.get_platform_admin_home_insights(84)'), 'a parent cannot read insights');
select pg_temp.ok(pg_temp.refused('select public.get_platform_admin_student_insights(''7e570000-0000-4000-b000-000000000001'')'), 'a parent cannot read student insights');
select pg_temp.ok(pg_temp.refused('select public.platform_owner_set_home_access(''7e570000-0000-4000-b000-000000000001'', ''active'', ''free'', null, ''x'')'), 'a parent cannot change home access via admin');
select pg_temp.ok(pg_temp.refused('select public.platform_owner_reset_student_sign_in(''7e570000-0000-4000-b000-000000000001'', ''2222'', ''x'')'), 'a parent cannot reset via admin');
select set_config('role', 'postgres', true);

-- The heartbeat: only the student's own session counts, and never more time than has passed.
select pg_temp.as_user('7e570000-0000-4000-a000-000000000002');
select pg_temp.ok(pg_temp.refused('select public.record_student_usage_secure(''7e570000-0000-4000-b000-000000000001'', ''7e570000-0000-4000-c000-000000000001'', ''play'', 60, ''ipad'')'), 'a parent is never counted as the child');
select pg_temp.as_student('wrong-token');
select pg_temp.ok(pg_temp.refused('select public.record_student_usage_secure(''7e570000-0000-4000-b000-000000000001'', ''7e570000-0000-4000-c000-000000000001'', ''play'', 60, ''ipad'')'), 'a wrong session is refused');
select pg_temp.as_student('test-session-token');
select pg_temp.ok(public.record_student_usage_secure('7e570000-0000-4000-b000-000000000001', '7e570000-0000-4000-c000-000000000001', 'learning', 500, 'ipad') = 'ok', 'first beat');
select set_config('role', 'postgres', true);
select pg_temp.ok((select learning_seconds = 120 and device = 'ipad' from public.student_usage_sessions where client_key = '7e570000-0000-4000-c000-000000000001'), 'one beat is capped at 120 seconds');
update public.student_usage_sessions set last_seen_at = now() - interval '20 seconds', started_at = now() - interval '3 minutes' where client_key = '7e570000-0000-4000-c000-000000000001';
select pg_temp.as_student('test-session-token');
select public.record_student_usage_secure('7e570000-0000-4000-b000-000000000001', '7e570000-0000-4000-c000-000000000001', 'play', 60, 'computer');
select set_config('role', 'postgres', true);
select pg_temp.ok((select play_seconds between 20 and 26 and device = 'ipad' from public.student_usage_sessions where client_key = '7e570000-0000-4000-c000-000000000001'), 'credit is limited to the time since the last beat');
update public.student_usage_sessions set last_seen_at = now() - interval '31 minutes', started_at = now() - interval '40 minutes' where client_key = '7e570000-0000-4000-c000-000000000001';
select pg_temp.as_student('test-session-token');
select pg_temp.ok(public.record_student_usage_secure('7e570000-0000-4000-b000-000000000001', '7e570000-0000-4000-c000-000000000001', 'play', 60, 'ipad') = 'new_session', 'a session quiet for 30 minutes is closed');
select pg_temp.ok(pg_temp.fails('select public.record_student_usage_secure(''7e570000-0000-4000-b000-000000000001'', ''7e570000-0000-4000-c000-000000000002'', ''sleeping'', 60, ''ipad'')'), 'unknown areas are refused');
select set_config('role', 'postgres', true);

-- The owner reads everything.
select pg_temp.as_user('7e570000-0000-4000-a000-000000000001');
select pg_temp.ok((select jsonb_path_exists(public.get_platform_admin_home_insights(84), '$.children[*] ? (@.studentId == "7e570000-0000-4000-b000-000000000001")')), 'insights include the home child');
select pg_temp.ok((select jsonb_path_exists(public.get_platform_admin_home_insights(84), '$.parents[*] ? (@.userId == "7e570000-0000-4000-a000-000000000002")')), 'insights include the parent account');
select pg_temp.ok((select (public.get_platform_admin_student_insights('7e570000-0000-4000-b000-000000000001')->'controls'->>'signInLockedUntil') is not null), 'the lock-out shows');

-- Controls need a reason, change only what they say, and are audited.
select pg_temp.ok(pg_temp.fails('select public.platform_owner_set_home_access(''7e570000-0000-4000-b000-000000000001'', ''active'', ''trial'', null, ''  '')'), 'a blank reason is refused');
select public.platform_owner_set_home_access('7e570000-0000-4000-b000-000000000001', 'active', 'trial', now() + interval '14 days', 'Trial extension');
select public.platform_owner_reset_student_sign_in('7e570000-0000-4000-b000-000000000001', '4321', 'Locked out');
select pg_temp.ok(pg_temp.fails('select public.platform_owner_set_current_week(''7e570000-0000-4000-b000-000000000001'', ''number'', 13, ''x'')'), 'a week past the end is refused');
select public.platform_owner_set_current_week('7e570000-0000-4000-b000-000000000001', 'number', 5, 'Moving on');
select public.platform_owner_set_starting_level('7e570000-0000-4000-b000-000000000001', 'measurement', 'Year 2', 'Parent says Year 2');
select public.platform_owner_set_student_archived('7e570000-0000-4000-b000-000000000001', true, 'Family left');
select set_config('role', 'postgres', true);
select pg_temp.ok((select battles_enabled and friends_enabled and archived_at is not null and pin = '4321' from public.students where id = '7e570000-0000-4000-b000-000000000001'), 'code and archive applied; parent switches untouched');
select pg_temp.ok((select billing_status = 'trial' and ends_at > now() + interval '13 days' from public.student_access_entitlements where student_id = '7e570000-0000-4000-b000-000000000001' and access_source = 'home'), 'home access extended');
select pg_temp.ok(not exists (select 1 from public.student_access_sessions where student_id = '7e570000-0000-4000-b000-000000000001' and revoked_at is null), 'signed out everywhere');
select pg_temp.ok(not exists (select 1 from public.student_login_throttles where login_key = 'home:testylearner'), 'lock-out cleared');
select pg_temp.ok((select current_week = 5 from public.student_realm_progress where student_id = '7e570000-0000-4000-b000-000000000001' and realm_id = 'number' and is_current), 'week moved');
select pg_temp.ok((select working_level = 'Year 2' from public.student_realm_progress where student_id = '7e570000-0000-4000-b000-000000000001' and realm_id = 'measurement' and is_current), 'starting level set');
select pg_temp.ok((select count(*) = 5 from public.platform_admin_audit_log where entity_id = '7e570000-0000-4000-b000-000000000001' and reason is not null and actor_user_id = '7e570000-0000-4000-a000-000000000001'), 'five audited changes');
select pg_temp.ok(not exists (select 1 from public.platform_admin_audit_log where entity_id = '7e570000-0000-4000-b000-000000000001' and (before_state::text like '%4321%' or after_state::text like '%4321%')), 'the code is not in the audit log');
select pg_temp.as_user('7e570000-0000-4000-a000-000000000001');
select public.platform_owner_set_student_archived('7e570000-0000-4000-b000-000000000001', false, 'Came back');
select set_config('role', 'postgres', true);
set local session_replication_role = replica;
insert into public.student_lesson_attempts(student_id, realm_id, program_key, working_level, week, lesson, lesson_id)
  values ('7e570000-0000-4000-b000-000000000001', 'measurement', 'measurement:Year 2', 'Year 2', 1, 1, 'test-lesson');
set local session_replication_role = origin;
select pg_temp.as_user('7e570000-0000-4000-a000-000000000001');
select pg_temp.ok(pg_temp.fails('select public.platform_owner_set_starting_level(''7e570000-0000-4000-b000-000000000001'', ''measurement'', ''Year 4'', ''x'')'), 'the starting level locks once learning starts');
select set_config('role', 'postgres', true);
select pg_temp.ok((select archived_at is null from public.students where id = '7e570000-0000-4000-b000-000000000001'), 'restored');
rollback;
`;

const result = spawnSync("docker", ["exec", "-i", CONTAINER, "psql", "-X", "-q", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-f", "-"], { input: sql, encoding: "utf8", timeout: 120000 });
if (result.status !== 0) {
  console.error(result.stderr || result.stdout);
  process.exit(1);
}
console.log("Admin home insights passed: logic, heartbeat rules, source checks and local database checks (all rolled back).");
