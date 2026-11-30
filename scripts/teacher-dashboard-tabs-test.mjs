import assert from 'node:assert/strict';
import React from 'react';
import { domHarness } from './test-support/react-dom-harness.mjs';

const tabs = ['Curriculum', 'Students', 'Diagnostic'];
const loads = [], releases = [], received = {};
let definition = 0, liveMounts = 0, liveUnmounts = 0, liveProps;
const auth = { user: { id: 'test-teacher' }, loading: false };
const students = [{ id: 'test-student', class_id: 'test-class', display_name: 'Test student' }];
const progress = [{ student_id: 'test-student', realm_id: 'number', year: 'Year 3', week: 2 }];
const stub = { __esModule: true, default: () => null };
const panel = name => ({ __esModule: true, default: props => {
  received[name] = props;
  return React.createElement('div', { 'data-panel': name });
} });
const h = domHarness({
  'next/dynamic': { __esModule: true, default: (loader, options) => {
    const name = tabs[definition++];
    const ready = new Promise(resolve => { releases[name] = resolve; });
    const Lazy = React.lazy(async () => { loads.push(name); await ready; return await loader(); });
    return props => React.createElement(React.Suspense, { fallback: React.createElement(options.loading) }, React.createElement(Lazy, props));
  } },
  'next/navigation': { useRouter: () => ({ push() {} }) },
  'next/image': stub,
  '@/lib/useAuthGuard': { useAuthGuard: () => auth },
  '@/lib/supabase': { supabase: { from(table) {
    const data = table === 'classes' ? [{ id: 'test-class', name: '3A', class_code: 'TEST', year_level: 'Year 3' }]
      : table === 'students' ? students : table === 'live_student_activity' ? [] : null;
    assert.notEqual(data, null, `Unexpected read ${table}`);
    return { select() { return this; }, eq() { return this; }, is() { return this; }, or() { return this; }, in() { return this; }, order() { return this; },
      then(...args) { return Promise.resolve({ data, error: null }).then(...args); } };
  } } },
  '@/lib/teacher-class-scope': { schoolAdminSchoolIds: async () => [], classScopeFilter: () => '' },
  '@/lib/realm-progress-compat': { fetchRealmCompatProgressForClass: async realm => realm === 'number' ? progress : [] },
  '@/components/teacher/PlacementManager': stub,
  '@/components/teacher/CurriculumExplorer': panel('Curriculum'),
  '@/components/teacher/StrandStudentsPanel': panel('Students'),
  '@/components/teacher/WholeMathsDiagnosticPanel': panel('Diagnostic'),
  '@/components/teacher/LiveClassPanel': { __esModule: true, default: props => {
    liveProps = props;
    React.useEffect(() => { liveMounts++; return () => { liveUnmounts++; }; }, []);
    return React.createElement('div', { 'data-live': true });
  } },
});
try {
  const Page = h.load('app/teacher/dashboard/page.tsx').default;
  const button = label => [...h.document.querySelectorAll('button')].find(b => b.textContent === label);
  await h.render(Page, {});
  assert(button('Live Class'));
  assert.deepEqual(loads, [], 'Initial Live Class view does not request optional panels');
  assert.equal(liveProps.active, true);
  const mountBaseline = liveMounts, unmountBaseline = liveUnmounts;
  await h.click(button('Students'));
  assert.deepEqual(loads, ['Students']);
  assert(h.document.querySelector('[role="status"]'));
  assert.equal(liveProps.active, false);
  // A user can leave before the network finishes. The late panel must not appear.
  await h.click(button('Live Class'));
  await h.act(async () => releases.Students());
  assert(!h.document.querySelector('[data-panel="Students"]'));
  await h.click(button('Students'));
  assert(h.document.querySelector('[data-panel="Students"]'));
  assert.equal(loads.filter(x => x === 'Students').length, 1);
  assert.deepEqual(received.Students.students, students);
  assert.deepEqual(received.Students.progress, progress);
  assert.equal(received.Students.progressAvailable, true);
  assert.equal(typeof received.Students.onProgressChanged, 'function');
  for (const name of ['Diagnostic', 'Curriculum']) {
    await h.click(button(name));
    assert(h.document.querySelector('[role="status"]'));
    await h.act(async () => releases[name]());
    assert(h.document.querySelector(`[data-panel="${name}"]`));
    assert(!h.document.querySelector('[role="status"]'));
  }
  assert.deepEqual(received.Diagnostic.students, students);
  assert.equal(received.Diagnostic.selectedClass.id, 'test-class');
  assert.deepEqual(received.Curriculum.studentIds, ['test-student']);
  assert.deepEqual(received.Curriculum.progress, progress);
  assert.equal(received.Curriculum.yearLabel, 'Year 3');
  assert.equal(received.Curriculum.progressAvailable, true);
  await h.click(button('Live Class'));
  assert.equal(liveProps.active, true);
  assert.equal(liveMounts, mountBaseline, 'Tab changes preserve Live Class instance');
  assert.equal(liveUnmounts, unmountBaseline);
  assert.equal(loads.length, 3);
  console.log('PASS dashboard optional tabs: deferred loads, late completion, data props and retained Live Class.');
} finally { await h.close(); }
