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
  '@/components/lesson/Year2LessonEngine': { Year2LessonEngine: props => {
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
const engineSource = fs.readFileSync('components/lesson/Year2LessonEngine.tsx', 'utf8');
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
  const { pickWeightedIndex } = contract.load('lib/weightedRandom.ts');
  const { isLessonQuestionSafe } = contract.load('lib/task-safety.ts');
  const env = { getLevelForLesson, getLessonQuestionFingerprint, pickWeightedIndex, isLessonQuestionSafe,
    generateQuestion: () => { throw Error('Custom lesson must not use the default Number generator'); } };
  const { initial, next } = new Function(...Object.keys(env), `${compiled}\nreturn { initial: buildInitialTurn, next: chooseNextLessonTurn };`)(...Object.values(env));
  let lessons = 0, generated = 0;
  const generate = (...args) => { generated++; return generatePatternPeaksQuestion(...args); };
  for (const weeks of Object.values(PATTERN_PEAKS_PROGRAMS)) for (const week of weeks) for (const lesson of week.lessons) {
    const level = getLevelForLesson(lesson);
    const pool = buildLessonActivityPool(level, lesson);
    assert.deepEqual(pool.violations, []);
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
