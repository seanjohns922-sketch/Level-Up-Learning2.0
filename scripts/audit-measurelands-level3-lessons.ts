import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getY3MeasurelandsLessonQuizContribution,
  resetY3MeasurelandsLessonSessionState,
  resolveY3MeasurelandsLessonTask,
} from "../data/activities/year3Measurelands/registry";

// Level 3 Measurelands lessons and weekly-quiz contributions, sampled many times:
// every choice reads differently, sentences use "an" before vowels and "1 second"
// (not "1 seconds"), activity names read as sentences, and no lesson's weekly-quiz questions repeat.

type Task = Record<string, unknown> & { kind?: string; scene?: string; prompt?: string };

const DRAWS = 40;
const TASKS_PER_LESSON = 24;
const difficulties = ["easy", "medium", "hard"] as const;

function sentences(task: Task): string[] {
  const feedback = (task.feedback ?? {}) as Record<string, unknown>;
  return [task.prompt, task.speakText, task.statement, feedback.correct, feedback.wrong].filter((text): text is string => typeof text === "string");
}

function optionLabels(task: Task): string[] {
  const options = Array.isArray(task.options) ? task.options : [];
  return options.map((option) => (option && typeof option === "object" ? String((option as { label?: unknown }).label ?? JSON.stringify(option)) : String(option)));
}

function checkTask(where: string, task: Task) {
  const labels = optionLabels(task).map((label) => label.toLowerCase());
  assert.equal(new Set(labels).size, labels.length, `${where} ${task.kind}:${task.scene} shows the same choice twice: ${labels.join(" | ")}`);
  for (const text of [...sentences(task), ...optionLabels(task)]) {
    assert(!/\b[Aa] (?:apple|egg|orange|umbrella|eraser|ice)/.test(text), `${where}: "a" before a vowel sound in "${text}"`);
    assert(!/(?:^|[^\d.])1 (?:seconds|minutes|hours|metres|centimetres|grams|kilograms|litres|millilitres)\b/.test(text), `${where}: plural unit after 1 in "${text}"`);
    assert(!/take to (?:a |the )?(?:flight|school day|car trip|swimming lesson|football game)\b/.test(text), `${where}: activity name does not read as a sentence in "${text}"`);
  }
  // Year 3 compares angles with a right angle; naming them (acute, obtuse, reflex) is Year 4.
  assert(!(task.kind === "angleQuest" && task.scene === "classify"), `${where} asks a Year 4 angle-naming question.`);
}

let checked = 0;
for (let draw = 0; draw < DRAWS; draw += 1) {
  resetY3MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const lessonId = `y3-measurement-w${week}-l${lesson}`;
      for (let index = 0; index < TASKS_PER_LESSON; index += 1) {
        const task = resolveY3MeasurelandsLessonTask(lessonId, difficulties[index % 3]!) as Task | null;
        assert(task, `${lessonId} produced no task.`);
        checkTask(lessonId, task);
        checked += 1;
      }
    }
  }
}

// Week 7 Lesson 1 is Level 4's angle lesson unchanged; Level 4 owns and audits its quiz draws.
const SHARED_WITH_LEVEL_4 = new Set(["w7-l1"]);

let quizQuestions = 0;
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const seen = new Set<string>();
      for (const task of getY3MeasurelandsLessonQuizContribution(`y3-measurement-w${week}-l${lesson}`) as Task[]) {
        checkTask(`Week ${week} Lesson ${lesson} quiz`, task);
        quizQuestions += 1;
        if (SHARED_WITH_LEVEL_4.has(`w${week}-l${lesson}`)) continue;
        const key = JSON.stringify({ ...task, feedback: undefined, speakText: undefined, options: [...optionLabels(task)].sort() });
        assert(!seen.has(key), `Week ${week} Lesson ${lesson} quiz repeats "${task.prompt}".`);
        seen.add(key);
      }
    }
  }
}

const guides = readFileSync(new URL("../data/lesson-guides/measurement/level3.json", import.meta.url), "utf8");
assert(!/\b(?:acute|obtuse|reflex)\b/i.test(guides), "Level 3 Measurelands guides name angle types, which is Year 4 content.");

console.log(`Level 3 Measurelands lessons audit passed: ${checked} lesson tasks and ${quizQuestions} weekly-quiz questions checked.`);
