import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

// Exercise the actual page loader with controlled network completion order.
const source = fs.readFileSync('app/teacher/dashboard/page.tsx', 'utf8');
const ast = ts.createSourceFile('page.tsx', source, ts.ScriptTarget.Latest, true);
let loader, lifecycle, classListLoader;
function find(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'loadClasses') classListLoader = node.getText(ast);
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'loadClassData') loader = node.getText(ast);
  if (ts.isCallExpression(node) && node.expression.getText(ast) === 'useEffect' && node.arguments[0]?.getText(ast).includes('classLoadsActiveRef.current = true')) lifecycle = node.arguments[0].getText(ast);
  ts.forEachChild(node, find);
}
find(ast);
assert(loader && lifecycle);
const compiled = ts.transpileModule(`${loader}
const lifecycle = ${lifecycle};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const deferred = () => { let resolve; let reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
function harness() {
  const state = { students: [], progress: [], activity: [], loading: true, error: null };
  const selectedClassRef = { current: 'a' }, classLoadVersionRef = { current: 0 }, classLoadRef = { current: null };
  const classLoadsActiveRef = { current: true };
  const reads = [], realms = [];
  const supabase = { from(table) {
    assert(['students', 'live_student_activity'].includes(table), `Unexpected dashboard read: ${table}`);
    const d = deferred();
    const query = { select() { return this; }, eq() { return this; }, is() { return this; }, in() { return this; }, then(...args) { return d.promise.then(...args); } };
    reads.push({ table, ...d }); return query;
  } };
  const env = {
    selectedClassRef, classLoadVersionRef, classLoadRef, classLoadsActiveRef, supabase,
    LIVE_REALM_IDS: ['number', 'measurement', 'space', 'pattern', 'statistics', 'chance'],
    fetchRealmCompatProgressForClass(realm, classId, ids, isActive) { assert.equal(typeof isActive, "function"); const d = deferred(); realms.push({ realm, classId, isActive, ...d }); return d.promise; },
    setStudents: value => { state.students = typeof value === 'function' ? value(state.students) : value; }, setProgress: value => { state.progress = typeof value === 'function' ? value(state.progress) : value; },
    setLiveRows: value => { state.activity = typeof value === 'function' ? value(state.activity) : value; }, setProgressLoading: value => { state.loading = value; },
    setProgressLoadError: value => { state.error = value; },
    console: { warn() {} },
  };
  const instance = new Function(...Object.keys(env), `${compiled}\nlet cleanup = lifecycle(); return { load: loadClassData, unmount: () => cleanup(), remount: () => { cleanup = lifecycle(); } };`)(...Object.values(env));
  return { state, ...instance, reads, realms, selectedClassRef };
}
{
  const h = harness(), first = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
  assert.equal(h.state.loading, true);
  assert.equal(h.state.students.length, 1, 'roster arrives before progress');
  assert.equal(h.realms.length, 6);
  assert.strictEqual(h.load('a', true), first, 'focus/poll refreshes share in-flight work');
  assert.equal(h.reads.length, 2);
  h.realms.forEach(r => r.resolve([{ student_id: 'student-a', realm_id: r.realm }])); await settle();
  assert.equal(h.state.progress.length, 6, 'all canonical realms publish while activity is still pending');
  assert.equal(h.state.loading, false, 'slow live activity never holds the progress spinner');
  h.reads[1].resolve({ data: [{ student_id: 'student-a' }], error: null }); await first;
  assert.equal(h.state.activity.length, 1);
  const refresh = h.load('a', true);
  assert.equal(h.state.progress.length, 6, 'background refresh retains visible results');
  h.reads[2].resolve({ data: [], error: null }); await refresh;
  assert.deepEqual(h.state.progress, [], 'empty roster clears previous progress');
  assert.deepEqual(h.state.activity, []);
}
{
  const h = harness(), old = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'old' }], error: null }); await settle();
  h.selectedClassRef.current = 'b'; const next = h.load('b', false);
  h.reads[2].resolve({ data: [{ id: 'new' }], error: null }); await settle();
  h.realms.filter(r => r.classId === 'b').forEach(r => r.resolve([{ student_id: 'new' }]));
  h.reads[3].resolve({ data: [{ student_id: 'new' }], error: null }); await next;
  h.realms.filter(r => r.classId === 'a').forEach(r => r.resolve([{ student_id: 'old' }]));
  h.reads[1].resolve({ data: [{ student_id: 'old' }], error: null }); await old;
  assert(h.state.progress.every(r => r.student_id === 'new'), 'previous class cannot overwrite current progress');
  assert.equal(h.state.activity[0].student_id, 'new');
}
{
  const h = harness(), first = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
  const edited = h.load('a', false);
  h.reads[2].resolve({ data: [], error: null }); await edited;
  h.realms.forEach(r => r.resolve([{ student_id: 'stale-before-edit' }]));
  h.reads[1].resolve({ data: [{ student_id: 'stale-before-edit' }], error: null }); await first;
  assert.deepEqual(h.state.progress, [], 'explicit edit refresh supersedes older read of the same class');
}
{
  const h = harness(), first = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
  h.realms[0].reject(new Error('progress offline'));
  h.realms.slice(1).forEach(r => r.resolve([]));
  await settle();
  assert.equal(h.state.loading, false);
  assert.equal(h.state.error, 'progress offline');
  h.reads[1].resolve({ data: [{ student_id: 'student-a' }], error: null }); await first;
  assert.equal(h.state.activity.length, 1, 'progress failure does not discard independent live status');
}
{
  // Repeated background reads should preserve successful state, recover after
  // failures and reuse equal arrays so expensive student calculations stay cached.
  const h = harness();
  async function refreshRound({ initial = false, failProgress = false, failActivity = false, level = 'Year 3' } = {}) {
    const readStart = h.reads.length, realmStart = h.realms.length;
    const work = h.load('a', !initial);
    for (let i = 0; i < 100; i++) assert.strictEqual(h.load('a', true), work);
    assert.equal(h.reads.length, readStart + 1, 'A refresh burst starts only one roster read');
    h.reads[readStart].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
    assert.equal(h.realms.length, realmStart + 6, 'Each realm is read once for the whole refresh burst');
    for (const request of h.realms.slice(realmStart)) {
      if (failProgress && request.realm === 'number') request.reject(Error('Synthetic progress timeout'));
      else request.resolve([{ student_id: 'student-a', realm_id: request.realm, year: level }]);
    }
    h.reads[readStart + 1].resolve(failActivity
      ? { data: null, error: { message: 'Synthetic activity timeout' } }
      : { data: [{ student_id: 'student-a', event_type: 'lesson_started' }], error: null });
    await work;
    assert.equal(h.reads.length, readStart + 2, 'The burst starts only one independent activity read');
  }
  await refreshRound({ initial: true });
  const previous = { ...h.state };
  await refreshRound();
  assert.strictEqual(h.state.students, previous.students, 'Unchanged roster retains identity');
  assert.strictEqual(h.state.progress, previous.progress, 'Unchanged canonical progress retains identity');
  assert.strictEqual(h.state.activity, previous.activity, 'Unchanged activity retains identity');
  await refreshRound({ failProgress: true, failActivity: true, level: 'Year 4' });
  assert.strictEqual(h.state.progress, previous.progress, 'A partial realm failure never replaces the last complete progress snapshot');
  assert.strictEqual(h.state.activity, previous.activity, 'Activity timeout retains last successful status');
  assert.equal(h.state.error, 'Synthetic progress timeout');
  assert.equal(h.state.loading, false);
  await refreshRound({ level: 'Year 4' });
  assert.equal(h.state.error, null, 'A successful retry clears the progress error');
  assert(h.state.progress.every(row => row.year === 'Year 4'), 'Retry publishes genuinely fresh progress');
  assert.notStrictEqual(h.state.progress, previous.progress);
  assert.strictEqual(h.state.activity, previous.activity, 'Unchanged independent activity still avoids recalculation');
}
{
  // A -> B -> A can fool a class-ID-only guard. Old successes, failures and
  // cleanup must all remain obsolete when a newer generation uses the same ID.
  const h = harness();
  const firstA = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'old-a' }], error: null }); await settle();
  const firstARealms = h.realms.slice();
  h.selectedClassRef.current = 'b';
  const firstB = h.load('b', false);
  h.reads[2].resolve({ data: [{ id: 'old-b' }], error: null }); await settle();
  const firstBRealms = h.realms.slice(6);
  h.selectedClassRef.current = 'a';
  const latestA = h.load('a', false);
  assert.equal(h.reads.length, 5);
  firstARealms[0].reject(new Error('obsolete A failure'));
  firstARealms.slice(1).forEach(r => r.resolve([{ student_id: 'old-a' }]));
  h.reads[1].resolve({ data: [{ student_id: 'old-a' }], error: null });
  firstBRealms.forEach(r => r.resolve([{ student_id: 'old-b' }]));
  h.reads[3].resolve({ data: [{ student_id: 'old-b' }], error: null });
  await Promise.all([firstA, firstB]);
  assert.equal(h.state.error, null, 'obsolete same-class failure cannot replace the current loading state');
  assert.equal(h.state.loading, true, 'obsolete finally blocks cannot finish the current spinner');
  assert.deepEqual(h.state.progress, []);
  assert.deepEqual(h.state.activity, []);
  for (let i = 0; i < 100; i++) assert.strictEqual(h.load('a', true), latestA, 'obsolete cleanup must not clear the active in-flight read');
  assert.equal(h.reads.length, 5, 'focus burst during return to class adds no duplicate roster requests');
  h.reads[4].resolve({ data: [{ id: 'new-a' }], error: null }); await settle();
  h.realms.slice(12).forEach(r => r.resolve([{ student_id: 'new-a', realm_id: r.realm }]));
  h.reads[5].resolve({ data: [{ student_id: 'new-a' }], error: null }); await latestA;
  assert.deepEqual(h.state.students, [{ id: 'new-a' }]);
  assert.equal(h.state.progress.length, 6);
  assert(h.state.progress.every(row => row.student_id === 'new-a'));
  assert.deepEqual(h.state.activity, [{ student_id: 'new-a' }]);
  assert.equal(h.state.loading, false);
  assert.equal(h.state.error, null);
}
{
  const h = harness(), old = h.load('a', false);
  h.selectedClassRef.current = 'b'; const other = h.load('b', false);
  h.selectedClassRef.current = 'a'; const current = h.load('a', false);
  h.reads[0].resolve({ data: null, error: { message: 'obsolete roster error' } });
  h.reads[1].resolve({ data: [{ id: 'obsolete-b' }], error: null });
  await Promise.all([old, other]);
  assert.equal(h.realms.length, 0, 'obsolete roster results cannot launch six realm reads');
  assert.equal(h.state.loading, true);
  assert.equal(h.state.error, null, 'late roster error from previous visit to the same class is ignored');
  assert.strictEqual(h.load('a', true), current);
  h.reads[2].resolve({ data: [], error: null }); await current;
  assert.deepEqual(h.state.students, []);
  assert.deepEqual(h.state.progress, []);
  assert.deepEqual(h.state.activity, []);
  assert.equal(h.state.loading, false);
}
console.log('PASS rapid A/B/A class switches: stale roster/progress/errors/cleanup cannot replace the current generation or multiply requests.');
{
  const h = harness(), first = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
  h.reads[1].resolve({ data: [{ student_id: 'student-a' }], error: null });
  h.realms[0].reject(new Error('realm temporarily unavailable'));
  await settle();
  assert.equal(h.state.error, 'realm temporarily unavailable', 'Show the error promptly while remaining realm reads settle');
  assert.equal(h.state.loading, false);
  assert.equal(h.state.activity.length, 1, 'Independent activity remains available');
  for (let i = 0; i < 100; i++) assert.strictEqual(h.load('a', true), first, 'A failed realm must not release in-flight tracking while sibling realm reads are pending');
  assert.equal(h.reads.length, 2, 'A refresh burst during failure draining must not start another roster request');
  assert.equal(h.realms.length, 6);
  h.realms.slice(1).forEach(r => r.resolve([{ student_id: 'partial-result' }]));
  await first;
  assert.deepEqual(h.state.progress, [], 'Remaining successful realms cannot publish incomplete progress');
  const retry = h.load('a', true);
  assert.notStrictEqual(retry, first, 'Once drained, the next refresh can retry');
  h.reads[2].resolve({ data: [{ id: 'student-a' }], error: null }); await settle();
  h.realms.slice(6).forEach(r => r.resolve([{ student_id: 'student-a', realm_id: r.realm }]));
  h.reads[3].resolve({ data: [{ student_id: 'student-a' }], error: null }); await retry;
  assert.equal(h.state.progress.length, 6);
  assert.equal(h.state.error, null);
}
console.log('PASS realm failure draining: prompt error, no duplicate background batch, complete retry.');
for (const nextClass of ['b', 'a']) {
  // Class switches and explicit same-class edit refreshes must supersede a failed
  // background batch, even while its remaining realm reads are still draining.
  const h = harness(), obsolete = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'obsolete-student' }], error: null }); await settle();
  h.reads[1].resolve({ data: [{ student_id: 'obsolete-student' }], error: null });
  h.realms[0].reject(new Error('obsolete progress failure'));
  await settle();
  const oldRealms = h.realms.slice(1);
  let oldFinished = false;
  obsolete.then(() => { oldFinished = true; });
  h.selectedClassRef.current = nextClass;
  const current = h.load(nextClass, false);
  assert.notStrictEqual(current, obsolete, 'An explicit selection/edit bypasses the obsolete draining batch');
  assert.equal(h.state.error, null);
  assert.equal(h.state.loading, true);
  h.reads[2].resolve({ data: [{ id: 'current-student' }], error: null }); await settle();
  h.realms.slice(6).forEach(r => r.resolve([{ student_id: 'current-student', realm_id: r.realm }]));
  h.reads[3].resolve({ data: [{ student_id: 'current-student' }], error: null }); await current;
  assert.equal(oldFinished, false, 'The new selection completes without waiting for obsolete sibling reads');
  assert.equal(h.state.progress.length, 6);
  assert(h.state.progress.every(row => row.student_id === 'current-student'));
  const visible = { ...h.state };
  const background = h.load(nextClass, true);
  oldRealms.forEach(r => r.resolve([{ student_id: 'obsolete-student' }]));
  await obsolete;
  assert.strictEqual(h.state.students, visible.students);
  assert.strictEqual(h.state.progress, visible.progress);
  assert.strictEqual(h.state.activity, visible.activity);
  assert.equal(h.state.error, null);
  assert.equal(h.state.loading, false);
  assert.strictEqual(h.load(nextClass, true), background, 'Obsolete draining cleanup cannot clear the newest background request');
  assert.equal(h.reads.length, 5);
  h.reads[4].resolve({ data: [], error: null }); await background;
  assert.deepEqual(h.state.students, []);
  assert.deepEqual(h.state.progress, []);
  assert.deepEqual(h.state.activity, []);
}
console.log('PASS failed-batch supersession: class switches and explicit edits stay responsive; obsolete draining cannot publish or clear newer tracking.');
{
  const h = harness(), pending = h.load('a', false);
  const before = { ...h.state };
  h.unmount();
  h.reads[0].resolve({ data: [{ id: 'late-student' }], error: null }); await settle();
  assert.equal(h.realms.length, 0, 'Leaving the dashboard before its roster arrives must not launch realm reads');
  assert.equal(h.reads.length, 1, 'Leaving the dashboard must not launch activity reads');
  assert.deepEqual(h.state, before, 'Late roster results must not publish after leaving the dashboard');
  await pending;
  await h.load('a', false);
  assert.equal(h.reads.length, 1, 'A retained callback cannot start a read after leaving the dashboard');
}
{
  const h = harness(), old = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'old-student' }], error: null }); await settle();
  assert(h.realms.every(r => r.isActive()));
  h.unmount();
  assert(h.realms.every(r => !r.isActive()), 'Cleanup invalidates every nested history reader');
  const before = { ...h.state };
  h.realms[0].reject(new Error('late unmounted error'));
  h.realms.slice(1).forEach(r => r.resolve([{ student_id: 'old-student' }]));
  h.reads[1].resolve({ data: [{ student_id: 'old-student' }], error: null }); await old;
  assert.deepEqual(h.state, before, 'Late progress, activity, error and loading updates are ignored after cleanup');
}
{
  // React's effect setup/cleanup/setup replay must allow new work without
  // making a request from the previous effect lifetime current again.
  const h = harness(), old = h.load('a', false);
  h.unmount(); h.remount();
  const current = h.load('a', false);
  h.reads[0].resolve({ data: [{ id: 'old-student' }], error: null }); await old;
  assert.equal(h.realms.length, 0);
  assert.strictEqual(h.load('a', true), current);
  h.reads[1].resolve({ data: [{ id: 'current-student' }], error: null }); await settle();
  h.realms.forEach(r => r.resolve([{ student_id: 'current-student', realm_id: r.realm }]));
  h.reads[2].resolve({ data: [{ student_id: 'current-student' }], error: null }); await current;
  assert.equal(h.state.progress.length, 6);
  assert(h.state.progress.every(row => row.student_id === 'current-student'));
  h.unmount();
}
console.log('PASS dashboard lifecycle: late reads cannot publish or fan out after cleanup; effect replay permits fresh work only.');
assert(!source.includes('fetchLiveClassEvents'), 'unused paginated event history must not return to roster load');
assert(source.includes('progressLoading={progressLoading}'));
assert(source.includes('progressAvailable={!progressLoading && !progressLoadError}'));
const panel = fs.readFileSync('components/teacher/StrandStudentsPanel.tsx', 'utf8');
assert(panel.includes('Loading student progress…'));
assert(panel.indexOf('{progressLoading ? (') < panel.indexOf('studentRows.map('), 'loading must replace false unplaced rows');
console.log('PASS: independent progress, no event-history read, deduplicated polling, stale-class/edit responses, empty classes, errors and honest loading state.');

// Execute the actual focus/visibility and polling effects with controlled browser
// events. The loader tests above separately cover shared in-flight work.
const refreshEffects = [];
function findRefreshEffects(node) {
  if (ts.isCallExpression(node) && node.expression.getText(ast) === 'useEffect') {
    const callback = node.arguments[0];
    const text = callback?.getText(ast) ?? '';
    if (text.includes('function handleFocus()') || text.includes('const currentClassId = selectedClassRef.current')) {
      refreshEffects.push(text);
    }
  }
  ts.forEachChild(node, findRefreshEffects);
}
findRefreshEffects(ast);
assert.equal(refreshEffects.length, 2, 'Both dashboard refresh effects are exercised');
{
  const events = new Map(), timers = new Map(), requests = [];
  let timerId = 0;
  const selectedClassRef = { current: 'a' };
  const target = prefix => ({
    addEventListener(type, handler) { events.set(`${prefix}:${type}`, handler); },
    removeEventListener(type, handler) {
      assert.equal(events.get(`${prefix}:${type}`), handler);
      events.delete(`${prefix}:${type}`);
    },
  });
  const document = { ...target('document'), visibilityState: 'hidden' };
  const window = { ...target('window'),
    setInterval(handler, delay) { assert.equal(delay, 30000); timers.set(++timerId, handler); return timerId; },
    clearInterval(id) { timers.delete(id); },
  };
  const env = { document, window, selectedClassRef, loadClassData: (id, background) => requests.push({ id, background }) };
  const cleanups = refreshEffects.map(effect => {
    const code = ts.transpileModule(`const effect = ${effect};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    return new Function(...Object.keys(env), `${code}\nreturn effect();`)(...Object.values(env));
  });
  const poll = () => timers.forEach(handler => handler());
  poll();
  events.get('window:focus')();
  events.get('document:visibilitychange')();
  assert.equal(requests.length, 0, 'Hidden tabs do not poll or refresh on focus');
  document.visibilityState = 'visible';
  events.get('document:visibilitychange')();
  assert.deepEqual(requests, [{ id: 'a', background: true }], 'Visibility alone reconciles current class');
  poll();
  assert.equal(requests.length, 2, 'Visible polling remains enabled');
  selectedClassRef.current = 'b';
  events.get('window:focus')();
  assert.deepEqual(requests.at(-1), { id: 'b', background: true }, 'Stable listener reads the newly selected class');
  selectedClassRef.current = null;
  poll();
  events.get('document:visibilitychange')();
  assert.equal(requests.length, 3, 'No selection produces no reads');
  cleanups.forEach(cleanup => cleanup());
  assert.equal(events.size, 0, 'All browser listeners are removed');
  assert.equal(timers.size, 0, 'Poll timer is removed');
}
console.log('PASS dashboard hidden-tab pause, return refresh, current class selection and listener cleanup.');

