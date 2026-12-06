import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';
import { assertFocusedRendererImports } from './test-support/renderer-import-boundary.mjs';

// Dispatch/component/prop contract captured from d7615604 before extraction.
const expected = JSON.parse(fs.readFileSync('scripts/fixtures/starpath-renderer-contract.json', 'utf8'));
const inlineKinds = new Set(['mcq', 'count', 'order3', 'audioPick', 'numberHunt', 'groupCountVisual']);
const mocks = { '@/lib/level1-answer': { level1Speech: () => '' } };
let latest;
for (const file of ['components/TaskRenderer.tsx', 'components/starpath/StarpathTaskRenderer.tsx']) {
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const declaration of tree.statements.filter(ts.isImportDeclaration)) {
    const id = declaration.moduleSpecifier.text;
    if (!id.startsWith('@/components/') || id.endsWith('/TaskRendererCore') || id.endsWith('/StarpathTaskRenderer')) continue;
    const card = name => {
      const Component = props => { latest = { name, props }; return React.createElement('div', { 'data-card': name }); };
      Component.cardName = name;
      return Component;
    };
    const values = { __esModule: true };
    if (declaration.importClause.name) values.default = card(declaration.importClause.name.text);
    for (const binding of declaration.importClause.namedBindings?.elements ?? []) values[binding.propertyName?.text ?? binding.name.text] = card(binding.name.text);
    mocks[id] = values;
  }
}
mocks['@/components/statistica/StatisticaTaskRenderer'] = { renderStatisticaTask: () => null };
mocks['@/components/chance-hollow/ChanceTaskRenderer'] = { renderChanceTask: () => null };
mocks['@/components/QuestionReadAloudBoundary'] = { __esModule: true, default: ({ text, children }) => React.createElement('section', { 'data-narration': text }, children) };
const h = domHarness(mocks);
try {
  const { StarpathTaskRenderer, renderStarpathTask } = h.load('components/starpath/StarpathTaskRenderer.tsx');
  const { TaskRenderer } = h.load('components/TaskRenderer.tsx');
  const { isPracticeTaskSafe } = h.load('lib/task-safety.ts');
  const examples = new Map();
  const names = ['GROUND', 'LEVEL_ONE', 'LEVEL_TWO', 'LEVEL_THREE', 'LEVEL_FOUR', 'LEVEL_FIVE', 'LEVEL_SIX'];
  let lessons = 0, questions = 0;
  const noop = () => {};
  const context = { k: 'question-42', onC: noop, onW: noop, assessmentMode: true, editableAssessmentMode: true, assessmentAnswer: 'saved answer', recordAssessmentAnswer: noop };
  for (let level = 0; level <= 6; level++) {
    const directory = level === 0 ? 'ground' : `level${level}`;
    const registry = h.load(`data/activities/starpath/${directory}/index.ts`)[`${names[level]}_LESSON_CONTENT`];
    assert(registry, directory);
    assert.equal(Object.keys(registry).length, 24, `${directory}: all eight weeks must be covered`);
    for (const [id, content] of Object.entries(registry)) {
      lessons++;
      for (const kind of [content.teaching.taskKind, ...content.activities.flatMap(activity => activity.taskKinds)]) {
        assert(inlineKinds.has(kind) || expected[kind], `${id}: declared kind ${kind} is unsupported`);
      }
      const set = content.createTaskSet();
      for (const generate of [set.teaching, ...set.activities]) for (let round = 0; round < 3; round++) {
        const task = generate({ secondsLeft: 540 - round * 180, totalSeconds: 540, elapsedSeconds: round * 180, difficulty: ['easy', 'medium', 'hard'][round] });
        questions++;
        assert(isPracticeTaskSafe(task), `${id}: unsafe ${task.kind}`);
        const result = renderStarpathTask({ ...context, task, t: task });
        if (inlineKinds.has(task.kind)) { assert.equal(result, null); continue; }
        assert(expected[task.kind], `${id}: unsupported ${task.kind}`);
        assert.equal(result.type.cardName, expected[task.kind].component);
        assert.strictEqual(result.props.task, task);
        examples.set(task.kind, task);
      }
    }
  }
  assert.equal(Object.keys(expected).length, 58);
  for (const [kind, contract] of Object.entries(expected)) for (const assessmentMode of [false, true]) {
    const task = { kind };
    const result = renderStarpathTask({ ...context, assessmentMode, task, t: task });
    assert.equal(result.type.cardName, contract.component, kind);
    assert.deepEqual(Object.keys(result.props).sort(), [...contract.props].sort(), kind);
    assert.equal(result.key, context.k);
    assert.strictEqual(result.props.task, task);
    for (const name of ['onCorrect', 'onComplete', 'onContinue']) if (name in result.props) assert.strictEqual(result.props[name], context.onC);
    if ('onWrong' in result.props) assert.strictEqual(result.props.onWrong, context.onW);
    if ('assessmentMode' in result.props) assert.equal(result.props.assessmentMode, assessmentMode);
    if ('editableAssessmentMode' in result.props) assert.equal(result.props.editableAssessmentMode, true);
    if ('assessmentAnswer' in result.props) assert.equal(result.props.assessmentAnswer, context.assessmentAnswer);
    if ('onAssessmentAnswer' in result.props) assert.strictEqual(result.props.onAssessmentAnswer, kind === 'starpathIndependentConstruction' && !assessmentMode ? undefined : context.recordAssessmentAnswer);
  }
  const task = examples.get('starpathShapeMatch');
  assert(task, 'need a real generated shape task');
  for (const Renderer of [TaskRenderer, StarpathTaskRenderer]) {
    const events = [];
    await h.render(Renderer, { task, taskNonce: 42, callbacks: { markCorrect: () => events.push('correct'), markCorrectSoft: noop, markWrong: (...args) => events.push(['wrong', ...args]) } });
    assert.equal(latest.name, 'StarpathShapeMatchCard');
    assert.strictEqual(latest.props.task, task);
    latest.props.onWrong('chosen', 'expected');
    assert.deepEqual(events.pop(), ['wrong', 'chosen', 'expected']);
    await h.act(async () => { latest.props.onCorrect(); await new Promise(resolve => setTimeout(resolve, 5)); });
    assert.equal(events.pop(), 'correct');
    assert.equal(events.length, 0);
  }
  console.log(`PASS Space renderer: ${lessons} lessons / ${questions} generated tasks, ${examples.size} sampled card kinds, all 58 route/prop contracts; full and focused callback parity.`);
} finally { await h.close(); }

let captured;
const Renderer = () => null;
const wrapper = domHarness({
  '@/components/PracticeRunnerCore': { PracticeRunnerCore: props => { captured = props; return null; } },
  '@/components/starpath/StarpathTaskRenderer': { StarpathTaskRenderer: Renderer },
});
try {
  const props = { getTask() {}, onComplete() {}, minutes: 9, realmId: 'space', levelNumber: 6 };
  await wrapper.render(wrapper.load('components/starpath/StarpathPracticeRunner.tsx').PracticeRunner, props);
  assert.strictEqual(captured.taskRenderer, Renderer);
  for (const [key, value] of Object.entries(props)) assert.strictEqual(captured[key], value);
} finally { await wrapper.close(); }
assertFocusedRendererImports('components/starpath/StarpathPracticeRunner.tsx');
