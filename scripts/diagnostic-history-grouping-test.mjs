import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

// Extract the actual grouping statements, stopping before checkpoint calculations.
const source = fs.readFileSync('components/teacher/WholeMathsDiagnosticPanel.tsx', 'utf8');
const ast = ts.createSourceFile('panel.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let statements;
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'diagnosticPointsByStudent') {
    statements = node.initializer.arguments[0].body.statements;
  }
  ts.forEachChild(node, visit);
}
visit(ast);
assert(statements, 'Diagnostic calculation must exist');
const start = statements.findIndex(node => ts.isVariableStatement(node) && node.declarationList.declarations[0].name.getText(ast) === 'testsByStudent');
const end = statements.findIndex(node => ts.isVariableStatement(node) && node.declarationList.declarations[0].name.getText(ast) === 'result');
assert(start >= 0 && end > start);
const compiled = ts.transpileModule(statements.slice(start, end).map(node => node.getText(ast)).join('\n'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const group = new Function('realmTests', 'sittings', 'Map', `${compiled}; return {testsByStudent, sittingsByStudent};`);

for (const count of [0, 1, 30, 500]) {
  const tests = [], sittings = [];
  // Interleave students so first-seen order and non-contiguous histories matter.
  for (let history = 0; history < 60; history++) for (let student = 0; student < count; student++) {
    tests.push(Object.freeze({student_id: `s${student}`, id: `test-${student}-${history}`, realm_id: history % 2 ? 'number' : 'measurement'}));
    sittings.push(Object.freeze({student_id: `s${student}`, id: `sitting-${student}-${history}`,
      checkpoint: history % 4 === 0 ? 'ad_hoc' : ['start', 'mid', 'end'][history % 3],
      status: history % 5 === 0 ? 'in_progress' : 'completed', created_at: `same-timestamp-${history % 2}`}));
  }
  Object.freeze(tests); Object.freeze(sittings);
  const expectedTests = new Map(), expectedSittings = new Map();
  for (const row of tests) expectedTests.set(row.student_id, [...(expectedTests.get(row.student_id) ?? []), row]);
  for (const row of sittings) {
    if (row.checkpoint === 'ad_hoc' || row.status !== 'completed') continue;
    expectedSittings.set(row.student_id, [...(expectedSittings.get(row.student_id) ?? []), row]);
  }
  let writes = 0;
  class CountedMap extends Map { set(key, value) { writes++; return super.set(key, value); } }
  const actual = group(tests, sittings, CountedMap);
  assert.deepEqual([...actual.testsByStudent], [...expectedTests]);
  assert.deepEqual([...actual.sittingsByStudent], [...expectedSittings]);
  assert.equal(writes, expectedTests.size + expectedSittings.size, 'Allocate each student group once');
  for (const [id, rows] of actual.testsByStudent) {
    assert.strictEqual(rows[0], expectedTests.get(id)[0], 'Keep original row objects');
    assert.notStrictEqual(rows, tests, 'Group arrays must not alias input arrays');
  }
}
console.log('PASS diagnostic grouping: up to 30,000 rows per source, exact legacy order/filter parity, frozen inputs and one allocation per student group.');
