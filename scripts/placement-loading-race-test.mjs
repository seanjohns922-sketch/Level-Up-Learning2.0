import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';
const reads = [], placements = [];
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const h = domHarness({
  '@/lib/realm-progress-compat': {
    fetchRealmCompatProgressForClass: (realm, classId, ids, isActive) => { const d = deferred(); reads.push({ ...d, realm, classId, ids, isActive }); return d.promise; },
    fetchTeacherRealmPlacements: ids => { const d = deferred(); placements.push({ ...d, classId: reads.at(-1).classId, ids }); return d.promise; },
  },
  '@/components/teacher/RealmAccessGrid': { __esModule: true, default: () => null },
});
const complete = async (classId, year, ids, reject = false) => h.act(async () => {
  const matches = request => request.classId === classId && (!ids || request.ids.join(',') === ids.join(','));
  reads.filter(matches).forEach(r => r.resolve(r.realm === 'number' ? r.ids.map(id => ({ student_id: id, year, week: 1, placement_complete: true })) : []));
  placements.filter(matches).forEach(r => reject ? r.reject(Error('Obsolete request failed')) : r.resolve([]));
});
try {
  const Page = h.load('components/teacher/PlacementManager.tsx').default;
  const students = [{ id: 'a', display_name: 'Amy', school_year_level: 'Year 3' }];
  const props = { selectedClass: { id: 'old', name: 'Old class' }, students, onClose() {} };
  await h.render(Page, props);
  await h.render(Page, { ...props, selectedClass: { id: 'new', name: 'New class' } });
  assert(reads.filter(r => r.classId === 'old').every(r => typeof r.isActive === 'function' && !r.isActive()), 'Class switch must invalidate nested history readers');
  assert(reads.filter(r => r.classId === 'new').every(r => r.isActive()), 'New class history remains active');
  await complete('old', 'Year 1');
  assert(!h.document.querySelector('[title="Level 1: 1"]'));
  assert(h.document.body.textContent.includes('Loading'), 'Old completion cannot clear current loading');
  await complete('new', 'Year 4');
  assert(h.document.querySelector('[title="Level 4: 1"]'));

  await h.render(Page, { ...props, selectedClass: { id: 'slow', name: 'Slow class' } });
  await h.render(Page, { ...props, selectedClass: { id: 'latest', name: 'Latest class' } });
  await complete('latest', 'Year 5');
  await complete('slow', 'Year 1', undefined, true);
  assert(h.document.querySelector('[title="Level 5: 1"]'));
  assert(!h.document.body.textContent.includes('Could not load saved placements'), 'Stale failure cannot replace current success');

  const rosterProps = { ...props, selectedClass: { id: 'roster', name: 'Roster class' } };
  await h.render(Page, rosterProps);
  await h.render(Page, { ...rosterProps, students: [...students, { id: 'b', display_name: 'Ben', school_year_level: 'Year 3' }] });
  assert(reads.filter(r => r.classId === 'roster' && r.ids.length === 1).every(r => !r.isActive()), 'Membership change must stop obsolete history pagination');
  assert(reads.filter(r => r.classId === 'roster' && r.ids.length === 2).every(r => r.isActive()));
  await complete('roster', 'Year 3', ['a', 'b']);
  await complete('roster', 'Year 1', ['a']);
  assert(h.document.querySelector('[title="Level 3: 2"]'), 'Older membership cannot overwrite the expanded roster');
  assert(!h.document.querySelector('[title="Level 1: 1"]'));

  await h.render(Page, { ...props, selectedClass: { id: 'preview-old', name: 'Old live class' } });
  await h.render(Page, { ...props, previewData: { progressByRealm: { number: [{ student_id: 'a', year: 'Year 6', week: 1 }] }, placements: [] } });
  assert(reads.filter(r => r.classId === 'preview-old').every(r => !r.isActive()), 'Preview replacement must stop live history pagination');
  await complete('preview-old', 'Year 1');
  assert(h.document.querySelector('[title="Level 6: 1"]'), 'Live response cannot overwrite preview');

  await h.render(Page, { ...props, selectedClass: { id: 'closed', name: 'Closing class' } });
  await h.render(() => null, {});
  assert(reads.every(r => !r.isActive()), 'Unmount must invalidate every nested history reader');
  await complete('closed', 'Year 1', undefined, true);
  assert.equal(h.document.body.textContent, '', 'Closed screen stays unmounted');
  console.log('PASS placement races: class/roster changes, stale success/failure/loading, preview and unmount.');
} finally { await h.close(); }
