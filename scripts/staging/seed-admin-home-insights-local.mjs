/* global fetch, AbortSignal */
// Local only: fictional home families for the platform admin's home insights, plus a local platform owner.
// Writes to the isolated reliq-scale-local database (API port 56521 and its own database container) and
// nothing else. Every row it makes uses the 5eed0000- id prefix or an @example.invalid email, and a re-run
// first removes the rows a previous run made.
//
//   node scripts/staging/seed-admin-home-insights-local.mjs
//
// Families follow realistic patterns: keen daily learners, weekend learners, families who fade after a few
// weeks, children whose parent never confirmed levels, brand-new sign-ups and parents who never added a child.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { localConfig, localDir } from './local-config.mjs';

const config = localConfig();
const CONTAINER = 'supabase_db_reliq-scale-local';
const OWNER_EMAIL = 'admin.owner@example.invalid';
const ownerFile = path.join(localDir, 'admin-owner.json');

function psql(sql) {
  const result = spawnSync('docker', ['exec', '-i', CONTAINER, 'psql', '-X', '-q', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
    { input: sql, encoding: 'utf8', timeout: 300000 });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout);
}

async function request(route, body, token = config.SERVICE_ROLE_KEY) {
  const response = await fetch(`${config.API_URL}${route}`, {
    method: 'POST',
    headers: { apikey: config.ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${route}: ${response.status} ${data?.msg ?? data?.message ?? 'request failed'}`);
  return data;
}

// A local platform owner who can sign in at /login (password kept in the gitignored local archive).
const owner = fs.existsSync(ownerFile)
  ? JSON.parse(fs.readFileSync(ownerFile, 'utf8'))
  : { email: OWNER_EMAIL, password: crypto.randomBytes(18).toString('base64url') };
if (!owner.userId) {
  const user = await request('/auth/v1/admin/users', {
    email: owner.email, password: owner.password, email_confirm: true,
    user_metadata: { role: 'platform_owner', display_name: 'Sean Owner' },
  });
  owner.userId = user.id;
  fs.writeFileSync(ownerFile, JSON.stringify(owner, null, 2), { mode: 0o600 });
}

// Deterministic pseudo-random numbers, so every run seeds the same picture.
let seed = 20261215;
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (items) => items[Math.floor(random() * items.length)];
const id = (kind, n) => `5eed0000-0000-4000-${kind}-${String(n).padStart(12, '0')}`;
const q = (value) => (value === null || value === undefined ? 'null' : `'${String(value).replaceAll("'", "''")}'`);

const FIRST = ['Ava', 'Noah', 'Mia', 'Leo', 'Isla', 'Oliver', 'Zara', 'Jack', 'Ruby', 'Lucas', 'Ivy', 'Harry', 'Chloe', 'Max', 'Willow',
  'Archie', 'Matilda', 'Hudson', 'Sienna', 'Theo', 'Evie', 'Kai', 'Lily', 'Arlo', 'Grace', 'Eli', 'Pippa', 'Finn', 'Maya', 'Ned'];
const LAST = ['Nguyen', 'Smith', 'Patel', 'Kelly', 'Chen', 'Walker', 'Rossi', 'Taylor', 'Singh', 'Murphy', 'Brown', 'Wilson', 'Khan',
  'Martin', 'Papadopoulos', 'Lee', 'OConnor', 'Ahmed', 'Clarke', 'Russo', 'Tran', 'Evans', 'Hughes', 'Lim', 'Baker', 'Costa', 'Wright', 'Ali'];
const YEARS = ['Prep', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];
const DEVICES = ['ipad', 'ipad', 'ipad', 'computer', 'computer', 'tablet', 'phone'];
// keen: most weekdays; weekend: Saturdays and Sundays; fading: keen for a few weeks then quiet;
// stalled: never confirmed levels; new: joined this week; casual: a couple of days a week.
const PERSONAS = ['keen', 'keen', 'keen', 'weekend', 'weekend', 'fading', 'fading', 'fading', 'casual', 'casual', 'stalled', 'new'];

const DAY = 86400000;
const now = Date.now();
const melbourneDate = (time) => new Date(time + 11 * 3600000).toISOString().slice(0, 10);
const at = (daysAgo, hour, minute = 0) => new Date(Date.UTC(...melbourneDate(now - daysAgo * DAY).split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))), hour - 11, minute)).toISOString();

const sql = [`begin;
set local session_replication_role = replica;
delete from public.student_usage_sessions where student_id::text like '5eed0000-%';
delete from public.student_access_sessions where student_id::text like '5eed0000-%';
delete from public.student_activity_daily where student_id::text like '5eed0000-%';
delete from public.student_lesson_attempts where student_id::text like '5eed0000-%';
delete from public.student_weekly_quiz_attempts where student_id::text like '5eed0000-%';
delete from public.student_realm_assessments where student_id::text like '5eed0000-%';
delete from public.student_realm_progress where student_id::text like '5eed0000-%';
delete from public.student_access_entitlements where student_id::text like '5eed0000-%';
delete from public.parent_student_links where student_id::text like '5eed0000-%';
delete from public.students where id::text like '5eed0000-%';
delete from public.user_profiles where user_id::text like '5eed0000-%';
delete from auth.users where id::text like '5eed0000-%';
delete from public.website_signups where email like 'waitlist.%@example.invalid';
insert into public.user_profiles(user_id, email, display_name, status) values (${q(owner.userId)}, ${q(owner.email)}, 'Sean Owner', 'active')
  on conflict (user_id) do update set status = 'active', display_name = 'Sean Owner';
insert into public.platform_roles(user_id, role, status) select ${q(owner.userId)}, 'platform_owner', 'active'
  where not exists (select 1 from public.platform_roles where user_id = ${q(owner.userId)});
`];

let studentCount = 0;
for (let family = 1; family <= 30; family += 1) {
  const persona = pick(PERSONAS);
  const surname = pick(LAST);
  const parentFirst = pick(['Sarah', 'Ben', 'Priya', 'Tom', 'Mei', 'Daniel', 'Olivia', 'James', 'Fatima', 'Luke', 'Hannah', 'Sam']);
  const parentId = id('9000', family);
  const joinedDaysAgo = persona === 'new' ? Math.floor(random() * 6) : 7 + Math.floor(random() * 80);
  const lastSignIn = persona === 'fading' ? joinedDaysAgo - 14 : Math.floor(random() * 5);
  sql.push(`insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at, last_sign_in_at, email_confirmed_at)
values (${q(parentId)}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${q(`${parentFirst}.${surname}.${family}@example.invalid`.toLowerCase())},
  '{"role":"parent"}', '{"provider":"email"}', ${q(at(joinedDaysAgo, 19))}, now(), ${q(at(Math.max(0, lastSignIn), 20))}, ${q(at(joinedDaysAgo, 19))});
insert into public.user_profiles(user_id, email, display_name, status, created_at)
values (${q(parentId)}, ${q(`${parentFirst}.${surname}.${family}@example.invalid`.toLowerCase())}, ${q(`${parentFirst} ${surname}`)}, 'active', ${q(at(joinedDaysAgo, 19))});
`);
  if (family > 26) continue; // four parents never add a child

  const children = 1 + Math.floor(random() * (random() < 0.3 ? 3 : 2));
  for (let child = 0; child < children; child += 1) {
    studentCount += 1;
    const studentId = id('8000', studentCount);
    const first = pick(FIRST);
    const year = pick(YEARS);
    const created = joinedDaysAgo - (child === 0 ? 0 : Math.floor(random() * 3));
    const levelsPending = persona === 'stalled';
    const device = pick(DEVICES);
    sql.push(`insert into public.students(id, display_name, first_name, last_name, username, pin, school_year_level, working_level, year_level, home_levels_pending, created_at)
values (${q(studentId)}, ${q(`${first} ${surname}`)}, ${q(first)}, ${q(surname)}, ${q(`${first}${surname}${studentCount}`.toLowerCase())}, '1234', ${q(year)}, ${q(year)}, ${q(year)}, ${levelsPending}, ${q(at(Math.max(0, created), 19, 10))});
insert into public.parent_student_links(parent_user_id, student_id, relationship, status, link_method, linked_at)
values (${q(parentId)}, ${q(studentId)}, 'guardian', 'active', 'parent_created_home_student', ${q(at(Math.max(0, created), 19, 10))});
insert into public.student_access_entitlements(student_id, access_source, status, billing_status, starts_at, ends_at, notes)
values (${q(studentId)}, 'home', 'active', ${q(family % 9 === 0 ? 'trial' : 'free')}, ${q(at(Math.max(0, created), 19, 10))}, ${family % 9 === 0 ? q(at(-7, 23)) : 'null'}, 'Local seed');
`);
    if (levelsPending) continue;
    for (const realm of ['number', 'measurement']) {
      sql.push(`insert into public.student_realm_progress(student_id, realm_id, program_key, working_level, school_year_level, is_current, status, current_week, assigned_week, placement_complete)
values (${q(studentId)}, ${q(realm)}, ${q(`${realm}:${year}`)}, ${q(year)}, ${q(year)}, true, 'ASSIGNED_PROGRAM', ${1 + Math.floor(random() * 5)}, 1, true);
`);
    }

    let lessonNo = 0;
    for (let daysAgo = Math.max(0, created); daysAgo >= 0; daysAgo -= 1) {
      const weekday = new Date(now - daysAgo * DAY).getUTCDay();
      const weekend = weekday === 0 || weekday === 6;
      const age = created - daysAgo;
      const chance = persona === 'keen' ? (weekend ? 0.35 : 0.8)
        : persona === 'weekend' ? (weekend ? 0.75 : 0.08)
        : persona === 'fading' ? (age < 18 ? 0.6 : age < 26 ? 0.2 : 0)
        : persona === 'casual' ? 0.3
        : persona === 'new' ? 0.85 : 0;
      if (random() >= chance) continue;
      const hour = weekend ? 10 + Math.floor(random() * 6) : 16 + Math.floor(random() * 4);
      const learningMinutes = 8 + Math.floor(random() * 28);
      const playMinutes = Math.floor(random() * (persona === 'keen' ? 14 : 30));
      const lessons = 1 + Math.floor(learningMinutes / 15);
      for (let lesson = 0; lesson < lessons; lesson += 1) {
        lessonNo += 1;
        const realm = lesson % 2 === 0 ? 'number' : 'measurement';
        sql.push(`insert into public.student_lesson_attempts(student_id, realm_id, program_key, working_level, week, lesson, lesson_id, correct_count, total_questions, accuracy_percent, completed, completed_at, summary)
values (${q(studentId)}, ${q(realm)}, ${q(`${realm}:${year}`)}, ${q(year)}, ${1 + Math.floor(lessonNo / 4)}, ${1 + (lessonNo % 4)}, ${q(`seed-${studentCount}-${lessonNo}`)}, 8, 10, ${60 + Math.floor(random() * 40)}, true, ${q(at(daysAgo, hour, 5 + lesson * 12))}, ${q(JSON.stringify({ timeSpentSeconds: 400 + Math.floor(random() * 500) }))});
`);
      }
      if (lessonNo % 4 === 0) {
        sql.push(`insert into public.student_weekly_quiz_attempts(student_id, realm_id, program_key, working_level, week, quiz_id, correct_count, total_questions, accuracy_percent, passed, completed_at)
values (${q(studentId)}, 'number', ${q(`number:${year}`)}, ${q(year)}, ${Math.max(1, Math.floor(lessonNo / 4))}, ${q(`seed-quiz-${studentCount}-${lessonNo}`)}, 8, 10, 80, true, ${q(at(daysAgo, hour, 50))});
`);
      }
      sql.push(`insert into public.student_activity_daily(student_id, activity_date, seconds_active, lessons_completed) values (${q(studentId)}, ${q(melbourneDate(now - daysAgo * DAY))}, ${learningMinutes * 60}, ${lessons})
  on conflict (student_id, activity_date) do update set seconds_active = excluded.seconds_active;
insert into public.student_access_sessions(student_id, token_hash, expires_at, created_at, last_used_at)
values (${q(studentId)}, ${q(crypto.randomBytes(16).toString('hex'))}, ${q(at(daysAgo - 30, hour))}, ${q(at(daysAgo, hour))}, ${q(at(daysAgo, hour, 40))});
`);
      // The usage heartbeat is new, so only the last three weeks have it.
      if (daysAgo <= 20) {
        const start = at(daysAgo, hour);
        const otherMinutes = 1 + Math.floor(random() * 4);
        const total = learningMinutes + playMinutes + otherMinutes;
        sql.push(`insert into public.student_usage_sessions(student_id, client_key, started_at, last_seen_at, learning_seconds, play_seconds, other_seconds, device)
values (${q(studentId)}, ${q(crypto.randomUUID())}, ${q(start)}, ${q(new Date(Date.parse(start) + total * 60000).toISOString())}, ${learningMinutes * 60}, ${playMinutes * 60}, ${otherMinutes * 60}, ${q(device)});
`);
      }
    }
  }
}

for (let n = 1; n <= 46; n += 1) {
  sql.push(`insert into public.website_signups(list, email, full_name, created_at) values ('waitlist', ${q(`waitlist.${n}@example.invalid`)}, ${q(`${pick(FIRST)} ${pick(LAST)}`)}, ${q(at(Math.floor(random() * 60), 12))});
`);
}
sql.push('commit;');

psql(sql.join(''));
console.log(`Seeded ${studentCount} fictional home children in 26 families, 4 parents without a child and 46 waiting-list sign-ups.`);
console.log(`Local platform owner: ${owner.email} (password in ${ownerFile}).`);
