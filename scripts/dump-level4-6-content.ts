// Seeded dump of every Level 4-6 lesson task and weekly quiz question, in every realm, one line each:
// realm, level, source (lesson or quiz), id, draw number, then the task as JSON. The hands-on upgrades
// only change how a task is worked, never the task, so this dump must stay byte-identical across them.
// Usage: node … scripts/dump-level4-6-content.ts [out-file]   (prints to stdout without a file)
import fs from "node:fs";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { programs } from "@/data/programs";
import { generateQuestion, getLevelForLesson } from "@/data/activities/year2/lessonEngine";
import { buildYear4NumberNexusWeeklyQuiz } from "@/data/quizzes/year4NumberNexus";
import { buildYear5NumberNexusWeeklyQuiz } from "@/data/quizzes/year5NumberNexus";
import { getYear6WeeklyQuiz } from "@/data/quizzes/year6";
import { getY4MeasurelandsLessonQuizContribution, resetY4MeasurelandsLessonSessionState, resolveY4MeasurelandsLessonTask } from "@/data/activities/year4Measurelands/registry";
import { getY5MeasurelandsLessonQuizContribution, resetY5MeasurelandsLessonSessionState, resolveY5MeasurelandsLessonTask } from "@/data/activities/year5Measurelands/registry";
import { getY6MeasurelandsLessonQuizContribution, resetY6MeasurelandsLessonSessionState, resolveY6MeasurelandsLessonTask } from "@/data/activities/year6Measurelands/registry";
import { getStatisticaLevel4TaskSet, STATISTICA_LEVEL4_LESSON_IDS } from "@/data/activities/statistica/level4";
import { getStatisticaLevel5TaskSet, STATISTICA_LEVEL5_LESSON_IDS } from "@/data/activities/statistica/level5";
import { getStatisticaLevel6TaskSet, STATISTICA_LEVEL6_LESSON_IDS } from "@/data/activities/statistica/level6";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_PROGRAMS } from "@/data/programs/patternPeaks";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { getChanceHollowLevel4TaskSet } from "@/data/activities/chanceHollow/level4";
import { getChanceHollowLevel5TaskSet } from "@/data/activities/chanceHollow/level5";
import { getChanceHollowLevel6TaskSet } from "@/data/activities/chanceHollow/level6";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { LEVEL_FOUR_LESSON_CONTENT } from "@/data/activities/starpath/level4";
import { LEVEL_FIVE_LESSON_CONTENT } from "@/data/activities/starpath/level5";
import { LEVEL_SIX_LESSON_CONTENT } from "@/data/activities/starpath/level6";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";

/** Draws per lesson activity: enough to meet every rotation and template many times over. */
const DRAWS = 12;
let seed = 1;
const reseed = (key: string) => { seed = [...key].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 4294967296, 20261228); };
Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

const lines: string[] = [];
const put = (realm: string, level: number, source: "lesson" | "quiz", id: string, index: number | string, value: unknown) => {
  lines.push([realm, level, source, id, index, JSON.stringify(value)].join("\t"));
};

type TaskSet = { teaching: (ctx?: never) => PracticeTask; activities: Array<(ctx?: never) => PracticeTask> };
const dumpSet = (realm: string, level: number, id: string, set: TaskSet | null) => {
  if (!set) return;
  reseed(id);
  put(realm, level, "lesson", id, "teaching", set.teaching({ round: 0 } as never));
  for (let draw = 0; draw < DRAWS; draw++) set.activities.forEach((make, slot) => put(realm, level, "lesson", id, `${slot}.${draw}`, make({ round: draw } as never)));
};

// ── Number Nexus ──
for (const level of [4, 5, 6] as const) {
  for (const week of programs[level]) for (const lesson of week.lessons) {
    reseed(lesson.id);
    for (let draw = 0; draw < DRAWS; draw++) (lesson.activities ?? []).forEach((activity, slot) =>
      put("number", level, "lesson", lesson.id, `${slot}.${draw}`, generateQuestion(getLevelForLesson(lesson as never), lesson as never, activity as never)));
  }
  for (let week = 1; week <= 12; week++) {
    const quiz = level === 4 ? buildYear4NumberNexusWeeklyQuiz(week) : level === 5 ? buildYear5NumberNexusWeeklyQuiz(week) : getYear6WeeklyQuiz(week)?.questions;
    (quiz ?? []).forEach((question, index) => put("number", level, "quiz", `w${week}`, index, question));
  }
}

