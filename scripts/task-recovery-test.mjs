import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';

// Exercise the real renderer/recovery effects. Individual question artwork and
// speech controls are outside this test; the real task-safety gate is retained.
const mocks = {
  '@/lib/level1-answer': { level1Speech: () => '' },
};
const source = ts.createSourceFile('TaskRenderer.tsx', fs.readFileSync('components/TaskRenderer.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
for (const declaration of source.statements.filter(ts.isImportDeclaration)) {
  const name = declaration.moduleSpecifier.text;
  if (!name.startsWith('@/components/')) continue;
  const stub = () => React.createElement('div', { 'data-question-card': name });
  const exports = { __esModule: true, default: stub };
  for (const binding of declaration.importClause?.namedBindings?.elements ?? []) {
    exports[binding.propertyName?.text ?? binding.name.text] = stub;
  }
  mocks[name] = exports;
}
mocks['@/components/QuestionReadAloudBoundary'] = {
  __esModule: true,
  default: ({ text, children }) => React.createElement('section', { 'data-read-aloud': text }, children),
};
delete mocks['@/components/TaskRendererCore'];
mocks['@/components/statistica/StatisticaTaskRenderer'] = { renderStatisticaTask: () => null };
mocks['@/components/chance-hollow/ChanceTaskRenderer'] = { renderChanceTask: () => null };
mocks['@/components/starpath/StarpathTaskRenderer'] = { renderStarpathTask: () => null };
const h = domHarness(mocks);
const Empty = () => null;
try {
  const { TaskRecoveryCard } = h.load('components/TaskRendererCore.tsx', ['TaskRecoveryCard']);
  const { TaskRenderer } = h.load('components/TaskRenderer.tsx');
  let recovered = 0;
  await h.render(TaskRecoveryCard, { onRecover: () => recovered++ });
  assert.equal(recovered, 0, 'recovery must wait for its timer');
  await h.flushTimers();
  assert.equal(recovered, 1, 'StrictMode effect cleanup must not permanently cancel recovery');
  await h.flushTimers();
  await h.render(TaskRecoveryCard, { onRecover: () => recovered++ });
  await h.flushTimers();
  assert.equal(recovered, 1, 'a recovered card must not notify again after a parent render');

  await h.render(Empty, {});
  let stale = 0;
  let current = 0;
  await h.render(TaskRecoveryCard, { onRecover: () => stale++ });
  await h.render(TaskRecoveryCard, { onRecover: () => current++ });
  await h.flushTimers();
  assert.equal(stale, 0, 'cancel the superseded callback');
  assert.equal(current, 1, 'a callback change before timeout must still recover');

  await h.render(Empty, {});
  let afterUnmount = 0;
  await h.render(TaskRecoveryCard, { onRecover: () => afterUnmount++ });
  await h.render(Empty, {});
  await h.flushTimers();
  assert.equal(afterUnmount, 0, 'leaving the question cancels pending recovery');

  for (const task of [
    { kind: 'fractionTurn', prompt: 'Incomplete saved question' },
    { kind: 'unknownSavedTask', prompt: 'Unsupported saved question' },
  ]) {
    const events = [];
    const callbacks = {
      markCorrect: () => events.push('correct'),
      markCorrectSoft: () => events.push('soft'),
      markWrong: (...args) => events.push(['recover', ...args]),
      advanceIntro: () => events.push('intro'),
    };
    await h.render(TaskRenderer, { task, taskNonce: 1, callbacks });
    assert.match(h.document.body.textContent, /Loading the next challenge/);
    assert.equal(h.document.querySelector('[data-read-aloud]').getAttribute('data-read-aloud'), task.prompt);
    assert.equal(h.document.querySelector('[data-question-card]'), null);
    assert.deepEqual(events, []);
    await h.flushTimers();
    assert.deepEqual(events, [['recover', undefined, undefined]], 'use the existing recovery callback exactly once');
    await h.flushTimers();
    assert.equal(events.length, 1);
    await h.render(TaskRenderer, { task: { ...task }, taskNonce: 2, callbacks });
    await h.flushTimers();
    assert.equal(events.length, 2, 'a different unavailable question needs its own recovery');
    await h.render(Empty, {});
  }
  console.log('PASS task recovery: StrictMode, callback replacement, once-only notification, unmount cancellation, unsafe and unsupported tasks through the real renderer');
} finally {
  await h.close();
}
