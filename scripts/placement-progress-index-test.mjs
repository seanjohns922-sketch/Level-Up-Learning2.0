import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';
const indexModule = {};
const unexpected = () => { throw Error('Unexpected server call'); };
const h = domHarness({
  '@/lib/teacher/placement-progress-index': indexModule,
  '@/lib/realm-progress-compat': { fetchRealmCompatProgressForClass: unexpected, fetchTeacherRealmPlacements: unexpected },
  '@/components/teacher/RealmAccessGrid': { __esModule: true, default: () => null },
});
try {
  Object.assign(indexModule, h.load('lib/teacher/placement-progress-index.ts'));
  const build = indexModule.indexPlacementProgress;
  const order = ['Prep', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6', 'Year 7'];
  const realms = ['number', 'space', 'statistics', 'pattern', 'chance', 'measurement'];
  const data = Object.fromEntries(realms.map((realm, offset) => [realm, Array.from({ length: 3000 }, (_, i) => ({
    student_id: `s${i % 500}`, year: [...order, 'unknown'][(i + offset) % 9], week: i % 8 + 1,
    status: i % 2 ? 'PASSED' : 'in_progress', marker: i,
  }))]));
  const index = build(data, order);
  for (const realm of realms) for (let i = 0; i < 500; i++) {
    const rows = data[realm].filter(row => row.student_id === `s${i}`);
    const previous = rows.reduce((a, b) => order.indexOf(b.year) > order.indexOf(a.year) ? b : a);
    assert.strictEqual(index.get(realm).get(`s${i}`), previous, 'Retain exact selected row including ties and unknown years');
    assert.strictEqual(index.get(realm).get(`s${i}`), rows.find(row => row.year === previous.year), 'Pretest lookup selects the same first row');
  }
  assert.equal(index.get('absent'), undefined);
  assert.equal(index.get('number').get('absent'), undefined);
  assert.equal(build({}, order).size, 0);
  const tie = [{ student_id: 'tie', year: 'Year 3', week: 1 }, { student_id: 'tie', year: 'Year 3', week: 8 }];
  assert.strictEqual(build({ number: tie }, order).get('number').get('tie'), tie[0]);
  console.log('PASS 18,000-row parity: six realms, 500 students, missing rows, unknown levels and first-row ties.');

  let builds = 0;
  indexModule.indexPlacementProgress = (...args) => { builds++; return build(...args); };
  const Placement = h.load('components/teacher/PlacementManager.tsx').default;
  const progress = { number: [
    { student_id: 'a', year: 'Year 2', week: 4, placement_complete: true, pretest_score: 90 },
    { student_id: 'a', year: 'Year 3', week: 2, placement_complete: true, pretest_score: 85 },
    { student_id: 'b', year: 'Year 1', week: 7, placement_complete: false },
  ] };
  const props = { selectedClass: { id: 'test-class', name: 'Test class' },
    students: [{ id: 'a', display_name: 'Amy Zebra', school_year_level: 'Year 3' }, { id: 'b', display_name: 'Ben Apple', school_year_level: 'Year 3' }],
    previewData: { progressByRealm: progress, placements: [] }, onClose() {} };
  const button = text => [...h.document.querySelectorAll('button')].find(b => b.textContent.includes(text));
  await h.render(Placement, props);
  const initial = builds;
  await h.click(button('Manage'));
  const rowNames = () => [...h.document.querySelectorAll('input[aria-label="Select Amy Zebra"], input[aria-label="Select Ben Apple"]')].map(row => row.getAttribute('aria-label').includes('Amy Zebra') ? 'Amy' : 'Ben');
  assert.deepEqual(rowNames(), ['Ben', 'Amy']);
  await h.click(button('Now working on'));
  assert.deepEqual(rowNames(), ['Ben', 'Amy']);
  await h.click(button('Now working on'));
  assert.deepEqual(rowNames(), ['Amy', 'Ben']);
  await h.click(button('Pre-test waiting'));
  assert.deepEqual(rowNames(), ['Ben']);
  assert.equal(builds, initial, 'Sorting, filtering and opening a realm reuse the index');
  const updated = { ...props, previewData: { ...props.previewData, progressByRealm: { number: [
    ...progress.number, { student_id: 'b', year: 'Year 4', week: 1, placement_complete: true, pretest_score: 95 },
  ] } } };
  await h.render(Placement, updated);
  assert(builds > initial, 'Changed progress rebuilds the index');
  assert.deepEqual(rowNames(), [], 'New pretest result updates the waiting filter');
  await h.click(button('All 2'));
  assert.deepEqual(rowNames(), ['Ben', 'Amy'], 'Changed progress updates descending current-level order');
  console.log('PASS actual placement view: sorting/filtering reuse index; new progress refreshes results.');
} finally { await h.close(); }
