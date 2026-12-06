import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';

const expected = {
  statisticaCollect: 'StatisticaCollectCard', statisticaClassify: 'StatisticaClassifyCard',
  statisticaConcept: 'StatisticaConceptCard', statisticaDisplayStudio: 'StatisticaDisplayStudioCard',
  statisticaMediaAnalysis: 'StatisticaMediaAnalysisCard', statisticaInference: 'StatisticaInferenceCard',
  statisticaPictograph: 'StatisticaPictographCard', statisticaShape: 'StatisticaShapeCard',
  statisticaInvestigation: 'StatisticaInvestigationCard', statisticaLineGraph: 'StatisticaLineGraphCard',
  statisticaSort: 'StatisticaSortCard', statisticaTally: 'StatisticaTallyCard',
  statisticaGraph: 'StatisticaGraphCard', statisticaRank: 'StatisticaRankCard',
  statisticaGap: 'StatisticaGapCard', statisticaTapGraph: 'StatisticaTapGraphCard',
  statisticaTable: 'StatisticaTableCard',
};
const mocks = { '@/lib/level1-answer': { level1Speech: () => '' } };
let latest;
for (const file of ['components/TaskRenderer.tsx', 'components/statistica/StatisticaTaskRenderer.tsx']) {
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const declaration of tree.statements.filter(ts.isImportDeclaration)) {
    const id = declaration.moduleSpecifier.text;
    if (!id.startsWith('@/components/') || id.endsWith('/TaskRendererCore') || id.endsWith('/StatisticaTaskRenderer')) continue;
    const card = name => {
      const Component = props => {
        latest = { name, props };
        return React.createElement('div', { 'data-card': name });
      };
      Component.cardName = name;
      return Component;
    };
    const values = { __esModule: true };
    if (declaration.importClause.name) values.default = card(declaration.importClause.name.text);
    for (const binding of declaration.importClause.namedBindings?.elements ?? []) values[binding.propertyName?.text ?? binding.name.text] = card(binding.name.text);
    mocks[id] = values;
  }
}
mocks['@/components/QuestionReadAloudBoundary'] = { __esModule: true, default: ({ text, children }) => React.createElement('section', { 'data-narration': text }, children) };
const h = domHarness(mocks);
try {
  const { StatisticaTaskRenderer, renderStatisticaTask } = h.load('components/statistica/StatisticaTaskRenderer.tsx');
  const { TaskRenderer } = h.load('components/TaskRenderer.tsx');
  const { isPracticeTaskSafe } = h.load('lib/task-safety.ts');
  const seen = new Set();
  let lessons = 0, questions = 0;
  const noop = () => {};
  for (let level = 1; level <= 6; level++) {
    const module = h.load(`data/activities/statistica/level${level}.ts`);
    for (const id of module[`STATISTICA_LEVEL${level}_LESSON_IDS`]) {
      lessons++;
      const set = module[`getStatisticaLevel${level}TaskSet`](id);
      assert(set, id);
      for (const generate of [set.teaching, ...set.activities]) for (let round = 0; round < 3; round++) {
        const task = generate({ secondsLeft: 540 - round * 180, totalSeconds: 540, elapsedSeconds: round * 180, difficulty: ['easy', 'medium', 'hard'][round] });
        questions++;
        assert(isPracticeTaskSafe(task), `${id}: unsafe ${task.kind}`);
        const result = renderStatisticaTask({ task, t: task, k: id, onC: noop, onW: noop, assessmentMode: false, recordAssessmentAnswer: noop });
        if (task.kind === 'mcq') { assert.equal(result, null); continue; } // Rendered directly by the unchanged runner.
        assert(expected[task.kind], `${id}: unsupported Statistics task ${task.kind}`);
        assert.equal(result.type.cardName, expected[task.kind]);
        assert.strictEqual(result.props.task, task);
        seen.add(task.kind);
      }
    }
  }
  // Pin all 17 supported routes, including ones not produced in these samples.
  for (const [kind, name] of Object.entries(expected)) {
    const task = { kind, prompt: 'Read the data', scene: 'question' };
    const result = renderStatisticaTask({ task, t: task, k: 'fixture', onC: noop, onW: noop, assessmentMode: true, recordAssessmentAnswer: noop });
    assert.equal(result.type.cardName, name);
    assert.equal(result.key, 'fixture');
    assert.strictEqual(result.props.task, task);
  }
  // Both public renderers must preserve the shared callback and narration contract.
  for (const Renderer of [TaskRenderer, StatisticaTaskRenderer]) {
    const events = [];
    const callbacks = { markCorrect: () => events.push('correct'), markCorrectSoft: () => events.push('soft'), markWrong: (...args) => events.push(['wrong', ...args]), advanceIntro: () => events.push('intro'), recordAssessmentAnswer: (...args) => events.push(['assessment', ...args]) };
    const task = { kind: 'statisticaClassify', prompt: 'Read the data', scene: 'question' };
    await h.render(Renderer, { task, taskNonce: 1, callbacks });
    assert.equal(latest.name, 'StatisticaClassifyCard');
    assert.strictEqual(latest.props.task, task);
    assert.equal(h.document.querySelector('[data-narration]').getAttribute('data-narration'), task.prompt);
    latest.props.onWrong('student response', 'expected response');
    assert.deepEqual(events.pop(), ['wrong', 'student response', 'expected response']);
    await h.act(async () => { latest.props.onCorrect(); await new Promise(resolve => setTimeout(resolve, 5)); });
    assert.equal(events.pop(), 'correct');
    await h.render(Renderer, { task: { ...task, scene: 'intro' }, taskNonce: 2, callbacks });
    await h.act(async () => { latest.props.onCorrect(); await new Promise(resolve => setTimeout(resolve, 5)); });
    assert.equal(events.pop(), 'intro', 'teaching must advance without scoring');
    await h.render(Renderer, { task, taskNonce: 3, callbacks, assessmentMode: true });
    latest.props.onWrong('chosen answer');
    assert.deepEqual(events.pop(), ['assessment', false, 'chosen answer']);
    await h.act(async () => { latest.props.onCorrect('correct answer'); await new Promise(resolve => setTimeout(resolve, 5)); });
    assert.deepEqual(events.pop(), ['assessment', true, 'correct answer']);
    assert.equal(events.length, 0);
  }
  console.log(`PASS Statistics renderer: ${lessons} lessons / ${questions} generated tasks, ${seen.size} sampled card kinds, all 17 routes pinned; legacy and focused callback/narration parity.`);
} finally { await h.close(); }

