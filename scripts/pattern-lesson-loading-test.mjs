import assert from 'node:assert/strict';
import React from 'react';
import fs from 'node:fs';
import ts from 'typescript';
import { domHarness } from './test-support/react-dom-harness.mjs';
let releaseEngine, imports = 0, mounts = 0, engineProps;
const ready = new Promise(resolve => { releaseEngine = resolve; });
const h = domHarness({
  'next/dynamic': { __esModule: true, default: (loader, options) => {
    const Lazy = React.lazy(async () => { imports++; await ready; return { default: await loader() }; });
    return props => React.createElement(React.Suspense, { fallback: React.createElement(options.loading) }, React.createElement(Lazy, props));
  } },
  'next/navigation': { useRouter: () => ({ push() {} }) },
  '@/lib/demo-mode': { useDemoPreviewMode: () => true },
  '@/lib/student-progress-sync': { saveRealmLessonAttempt() { throw Error('No save before completion'); } },
  '@/lib/world3d/return-context': { getWorld3DReturnPathForLesson: () => null, preserveWorld3DReturnContextForLesson() {} },
  '@/components/lesson/NarratedLessonGuide': { __esModule: true, default: ({ children }) => children },
  '@/components/lesson/RealmActiveLessonShell': { RealmActiveLessonShell: ({ children }) => children },
  '@/components/lesson/RealmLessonHome': {
    RealmLessonHome: ({ onStart }) => React.createElement('button', { onClick: onStart }, 'Learn the skill'),
    LessonConceptIntro: () => React.createElement('p', null, 'Concept explanation'),
  },
  '@/data/programs/patternPeaks': { getPatternPeaksLessonConceptIntro: () => ({}) },
  '@/data/activities/patternPeaks/generator': { generatePatternPeaksQuestion: () => 'same-generator', isPatternPeaksQuestion: () => true },
  '@/components/pattern-peaks/PatternLessonEngine': { PatternLessonEngine: props => {
    engineProps = props;
    React.useEffect(() => { mounts++; }, []);
    return React.createElement('div', { 'data-engine': true }, props.lesson.title);
  } },
});
try {
  const Shell = h.load('components/pattern-peaks/PatternPeaksLessonShell.tsx').default;
  const lesson = { id: 'pattern-3-1-1', title: 'Patterns', focus: 'Find the rule', week: 1, lesson: 1 };
  await h.render(Shell, { level: 'Year 3', levelNumber: 3, week: 1, lesson });
  assert.equal(imports, 0, 'Home does not request the engine');
  await h.click([...h.document.querySelectorAll('button')].find(b => b.textContent === 'Learn the skill'));
  assert(h.document.body.textContent.includes('Concept explanation'));
  assert.equal(imports, 0, 'Guide does not request the engine');
  await h.click([...h.document.querySelectorAll('button')].find(b => b.textContent.includes('Start the Challenge')));
  assert.equal(imports, 1, 'Starting the challenge requests the engine once');
  assert(h.document.querySelector('[role="status"]')?.textContent.includes('Preparing your lesson'));
  assert.equal(mounts, 0, 'Engine timers cannot mount while its module is loading');
  await h.act(async () => { releaseEngine(); });
  assert(h.document.querySelector('[data-engine]'));
  assert(!h.document.querySelector('[role="status"]'));
  assert.strictEqual(engineProps.lesson, lesson);
  assert.equal(engineProps.realmId, 'pattern');
  assert.equal(engineProps.levelNumber, 3);
  assert.equal(engineProps.questionGenerator(), 'same-generator');
  assert.equal(engineProps.isQuestionCompatible(), true);
  assert.equal(typeof engineProps.onTimedComplete, 'function');
  assert.strictEqual(engineProps.onTimedComplete, engineProps.onExit);
  console.log('PASS Pattern lesson home/guide defer engine, loading precedes engine mount, and question/completion props are preserved.');
} finally { await h.close(); }