// ── Measurelands ──
const measure = {
  4: [resolveY4MeasurelandsLessonTask, getY4MeasurelandsLessonQuizContribution, resetY4MeasurelandsLessonSessionState],
  5: [resolveY5MeasurelandsLessonTask, getY5MeasurelandsLessonQuizContribution, resetY5MeasurelandsLessonSessionState],
  6: [resolveY6MeasurelandsLessonTask, getY6MeasurelandsLessonQuizContribution, resetY6MeasurelandsLessonSessionState],
} as const;
for (const level of [4, 5, 6] as const) {
  const [resolve, quiz, reset] = measure[level];
  reset();
  for (let week = 1; week <= 8; week++) for (let lesson = 1; lesson <= 3; lesson++) {
    const id = `y${level}-measurement-w${week}-l${lesson}`;
    reseed(id);
    for (let draw = 0; draw < DRAWS * 2; draw++) put("measurement", level, "lesson", id, draw, resolve(id, "medium"));
    reseed(`${id}-quiz`);
    quiz(id).forEach((task, index) => put("measurement", level, "quiz", id, index, task));
  }
}

// ── Statistica ──
const statSets = { 4: [getStatisticaLevel4TaskSet, STATISTICA_LEVEL4_LESSON_IDS], 5: [getStatisticaLevel5TaskSet, STATISTICA_LEVEL5_LESSON_IDS], 6: [getStatisticaLevel6TaskSet, STATISTICA_LEVEL6_LESSON_IDS] } as const;
for (const level of [4, 5, 6] as const) {
  const [get, ids] = statSets[level];
  for (const id of [...ids].sort()) dumpSet("statistics", level, id, get(id) as TaskSet | null);
  for (let week = 1; week <= 6; week++) (getStatisticaWeeklyQuizTasks(level, week) ?? []).forEach((task, index) => put("statistics", level, "quiz", `w${week}`, index, task));
}

// ── Pattern Peaks ──
for (const level of [4, 5, 6] as const) {
  for (const week of PATTERN_PEAKS_PROGRAMS[`Year ${level}` as keyof typeof PATTERN_PEAKS_PROGRAMS]) for (const lesson of week.lessons) {
    reseed(lesson.id);
    for (let draw = 0; draw < DRAWS; draw++) (lesson.activities ?? []).forEach((activity, slot) =>
      put("pattern", level, "lesson", lesson.id, `${slot}.${draw}`, generatePatternPeaksQuestion(level as never, lesson as never, activity as never)));
  }
  for (let week = 1; week <= 8; week++) (getPatternPeaksWeeklyQuizTasks(level, week) ?? []).forEach((task, index) => put("pattern", level, "quiz", `w${week}`, index, task));
}

// ── Chance Hollow ──
const chanceSets = { 4: getChanceHollowLevel4TaskSet, 5: getChanceHollowLevel5TaskSet, 6: getChanceHollowLevel6TaskSet } as const;
for (const level of [4, 5, 6] as const) {
  for (let week = 1; week <= 8; week++) for (let lesson = 1; lesson <= 3; lesson++) {
    const id = `y${level}-chance-w${week}-l${lesson}`;
    dumpSet("chance", level, id, chanceSets[level](id) as TaskSet | null);
  }
  for (let week = 1; week <= 8; week++) (getChanceHollowWeeklyQuizTasks(level, week) ?? []).forEach((task, index) => put("chance", level, "quiz", `w${week}`, index, task));
}

// ── Starpath ──
const starContent = { 4: LEVEL_FOUR_LESSON_CONTENT, 5: LEVEL_FIVE_LESSON_CONTENT, 6: LEVEL_SIX_LESSON_CONTENT } as const;
for (const level of [4, 5, 6] as const) {
  for (const id of Object.keys(starContent[level]).sort()) {
    const content = starContent[level][id] as unknown as { createTaskSet: () => TaskSet };
    dumpSet("space", level, id, content.createTaskSet());
  }
  for (let week = 1; week <= 8; week++) (getStarpathQuizTasks(`level-${level}`, week) ?? []).forEach((task, index) => put("space", level, "quiz", `w${week}`, index, task));
}

const text = lines.join("\n") + "\n";
const out = process.argv[2];
if (out) { fs.writeFileSync(out, text); console.log(`Wrote ${lines.length} Level 4-6 tasks to ${out}`); }
else process.stdout.write(text);
