/* Measurelands Level 1 wording audit: every lesson and weekly-quiz task reads as
 * correct Australian English ("about an hour", "biscuit", "colour") and has one
 * right answer that the screen gives the child enough to find. Added after the December 2026 Level 1 audit.
 * Run: node --no-warnings --experimental-strip-types --experimental-loader ./scripts/typescript-alias-loader.mjs scripts/audit-measurelands-level1-wording.ts
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { resolveY1MeasurelandsLessonTask } from "@/data/activities/year1Measurelands/registry";
import { CLEAR_DAYPART_IDS } from "@/data/activities/year1Measurelands/week8Lesson2";
import { DURATION_ACTIVITIES } from "@/data/activities/year1Measurelands/week4Lesson1";
import { dayFrom, dayLine, timeLine, WHEN_WORD } from "@/data/activities/year1Measurelands/week7Days";
import { buildY1MeasurelandsWeek1QuizTasks } from "@/data/activities/year1Measurelands/week1Quiz";
import { buildY1MeasurelandsWeek2QuizTasks } from "@/data/activities/year1Measurelands/week2Quiz";
import { buildY1MeasurelandsWeek3QuizTasks } from "@/data/activities/year1Measurelands/week3Quiz";
import { buildY1MeasurelandsWeek4QuizTasks } from "@/data/activities/year1Measurelands/week4Quiz";
import { buildY1MeasurelandsWeek5QuizTasks } from "@/data/activities/year1Measurelands/week5Quiz";
import { buildY1MeasurelandsWeek6QuizTasks } from "@/data/activities/year1Measurelands/week6Quiz";
import { buildY1MeasurelandsWeek7QuizTasks } from "@/data/activities/year1Measurelands/week7Quiz";

const CHILD_TEXT_KEYS = new Set(["prompt", "speakText", "label", "caption", "correct", "wrong", "badgeLabel", "textOptions", "correctTextOption", "visualLabel", "problemOptions", "story"]);
const PROBLEMS: Array<[RegExp, string]> = [
  [/\ba (hour|[aeiou]\w*)\b/i, "uses \"a\" before a vowel sound"],
  [/\b(color|center|meter|liter|gray|favorite|cookie|candy|math)\b/i, "uses a US spelling or term"],
];

function childText(value: unknown, key = "", out: string[] = []): string[] {
  if (typeof value === "string") {
    if (CHILD_TEXT_KEYS.has(key)) out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => childText(item, key, out));
  } else if (value && typeof value === "object") {
    Object.entries(value).forEach(([childKey, child]) => childText(child, childKey === "feedback" ? key : childKey, out));
  }
  return out;
}

// Parties, lessons, visits and films last hours, not a whole day.
for (const activity of DURATION_ACTIVITIES) {
  if (/party|lesson|training|visit|movie/i.test(activity.label)) assert.equal(activity.unit, "hour", `${activity.label} is filed under "${activity.unit}"; it lasts a few hours.`);
}

let checked = 0;
function audit(where: string, task: PracticeTask | null) {
  assert(task, `${where} produced no task.`);
  // "When does School happen?" has no single right answer, so only events every
  // child does at the same time of day are classified.
  if (task.kind === "routineSequence" && task.scene === "partOfDay") {
    for (const item of task.items ?? []) assert(CLEAR_DAYPART_IDS.has(item.id), `${where} asks when "${item.label}" happens, which differs between children.`);
  }
  // Week 7 (L1-7, approved 30 Dec): every question names a day, the train shows day names, and no
  // line names the answer. Random events carry no time of their own, so the story says each one's day.
  if (task.kind === "timeSequence" && task.scene !== "intro" && task.scene !== "meaning") {
    const today = task.today;
    // Every question names a day: today, or (when the answer is today) yesterday or tomorrow.
    const named = today && [`Today is ${today}.`, `Yesterday was ${dayFrom(today, -1)}.`, `Tomorrow is ${dayFrom(today, 1)}.`].some((clue) => task.prompt.startsWith(clue));
    if (task.badgeLabel !== "Which Day Is Today?") assert(named, `${where} does not name a day: "${task.prompt}".`);
    for (const slot of task.slots ?? []) assert.equal(slot.day, dayFrom(today!, slot.offset), `${where} puts the wrong day on a carriage.`);
    if (task.scene === "which") {
      const answer = task.slots!.find((slot) => slot.label === task.correctTextOption)!;
      assert.equal(answer.offset, { yesterday: -1, today: 0, tomorrow: 1 }[task.askWhen!], `${where} marks the wrong carriage.`);
      assert(task.slots!.length === 4 && new Set(task.slots!.map((slot) => slot.offset)).size === 4, `${where} needs four different days on the train.`);
      assert(!task.prompt.includes(answer.day), `${where} names the answer's day: "${task.prompt}".`);
    }
    if (task.scene === "build") {
      assert.equal(task.buildItems!.length, 3, `${where} needs one event for each day.`);
      for (const item of task.buildItems!) {
        assert(task.story!.includes(timeLine(item.when, item.label)), `${where} never says when "${item.label}" happens.`);
        assert.equal(item.day, dayFrom(today!, { yesterday: -1, today: 0, tomorrow: 1 }[item.when]), `${where} puts "${item.label}" on the wrong day.`);
      }
    }
    if (task.scene === "sort") {
      // The hoops are the time words, so the story gives days, never "Yesterday was ...".
      for (const item of task.buildItems!) assert(task.story!.includes(dayLine(item.label, { yesterday: -1, today: 0, tomorrow: 1 }[item.when], today!)), `${where} never says which day "${item.label}" is on.`);
      assert(!task.story!.some((line) => /^(Yesterday|Today|Tomorrow)\b/.test(line)), `${where} names a hoop in its story.`);
    }
    if (task.scene === "next") {
      const tomorrow = dayFrom(today!, 1);
      assert(task.story!.includes(dayLine(task.correctTextOption!, 1, today!)), `${where} marks an event that is not tomorrow's as right.`);
      assert(!task.story!.some((line) => /tomorrow/i.test(line)) && !task.prompt.includes(tomorrow), `${where} names tomorrow's day for the child.`);
      assert(task.textOptions!.length === 3 && task.textOptions!.every((option) => task.story!.some((line) => line.toLowerCase().includes(option.toLowerCase()))), `${where} has a choice the story says nothing about.`);
    }
    if (task.scene === "when" && task.today) assert(Object.values(WHEN_WORD).includes(task.correctTextOption as never), `${where} answer is not a time word.`);
  }
  // LATER-107: only a gap between two months is "missing"; a gap at either end asks what comes next or before.
  if (task.kind === "weekCycle" && task.scene === "missing" && task.strip) {
    const gap = task.strip.findIndex((card) => card === null);
    // A whole week (Monday to Sunday) with a day gone is missing that day wherever it sits; a piece of the year trail is not.
    if (/missing month/i.test(task.prompt)) assert(gap > 0 && gap < task.strip.length - 1, `${where} calls a gap at the end of the trail "missing".`);
  }
  // LATER-108: the month rows are named by the dates the card shows; no "Week 1" label is on screen.
  if (task.kind === "weekCycle" && task.scene === "buildMonth") assert(!(task.monthWeeks ?? []).some((week) => /^Week \d/.test(week.label)), `${where} names a month row "Week n" the card never shows.`);
  // LATER-106: a coin is never heavier than a ball.
  const masses = [...(task.kind === "massMeasure" || task.kind === "massCompare" ? ((task as { items?: { label?: string; cubes?: number }[] }).items ?? []) : [])];
  const coin = masses.find((m) => m.label === "Coin"), ball = masses.find((m) => /ball/i.test(m.label ?? ""));
  if (coin && ball) assert((coin.cubes ?? 0) < (ball.cubes ?? 0), `${where} has a coin heavier than a ${ball.label}.`);
  for (const text of childText(task)) {
    for (const [pattern, problem] of PROBLEMS) {
      assert(!pattern.test(text), `${where} ${problem}: "${text}"`);
    }
  }
  checked += 1;
}

for (let week = 1; week <= 8; week += 1) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const lessonId = `y1-measurement-w${week}-l${lesson}`;
    for (let sample = 0; sample < 120; sample += 1) {
      audit(lessonId, resolveY1MeasurelandsLessonTask(lessonId, (["easy", "medium", "hard"] as const)[sample % 3]));
    }
  }
}

const quizzes = [
  buildY1MeasurelandsWeek1QuizTasks, buildY1MeasurelandsWeek2QuizTasks, buildY1MeasurelandsWeek3QuizTasks,
  buildY1MeasurelandsWeek4QuizTasks, buildY1MeasurelandsWeek5QuizTasks, buildY1MeasurelandsWeek6QuizTasks,
  buildY1MeasurelandsWeek7QuizTasks,
];
quizzes.forEach((build, index) => {
  for (let sample = 0; sample < 20; sample += 1) build().forEach((task, question) => audit(`Week ${index + 1} quiz Q${question + 1}`, task));
});

// Each intro's badge (and so its header) names the character its speech names,
// never "Meazurex Mission" over "Professor Gauge has reached...".
let intros = 0;
for (const file of readdirSync("data/activities/year1Measurelands").filter((name) => /^week\d+Lesson\d+\.ts$/.test(name))) {
  const source = readFileSync(`data/activities/year1Measurelands/${file}`, "utf8");
  for (const [, block] of source.matchAll(/scene: "intro",([\s\S]*?badgeLabel: "[^"]*")/g)) {
    const named = /\b(Professor Gauge|Meazurex)\b/.exec(block.slice(0, block.lastIndexOf("badgeLabel")))?.[1];
    const badge = /badgeLabel: "([^"]*)"/.exec(block)?.[1];
    if (named) assert.equal(introSpeaker(badge), named, `${file}: ${named} speaks the intro but its badge says "${badge}".`);
    intros += 1;
  }
}
assert(intros >= 24, `Only ${intros} Level 1 intros were checked.`);

console.log(`Measurelands Level 1 wording audit passed: ${checked} lesson and quiz tasks, ${intros} intros.`);
