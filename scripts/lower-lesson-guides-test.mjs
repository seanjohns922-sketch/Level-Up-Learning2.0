import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guideVisualSpeech } from '../data/lesson-guides/guide-visual.ts';
import { getLowerLessonGuide, isNativeLessonIntro, lessonNumberFromId, LESSON_GUIDES } from '../data/lesson-guides/lower-level.ts';
import { PROGRAMS_BY_YEAR } from '../data/programs/index.ts';
import { PATTERN_PEAKS_PROGRAMS, getPatternPeaksLessonConceptIntro } from '../data/programs/patternPeaks.ts';
import { STATISTICA_PROGRAMS } from '../data/programs/statistica.ts';
import { CHANCE_HOLLOW_PROGRAMS } from '../data/programs/chanceHollow.ts';
const topics = JSON.parse(fs.readFileSync('data/lesson-guides/lower-level-topics.json', 'utf8'));
const assignments = JSON.parse(fs.readFileSync('data/lesson-guides/lower-level-map.json', 'utf8'));
let covered = 0, native = 0, added = 0;
const seen = new Set();
function check(realm, level, week, lesson, hasNative = false) {
  const key = `${realm}:${level}:${week}:${lesson}`;
  assert(!seen.has(key), `Duplicate lesson ${key}`); seen.add(key);
  const guide = getLowerLessonGuide(realm, level, week, lesson);
  assert(hasNative || guide, `Missing introduction: ${key}`);
  covered++; if (hasNative) native++; else added++;
}
for (let level = 1; level <= 6; level++) {
  for (const week of PROGRAMS_BY_YEAR[`Year ${level}`]) for (const lesson of week.lessons) check('number', level, week.week, lesson.lesson);
  const measurement = await import(`../data/activities/year${level}Measurelands/registry.ts`);
  const mp = await import(`../data/programs/year${level}Measurelands.ts`);
  for (const week of mp[`YEAR${level}_MEASURELANDS_PROGRAM`]) for (const lesson of week.lessons) {
    measurement[`resetY${level}MeasurelandsLessonSessionState`]();
    const task = measurement[`resolveY${level}MeasurelandsLessonTask`](lesson.id, 'easy');
    check('measurement', level, week.week, lesson.lesson, isNativeLessonIntro(task));
  }
  const words = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
  const space = await import(`../data/activities/starpath/level${level}/index.ts`);
  for (const [id, content] of Object.entries(space[`LEVEL_${words[level]}_LESSON_CONTENT`])) {
    const week = Number(id.match(/-w(\d+)/)?.[1]);
    check('space', level, week, lessonNumberFromId(id), isNativeLessonIntro(content.createTaskSet().teaching()));
  }
  const stats = await import(`../data/activities/statistica/level${level}.ts`);
  for (const week of STATISTICA_PROGRAMS[level]) for (const lesson of week.lessons) {
    check('statistics', level, week.week, lesson.lesson, isNativeLessonIntro(stats[`getStatisticaLevel${level}TaskSet`](lesson.id).teaching()));
  }
  for (const week of PATTERN_PEAKS_PROGRAMS[`Year ${level}`] ?? []) for (const lesson of week.lessons) {
    check('pattern', level, week.week, lesson.lesson, !!getPatternPeaksLessonConceptIntro(`Year ${level}`, week.week, lesson.lesson));
  }
  // Chance Hollow starts with an ordinary question, not a teaching scene, so every lesson needs a written guide.
  for (const week of CHANCE_HOLLOW_PROGRAMS[level] ?? []) for (const lesson of week.lessons) { check('chance', level, week.week, lesson.lesson); assert(LESSON_GUIDES.chance?.[level]?.[`${week.week}:${lesson.lesson}`], `Chance lesson without a guide: ${level}:${week.week}:${lesson.lesson}`); }
}
assert.equal(covered, 780);
for (const [key, topic] of Object.entries(assignments)) {
  assert(seen.has(key), `Guide mapped to a nonexistent lesson: ${key}`);
  assert(topics[topic], `Unknown topic ${topic}`);
}
for (const [key, guide] of Object.entries(topics)) {
  assert(guide.idea.length > 15 && guide.example.trim().length > 0 && guide.tip.length > 12, `Incomplete ${key}`);
  assert(guide.steps.length >= 2 && guide.steps.length <= 3, `Keep ${key} concise`);
  assert(guide.steps.every(step => step.trim().length > 8));
}
// Lesson-specific guides: every Number lesson in Levels 1–6 has its own, complete, concise guide.
let own = 0, visuals = 0;
for (const [realm, levels] of Object.entries(LESSON_GUIDES)) for (const [level, set] of Object.entries(levels)) for (const [key, guide] of Object.entries(set)) {
  assert(seen.has(`${realm}:${level}:${key}`), `Lesson guide for a nonexistent lesson: ${realm}:${level}:${key}`);
  assert(guide.idea.length > 15 && guide.idea.length <= 140, `Idea length ${realm}:${level}:${key}`);
  assert(guide.example.trim().length > 2 && guide.tip.length > 12, `Incomplete ${realm}:${level}:${key}`);
  assert(guide.steps.length >= 2 && guide.steps.length <= 4 && guide.steps.every(step => step.trim().length > 8 && step.length <= 170), `Steps ${realm}:${level}:${key}`);
  if (guide.visual) {
    assert(['thermometer','clock','ruler','gauge','angle','grid','gridRef','shapes','net','spinner','diceGrid','blocks','areaGrid','perimeter','calendar','numberLine','bars','dots','scene'].includes(guide.visual.kind), `Unknown diagram ${realm}:${level}:${key}`);
    assert(guideVisualSpeech(guide.visual).length > 10, `Diagram needs a spoken description ${realm}:${level}:${key}`);
    if (guide.visual.kind === 'scene') {
      // Every reveal and highlight must point at a step the guide really has, and the last step must show something.
      // A nested diagram's own "step" is its tick spacing, not a guide step, so leave nested diagrams out.
      const rowsWithoutDiagrams = guide.visual.rows.map((row) => row.map((part) => (part.type === 'visual' ? { ...part, visual: undefined } : part)));
      const stepsUsed = JSON.stringify(rowsWithoutDiagrams).match(/"(?:step|crossStep|ringStep|fillStep|answerStep|shadeStep|markStep)":\d+/g) ?? [];
      for (const used of stepsUsed) assert(Number(used.split(':')[1]) <= guide.steps.length, `Picture step beyond the guide's steps ${realm}:${level}:${key}`);
      for (const part of guide.visual.rows.flat()) for (const f of part.focus ?? []) assert(f >= 1 && f <= guide.steps.length, `Picture focus beyond the guide's steps ${realm}:${level}:${key}`);
    }
    visuals++;
  }
  own++;
}
// Prevent an interrupted diagram import from silently leaving early-years guides without visuals.
let earlyVisuals = 0;
for (const realm of ['number', 'measurement', 'space', 'statistics']) for (const level of [1, 2]) {
  for (const [key, guide] of Object.entries(LESSON_GUIDES[realm][level])) {
    assert(guide.visual, `Missing early-years diagram ${realm}:${level}:${key}`);
    earlyVisuals++;
    if (guide.visual.kind !== 'scene') continue;
    for (const part of guide.visual.rows.flat()) {
      if (part.type === 'image') assert(fs.existsSync(`public/images/measurelands/${part.src}`), `Missing guide image ${part.src}`);
      if (part.type === 'money') for (const item of part.items) assert(fs.existsSync(`public/coins/${item}.png`), `Missing money image ${item}`);
      if (part.type === 'barModel') {
        const whole = Number.parseFloat(part.unknown === 'whole' ? part.answer : part.whole);
        const parts = part.parts.map((value, i) => Number.parseFloat(part.unknown === i ? part.answer : value));
        assert.equal(parts.reduce((sum, value) => sum + value, 0), whole, `Incorrect part-whole model ${realm}:${level}:${key}`);
      }
    }
  }
}
assert.equal(earlyVisuals, 204);
// Every Level 1–6 lesson in every realm has its own written guide; intro scenes no longer stand alone.
for (const key of seen) {
  const [realm, level, week, lesson] = key.split(':');
  assert(LESSON_GUIDES[realm]?.[level]?.[`${week}:${lesson}`], `Lesson without its own written guide: ${key}`);
}
for (const level of [0, 7, 8, undefined]) assert.equal(getLowerLessonGuide('number', level, 1, 1), null);
assert.equal(getLowerLessonGuide('number', 1, 99, 1), null);
// Ground runs on levelNumber 1, so both start screens must choose its own guides by year.
const { GROUND_GUIDES, getGroundGuide } = await import('../data/lesson-guides/ground.ts');
assert.equal(Object.keys(GROUND_GUIDES).length, 60);
for (let week = 1; week <= 12; week++) for (let lesson = 1; lesson <= 3; lesson++) assert(getGroundGuide('number', week, lesson)?.say, `Ground Number ${week}:${lesson}`);
for (let week = 1; week <= 8; week++) for (let lesson = 1; lesson <= 3; lesson++) assert(getGroundGuide('measurement', week, lesson)?.say, `Ground Measurement ${week}:${lesson}`);
for (const file of ['components/PracticeRunnerCore.tsx', 'components/lesson/RealmLessonHome.tsx']) assert(fs.readFileSync(file, 'utf8').includes('getGroundGuide('), `${file} must use Ground guides`);
assert.equal(lessonNumberFromId('y6-measurement-w8-l3'), 3);
assert.equal(isNativeLessonIntro({ kind: 'area', scene: 'formulaIntro' }), true);
assert.equal(isNativeLessonIntro({ kind: 'area', scene: 'breakIntro' }), true);
assert.equal(isNativeLessonIntro({ kind: 'protractor', scene: 'learn' }), true);
assert.equal(isNativeLessonIntro({ kind: 'protractor', scene: 'construct' }), false);
assert.equal(isNativeLessonIntro({ kind: 'area', scene: 'splitChoose' }), false);
// Teaching scenes must route to unscored progression; reopening help must pause both engines.
const taskRenderer = fs.readFileSync('components/TaskRendererCore.tsx', 'utf8');
assert.match(taskRenderer, /isNativeLessonIntro\(task\)/);
assert.match(taskRenderer, /if \(isIntroTask && advanceIntro\)\s*\{\s*advanceIntro\(\);\s*return;/);
const runner = fs.readFileSync('components/PracticeRunnerCore.tsx', 'utf8');
assert.match(runner, /helpOpenRef\.current \|\| pauseLessonClockRef\.current \? s : s - 1/);
assert.match(runner, /markCorrect: closeHelp, markCorrectSoft: \(\) => \{\}, markWrong: \(\) => \{\}/);
const engine = fs.readFileSync('components/lesson/LessonEngineCore.tsx', 'utf8');
assert.match(engine, /skillGuideOpenRef\.current \? c : c - 1/);
const guide = fs.readFileSync('components/lesson/LowerLessonGuide.tsx', 'utf8');
for (const part of ['Read whole guide', 'Read example', 'said.steps[i]', 'said.tip', 'Read instructions']) assert(guide.includes(part), `Missing narration: ${part}`);
// The guide's spoken sentences live in one shared module so recorded clips match them.
const guideSpeech = fs.readFileSync('data/lesson-guides/guide-speech.ts', 'utf8');
for (const part of ['Step ${i + 1}', 'Tip. ${guide.tip}', 'Worked example.', 'How to solve it.']) assert(guideSpeech.includes(part), `Missing narration: ${part}`);
console.log(`PASS: ${covered} lesson starts; ${native} existing guides retained; ${added} written guides (${own} lesson-specific, ${visuals} with diagrams). Ground and Levels 7–8 excluded.`);

await import('./ground-answer-test.mjs');
await import('./level1-answer-test.mjs');