// Entry points must provide a renderer synchronously and preserve caller props.
let captured;
const core = props => { captured = props; return null; };
const fullRenderer = () => null;
const focusedRenderer = () => null;
const wrapperHarness = domHarness({
  '@/components/PracticeRunnerCore': { PracticeRunnerCore: core },
  '@/components/TaskRenderer': { TaskRenderer: fullRenderer },
  '@/components/statistica/StatisticaTaskRenderer': { StatisticaTaskRenderer: focusedRenderer },
});
try {
  const props = { getTask() {}, onComplete() {}, minutes: 9, realmId: 'statistics', levelNumber: 3 };
  for (const [file, renderer] of [['components/PracticeRunner.tsx', fullRenderer], ['components/statistica/StatisticaPracticeRunner.tsx', focusedRenderer]]) {
    await wrapperHarness.render(wrapperHarness.load(file).PracticeRunner, props);
    assert.strictEqual(captured.taskRenderer, renderer);
    for (const [key, value] of Object.entries(props)) assert.strictEqual(captured[key], value);
  }
  console.log('PASS runner entries: renderer available before core mount, callback and prop identity preserved.');
} finally { await wrapperHarness.close(); }

// Prevent a static dependency from pulling the full renderer into this entry again.
const pending = [['components/statistica/StatisticaPracticeRunner.tsx']];
const visited = new Set();
while (pending.length) {
  const chain = pending.shift();
  const file = chain.at(-1);
  assert.notEqual(file, 'components/TaskRenderer.tsx', chain.join(' -> '));
  if (visited.has(file)) continue;
  visited.add(file);
  if (!/\.tsx?$/.test(file)) continue;
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  for (const declaration of tree.statements.filter(ts.isImportDeclaration)) {
    const clause = declaration.importClause;
    if (clause?.isTypeOnly) continue;
    if (!clause?.name && clause?.namedBindings?.elements?.length && clause.namedBindings.elements.every(binding => binding.isTypeOnly)) continue;
    const specifier = declaration.moduleSpecifier.text;
    if (!specifier.startsWith('@/') && !specifier.startsWith('.')) continue;
    const base = specifier.startsWith('@/') ? specifier.slice(2) : path.join(path.dirname(file), specifier);
    const target = ['', '.ts', '.tsx', '.json', '/index.ts', '/index.tsx'].map(extension => base + extension).find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (target) pending.push([...chain, target]);
  }
}
console.log('PASS focused entry static dependency boundary: no full TaskRenderer import. Dynamic imports and transfer size require separate build checks.');
