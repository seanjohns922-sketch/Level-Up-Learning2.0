import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';
const reads = [], placementReads = [];
let fail = false;
let failedRealm = null;
const h = domHarness({
  '@/lib/realm-progress-compat': {
    fetchRealmCompatProgressForClass: async (realm, classId, ids) => { reads.push({ realm, classId, ids }); if (realm === failedRealm) throw Error('Synthetic realm progress failure'); return []; },
    fetchTeacherRealmPlacements: async ids => {
      placementReads.push(ids);
      if (fail) throw Error('Synthetic placement read failure');
      return [];
    },
  },
  '@/components/teacher/RealmAccessGrid': { __esModule: true, default: () => null },
});
try {
  const Placement = h.load('components/teacher/PlacementManager.tsx').default;
  const students = [{ id: 'b', display_name: 'Ben Apple', school_year_level: 'Year 3' }, { id: 'a', display_name: 'Amy Zebra', school_year_level: 'Year 3' }];
  const props = { students, selectedClass: { id: 'class-a', name: '3A' }, onClose() {} };
  await h.render(Placement, props);
  const initial = reads.length, initialPlacements = placementReads.length;
  assert(initial > 0);
  assert(reads.every(read => read.classId === 'class-a' && read.ids.join(',') === 'a,b'));
  await h.render(Placement, { ...props, students: [...students].reverse() });
  await h.render(Placement, { ...props, students: students.map(s => ({ ...s, display_name: `${s.display_name} Updated` })) });
  assert.equal(reads.length, initial, 'Reordered and renamed roster reuses loaded progress');
  assert.equal(placementReads.length, initialPlacements);
  assert(h.document.body.textContent.includes('Updated'), 'New roster labels still render');
  const reduced = { ...props, students: students.slice(0, 1) };
  await h.render(Placement, reduced);
  assert.equal(placementReads.length, initialPlacements + 1, 'Removing a student refreshes placements');
  assert.deepEqual(placementReads.at(-1), ['b']);
  const perLoad = reads.length - initial;
  assert(perLoad > 0);
  await h.render(Placement, props);
  assert.equal(reads.length, initial + perLoad * 2, 'Adding a student refreshes realm data');
  const switched = { ...props, selectedClass: { id: 'class-b', name: '3B' } };
  await h.render(Placement, switched);
  assert.equal(reads.length, initial + perLoad * 3, 'Same roster in a new class reloads');
  assert.equal(reads.at(-1).classId, 'class-b');
  fail = true;
  await h.render(Placement, { ...switched, students: [] });
  assert.deepEqual(placementReads.at(-1), []);
  assert(h.document.body.textContent.includes('Could not load saved placements'));
  fail = false;
  const retry = [...h.document.querySelectorAll('button')].find(b => /Retry/i.test(b.textContent));
  assert(retry);
  const beforeRetry = placementReads.length;
  await h.click(retry);
  assert.equal(placementReads.length, beforeRetry + 1, 'Explicit retry still reloads unchanged membership');
  assert(!h.document.body.textContent.includes('Could not load saved placements'));
  failedRealm = reads[0].realm;
  await h.render(Placement, props);
  assert(h.document.body.textContent.includes('Could not load saved placements'), 'A failed realm must show the load error instead of being treated as empty progress');
  const realmRetry = [...h.document.querySelectorAll('button')].find(b => /Retry/i.test(b.textContent));
  assert(realmRetry, 'Realm progress failure exposes the existing retry action');
  failedRealm = null;
  const beforeRealmRetry = reads.length;
  await h.click(realmRetry);
  assert.equal(reads.length, beforeRealmRetry + perLoad, 'Retry reloads the complete realm snapshot');
  assert(!h.document.body.textContent.includes('Could not load saved placements'));
  const beforePreview = reads.length;
  await h.render(Placement, { ...props, previewData: { progressByRealm: {}, placements: [] } });
  assert.equal(reads.length, beforePreview, 'Preview still avoids server reads');
  console.log('PASS placement loading: stable membership, name updates, add/remove/class changes, retry and preview.');
} finally { await h.close(); }
