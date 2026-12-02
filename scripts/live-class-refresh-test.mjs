import assert from 'node:assert/strict';
import { mock } from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
import { createCoalescedRefresh } from '../lib/coalesced-refresh.ts';
import { createLiveClassEventReader } from '../lib/live-class-events.ts';

mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
let calls = 0;
let active = 0;
let maximumActive = 0;
let finish;
const errors = [];
const refresh = createCoalescedRefresh(async () => {
  calls++;
  active++;
  maximumActive = Math.max(active, maximumActive);
  await new Promise(resolve => { finish = resolve; });
  active--;
}, error => errors.push(error));
try {
  refresh.request();
  assert.equal(calls, 1, 'initial read starts immediately');
  for (let i = 0; i < 100; i++) refresh.request();
  mock.timers.tick(5000);
  assert.equal(calls, 1, 'slow reads never overlap despite a classroom burst');
  finish(); await settle();
  assert.equal(calls, 2, 'events during the read retain one trailing refresh');
  for (let i = 0; i < 100; i++) refresh.request();
  finish(); await settle();
  mock.timers.tick(1999); await settle();
  assert.equal(calls, 2, 'fast event bursts are rate limited');
  mock.timers.tick(1); await settle();
  assert.equal(calls, 3);
  assert.equal(maximumActive, 1);
  refresh.request();
  refresh.dispose();
  finish(); await settle();
  mock.timers.tick(30000); await settle();
  refresh.request();
  assert.equal(calls, 3, 'class switch/unmount discards pending refreshes');
  assert.deepEqual(errors, []);

  let recoveredCalls = 0;
  const recovered = createCoalescedRefresh(async () => {
    recoveredCalls++;
    if (recoveredCalls === 1) throw new Error('synthetic network failure');
  }, error => errors.push(error));
  recovered.request(); await settle();
  recovered.request();
  mock.timers.tick(2000); await settle();
  assert.equal(recoveredCalls, 2, 'network failure does not wedge future refreshes');
  assert.equal(errors.length, 1);
  recovered.request(); recovered.dispose();
  mock.timers.tick(30000); await settle();
  assert.equal(recoveredCalls, 2, 'cleanup cancels the waiting timer');

  const source = fs.readFileSync('components/teacher/LiveClassPanel.tsx', 'utf8');
  assert.ok(source.includes('if (cancelled || !activeRef.current || document.visibilityState !== "visible") return;'));
  assert.equal((source.match(/refreshWhenVisible,\n      \)/g) ?? []).length, 3, 'presence and attempt subscriptions share the scheduler');
  assert.ok(source.includes('setInterval(refreshWhenVisible, 30000)'));
  assert.ok(source.includes('window.addEventListener("focus", refreshWhenVisible)'));
  assert.ok(source.includes('document.addEventListener("visibilitychange", refreshWhenVisible)'));
  assert.ok(source.includes('refresh.dispose()'));
  assert.ok(source.includes('if (!cancelled) {\n        if (!error) setRows('), 'old class response cannot publish after cleanup');
  assert.ok(source.includes('eventRefresh.dispose()'));
  assert.ok(source.includes('if (payload.eventType !== "INSERT") eventReader.invalidate()'));
  assert.ok(source.includes('const result = await eventReader.read()'));
  const loadRows = source.slice(source.indexOf('async function loadRows()'), source.indexOf('const refresh = createCoalescedRefresh'));
  assert.ok(!loadRows.includes('eventReader') && !loadRows.includes('fetchLiveClassEvents'), 'current rows never wait for historical events');
  // Execute actual response publication code, including cancellation after a
  // request has started. A class switch must not publish the old class's rows.
  const compiledRows = ts.transpileModule(loadRows, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const publications = [];
  const deferred = () => {
    let resolve, reject;
    const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
    return { promise, resolve, reject };
  };
  function rowReadHarness(classId) {
    const requests = new Map();
    const guards = [];
    const request = name => {
      const pending = deferred();
      requests.set(name, pending);
      if (name === 'live_student_activity' || name === 'get_live_class_activity_today') {
        pending.executions = 0;
        // Supabase builders execute again if consumed twice. Drain the same
        // adopted promise, rather than issuing the original query again.
        return { then(resolve, reject) { pending.executions++; return pending.promise.then(resolve, reject); } };
      }
      return pending.promise;
    };
    const rowEnv = {
      activeRef: { current: true }, document: { visibilityState: 'visible' },
      selectedClass: { id: classId }, studentIds: [classId + '-student'],
      supabase: {
        from: table => ({ select: () => ({ eq: (column, value) => {
          assert.equal(column, 'class_id'); assert.equal(value, classId);
          return { order: () => request(table) };
        } }) }),
        rpc: (name, args) => {
          assert.equal(args.p_class_id, classId);
          return request(name);
        },
      },
      fetchLiveClassAttempts: (_client, table, ids, isActive) => {
        assert.deepEqual(ids, [classId + '-student']); guards.push(isActive);
        return request(table);
      },
      console: { warn() {} },
    };
    for (const setter of ['setRows', 'setEvents', 'setCompletedAttempts', 'setDailyActivity', 'setLoading']) {
      rowEnv[setter] = value => publications.push({ classId, setter, value });
    }
    const instance = new Function(...Object.keys(rowEnv), 'let cancelled = false;\n' + compiledRows + '\nreturn { read: loadRows, cancel: () => { cancelled = true; } };')(...Object.values(rowEnv));
    return { ...instance, requests, guards };
  }
  const oldClass = rowReadHarness('old');
  const oldRead = oldClass.read();
  assert.equal(oldClass.requests.size, 5);
  oldClass.cancel();
  assert.ok(oldClass.guards.every(guard => !guard()), 'pagination guards stop obsolete class reads');
  const newClass = rowReadHarness('new');
  const newRead = newClass.read();
  for (const pending of newClass.requests.values()) pending.resolve({ data: [], error: null });
  await newRead;
  const newPublications = [...publications];
  assert.deepEqual(newPublications.map(entry => entry.setter), ['setRows', 'setCompletedAttempts', 'setDailyActivity', 'setLoading']);
  for (const pending of oldClass.requests.values()) pending.resolve({ data: [{ student_id: 'old-student' }], error: null });
  await oldRead;
  assert.deepEqual(publications, newPublications, 'late old-class responses cannot overwrite the new class');

  const partial = rowReadHarness('partial');
  const partialRead = partial.read();
  for (const [name, pending] of partial.requests) pending.resolve(name === 'student_weekly_quiz_attempts'
    ? { data: null, error: { code: '57014' } } : { data: [], error: null });
  await partialRead;
  assert.deepEqual(publications.filter(entry => entry.classId === 'partial').map(entry => entry.setter),
    ['setRows', 'setDailyActivity', 'setLoading'], 'a failed attempt source must not publish a partial completion history');
  // A thrown transport failure must not release the scheduler while sibling
  // HTTP reads are still pending; otherwise the trailing refresh overlaps them.
  const transport = rowReadHarness('transport');
  const transportErrors = [];
  let transportCalls = 0;
  const transportRefresh = createCoalescedRefresh(async () => {
    transportCalls++;
    await transport.read();
  }, error => transportErrors.push(error), 0);
  transportRefresh.request();
  const firstRequests = [...transport.requests.entries()];
  transportRefresh.request();
  firstRequests.find(([name]) => name === 'student_lesson_attempts')[1].reject(new Error('transport failed'));
  for (let i = 0; i < 20; i++) await Promise.resolve();
  assert.equal(transportCalls, 1, 'transport failure must drain sibling reads before a trailing refresh');
  for (const [name, pending] of firstRequests) if (name !== 'student_lesson_attempts') pending.resolve({ data: [], error: null });
  for (let i = 0; i < 20; i++) await Promise.resolve();
  assert.equal(transportCalls, 2, 'queued recovery starts once the failed batch drains');
  assert.equal(transportErrors.length, 1);
  for (const [, pending] of firstRequests) if ('executions' in pending) assert.equal(pending.executions, 1, 'draining must not execute a Supabase builder twice');
  assert.equal(publications.filter(entry => entry.classId === 'transport').length, 0, 'failed batch publishes no partial snapshot');
  for (const pending of transport.requests.values()) pending.resolve({ data: [], error: null });
  for (let i = 0; i < 20; i++) await Promise.resolve();
  assert.deepEqual(publications.filter(entry => entry.classId === 'transport').map(entry => entry.setter),
    ['setRows', 'setCompletedAttempts', 'setDailyActivity', 'setLoading'], 'recovery publishes a complete snapshot');
  transportRefresh.dispose(); transport.cancel();
  partial.cancel(); newClass.cancel();
  console.log('PASS: late old-class responses cannot publish; failed attempt sources preserve complete history.');
  // Execute the actual panel subscription/scheduler wiring with controlled reads.
  const wiring = source.slice(source.indexOf('    const refresh = createCoalescedRefresh'), source.indexOf('  }, [selectedClass?.id, studentIdsKey]'));
  const compiled = ts.transpileModule(wiring, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const handlers = new Map();
  let statusCallback, reads = 0, invalidations = 0, finishRead;
  let visible = 'visible';
  const listeners = new Map();
  const fakeChannel = {
    on(kind, _filter, callback) { if (kind === 'system') handlers.set(kind, callback); return this; },
    subscribe(callback) { statusCallback = callback; return this; },
  };
  const env = {
    createCoalescedRefresh,
    activeRef: { current: true }, resumeRef: { current: null },
    loadRows: async () => {},
    loadEvents: async () => { reads++; await new Promise(resolve => { finishRead = resolve; }); },
    document: { get visibilityState() { return visible; }, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener() {} },
    window: { addEventListener() {}, removeEventListener() {} },
    ensureLiveSession: async () => {},
    setInterval: () => 1, clearInterval() {},
    supabase: { channel: () => fakeChannel, removeChannel: async () => {} },
    selectedClass: { id: 'test-class' },
    eventReader: { invalidate: () => invalidations++, dispose() {} },
    console,
  };
  const cleanup = new Function(...Object.keys(env), 'let cancelled = false, connectedBefore = false, streamReady = false, reconcileOnVisible = false, intervalId, channel;\n' + compiled)(...Object.values(env));
  const ready = () => handlers.get('system')({ extension: 'postgres_changes', status: 'ok' });
  statusCallback('SUBSCRIBED');
  handlers.get('system')({ extension: 'broadcast', status: 'ok' });
  assert.equal(invalidations, 0, 'unrelated readiness messages do not invalidate events');
  ready();
  assert.equal(reads, 1, 'readiness never overlaps the initial read');
  finishRead(); await settle();
  assert.equal(reads, 2, 'ready reconciles immediately after an in-flight startup read');
  assert.equal(invalidations, 1);
  ready(); finishRead(); await settle();
  assert.equal(reads, 2, 'duplicate ready messages do not produce repeated snapshots');
  listeners.get('visibilitychange')(); // queue an ordinary throttled refresh
  statusCallback('CHANNEL_ERROR'); statusCallback('SUBSCRIBED');
  ready();
  assert.equal(reads, 3, 'recovery bypasses an already scheduled 30-second timer');
  finishRead(); await settle();
  statusCallback('CHANNEL_ERROR');
  ready();
  const readyInvalidations = invalidations;
  statusCallback('SUBSCRIBED');
  assert.equal(invalidations, readyInvalidations, 'late channel acknowledgement does not invalidate the readiness snapshot');
  finishRead(); await settle();
  const readsBeforeHidden = reads;
  visible = 'hidden';
  statusCallback('CHANNEL_ERROR'); statusCallback('SUBSCRIBED'); ready();
  assert.equal(reads, readsBeforeHidden, 'hidden tabs defer recovery reads');
  visible = 'visible'; listeners.get('visibilitychange')();
  assert.equal(reads, readsBeforeHidden + 1, 'returning to a visible tab immediately reconciles');
  finishRead(); await settle();
  listeners.get('visibilitychange')();
  mock.timers.tick(29999); await settle();
  assert.equal(reads, readsBeforeHidden + 1, 'ordinary events still respect the polling interval');
  cleanup(); ready();
  mock.timers.tick(30000); await settle();
  assert.equal(reads, readsBeforeHidden + 1, 'cleanup cancels pending reads and ignores late readiness');
  // Combine the real reader and panel wiring: a late commit older than the
  // cached head cannot be recovered by an incremental read alone. No database
  // writes or network are involved; this is not a mounted-browser test.
  const head = { id: 'head', created_at: '2026-01-02T00:00:00Z' };
  const gap = { id: 'gap', created_at: '2026-01-01T00:00:00Z' };
  let stored = [head];
  let published = null;
  let completedReads = 0;
  let pageReads = 0;
  const chain = data => {
    const query = { then: (resolve, reject) => Promise.resolve({ data, error: null }).then(resolve, reject) };
    for (const method of ['select', 'eq', 'in', 'order', 'limit']) query[method] = () => query;
    return query;
  };
  const client = {
    from: () => chain([head]),
    rpc: (name, args) => {
      assert.equal(name, 'get_live_class_compact_event_page_secure');
      assert.equal(args.p_class_id, 'test-class');
      assert.deepEqual(args.p_student_ids, ['test-student']);
      assert.equal(args.p_after_id, null, 'reconciliation restarts before the cached head');
      pageReads++;
      return chain([...stored]);
    },
  };
  const realReader = createLiveClassEventReader(client, {
    classId: 'test-class', studentIds: ['test-student'], compact: true,
  });
  const untilRead = async expected => {
    for (let i = 0; i < 100 && completedReads < expected; i++) await Promise.resolve();
    assert.equal(completedReads, expected, 'scheduled read completes without advancing the polling clock');
  };
  const combinedEnv = {
    ...env,
    eventReader: realReader,
    loadEvents: async () => {
      const result = await realReader.read();
      assert.equal(result.error, null);
      published = result.data;
      completedReads++;
    },
  };
  visible = 'visible';
  const combinedCleanup = new Function(...Object.keys(combinedEnv), 'let cancelled = false, connectedBefore = false, streamReady = false, reconcileOnVisible = false, intervalId, channel;\n' + compiled)(...Object.values(combinedEnv));
  try {
    await untilRead(1);
    assert.deepEqual(published, [head]);
    statusCallback('SUBSCRIBED');
    stored = [gap, head]; // commit during the notification gap, with an older timestamp
    assert.deepEqual((await realReader.read()).data, [head], 'unchanged head alone misses the late commit');
    ready();
    await untilRead(2);
    assert.deepEqual(published, [gap, head], 'actual readiness wiring reconciles the missed saved event');
    assert.equal(pageReads, 2);

    const offline = { id: 'offline', created_at: '2026-01-01T12:00:00Z' };
    visible = 'hidden';
    statusCallback('CHANNEL_ERROR');
    stored = [gap, offline, head];
    statusCallback('SUBSCRIBED'); ready();
    await settle();
    assert.equal(completedReads, 2, 'hidden recovery performs no history read');
    visible = 'visible'; listeners.get('visibilitychange')();
    await untilRead(3);
    assert.deepEqual(published, stored, 'visibility recovery includes the missed older event exactly once');
    assert.equal(new Set(published.map(row => row.id)).size, published.length);

    combinedEnv.activeRef.current = false;
    statusCallback('CHANNEL_ERROR'); statusCallback('SUBSCRIBED'); ready();
    await settle();
    assert.equal(completedReads, 3, 'inactive dashboard does not reconcile until resumed');
    combinedEnv.activeRef.current = true;
    combinedEnv.resumeRef.current();
    await untilRead(4);
    assert.deepEqual(published, stored);
  } finally {
    combinedCleanup();
  }
  ready();
  mock.timers.tick(30000); await settle();
  assert.equal(completedReads, 4, 'unmounted panel cannot publish another snapshot');
  await assert.rejects(() => realReader.read(), /cancelled/);
  console.log('PASS: actual panel readiness/visibility/resume wiring recovers older missed commits through the real event reader.');
  console.log('PASS: burst coalescing, no overlapping reads, trailing freshness, errors, cleanup and visible-tab wiring.');
} finally {
  refresh.dispose();
  mock.timers.reset();
}
