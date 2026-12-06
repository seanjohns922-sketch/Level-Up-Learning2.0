import assert from 'node:assert/strict';
import React from 'react';
import { domHarness } from './test-support/react-dom-harness.mjs';

for (const realm of ['statistics', 'chance']) {
  const levels = realm === 'statistics' ? [1, 2, 3, 4, 5, 6] : [3, 4, 5, 6];
  for (const levelNumber of levels) {
    let releaseEngine, imports = 0, mounts = 0, engineProps;
    const ready = new Promise(resolve => { releaseEngine = resolve; });
    const generator = () => ({ marker: 'unchanged-generator' });
    const taskSets = {};
    for (const level of levels) {
      const name = realm === 'statistics' ? 'Statistica' : 'ChanceHollow';
      const directory = realm === 'statistics' ? 'statistica' : 'chanceHollow';
      taskSets[`@/data/activities/${directory}/level${level}`] = { [`get${name}Level${level}TaskSet`]: () => ({}) };
    }
    const h = domHarness({
      ...taskSets,
      'next/dynamic': { __esModule: true, default: (loader, options) => {
        const Lazy = React.lazy(async () => { imports++; await ready; return { default: await loader() }; });
        return props => React.createElement(React.Suspense, { fallback: React.createElement(options.loading) }, React.createElement(Lazy, props));
      } },
      'next/navigation': { useRouter: () => ({ push() {}, replace() {} }) },
      '@/lib/demo-mode': { useDemoPreviewMode: () => true },
      '@/lib/student-progress-sync': { saveRealmLessonAttempt() { throw Error('Unexpected save while loading'); } },
      '@/lib/world3d/return-context': { getWorld3DReturnPathForLesson: () => null, preserveWorld3DReturnContextForLesson() {} },
      '@/components/lesson/NarratedLessonGuide': { __esModule: true, default: ({ children }) => children },
      '@/components/lesson/RealmActiveLessonShell': { RealmActiveLessonShell: ({ children }) => children },
      '@/components/lesson/RealmLessonHome': {
        RealmLessonHome: ({ onStart, startDisabled }) => React.createElement('button', { onClick: onStart, disabled: startDisabled }, 'Start'),
        LessonConceptIntro: () => React.createElement('p', null, 'Concept explanation'),
      },
      '@/data/activities/realm-lesson-blueprint': { createRandomRealmLessonGenerator: () => generator },
      [realm === 'statistics' ? '@/components/statistica/StatisticaPracticeRunner' : '@/components/chance-hollow/ChancePracticeRunner']: { PracticeRunner: props => {
        engineProps = props;
        React.useEffect(() => { mounts++; }, []);
        return React.createElement('div', { 'data-engine': true }, props.lessonTitle);
      } },
    });
    try {
      const file = realm === 'statistics' ? 'statistica/StatisticaLessonShell' : 'chance-hollow/ChanceHollowLessonShell';
      const Shell = h.load(`components/${file}.tsx`).default;
      const lesson = { id: `${realm}-${levelNumber}-1-1`, title: 'Lesson title', focus: 'Lesson focus', week: 1, lesson: 1 };
      await h.render(Shell, { level: `Year ${levelNumber}`, levelNumber, week: 1, lesson,
        lessonNumber: 1, lessonId: lesson.id, lessonTitle: lesson.title, focus: lesson.focus, successCriteria: ['Check my answer'] });
      assert.equal(imports, 0, 'Home does not load the engine');
      await h.click([...h.document.querySelectorAll('button')].find(button => button.textContent === 'Start'));
      if (realm === 'chance') {
        assert(h.document.body.textContent.includes('Concept explanation'));
        assert.equal(imports, 0, 'Chance teaching guide does not load the engine');
        await h.click([...h.document.querySelectorAll('button')].find(button => button.textContent === 'Start the Trial'));
      }
      assert.equal(imports, 1);
      assert.equal(mounts, 0, 'Engine and timers do not mount before the module is ready');
      assert(h.document.querySelector('[role="status"]'));
      await h.act(async () => releaseEngine());
      assert(h.document.querySelector('[data-engine]'));
      assert(!h.document.querySelector('[role="status"]'));
      assert.strictEqual(engineProps.getTask, generator);
      assert.equal(engineProps.realmId, realm);
      assert.equal(engineProps.levelNumber, levelNumber);
      assert.equal(engineProps.liveContext.lessonId, lesson.id);
      assert.equal(engineProps.minutes, 9);
      assert.equal(engineProps.completionMode, 'time_only');
      assert.equal(engineProps.scoreCap, 10);
      assert.equal(typeof engineProps.onComplete, 'function');
      assert.equal(typeof engineProps.onPerformanceSummary, 'function');
      console.log(`PASS ${realm} Level ${levelNumber}: deferred engine, loading gate, generator and completion props.`);
    } finally { await h.close(); }
  }
}

