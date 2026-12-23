import assert from "node:assert/strict";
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
  clockHandAngles, clockMinuteStops, clockReading, DIRECTION_ANGLES, hourFromHandAngle, markDial, normalizeAngle, PART_STEP, snapMinute, TURN_QUARTERS, turnEndAngle,
  turnProgress,
} from "@/lib/measurelands-level2-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { addUnitsKind, containerWater, orderEnds } from "@/lib/measurelands-level1-hands-on";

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
  // Level 2 dial: the hand's position is the answer. The asked turn ends on its finish and marks right;
  // the same turn the wrong way, a quarter short or no turn marks wrong. The lesson names it the same way.
  if (level === 2 && task.kind === "fractionTurn" && task.scene === "turn") {
    const clockwise = task.clockwise !== false;
    const sweep = TURN_QUARTERS[task.turnFraction ?? "quarter"] * 90 * (clockwise ? 1 : -1);
    const end = normalizeAngle(DIRECTION_ANGLES[task.startDirection ?? "up"] + sweep);
    assert.equal(end, turnEndAngle(task.startDirection ?? "up", task.turnFraction ?? "quarter", clockwise), `${where}: the turn never reaches its finish.`);
    assert.ok(markDial(task, sweep).correct, `${where}: turning to the finish marks wrong ("${markDial(task, sweep).answer}" vs "${task.correctOption}").`);
    for (const miss of [0, -sweep, sweep - Math.sign(sweep) * 90].filter((value) => value !== sweep)) assert.ok(!markDial(task, miss).correct, `${where}: a turn of ${miss} degrees marks right.`);
    assert.ok(turnProgress(sweep, clockwise, true).endsWith(`a ${task.correctOption}`), `${where}: the dial names the turn differently from "${task.correctOption}".`);
    seeHandsOn("turn");
  }
  // Equal parts: sweeping exactly round the shaded part (from 12) names the right fraction; one part
  // more or less does not.
  if (level === 2 && task.kind === "fractionTurn" && task.scene === "fraction") {
    const part = 360 / (task.parts ?? 4);
    assert.equal(part % PART_STEP, 0, `${where}: a part is not a whole number of eighths, so the hand cannot stop on its edge.`);
    assert.ok(markDial(task, part * (task.shadedParts ?? 1)).correct, `${where}: sweeping the shaded part marks wrong ("${markDial(task, part).answer}" vs "${task.correctOption}").`);
    assert.ok(!markDial(task, part * (task.shadedParts ?? 1) + PART_STEP).correct && !markDial(task, 0).correct, `${where}: a wrong sweep marks right.`);
    seeHandsOn("parts");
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

console.log(`Measurelands weekly quiz audit passed: ${routes}/49 routes build 15 valid questions in a 5-5-5 split. Level 1 and 2 hands-on scenes checked: ${[...handsOnSeen].map(([key, n]) => `${key} ${n}`).join(", ")}.`);
