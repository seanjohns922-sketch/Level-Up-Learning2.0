import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';

// Exercise the real bulk handler with counted map copies and compare against
// the previous per-cell algorithm across mixed saved and pending states.
const source = fs.readFileSync('components/teacher/RealmAccessGrid.tsx', 'utf8');
const ast = ts.createSourceFile('grid.tsx', source, ts.ScriptTarget.Latest, true);
let handler;
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'setEveryone') handler = node.getText(ast);
  ts.forEachChild(node, visit);
}
visit(ast);
assert(handler);
const compiled = ts.transpileModule(handler, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const key = (student, realm) => `${student}:${realm}`;
for (const count of [0, 1, 30, 500]) {
  const students = Array.from({ length: count }, (_, i) => ({ id: `s${i}` }));
  const realms = ['number', 'measurement', 'space', 'pattern', 'statistics', 'chance'].map(id => ({ id }));
  for (const realmChoice of ['number', 'all']) for (const locked of [true, false]) {
    const saved = new Set(), initial = new Map([['outside:other', true]]);
    students.forEach((s, i) => realms.forEach((r, j) => {
      if ((i + j) % 3 === 0) saved.add(key(s.id, r.id));
      if ((i + j) % 2 === 0) initial.set(key(s.id, r.id), (i + j) % 4 === 0);
    }));
    const expected = new Map(initial);
    const chosen = realmChoice === 'all' ? realms.map(r => r.id) : [realmChoice];
    for (const s of students) for (const realm of chosen) {
      if (saved.has(key(s.id, realm)) === locked) expected.delete(key(s.id, realm));
      else expected.set(key(s.id, realm), locked);
    }
    let actual = initial, updates = 0, copies = 0;
    class CountedMap extends Map { constructor(entries) { super(entries); copies++; } }
    const run = new Function('students', 'realms', 'saved', 'key', 'setPending', 'Map', `${compiled}; return setEveryone;`)(
      students, realms, saved, key, update => { updates++; actual = update(actual); }, CountedMap);
    run(realmChoice, locked);
    assert.deepEqual([...actual], [...expected]);
    assert.equal(copies, 1);
    assert.equal(updates, 1);
    assert.equal(actual.get('outside:other'), true, 'Unrelated edits remain intact');
    assert.notStrictEqual(actual, initial, 'Never mutate the current React state');
  }
}
console.log('PASS bulk handler parity: empty through 500-student rosters, one/all realms, lock/open, one map copy.');

let saved = [{ studentId: 'a', realmId: 'number' }], writes = [], failSave = false;
const h = domHarness({
  '@/lib/realm-locks': {
    fetchClassRealmLocks: async () => saved,
    saveClassRealmLocks: async (classId, changes) => {
      writes.push({ classId, changes });
      if (failSave) throw Error('Test save failed');
      const next = new Map(saved.map(r => [key(r.studentId, r.realmId), r]));
      changes.forEach(c => c.locked ? next.set(key(c.studentId, c.realmId), { studentId: c.studentId, realmId: c.realmId }) : next.delete(key(c.studentId, c.realmId)));
      saved = [...next.values()]; return saved;
    },
  },
});
try {
  const Grid = h.load('components/teacher/RealmAccessGrid.tsx').default;
  const props = { classId: 'class-a', students: [{ id: 'a', display_name: 'Amy' }, { id: 'b', display_name: 'Ben' }],
    realms: [{ id: 'number', label: 'Number' }, { id: 'space', label: 'Space' }] };
  await h.render(Grid, props);
  const button = text => [...h.document.querySelectorAll('button')].find(b => b.textContent.startsWith(text));
  const select = async (locked, realm) => {
    const node = h.document.querySelector(`select[aria-label="${locked ? 'Lock' : 'Open'} a realm for everyone"]`);
    await h.act(async () => { node.value = realm; node.dispatchEvent(new h.document.defaultView.Event('change', { bubbles: true })); });
  };
  await select(true, 'all');
  assert(button('Save realm access (3)'));
  assert.equal(writes.length, 0, 'Bulk actions stage only');
  await h.click(button('Discard'));
  assert(button('Save realm access').disabled);
  assert.equal(h.document.querySelectorAll('[aria-pressed="true"]').length, 1);
  await h.click(h.document.querySelector('[aria-label="Amy Space: open"]'));
  await select(false, 'number');
  assert(button('Save realm access (2)'));
  failSave = true;
  await h.click(button('Save realm access'));
  assert(h.document.querySelector('[role="alert"]'));
  assert(button('Save realm access (2)'), 'Failed save preserves pending edits');
  failSave = false;
  await h.click(button('Save realm access'));
  assert.deepEqual(writes.at(-1), { classId: 'class-a', changes: [
    { studentId: 'a', realmId: 'space', locked: true }, { studentId: 'a', realmId: 'number', locked: false },
  ] });
  assert(button('Save realm access').disabled);
  await select(true, 'all');
  await select(false, 'all');
  assert(button('Save realm access (1)'), 'Returning to saved values removes redundant edits');
  await h.click(button('Save realm access'));
  assert.deepEqual(saved, []);
  assert(h.document.body.textContent.includes('Every realm open'));
  console.log('PASS actual realm access grid: individual/bulk edits, discard, failure/retry and exact save payload.');
} finally { await h.close(); }
