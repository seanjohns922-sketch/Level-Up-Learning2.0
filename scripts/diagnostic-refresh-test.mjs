import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { domHarness } from './test-support/react-dom-harness.mjs';

mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
const pending = { live: [], diagnostic: [] };
const counts = { live: 0, diagnostic: 0, tests: 0 };
const read = (kind, classId) => { counts[kind]++; return new Promise((resolve, reject) => pending[kind].push({ classId, resolve, reject })); };
let deferSessions = false;
let deferTests = false;
const tests = [];
const sessions = [];
const h = domHarness({
  '@/lib/supabase': { supabase: {} },
  '@/lib/live-class-attempts': { fetchLiveClassAttempts: async () => { counts.tests++; return deferTests ? new Promise((resolve, reject) => tests.push({ resolve, reject })) : { data: [], error: null }; } },
  '@/lib/whole-maths-diagnostic-client': {
    fetchTeacherDiagnostics: classId => read('diagnostic', classId),
    fetchTeacherLiveMathsProgression: classId => read('live', classId),
    fetchDiagnosticSchoolSession: classId => deferSessions ? new Promise((resolve, reject) => sessions.push({ classId, resolve, reject })) : Promise.resolve(null),
  },
});
const props = { selectedClass: { id: 'class-a', name: 'Class A' }, students: [
  { id: 'a', display_name: 'Amy' }, { id: 'b', display_name: 'Ben' },
] };
const finish = async () => h.act(async () => {
  for (const kind of ['live', 'diagnostic']) pending[kind].splice(0).forEach(request => request.resolve([]));
});
const visibility = async value => h.act(async () => {
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value });
  h.document.dispatchEvent(new h.document.defaultView.Event('visibilitychange'));
});
try {
  const Panel = h.load('components/teacher/WholeMathsDiagnosticPanel.tsx').default;
  await visibility('hidden');
  await h.render(Panel, props);
  assert.deepEqual(counts, { live: 0, diagnostic: 0, tests: 0 }, 'A background mount does not read data');
  await visibility('visible');
  assert.deepEqual(counts, { live: 1, diagnostic: 1, tests: 1 }, 'First visibility loads every data source');
  await finish();
  mock.timers.tick(30000);
  await h.flushTimers();
  const started = { ...counts };
  for (let i = 0; i < 3; i++) { mock.timers.tick(30000); await h.flushTimers(); }
  assert.deepEqual(counts, started, 'Slow live and diagnostic reads do not overlap across poll ticks');
  await h.render(Panel, { ...props, students: [...props.students].reverse() });
  assert.deepEqual(counts, started, 'Roster sorting does not refetch the same class');
  await finish();
  assert.equal(counts.live, started.live + 1, 'One trailing live refresh retains pending updates');
  assert.equal(counts.diagnostic, started.diagnostic + 1, 'One trailing diagnostic refresh retains pending updates');
  assert.equal(counts.tests, started.tests + 1, 'Assessment history follows the diagnostic refresh');
  mock.timers.tick(30000);
  await h.flushTimers();
  await visibility('hidden');
  const hidden = { ...counts };
  await finish();
  for (let i = 0; i < 3; i++) { mock.timers.tick(30000); await h.flushTimers(); }
  assert.deepEqual(counts, hidden, 'Hidden tabs skip queued and interval reads');
  await visibility('visible');
  assert.equal(counts.live, hidden.live + 1, 'Returning immediately reconciles live progression');
  assert.equal(counts.diagnostic, hidden.diagnostic + 1, 'Returning immediately reconciles diagnostic results');
  assert.equal(counts.tests, hidden.tests + 1, 'Returning includes assessment history');
  await visibility('hidden');
  await visibility('visible');
  assert.equal(counts.live, hidden.live + 1, 'Rapid tab changes cannot overlap a running read');
  await h.render(Panel, { selectedClass: null, students: [] });
  const disposed = { ...counts };
  await finish();
  mock.timers.tick(30000);
  await h.flushTimers();
  assert.deepEqual(counts, disposed, 'Class cleanup cancels queued reads from the previous class');
  // Exercise mounted class switches with both stale failures and a stale open
  // session. Real UI setters and effect cleanup run; RPC responses are synthetic.
  deferSessions = true;
  const completeClass = (classId, session, failure = false) => h.act(async () => {
    for (const kind of ['live', 'diagnostic']) {
      for (const request of pending[kind].filter(row => row.classId === classId)) {
        if (failure) request.reject(Error('Synthetic old-class read failure'));
        else request.resolve([]);
      }
    }
    for (const request of sessions.filter(row => row.classId === classId)) request.resolve(session);
  });
  const session = checkpoint => ({ id: checkpoint + '-session', checkpoint, opened_at: new Date(0).toISOString(), closes_at: new Date(7200000).toISOString() });
  await h.render(Panel, { ...props, selectedClass: { id: 'old', name: 'Old class' } });
  await h.render(Panel, { ...props, selectedClass: { id: 'current', name: 'Current class' } });
  await completeClass('current', session('mid'));
  const selectView = label => h.click([...h.document.querySelectorAll('button')].find(button => button.textContent === label));
  await selectView('Run diagnostic');
  assert(h.document.body.textContent.includes('Mid diagnostic session open'));
  await completeClass('old', session('end'), true);
  assert(h.document.body.textContent.includes('Mid diagnostic session open'), 'Old open-session response cannot replace the current session');
  assert(!h.document.body.textContent.includes('End diagnostic session open'));
  await selectView('Live progression');
  assert(!h.document.body.textContent.includes('Live progression could not be loaded'), 'Old failure cannot replace current live results');
  await selectView('Run diagnostic');
  assert(!h.document.body.textContent.includes('Diagnostic results could not be loaded'), 'Old failure cannot replace current diagnostic results');

  await h.render(Panel, { ...props, selectedClass: { id: 'unavailable', name: 'Unavailable class' } });
  await h.act(async () => {
    for (const kind of ['live', 'diagnostic']) pending[kind].filter(row => row.classId === 'unavailable').forEach(row => row.resolve([]));
    sessions.find(row => row.classId === 'unavailable').reject(Error('Synthetic session timeout'));
  });
  assert(!h.document.body.textContent.includes('diagnostic session open'), 'Unavailable session cannot retain another class session');
  const openSession = [...h.document.querySelectorAll('button')].find(button => /Open .* for 2 hours/.test(button.textContent));
  assert(openSession?.disabled, 'Unknown session state prevents opening a session from incomplete data');
  assert(h.document.querySelector('[role="alert"]'), 'Session failure is visible to the teacher');
  await h.render(Panel, { selectedClass: null, students: [] });
  // Every source can fail first while the other two are still running.
  // Polling/visibility bursts must wait for the entire batch, then reconcile once.
  deferTests = true;
  for (const failedSource of ['records', 'session', 'tests']) {
    const classId = `failed-${failedSource}`;
    await h.render(Panel, { ...props, selectedClass: { id: classId, name: classId } });
    const records = pending.diagnostic.at(-1), schoolSession = sessions.at(-1), assessment = tests.at(-1);
    const batch = { records, session: schoolSession, tests: assessment };
    const started = { ...counts }, sessionCount = sessions.length;
    await h.act(async () => batch[failedSource].reject(Error('Synthetic first-source failure')));
    for (let i = 0; i < 3; i++) { mock.timers.tick(30000); await h.flushTimers(); }
    await visibility('hidden'); await visibility('visible');
    assert.equal(counts.diagnostic, started.diagnostic, `${failedSource}: records read cannot overlap draining siblings`);
    assert.equal(counts.tests, started.tests, `${failedSource}: assessment read cannot overlap draining siblings`);
    assert.equal(sessions.length, sessionCount, `${failedSource}: session read cannot overlap draining siblings`);
    const remaining = Object.keys(batch).filter(key => key !== failedSource);
    const resolve = key => batch[key].resolve(key === 'tests' ? { data: [], error: null } : key === 'session' ? null : []);
    await h.act(async () => resolve(remaining[0]));
    assert.equal(counts.diagnostic, started.diagnostic, 'One remaining source still holds the batch');
    await h.act(async () => resolve(remaining[1]));
    assert.equal(counts.diagnostic, started.diagnostic + 1, 'Exactly one trailing reconciliation starts');
    assert.equal(counts.tests, started.tests + 1);
    assert.equal(sessions.length, sessionCount + 1);
    await h.act(async () => {
      pending.diagnostic.at(-1).resolve([]);
      sessions.at(-1).resolve(null);
      tests.at(-1).resolve({ data: [], error: null });
      pending.live.filter(row => row.classId === classId).forEach(row => row.resolve([]));
    });
    assert.equal(counts.diagnostic, started.diagnostic + 1, 'A recovered batch must not create extra diagnostic retries');
    await selectView('Run diagnostic');
    assert(!h.document.body.textContent.includes('Diagnostic results could not be loaded'), 'Successful reconciliation clears the diagnostic failure');
    assert(!h.document.body.textContent.includes('supervised-session control is unavailable'), 'Successful reconciliation clears the session failure');
    await h.render(Panel, { selectedClass: null, students: [] });
    await h.act(async () => pending.live.filter(row => row.classId === classId).forEach(row => row.resolve([])));
  }
  console.log('PASS diagnostic failure draining: each source may fail first without overlapping siblings; one queued refresh recovers.');
  console.log('PASS diagnostic refresh overlap, trailing reconciliation, stable roster, hidden-tab pause, immediate resume and class cleanup.');
} finally { await h.close(); mock.timers.reset(); }
