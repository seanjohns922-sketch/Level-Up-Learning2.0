import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as p1 from "@/data/activities/prepMeasurelands/week1Quiz";
import * as p2 from "@/data/activities/prepMeasurelands/week2Quiz";
import * as p3 from "@/data/activities/prepMeasurelands/week3Quiz";
import * as p4 from "@/data/activities/prepMeasurelands/week4Quiz";
import * as p5 from "@/data/activities/prepMeasurelands/week5Quiz";
import * as p6 from "@/data/activities/prepMeasurelands/week6Quiz";
import * as p7 from "@/data/activities/prepMeasurelands/week7Quiz";
import * as y11 from "@/data/activities/year1Measurelands/week1Quiz";
import * as y12 from "@/data/activities/year1Measurelands/week2Quiz";
import * as y13 from "@/data/activities/year1Measurelands/week3Quiz";
import * as y14 from "@/data/activities/year1Measurelands/week4Quiz";
import * as y15 from "@/data/activities/year1Measurelands/week5Quiz";
import * as y16 from "@/data/activities/year1Measurelands/week6Quiz";
import * as y17 from "@/data/activities/year1Measurelands/week7Quiz";
import * as y21 from "@/data/activities/year2Measurelands/week1Quiz";
import * as y22 from "@/data/activities/year2Measurelands/week2Quiz";
import * as y23 from "@/data/activities/year2Measurelands/week3Quiz";
import { buildY2MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson1";
import { buildY2MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson2";
import { buildY2MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson3";
import * as y25 from "@/data/activities/year2Measurelands/week5Quiz";
import * as y26 from "@/data/activities/year2Measurelands/week6Quiz";
import * as y27 from "@/data/activities/year2Measurelands/week7Quiz";
import { getY3MeasurelandsLessonQuizContribution } from "@/data/activities/year3Measurelands/registry";
import { getY4MeasurelandsLessonQuizContribution } from "@/data/activities/year4Measurelands/registry";
import { getY5MeasurelandsLessonQuizContribution } from "@/data/activities/year5Measurelands/registry";
import { getY6MeasurelandsLessonQuizContribution } from "@/data/activities/year6Measurelands/registry";
import { resolveY1MeasurelandsLessonTask } from "@/data/activities/year1Measurelands/registry";
import { resolveY2MeasurelandsLessonTask } from "@/data/activities/year2Measurelands/registry";
import { timeLabel } from "@/data/activities/year2Measurelands/week5ClockCore";
import {
  clockHandAngles, clockMinuteStops, clockReading, DIRECTION_ANGLES, hourFromHandAngle, partsPassedSized, snapMinute, TURN_QUARTERS, turnEndAngle,
  turnProgress, turnReachesFinish,
} from "@/lib/measurelands-level2-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { addUnitsHint, addUnitsKind, containerWater, orderEnds } from "@/lib/measurelands-level1-hands-on";
import { buildY6MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week1Lesson1";
import { buildY6MeasurelandsWeek5Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week5Lesson3";
import { quizQuestionKey } from "@/lib/weekly-quiz-contract";

type QuizModule = Record<string, unknown>;
const y24 = { buildWeek4QuizTasks: () => [
  ...buildY2MeasurelandsWeek4Lesson1QuizTasks(),
  ...buildY2MeasurelandsWeek4Lesson2QuizTasks(),
  ...buildY2MeasurelandsWeek4Lesson3QuizTasks(),
] };
const modules: QuizModule[][] = [
  [p1, p2, p3, p4, p5, p6, p7],
  [y11, y12, y13, y14, y15, y16, y17],
  [y21, y22, y23, y24, y25, y26, y27],
];

function buildFromModule(module: QuizModule): unknown[] {
  const builder = Object.entries(module).find(([name, value]) =>
    name.includes("QuizTasks") && typeof value === "function",
  )?.[1] as (() => unknown[]) | undefined;
  assert.ok(builder, "Weekly quiz module must export a quiz task builder.");
  return builder();
}

let routes = 0;
for (let level = 0; level <= 2; level += 1) {
  for (let week = 1; week <= 7; week += 1) {
    const tasks = buildFromModule(modules[level]![week - 1]!);
    assert.equal(tasks.length, 15, `Level ${level} Week ${week} must build 15 questions.`);
    assert.ok(tasks.every(Boolean), `Level ${level} Week ${week} contains an invalid task.`);
    routes += 1;
  }
}

const registries = [
  getY3MeasurelandsLessonQuizContribution,
  getY4MeasurelandsLessonQuizContribution,
  getY5MeasurelandsLessonQuizContribution,
  getY6MeasurelandsLessonQuizContribution,
];
for (let level = 3; level <= 6; level += 1) {
  for (let week = 1; week <= 7; week += 1) {
    const lessonCounts = [1, 2, 3].map((lesson) =>
      registries[level - 3]!(`y${level}-measurement-w${week}-l${lesson}`).length,
    );
    assert.deepEqual(lessonCounts, [5, 5, 5], `Level ${level} Week ${week} must use a 5-5-5 split.`);
    routes += 1;
  }
}

// ── Level 1 and 2 hands-on: every lesson task and quiz question the hands-on scenes take is one they can show truthfully.
const handsOnSeen = new Map<string, number>();
const LIGHT_FIRST = /^(Lightest|Shortest|Smallest|Least)$/;
function checkHandsOn(task: PracticeTask, where: string, level: 1 | 2) {
  const seeHandsOn = (key: string) => handsOnSeen.set(`L${level} ${key}`, (handsOnSeen.get(`L${level} ${key}`) ?? 0) + 1);
  const units = addUnitsKind(task, level);
  if (units) seeHandsOn(`${where.split(" ")[0]} ${units}`);
  if (units === "cube" && task.kind === "massMeasure") {
    // The scale locks level at the object's cube count, so the right number must be one of the choices.
    assert.ok(task.object!.cubes >= 1 && task.object!.cubes <= 12, `${where}: the cube pan holds 12 cubes, not ${task.object!.cubes}.`);
    assert.equal(task.correctAnswer, task.object!.cubes, `${where}: the level scale shows ${task.object!.cubes} cubes but the answer is ${task.correctAnswer}.`);
    assert.ok(task.options?.includes(task.correctAnswer!), `${where}: the cube count is not a choice.`);
  }
  if (units === "cup" && task.kind === "capacityMeasure") {
    assert.ok(containerWater(task.container!.imageSrc ?? "", 1), `${where}: ${task.container!.label} has no water outline, so it cannot fill.`);
    assert.equal(task.correctAnswer, task.container!.cups, `${where}: the full container shows ${task.container!.cups} cups but the answer is ${task.correctAnswer}.`);
    assert.ok(task.options?.includes(task.correctAnswer!), `${where}: the cup count is not a choice.`);
  }
  if (units === "block" && task.kind === "measurePath") {
    const blocks = task.targetLength ?? task.pathLength!;
    assert.ok(blocks >= 1 && blocks <= 20, `${where}: ${blocks} blocks do not fit along the object.`);
    if (task.scene === "count") {
      assert.equal(task.correctAnswer, blocks, `${where}: the blocks reach the end at ${blocks} but the answer is ${task.correctAnswer}.`);
      assert.ok(task.options?.includes(blocks), `${where}: the block count is not a choice.`);
    }
  }
  if (units === "cup" && task.kind === "capacityMeasure") assert.ok(task.container!.cups <= 40, `${where}: ${task.container!.cups} cups do not fit in four rows of ten.`);
  // Level 2 clock: the hands can be dragged to the time asked for, and the steps name it.
  if (level === 2 && task.kind === "analogClock" && task.scene === "build") {
    assert.ok(clockMinuteStops(task.granularity).includes(task.targetMinute), `${where}: the minute hand cannot stop at ${task.targetMinute}.`);
    assert.equal(clockReading(task.targetHour, task.targetMinute).toLowerCase(), timeLabel(task.targetHour, task.targetMinute).toLowerCase(), `${where}: the clock would read the time differently from the question.`);
    const hands = clockHandAngles(task.targetHour, task.targetMinute);
    assert.equal(hourFromHandAngle(hands.hour, task.targetMinute), task.targetHour, `${where}: the hour hand at the asked time reads as another hour.`);
    assert.equal(snapMinute(hands.minute, task.granularity), task.targetMinute, `${where}: the minute hand at the asked time snaps elsewhere.`);
    seeHandsOn("clock");
  }
  // Level 2 dial: the asked turn ends at its finish, and the lesson names it as the right choice.
  if (level === 2 && task.kind === "fractionTurn" && task.scene === "turn") {
    const start = DIRECTION_ANGLES[task.startDirection ?? "up"];
    const sweep = TURN_QUARTERS[task.turnFraction ?? "quarter"] * 90 * (task.clockwise === false ? -1 : 1);
    assert.ok(turnReachesFinish(start, sweep, turnEndAngle(task.startDirection ?? "up", task.turnFraction ?? "quarter", task.clockwise !== false)), `${where}: the turn never reaches its finish.`);
    assert.ok(turnProgress(sweep, task.clockwise !== false).endsWith(`a ${task.correctOption}`), `${where}: the dial names the turn differently from "${task.correctOption}".`);
    seeHandsOn("turn");
  }
  if (level === 2 && task.kind === "fractionTurn" && task.scene === "fraction") {
    assert.equal(partsPassedSized(360, task.parts ?? 4, task.sizes), task.parts ?? 4, `${where}: one turn does not pass every part.`);
    // An unequal whole is answered "not equal parts", and an equal one never is (L2-ML-01).
    assert.equal(task.correctOption === "not equal parts", Boolean(task.sizes && new Set(task.sizes).size > 1), `${where}: "not equal parts" does not match the picture.`);
    assert.ok(task.options.includes(task.correctOption), `${where}: the answer is not a choice.`);
    seeHandsOn("parts");
  }
  // Shading: the slices to shade are a whole number of the parts, and fewer than all of them.
  if (level === 2 && task.kind === "fractionTurn" && task.scene === "shade") {
    assert.ok(Number.isInteger(task.shadeTarget) && task.shadeTarget! >= 1 && task.shadeTarget! < (task.parts ?? 0), `${where}: cannot shade ${task.shadeTarget} of ${task.parts}.`);
    seeHandsOn("shade");
  }
  // Podium ordering: the steps are named from the question, and the expected order runs that way.
  if (task.kind === "massMeasure" && task.scene === "order") {
    const [first] = orderEnds(task.prompt);
    const cubes = task.orderedIds!.map((id) => task.items!.find((item) => item.id === id)!.cubes);
    assert.equal(cubes[0]! < cubes[cubes.length - 1]!, LIGHT_FIRST.test(first), `${where}: the podium starts "${first}" but the order runs the other way.`);
    seeHandsOn("podium");
  }
  if ((task.kind === "measurePath" || task.kind === "capacityMeasure" || task.kind === "durationUnit") && task.scene === "order") {
    assert.notDeepEqual(orderEnds(task.prompt), ["First", "Last"], `${where}: the podium cannot name its ends from "${task.prompt}".`);
    seeHandsOn("podium");
  }
  // Hoops: every card belongs to one of the hoops on screen.
  if (task.kind === "durationUnit" && task.scene === "sort") assert.ok(task.items!.every((item) => ["hour", "day", "week"].includes(item.unit)), `${where}: an activity has no hoop.`);
  if (task.kind === "timeSequence" && task.scene === "sort") assert.ok(task.buildItems!.every((item) => task.orderedWhen!.includes(item.when)), `${where}: an event has no hoop.`);
  // Days train: every choice the flag can land on is a carriage, and the gap is one carriage.
  if (task.kind === "timeSequence" && (task.scene === "which" || task.scene === "before")) {
    const onTrain = new Set(task.slots!.map((slot) => slot.label));
    assert.ok(task.textOptions!.every((option) => onTrain.has(option)) && onTrain.has(task.correctTextOption!), `${where}: an answer is not on the train.`);
    seeHandsOn("train");
  }
  if (task.kind === "weekCycle" && (task.scene === "next" || task.scene === "missing")) {
    const gaps = task.scene === "next" ? 1 : task.strip!.filter((day) => day === null).length;
    assert.equal(gaps, 1, `${where}: the train must have exactly one empty carriage.`);
    assert.ok(task.choices!.some((choice) => choice.id === task.correctOptionId), `${where}: the answer is not a card by the train.`);
    seeHandsOn("train");
  }
  if (task.kind === "calendarEvent" && task.scene === "place") {
    assert.ok(task.targetDate! >= 1 && task.targetDate! <= task.days, `${where}: the sticker's date is not on the calendar.`);
    seeHandsOn("sticker");
  }
}
for (const [level, resolve] of [[1, resolveY1MeasurelandsLessonTask], [2, resolveY2MeasurelandsLessonTask]] as const) {
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      for (let round = 0; round < 60; round += 1) {
        const task = resolve(`y${level}-measurement-w${week}-l${lesson}`, "medium");
        assert.ok(task, `Level ${level} W${week}L${lesson} built no task.`);
        checkHandsOn(task, `lesson W${week}L${lesson}`, level);
      }
    }
  }
  modules[level]!.forEach((module, index) => {
    (buildFromModule(module) as PracticeTask[]).forEach((task, q) => checkHandsOn(task, `quiz W${index + 1}Q${q + 1}`, level));
  });
}
for (const key of ["L1 lesson cube", "L1 lesson cup", "L1 lesson block", "L1 quiz cube", "L1 quiz cup", "L1 podium", "L1 train", "L1 sticker",
  "L2 lesson cube", "L2 lesson cup", "L2 lesson block", "L2 quiz cube", "L2 quiz cup", "L2 quiz block", "L2 podium", "L2 clock", "L2 turn", "L2 parts"]) {
  assert.ok(handsOnSeen.get(key), `Hands-on: no task reached "${key}", so the scene was never checked.`);
}

// Level 2 Week 4 quiz, Lesson 1: no two questions are the same with only the object renamed (three
// re-measures of one 9-small-block picture, answer 9, were Ribbon, Cord and Rope).
for (let build = 0; build < 2000; build += 1) {
  const tasks = buildY2MeasurelandsWeek4Lesson1QuizTasks() as Extract<PracticeTask, { kind: "measurePath" }>[];
  const unnamed = tasks.map(({ objectLabel, ...shown }) =>
    quizQuestionKey({ ...shown, prompt: shown.prompt.replace(objectLabel!.toLowerCase(), "it") }));
  assert.equal(new Set(unnamed).size, tasks.length, `L2 W4 quiz build ${build}: a question repeats with only the object renamed (${tasks.map((task) => `${task.scene} ${task.pathLength}`).join(", ")}).`);
  assert.equal(new Set(tasks.map((task) => task.objectLabel)).size, tasks.length, `L2 W4 quiz build ${build}: an object is used twice.`);
}

// Quiz dispatch: every Measurelands level, Ground to Level 6, has a branch for the level as a
// whole (no week) before the shared Number Nexus quiz builders, so a week with no Measurelands
// quiz (a typed or stale link) gets no questions, never Number Nexus ones. Level 1 and 2 Week 8
// fell through and served "3 + ? = 19" under the Measurelands banner.
{
  const session = readFileSync("app/session/page.tsx", "utf8");
  const start = session.indexOf("const buildQuizQuestions = useCallback(");
  const numberFallback = session.indexOf("buildStructuredWeeklyQuizQuestions(weekPlan", start);
  assert.ok(start >= 0 && numberFallback > start, "Quiz dispatch: buildQuizQuestions or its Number Nexus fallback was not found.");
  const dispatch = session.slice(start, numberFallback);
  const wholeLevel = [...dispatch.matchAll(/if \((isMeasurementRealm && [^{]*?)\) \{/g)].map((match) => match[1]!).filter((condition) => !/week/i.test(condition));
  for (const year of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"]) {
    assert.ok(wholeLevel.some((condition) => condition.includes(`year === "${year}"`)), `Quiz dispatch: Measurelands ${year} has no whole-level branch, so a week without its own quiz falls through to Number Nexus.`);
  }
}

// Level 2 types its counted cubes and cups, so the scene never says "tap the number" there; Level 1 still taps.
assert.equal(addUnitsHint("cube", 5, 5, "Teddy", true), "Level! Count the cubes, then type how many.");
assert.equal(addUnitsHint("cup", 4, 4, "Kettle", true), "Full! Count the cups, then type how many.");
assert.equal(addUnitsHint("cube", 5, 5, "Teddy"), "Level! Count the cubes, then tap the number.");
assert.match(readFileSync("components/measurelands/MeasurelandsMeasureStage.tsx", "utf8"), /addUnitsHint\(kind, count, target, objectLabel, typedCount\)/, "The Level 2 count scene says to tap a typed count.");

// The Level 2 missing-date calendar keeps the tapped date marked (LATER-064).
assert.match(readFileSync("components/measurelands/MeasurelandsCalendarNavigateCard.tsx", "utf8"), /pickedDate=\{picked \?\? undefined\}\s*onTapDate=\{\(date\) => \{ setPicked\(date\);/, "The missing-date calendar does not mark the tapped date.");
// A locked Ground measuring card does not keep saying "Now tap your answer." (LATER-088).
assert.match(readFileSync("components/measurelands/MeasurelandsMeasureStage.tsx", "utf8"), /const answered = picked !== null && \(quiz \|\| picked\.look === "right"\);\s*const hint = watching \? "Watch…" : answered \? null :/, "The measuring stage keeps its answer hint once the answer is in.");

// Level 6 quiz badges and read-alouds never name the method (LATER-027): not "Rows × Columns" or "Use rows times
// columns" on a count of square units, not "12 → 24 Hour" on a 24-hour conversion. Lessons keep them.
for (const task of [...buildY6MeasurelandsWeek1Lesson1QuizTasks(), ...buildY6MeasurelandsWeek5Lesson3QuizTasks()]) {
  const { badgeLabel = "", speakText = "" } = task as { badgeLabel?: string; speakText?: string };
  assert.ok(!/Rows × Columns|12 → 24/.test(badgeLabel) && !/rows times columns/i.test(speakText), `A Level 6 quiz card names its method: ${badgeLabel} / ${speakText}`);
}

console.log(`Measurelands weekly quiz audit passed: ${routes}/49 routes build 15 valid questions in a 5-5-5 split. Level 1 and 2 hands-on scenes checked: ${[...handsOnSeen].map(([key, n]) => `${key} ${n}`).join(", ")}.`);