for (let level = 0; level <= 6; level++) {
  let releaseEngine, imports = 0, mounts = 0, engineProps;
  const ready = new Promise(resolve => { releaseEngine = resolve; });
  const generator = () => ({ marker: 'unchanged-starpath-generator' });
  const lesson = { level: level === 0 ? 'Prep' : `Year ${level}`, levelLabel: `Level ${level}`,
    week: 2, lesson: 1, registryId: `space-${level}-2-1`, title: 'Mission', weekHref: '/starpath/program' };
  const content = { createTaskSet: () => ({}), practisedSkills: ['Position'], nextUpLabel: 'Next mission',
    reflection: { prompt: 'How did you go?', options: ['Ready', 'More practice'] } };
  const h = domHarness({
    'next/dynamic': { __esModule: true, default: (loader, options) => {
      const Lazy = React.lazy(async () => { imports++; await ready; return { default: await loader() }; });
      return props => React.createElement(React.Suspense, { fallback: React.createElement(options.loading) }, React.createElement(Lazy, props));
    } },
    'next/link': { __esModule: true, default: ({ children }) => React.createElement('span', null, children) },
    'next/navigation': { useRouter: () => ({ push() {} }) },
    '@/lib/demo-mode': { isDemoPreviewMode: () => true },
    '@/lib/starpath-demo-state': { writeStarpathDemoJourney() {} },
    '@/lib/studentIdentity': { getActiveStudentIdentity() { throw Error('Unexpected identity read while loading'); } },
    '@/lib/student-progress-sync': { saveRealmLessonAttempt() { throw Error('Unexpected save while loading'); } },
    '@/components/starpath/StarpathMissionHome': { __esModule: true, default: ({ onStart }) => React.createElement('button', { onClick: onStart }, 'Start mission') },
    '@/data/activities/realm-lesson-blueprint': { createRandomRealmLessonGenerator: () => generator },
    '@/components/starpath/StarpathPracticeRunner': { PracticeRunner: props => {
      engineProps = props;
      React.useEffect(() => { mounts++; }, []);
      return React.createElement('div', { 'data-engine': true });
    } },
  });
  try {
    const Shell = h.load('components/starpath/StarpathLessonShell.tsx').default;
    await h.render(Shell, { lesson, content });
    assert.equal(imports, 0, 'Mission home does not request the engine');
    await h.click(h.document.querySelector('button'));
    assert.equal(imports, 1);
    assert.equal(mounts, 0, 'Engine and timer wait for the module');
    assert(h.document.querySelector('[role="status"]'));
    await h.act(async () => releaseEngine());
    assert(h.document.querySelector('[data-engine]'));
    assert(!h.document.querySelector('[role="status"]'));
    assert.strictEqual(engineProps.getTask, generator);
    assert.equal(engineProps.levelNumber, level);
    assert.equal(engineProps.realmId, 'space');
    assert.equal(engineProps.liveContext.lessonId, lesson.registryId);
    assert.equal(engineProps.liveContext.week, lesson.week);
    assert.equal(engineProps.minutes, 9);
    assert.equal(engineProps.scoreCap, 10);
    assert.equal(engineProps.completionMode, 'time_only');
    assert.deepEqual(engineProps.practisedSkills, content.practisedSkills);
    assert.deepEqual(engineProps.experienceCopy.reflectionOptions, content.reflection.options);
    assert.equal(engineProps.showResultsAfterReflection, true);
    assert.equal(engineProps.showCoachReview, true);
    assert.equal(engineProps.showMistakeReview, false);
    assert.equal(typeof engineProps.onComplete, 'function');
    assert.equal(typeof engineProps.onPerformanceSummary, 'function');
    console.log(`PASS Starpath Level ${level}: deferred engine, loading gate and unchanged mission props.`);
  } finally { await h.close(); }
}
