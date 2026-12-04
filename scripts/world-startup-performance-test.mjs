/* global structuredClone, window, setImmediate */
import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';

// Run the actual canonical bootstrap and restore/cache merge functions with
// deferred network reads. No production records or credentials are used.
async function scenario(mode) {
  let activeStudent = 'fixture-a';
  let store = { 'other|Year 1|1': { lessonsCompleted: [true, false, false], quizCompleted: false } };
  const progress = new Map();
  const reads = new Map();
  const events = [];
  let runtimeReads = 0;
  let demo = false;
  const h = domHarness({
    '@/lib/xp-award-store': {},
    '@/data/progress': {
      isProgressRealmScope: id => ['number', 'measurement', 'space', 'statistics', 'pattern', 'chance'].includes(id),
      writeProgress: (value, realm) => progress.set(realm, value),
    },
    '@/lib/program-progress': {
      makeProgramProgressKey: (year, week, realm) => `${realm}|${year}|${week}`,
      readProgramStore: () => structuredClone(store),
      writeProgramStore: value => { store = structuredClone(value); },
    },
    '@/lib/studentIdentity': {
      getActiveStudentIdentity: () => ({ studentId: activeStudent }),
      markActiveStudentIntroSeen: () => {},
    },
    '@/lib/realm-progress-compat': {
      fetchRealmCompatProgressForStudent: (realm, student) => {
        assert.equal(student, 'fixture-a');
        return new Promise((resolve, reject) => reads.set(realm, { resolve, reject }));
      },
    },
    '@/lib/demo-mode': { isDemoPreviewMode: () => demo },
    '@/lib/supabase': { supabase: { rpc: async (name, params) => { assert.equal(name, 'get_student_runtime_context_secure'); assert.equal(params.p_student_id, 'fixture-a'); runtimeReads++; return mode === 'runtime-failure' ? { data: null, error: new Error('runtime fixture') } : { data: [{ has_seen_intro: runtimeReads === 1 }], error: null }; } } },
    '@/lib/gem-reveal': {},
  });
  try {
    window.dispatchEvent = event => { events.push(event.type); return true; };
    const { LIVE_REALM_IDS } = h.load('lib/realms/realm-registry.ts');
    const { restoreCanonicalWorldState } = h.load('lib/world3d/canonical-bootstrap.ts');
    const pending = restoreCanonicalWorldState('fixture-a');
    const rejected = mode === 'success' ? null : assert.rejects(pending, mode === 'switch' ? /superseded/ : mode === 'runtime-failure' ? /runtime fixture/ : /network fixture/);
    assert.deepEqual([...reads.keys()], LIVE_REALM_IDS, 'all realm requests start before any one resolves');
    assert.equal(runtimeReads, 1, 'World startup shares one runtime-context read across its six realm restores');
    assert.equal(events.length, 0, 'no ready event while reads are pending');
    if (mode === 'switch') activeStudent = 'fixture-b';
    const reversed = [...LIVE_REALM_IDS].reverse();
    for (const [i, realm] of reversed.entries()) {
      if (mode === 'failure' && i === 0) reads.get(realm).reject(new Error('network fixture'));
      else reads.get(realm).resolve([{ realm_id: realm, year: 'Year 1', placement_complete: true, is_current: true, week: 1, completed_lesson_ids: [`y1-${realm}-w1-l1`] }]);
      await new Promise(resolve => setImmediate(resolve));
      if (i < reversed.length - 1) assert.equal(events.length, 0);
    }
    if (mode === 'success') {
      const result = await pending;
      assert.deepEqual([...result.keys()], LIVE_REALM_IDS, 'return ordering is deterministic');
      assert.equal(progress.size, LIVE_REALM_IDS.length);
      for (const realm of LIVE_REALM_IDS) assert.equal(store[`${realm}|Year 1|1`].lessonsCompleted[0], true, `${realm} survives other realm writes`);
      assert.ok(store['other|Year 1|1'], 'unrelated cache data survives');
      assert.deepEqual(events, ['level-up:world3d-canonical-restored']);
      const again = restoreCanonicalWorldState('fixture-a');
      assert.equal(runtimeReads, 2, 'A later batch fetches fresh runtime context');
      for (const realm of LIVE_REALM_IDS) reads.get(realm).resolve([]);
      const second = await again;
      assert([...second.values()].every(value => value.introSeen === false), 'Later runtime context is not served from a stale cache');
      const { restoreStudentStateFromServer, restoreStudentStatesFromServer } = h.load('lib/student-progress-sync.ts');
      for (let i = 0; i < 2; i++) {
        const single = restoreStudentStateFromServer('fixture-a', 'number');
        assert.equal(runtimeReads, 3 + i, 'Standalone restores keep their fresh-read behaviour');
        reads.get('number').resolve([]); await single;
      }
      assert.deepEqual(await restoreStudentStatesFromServer('fixture-a', []), []);
      assert.equal(runtimeReads, 4, 'Empty batch needs no runtime read');
      activeStudent = 'fixture-b';
      await assert.rejects(restoreCanonicalWorldState('fixture-a'), /superseded/);
      assert.equal(runtimeReads, 4, 'Wrong-student batch must fail before querying runtime context');
      demo = true;
      const preview = await restoreCanonicalWorldState('fixture-a');
      assert.equal(runtimeReads, 4, 'Demo startup must not query runtime context');
      assert([...preview.values()].every(value => value.introSeen && value.progress.year === 'Prep'));
    } else {
      await rejected;
      assert.equal(events.length, 0, 'failed restore must never announce readiness');
      if (mode === 'switch' || mode === 'runtime-failure') {
        assert.equal(progress.size, 0, 'old-session responses cannot write progress');
        assert.deepEqual(Object.keys(store), ['other|Year 1|1']);
      }
    }
    console.log(`PASS world startup: ${mode}`);
  } finally { await h.close(); }
}
for (const mode of ['success', 'failure', 'switch', 'runtime-failure']) await scenario(mode);

