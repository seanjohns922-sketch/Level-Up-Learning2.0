// Level 8 lessons pick each question with the real lesson engine and never repeat a prompt's wording
// while the lesson still has unused wordings, as the weekly quizzes do. Not in prebuild (loading the
// engine takes ~15 s); qa:level8-lessons checks the Level 8-only fingerprint rule it relies on.
import assert from "node:assert/strict";
import fs from "node:fs";
import { domHarness } from "./test-support/react-dom-harness.mjs";

const mocks = { "@/lib/live-class-client": { trackLiveLearningEvent: () => {}, clearIdleLiveEventTimer: () => {}, scheduleIdleLiveEvent: () => {} } };
const css = { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
const walk = (dir) => {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${f.name}`;
    if (f.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(p)) for (const m of fs.readFileSync(p, "utf8").matchAll(/from ['"]([^'"]+\.css)['"]/g)) mocks[m[1]] = css;
  }
};
walk("components");
walk("lib");
const h = domHarness(mocks);
const { chooseNextLessonTurn } = h.load("components/lesson/Year2LessonEngine.tsx", ["chooseNextLessonTurn"]);
const { getLevelForLesson } = h.load("data/activities/year2/lessonEngine.ts");
const { LEVEL8_PROGRAMS } = h.load("data/activities/level8/program.ts");
const { level8Question } = h.load("data/activities/level8/questions.ts");
const { generateLevel8Question } = h.load("data/activities/level8/practice.ts");

// Seeded Math.random, so every run checks the same lessons.
let state = 20261217;
const realRandom = Math.random;
Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);

const QUESTIONS = 8, RUNS = 3;
let lessons = 0, checked = 0;
const repeats = [];
for (const weeks of Object.values(LEVEL8_PROGRAMS))
  for (const week of weeks)
    for (const lesson of week.lessons) {
      const [realm, w, l] = [lesson.id.split("-")[1], lesson.week, lesson.lesson];
      const wordings = new Set(Array.from({ length: 400 }, (_, seed) => level8Question(realm, w, l, seed * 7919 + 3).prompt)).size;
      // Lessons with only a handful of wordings must reuse one within eight questions; the picker then falls back.
      const expectDistinct = wordings >= 12;
      for (let run = 0; run < RUNS; run++) {
        let bag = [], last = null, history = [];
        const prompts = [];
        for (let order = 0; order < QUESTIONS; order++) {
          const turn = chooseNextLessonTurn(getLevelForLesson(lesson), lesson, lesson.activities, bag, last, history, order, generateLevel8Question);
          assert(turn.question && turn.fingerprint, `${lesson.id}: no question`);
          ({ bag, lastIndex: last } = turn);
          history = [...history, { ...turn.fingerprint, order }];
          prompts.push(turn.question.prompt);
        }
        lessons++;
        if (!expectDistinct) continue;
        checked++;
        if (new Set(prompts).size < prompts.length) repeats.push(lesson.id);
      }
    }
// Long practice (decision L8-SP-01): after eight questions a wording may come back with new numbers, so Starpath
// Week 7 Lesson 3's fixed-wording rotation and box questions keep coming instead of only street-map questions.
{
  const lesson = LEVEL8_PROGRAMS.space[6].lessons[2];
  const form = (prompt) => (/street map/.test(prompt) ? "street" : /box/.test(prompt) ? "box" : "rotate");
  for (let run = 0; run < RUNS; run++) {
    let bag = [], last = null, history = [];
    const late = [];
    for (let order = 0; order < 30; order++) {
      const turn = chooseNextLessonTurn(getLevelForLesson(lesson), lesson, lesson.activities, bag, last, history, order, generateLevel8Question);
      ({ bag, lastIndex: last } = turn);
      history = [...history, { ...turn.fingerprint, order }];
      if (order >= 8) late.push(form(turn.question.prompt));
    }
    const count = (f) => late.filter((x) => x === f).length;
    assert(count("street") <= late.length * 0.6, `${lesson.id}: long practice is mostly street-map questions (${late.join(",")})`);
    assert(count("rotate") >= 4 && count("box") >= 1, `${lesson.id}: rotation and box questions stop after the first eight (${late.join(",")})`);
  }
}
Math.random = realRandom;
assert.deepEqual(repeats, [], "a Level 8 lesson repeated a prompt while unused wordings remained");

await h.close();
console.log(`PASS: ${lessons} simulated Level 8 lessons of ${QUESTIONS} questions; ${checked} with enough wordings never repeat a prompt; long Week 7 Lesson 3 practice keeps its rotation and box questions.`);
process.exit(0);
