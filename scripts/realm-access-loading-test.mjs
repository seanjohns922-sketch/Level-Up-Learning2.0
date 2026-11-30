import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';
const reads = [];
const h = domHarness({
  '@/lib/realm-locks': {
    fetchClassRealmLocks: classId => new Promise((resolve, reject) => { reads.push({ classId, resolve, reject }); }),
    saveClassRealmLocks: () => { throw Error('Loading must not save realm access'); },
  },
});
try {
  const Grid = h.load('components/teacher/RealmAccessGrid.tsx').default;
  const props = { classId: 'old', students: [{ id: 'a', display_name: 'Amy' }], realms: [{ id: 'number', label: 'Number' }] };
  const finish = async (classId, locked, error) => h.act(async () => {
    for (const read of reads.filter(r => r.classId === classId)) {
      if (error) read.reject(Error(error));
      else read.resolve(locked ? [{ studentId: 'a', realmId: 'number' }] : []);
    }
  });
  const locked = () => h.document.querySelector('[aria-label="Amy Number: locked"]');
  const open = () => h.document.querySelector('[aria-label="Amy Number: open"]');
  await h.render(Grid, props);
  await h.render(Grid, { ...props, classId: 'new' });
  await finish('old', true);
  assert(h.document.body.textContent.includes('Loading realm access'), 'Stale result cannot dismiss current loading');
  await finish('new', false);
  assert(open());

  await h.render(Grid, { ...props, classId: 'slow' });
  await h.render(Grid, { ...props, classId: 'latest' });
  await finish('latest', true);
  await finish('slow', false);
  assert(locked(), 'Late success cannot replace current lock state');

  await h.render(Grid, { ...props, classId: 'failing-old' });
  await h.render(Grid, { ...props, classId: 'current' });
  await finish('current', false);
  await finish('failing-old', false, 'Old read failed');
  assert(open());
  assert(!h.document.querySelector('[role="alert"]'), 'Obsolete errors must not appear');

  await h.render(Grid, { ...props, classId: 'preview-pending' });
  const beforePreview = reads.length;
  await h.render(Grid, { ...props, classId: 'preview-pending', preview: true });
  assert.equal(reads.length, beforePreview, 'Preview makes no server request');
  await finish('preview-pending', true);
  assert(open(), 'Preview cannot be overwritten by a live read');

  await h.render(Grid, { ...props, classId: 'none-pending' });
  await h.render(Grid, { ...props, classId: null });
  await finish('none-pending', true);
  assert(open(), 'Cleared class cannot inherit old locks');

  await h.render(Grid, { ...props, classId: 'current-error' });
  await finish('current-error', false, 'Current read failed');
  assert.equal(h.document.querySelector('[role="alert"]').textContent, 'Current read failed', 'Current errors remain visible');

  await h.render(Grid, { ...props, classId: 'closing' });
  await h.render(() => null, {});
  await finish('closing', true);
  assert.equal(h.document.body.textContent, '');
  console.log('PASS realm access read ordering: slow success/failure, loading, preview, missing class, current error and unmount.');
} finally { await h.close(); }