// Before splitting the large Number dependency, pin the real custom-generator
// contract through initial, subsequent and restarted lesson turns.
const engineSource = fs.readFileSync('components/lesson/LessonEngineCore.tsx', 'utf8');
const engineAst = ts.createSourceFile('engine.tsx', engineSource, ts.ScriptTarget.Latest, true);
const names = new Set(['buildInitialTurn', 'chooseNextLessonTurn', 'scoreQuestionCandidate',
  'isOrderedStrategyFluencyLesson', 'isYear6RealWorldModellingLesson']);
const functions = engineAst.statements.filter(node => ts.isFunctionDeclaration(node) && names.has(node.name?.text));
assert.equal(functions.length, names.size);
const constants = engineAst.statements.filter(node => ts.isVariableStatement(node) &&
  node.declarationList.declarations.some(declaration => ['CANDIDATES_PER_ACTIVITY', 'QUESTION_COOLDOWN'].includes(declaration.name.getText(engineAst))));
assert.equal(constants.length, 2);
const compiled = ts.transpileModule([...constants, ...functions].map(node => node.getText(engineAst)).join('\n'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const contract = domHarness();
try {
  const { PATTERN_PEAKS_PROGRAMS } = contract.load('data/programs/patternPeaks.ts');
  const { generatePatternPeaksQuestion, isPatternPeaksQuestion } = contract.load('data/activities/patternPeaks/generator.ts');
  const { buildLessonActivityPool, getLevelForLesson, getLessonQuestionFingerprint } = contract.load('data/activities/year2/lessonEngine.ts');
  const runtime = contract.load('data/activities/year2/lesson-runtime.ts');
  assert.strictEqual(runtime.getLevelForLesson, getLevelForLesson, 'Legacy exports delegate to the shared implementation');
  assert.strictEqual(runtime.getLessonQuestionFingerprint, getLessonQuestionFingerprint);
  for (const [id, expected] of [['y0-test', 2], ['y1-test', 2], ['y2-test', 2], ['y3-test', 3], ['y4-test', 4], ['y5-test', 5], ['y6-test', 5], ['y7-test', 5], ['y8-test', 5], ['unknown', 2]]) {
    assert.equal(runtime.getLevelForLesson({ id }), expected, 'Keep the existing Number level contract');
  }
  const fingerprint = runtime.getLessonQuestionFingerprint({ activityType: 'multiple_choice', config: { mode: 'check' } }, {
    kind: 'multiple_choice', prompt: 'Compare 1,200.5 with -3', options: ['0.25', '1,200.5'],
    visual: { type: 'array', rows: 3, marks: [2, 3] },
  });
  assert.deepEqual(fingerprint, {
    fingerprint: 'multiple_choice::check::multiple_choice::array::compare # with #::-3,0.25,2,3,1200.5',
    templateFingerprint: 'multiple_choice::check::multiple_choice::array::compare # with #',
    numberSetFingerprint: '-3,0.25,2,3,1200.5', mode: 'check', contextType: 'array',
    keyNumbers: ['-3', '0.25', '2', '3', '1200.5'],
  });
  const emptyRotation = runtime.validateLessonRotationStructure({ week: 2, title: 'Fixture', activities: [] });
  assert.deepEqual(emptyRotation, [{ reason: 'alignment', activityType: 'multiple_choice', lessonWeek: 2, lessonTitle: 'Fixture',
    message: 'Every lesson must define exactly 3 rotating activities, but this lesson has 0.' }]);
  const runtimeCode = ts.transpileModule(fs.readFileSync('data/activities/year2/lesson-runtime.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  assert(!ts.createSourceFile('runtime.js', runtimeCode, ts.ScriptTarget.Latest).statements.some(node => ts.isImportDeclaration(node)),
    'Runtime helpers must not pull question generators or other runtime dependencies into the client bundle');
  const { pickWeightedIndex } = contract.load('lib/weightedRandom.ts');
  const { isLessonQuestionSafe } = contract.load('lib/task-safety.ts');
  const env = { getLevelForLesson, getLessonQuestionFingerprint, pickWeightedIndex, isLessonQuestionSafe,
    generateQuestion: () => { throw Error('Custom lesson must not use the default Number generator'); } };
  const { initial, next } = new Function(...Object.keys(env), `${compiled}\nreturn { initial: buildInitialTurn, next: chooseNextLessonTurn };`)(...Object.values(env));
  let lessons = 0, generated = 0;
  const generate = (...args) => { generated++; return generatePatternPeaksQuestion(...args); };
  for (const weeks of Object.values(PATTERN_PEAKS_PROGRAMS)) for (const week of weeks) for (const lesson of week.lessons) {
    const level = getLevelForLesson(lesson);
    const pool = runtime.buildRotatingLessonActivityPool(lesson);
    assert.deepEqual(pool, buildLessonActivityPool(level, lesson), "Custom and legacy Pattern activity pools must match");
    assert.deepEqual(pool.violations, []);
    assert.deepEqual(runtime.validateLessonRotationStructure(lesson), []);
    assert(pool.activities.length > 0);
    const first = initial(lesson, pool.activities, generate);
    assert(isPatternPeaksQuestion(first.question));
    const history = first.fingerprint ? [{ ...first.fingerprint, order: 0 }] : [];
    const second = next(level, lesson, pool.activities, first.bag, first.lastIndex, history, 1, generate);
    assert(isPatternPeaksQuestion(second.question));
    const restarted = initial(lesson, pool.activities, generate);
    assert(isPatternPeaksQuestion(restarted.question));
    lessons++;
  }
  assert(lessons > 0 && generated >= lessons * 3);
  console.log(`PASS ${lessons} Pattern lessons: real activity pools and turn selection use only the custom generator, including restart.`);
} finally { await contract.close(); }

// Public wrappers preserve the shared engine's props and the default Number path.
let delegated;
const numberGenerator = () => ({ marker: 'number-default' });
const customGenerator = () => ({ marker: 'custom' });
const numberPool = () => ({ activities: [], violations: [] });
const coreMock = { LessonEngineCore: props => { delegated = props; return null; } };
const wrappers = domHarness({
  './LessonEngineCore': coreMock,
  '@/components/lesson/LessonEngineCore': coreMock,
  '@/data/activities/year2/lessonEngine': { generateQuestion: numberGenerator, buildLessonActivityPool: numberPool },
});
try {
  const { Year2LessonEngine } = wrappers.load('components/lesson/Year2LessonEngine.tsx');
  const { PatternLessonEngine } = wrappers.load('components/pattern-peaks/PatternLessonEngine.tsx');
  const props = { lesson: { id: 'y3-algebra-w1-l1', week: 1, lesson: 1, title: 'Fixture', activities: [] },
    onTimedComplete() {}, onExit() {}, liveContext: { lessonId: 'fixture' } };
  await wrappers.render(Year2LessonEngine, props);
  assert.strictEqual(delegated.questionGenerator, numberGenerator);
  assert.strictEqual(delegated.buildActivityPool, numberPool);
  await wrappers.render(Year2LessonEngine, { ...props, questionGenerator: customGenerator });
  assert.strictEqual(delegated.questionGenerator, customGenerator, 'Existing custom callers retain their override');
  assert.strictEqual(delegated.buildActivityPool, numberPool, 'Existing entry retains Number policy builder');
  await wrappers.render(PatternLessonEngine, { ...props, questionGenerator: customGenerator });
  assert.strictEqual(delegated.questionGenerator, customGenerator);
  for (const key of ['lesson', 'onTimedComplete', 'onExit', 'liveContext']) assert.strictEqual(delegated[key], props[key]);
  const invalid = delegated.buildActivityPool(3, props.lesson);
  assert.equal(invalid.activities.length, 0);
  assert.equal(invalid.violations.length, 1, 'Custom entry must still reject an invalid rotation');
  for (const file of ['components/lesson/LessonEngineCore.tsx', 'components/pattern-peaks/PatternLessonEngine.tsx', 'components/activities/PlaceValueBuilder.tsx']) {
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    assert(!code.includes('from "@/data/activities/year2/lessonEngine"'), `${file} must not directly import Number generation at runtime`);
  }
} finally { await wrappers.close(); }
console.log('PASS engine wrappers: default Number generator/policies, custom override, Pattern rotation and callback identity.');
