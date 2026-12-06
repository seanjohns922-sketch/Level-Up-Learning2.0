import assert from 'node:assert/strict';
import { assertFocusedRendererImports } from './test-support/renderer-import-boundary.mjs';
import fs from 'node:fs';
import React from 'react';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';

const expected = {
  chanceQuizQuestion: 'ChanceQuizQuestionCard', chanceSpinTally: 'ChanceSpinTallyCard',
  chanceAutoTally: 'ChanceAutoTallyCard', chanceBuildFair: 'ChanceBuildFairCard',
  chanceDependentDraw: 'ChanceDependentDrawCard', chanceCompare: 'ChanceCompareToolsCard',
  chancePredictCount: 'ChancePredictCountCard', chanceDiceRace: 'ChanceDiceRaceCard',
  chanceScalePortal: 'ChanceScalePortalCard', chanceFormMatch: 'ChanceFormMatchCard',
  chanceProbabilityForge: 'ChanceProbabilityForgeCard', chanceSimulationLab: 'ChanceSimulationLabCard',
  chanceModelDebugger: 'ChanceModelDebuggerCard', chanceMasterTrial: 'ChanceMasterTrialCard',
};
const mocks = { '@/lib/level1-answer': { level1Speech: () => '' } };
let latest;
for (const file of ['components/TaskRenderer.tsx', 'components/chance-hollow/ChanceTaskRenderer.tsx']) {
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const declaration of tree.statements.filter(ts.isImportDeclaration)) {
    const id = declaration.moduleSpecifier.text;
    if (!id.startsWith('@/components/') || id.endsWith('/TaskRendererCore') || id.endsWith('/ChanceTaskRenderer')) continue;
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
mocks['@/components/QuestionReadAloudBoundary'] = { __esModule: true, default: ({ text, children }) => React.createElement('section', { 'data-narration': text }, children) };
mocks['@/components/starpath/StarpathTaskRenderer'] = { renderStarpathTask: () => null };
const h = domHarness(mocks);
try {
  const { ChanceTaskRenderer, renderChanceTask } = h.load('components/chance-hollow/ChanceTaskRenderer.tsx');
  const { TaskRenderer } = h.load('components/TaskRenderer.tsx');
  const { CHANCE_HOLLOW_PROGRAMS } = h.load('data/programs/chanceHollow.ts');
  const { isPracticeTaskSafe } = h.load('lib/task-safety.ts');
  const examples = new Map();
  let lessons = 0, questions = 0;
  const noop = () => {};
  const context = { k: 'question-42', onC: noop, onW: noop, assessmentMode: true, recordAssessmentAnswer: noop };
  for (const level of [3, 4, 5, 6]) {
    const module = h.load(`data/activities/chanceHollow/level${level}.ts`);
    for (const week of CHANCE_HOLLOW_PROGRAMS[level]) for (const lesson of week.lessons) {
      lessons++;
      const set = module[`getChanceHollowLevel${level}TaskSet`](lesson.id);
      assert(set, lesson.id);
      for (const generate of [set.teaching, ...set.activities]) for (let round = 0; round < 3; round++) {
        const task = generate({ secondsLeft: 540 - round * 180, totalSeconds: 540, elapsedSeconds: round * 180, difficulty: ['easy', 'medium', 'hard'][round] });
        questions++;
        assert(isPracticeTaskSafe(task), `${lesson.id}: unsafe ${task.kind}`);
        const result = renderChanceTask({ ...context, task, t: task });
        if (task.kind === 'mcq') { assert.equal(result, null); continue; }
        assert(expected[task.kind], `${lesson.id}: unsupported ${task.kind}`);
        assert.equal(result.type.cardName, expected[task.kind]);
        assert.strictEqual(result.props.task, task);
        examples.set(task.kind, task);
      }
    }
  }
  for (const [kind, name] of Object.entries(expected)) {
    const task = { kind };
    const result = renderChanceTask({ ...context, task, t: task });
    assert.equal(result.type.cardName, name);
    assert.equal(result.key, context.k);
    assert.strictEqual(result.props.task, task);
    assert.strictEqual(result.props.onCorrect, context.onC);
    assert.strictEqual(result.props.onWrong, context.onW);
    if (['chanceSpinTally', 'chanceBuildFair', 'chancePredictCount', 'chanceDiceRace', 'chanceProbabilityForge', 'chanceSimulationLab'].includes(kind)) assert.equal(result.props.assessmentMode, true);
    if (kind === 'chanceDiceRace') assert.strictEqual(result.props.onAssessmentAnswer, context.recordAssessmentAnswer);
  }
  const task = examples.get('chanceSpinTally');
  assert(task, 'need a real generated spinner task');
  for (const Renderer of [TaskRenderer, ChanceTaskRenderer]) {
    const events = [];
    await h.render(Renderer, { task, taskNonce: 42, callbacks: { markCorrect: () => events.push('correct'), markCorrectSoft: noop, markWrong: (...args) => events.push(['wrong', ...args]) } });
    assert.equal(latest.name, 'ChanceSpinTallyCard');
    assert.strictEqual(latest.props.task, task);
    assert.equal(h.document.querySelector('[data-narration]').getAttribute('data-narration'), task.prompt);
    latest.props.onWrong('chosen', 'expected');
    assert.deepEqual(events.pop(), ['wrong', 'chosen', 'expected']);
    await h.act(async () => { latest.props.onCorrect(); await new Promise(resolve => setTimeout(resolve, 5)); });
    assert.equal(events.pop(), 'correct');
    assert.equal(events.length, 0);
  }
  console.log(`PASS Chance renderer: ${lessons} lessons / ${questions} generated tasks, ${examples.size} sampled card kinds, all 14 routes and assessment props pinned; full/focused callbacks and narration preserved.`);
} finally { await h.close(); }

let captured;
const Renderer = () => null;
const wrapper = domHarness({
  '@/components/PracticeRunnerCore': { PracticeRunnerCore: props => { captured = props; return null; } },
  '@/components/chance-hollow/ChanceTaskRenderer': { ChanceTaskRenderer: Renderer },
});
try {
  const props = { getTask() {}, onComplete() {}, minutes: 9, realmId: 'chance', levelNumber: 6 };
  await wrapper.render(wrapper.load('components/chance-hollow/ChancePracticeRunner.tsx').PracticeRunner, props);
  assert.strictEqual(captured.taskRenderer, Renderer);
  for (const [key, value] of Object.entries(props)) assert.strictEqual(captured[key], value);
} finally { await wrapper.close(); }

assertFocusedRendererImports('components/chance-hollow/ChancePracticeRunner.tsx');