// Mount the 2D entry too: sharing context must not change its routing gates.
for (const mode of ['ready', 'missing-progress', 'unplaced', 'diagnostic', 'paused', 'failure', 'superseded', 'unmount', 'preview', 'no-student']) {
  const redirects = [], batches = [], diagnostics = [];
  const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
  const router = { replace: path => redirects.push(path) };
  class Superseded extends Error {}
  const h = domHarness({
    'next/navigation': { useRouter: () => router },
    '@/components/realms/RealmCarousel': { __esModule: true, default: () => 'Realm carousel ready' },
    '@/data/progress': { isPlacementComplete: progress => progress.placementComplete },
    '@/lib/demo-mode': { useDemoPreviewMode: () => mode === 'preview' },
    '@/lib/studentIdentity': { getActiveStudentIdentity: () => ({ studentId: mode === 'no-student' ? null : 'fixture-a' }) },
    '@/lib/student-progress-sync': {
      StudentRestoreSupersededError: Superseded,
      restoreStudentStateFromServer: () => deferred().promise,
      restoreStudentStatesFromServer: (student, realms) => {
        assert.equal(student, 'fixture-a'); assert.deepEqual(realms, ['number', 'measurement', 'space']);
        const d = deferred(); batches.push(d); return d.promise;
      },
    },
    '@/lib/whole-maths-diagnostic-client': { fetchPendingStudentDiagnostic: () => { const d = deferred(); diagnostics.push(d); return d.promise; } },
    '@/lib/diagnostic-handoff': { isDiagnosticHandoffPaused: () => mode === 'paused' },
  });
  try {
    const Page = h.load('app/realms/page.tsx').default;
    await h.render(Page, {});
    if (mode === 'preview' || mode === 'no-student') {
      assert.equal(batches.length, 0); assert.equal(diagnostics.length, 0);
      assert(redirects.length > 0);
      assert(redirects.every(path => path === (mode === 'preview' ? '/world/tower?teacher_preview=1' : '/login')));
      continue;
    }
    assert(batches.length > 0, 'Realm entry must use the shared runtime-context batch');
    assert.equal(batches.length, diagnostics.length, 'Each effect starts one restore batch beside the diagnostic check');
    assert(h.document.body.textContent.includes('Loading your realms'));
    await h.act(async () => diagnostics.forEach(d => d.resolve(['diagnostic', 'paused'].includes(mode) ? { sitting_id: 'sitting' } : null)));
    assert(!h.document.body.textContent.includes('Realm carousel ready'), 'Diagnostic completion cannot bypass pending progress');
    if (mode === 'unmount') await h.render(() => null, {});
    await h.act(async () => batches.forEach(d => {
      if (mode === 'failure') d.reject(Error('Synthetic realm restore failure'));
      else if (mode === 'superseded') d.reject(new Superseded());
      else d.resolve([
        ['space', { progress: { placementComplete: true } }],
        ['measurement', { progress: { placementComplete: true } }],
        ['number', { progress: mode === 'missing-progress' ? null : { placementComplete: mode !== 'unplaced' } }],
      ]);
    }));
    if (mode === 'ready' || mode === 'paused') {
      assert(h.document.body.textContent.includes('Realm carousel ready'));
      assert.deepEqual(redirects, []);
    } else if (mode === 'diagnostic' || mode === 'unplaced') {
      assert.deepEqual(redirects, [mode === 'diagnostic' ? '/diagnostic' : '/home']);
      assert(!h.document.body.textContent.includes('Realm carousel ready'));
    } else if (mode === 'missing-progress' || mode === 'failure') {
      assert(h.document.body.textContent.includes('We could not load your saved realm progress'));
      assert.deepEqual(redirects, []);
    } else {
      assert.deepEqual(redirects, []);
      assert(!h.document.body.textContent.includes('Realm carousel ready'));
      assert(!h.document.body.textContent.includes('We could not load'));
    }
  } finally { await h.close(); }
}
console.log('PASS 2D realm entry: shared batch, diagnostic and placement gates, preview, failures and cleanup.');