// The initial class shell has separate awaits for preview access, school scope,
// and class rows. Exercise its real body, not a copy of its implementation.
assert(classListLoader);
const shellCompiled = ts.transpileModule(`${classListLoader}
const lifecycle = ${lifecycle};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
function shellHarness() {
  const access = deferred(), scope = deferred(), rows = deferred();
  const calls = { access: [], scope: [], queries: [], publications: [], redirects: [], classData: [] };
  const classLoadsActiveRef = { current: true }, selectedClassRef = { current: null };
  const env = {
    classLoadsActiveRef, selectedClassRef, classLoadVersionRef: { current: 0 }, classLoadRef: { current: null }, fetchingRef: { current: false },
    fetch: (...args) => { calls.access.push(args); return access.promise; },
    schoolAdminSchoolIds: id => { calls.scope.push(id); return scope.promise; },
    classScopeFilter: (id, schools) => { assert.equal(id, 'teacher'); assert.deepEqual(schools, ['school']); return 'permitted-scope'; },
    supabase: { from(table) {
      assert.equal(table, 'classes');
      return { select() { return this; }, eq(key, value) { assert.equal(key, 'id'); assert.equal(value, 'preview'); return this; },
        or(filter) { assert.equal(filter, 'permitted-scope'); return this; },
        order(...args) { calls.queries.push(args); return rows.promise; } };
    } },
    normalizeClassCurriculumYear: year => year,
    loadClassData: (...args) => { calls.classData.push(args); },
    window: { location: { replace: url => calls.redirects.push(url) } }, console: { log() {} },
  };
  for (const setter of ['setClasses', 'setSelectedClassId', 'setActiveYear', 'setLoading', 'setStudents', 'setProgress', 'setLiveRows', 'setProgressLoading']) {
    env[setter] = value => calls.publications.push([setter, value]);
  }
  const instance = new Function(...Object.keys(env), `${shellCompiled}
let cleanup = lifecycle(); return { load: loadClasses, unmount: () => cleanup(), remount: () => { cleanup = lifecycle(); } };`)(...Object.values(env));
  return { ...instance, access, scope, rows, calls, selectedClassRef };
}
{
  const h = shellHarness(), pending = h.load('teacher');
  h.unmount(); h.scope.resolve(['school']); await settle();
  assert.equal(h.calls.queries.length, 0, 'Late school scope must not dispatch class reads after leaving');
  await pending;
  await h.load('teacher', 'preview', 'school');
  assert.equal(h.calls.access.length, 0, 'Retained shell callbacks must not dispatch preview access');
  assert.deepEqual(h.calls.publications, []);
}
for (const ok of [true, false]) {
  const h = shellHarness(), pending = h.load('teacher', 'preview', 'school');
  h.unmount(); h.access.resolve({ ok }); await settle();
  assert.equal(h.calls.queries.length, 0, 'Late preview permission must not dispatch class reads');
  assert.deepEqual(h.calls.redirects, [], 'Late denial must not redirect away from the next page');
  await pending;
}
for (const data of [[], [{ id: 'class', year_level: 3 }]]) {
  const h = shellHarness(), pending = h.load('teacher');
  h.scope.resolve(['school']); await settle();
  assert.equal(h.calls.queries.length, 1);
  h.unmount(); h.rows.resolve({ data, error: null }); await pending;
  assert.deepEqual(h.calls.publications, [], 'Late class rows must not publish after leaving');
  assert.deepEqual(h.calls.classData, []);
  assert.equal(h.selectedClassRef.current, null);
}
{
  // The initial auth effect runs only once: its in-flight shell request must
  // survive React effect replay, while a genuinely unmounted page stays inactive.
  const h = shellHarness(), pending = h.load('teacher');
  h.unmount(); h.remount(); await h.load('teacher');
  assert.equal(h.calls.scope.length, 1, 'Effect replay must not duplicate the initial shell read');
  h.scope.resolve(['school']); await settle();
  h.rows.resolve({ data: [{ id: 'class', year_level: 3 }], error: null }); await pending;
  assert.deepEqual(h.calls.classData, [['class', false]]);
  assert.equal(h.selectedClassRef.current, 'class');
  assert(h.calls.publications.some(([name, value]) => name === 'setLoading' && value === false));
}
{
  const h = shellHarness(), pending = h.load('teacher', 'preview', 'school');
  h.access.resolve({ ok: false }); await pending;
  assert.deepEqual(h.calls.redirects, ['/teacher/dashboard'], 'Active preview denial must still redirect');
  assert.equal(h.calls.queries.length, 0);
}
for (const data of [[], [{ id: 'preview', year_level: 4 }]]) {
  const h = shellHarness(), pending = h.load('teacher', 'preview', 'school');
  h.access.resolve({ ok: true }); await settle();
  assert.equal(h.calls.queries.length, 1);
  assert.equal(h.calls.scope.length, 0, 'Approved preview uses its existing class-specific query');
  h.rows.resolve({ data, error: null }); await pending;
  assert.deepEqual(h.calls.redirects, []);
  assert.deepEqual(h.calls.classData, data.length ? [['preview', false]] : []);
  assert.equal(h.selectedClassRef.current, data.length ? 'preview' : null);
  assert(h.calls.publications.some(([name, value]) => name === 'setLoading' && value === false));
  if (!data.length) {
    for (const setter of ['setStudents', 'setProgress', 'setLiveRows']) {
      assert(h.calls.publications.some(([name, value]) => name === setter && value.length === 0));
    }
  }
}
console.log('PASS initial dashboard shell: cleanup stops late access/scope/rows, while active access guards and effect replay remain intact.');

// Exercise the compatibility wrapper's async boundaries with controlled reads.
const compatSource = fs.readFileSync('lib/realm-progress-compat.ts', 'utf8');
const compatAst = ts.createSourceFile('compat.ts', compatSource, ts.ScriptTarget.Latest, true);
const compatFunction = compatAst.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'fetchRealmCompatProgressForClass');
assert(compatFunction);
const compatCode = ts.transpileModule(compatFunction.getText(compatAst).replace(/^export /, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
function compatHarness() {
  const summary = deferred(), histories = [];
  let active = true, rpcCalls = 0, builds = 0;
  const env = {
    supabase: { rpc() { rpcCalls++; return summary.promise; } },
    fetchClassRealmHistory(client, kind, classId, realm, ids, isActive) {
      assert.equal(typeof isActive, 'function');
      const d = deferred(); histories.push({ kind, isActive, ...d }); return d.promise;
    },
    buildRowsFromRealmData(...args) { builds++; return args; },
  };
  const load = new Function(...Object.keys(env), `${compatCode}\nreturn fetchRealmCompatProgressForClass;`)(...Object.values(env));
  return { summary, histories, load: () => load('number', 'class', ['student'], () => active),
    cancel: () => { active = false; }, rpcCalls: () => rpcCalls, builds: () => builds };
}
for (const phase of ['before-summary', 'during-summary', 'during-history', 'active']) {
  const h = compatHarness();
  if (phase === 'before-summary') h.cancel();
  const result = h.load().then(data => ({ data }), error => ({ error }));
  if (phase === 'during-summary') h.cancel();
  h.summary.resolve({ data: [{ realm_id: 'number' }], error: null }); await settle();
  if (phase === 'before-summary' || phase === 'during-summary') {
    assert.equal(h.rpcCalls(), phase === 'before-summary' ? 0 : 1);
    assert.equal(h.histories.length, 0, 'Obsolete summary must not launch four history readers');
  } else {
    assert.equal(h.histories.length, 4);
    assert(h.histories.every(row => row.isActive()));
    if (phase === 'during-history') {
      h.cancel();
      assert(h.histories.every(row => !row.isActive()), 'Nested readers share current request validity');
    }
    h.histories.forEach(row => row.resolve({ data: [], error: null }));
  }
  const outcome = await result;
  if (phase === 'active') { assert(!outcome.error); assert.equal(h.builds(), 1); }
  else { assert.match(outcome.error.message, /cancelled/); assert.equal(h.builds(), 0); }
}
console.log('PASS canonical wrapper cancellation: no obsolete history fan-out, nested pages share validity, active results still build.');
