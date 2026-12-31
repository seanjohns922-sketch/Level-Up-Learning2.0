// Level 3 Measurelands, Starpath, Chance Hollow, Pattern Peaks and Statistica hands-on guard: every
// lesson task and weekly quiz question that should get a hands-on scene gets one, and each scene's
// rules lead to the lesson's own answer. The rules only read the questions; nothing here changes them.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getY3MeasurelandsLessonQuizContribution, resolveY3MeasurelandsLessonTask } from "@/data/activities/year3Measurelands/registry";
import { LEVEL_THREE_LESSON_CONTENT } from "@/data/activities/starpath/level3";
import { getStatisticaLevel3TaskSet, STATISTICA_LEVEL3_LESSON_IDS } from "@/data/activities/statistica/level3";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowLevel3TaskSet } from "@/data/activities/chanceHollow/level3";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_PROGRAMS } from "@/data/programs/patternPeaks";
import { estimateLineUpTask, rightAngleSide, rulerLineUpHint, rulerLineUpTask, rulerStartOffset, RULER_SNAP_CM, settleRuler } from "@/lib/measurelands-level3-hands-on";
import { clockHandAngles, grabbedHand, hourFromHandAngle, snapMinute } from "@/lib/measurelands-level2-hands-on";
import { MEASURELANDS_OBJECT_ART, MEASURELANDS_OBJECT_ART_FOLDERS } from "@/lib/measurelands-object-art";
import { CHANCE_LINE_STOPS, cannotHappenAnswer, chanceLinePlan } from "@/lib/chance-level3-hands-on";
import { BALANCE_MAX_TILES, BALANCE_TILES, balanceTilt, patternLevel3HandsOn } from "@/lib/pattern-level3-hands-on";
import { benchResult, rampTestTask } from "@/lib/starpath-level3-hands-on";
import { dragBarsTask, snapBar } from "@/lib/statistica-level3-hands-on";

const ROUNDS = 40;
const counts: Record<string, number> = {};
const count = (key: string) => { counts[key] = (counts[key] ?? 0) + 1; };

// ── Measurelands ──
const measureTasks: Array<[string, PracticeTask]> = [];
for (let w = 1; w <= 8; w++) for (let l = 1; l <= 3; l++) {
  const id = `y3-measurement-w${w}-l${l}`;
  for (const d of ["easy", "medium", "hard"] as const) for (let i = 0; i < ROUNDS; i++) measureTasks.push([id, resolveY3MeasurelandsLessonTask(id, d)!]);
  for (const task of getY3MeasurelandsLessonQuizContribution(id)) measureTasks.push([`${id}-quiz`, task]);
}
for (const [id, task] of measureTasks) {
  const week = Number(/-w(\d)/.exec(id)![1]);
  if (task.kind === "rulerMeasure" && task.scene === "measure" && task.options?.length && !task.detectiveOptions?.length && task.displayedMeasurement === undefined) {
    assert(rulerLineUpTask(task), `${id}: a whole-cm reading must get the line-up ruler`);
    const start = rulerStartOffset(task.object!.lengthCm);
    assert(Math.abs(start) > RULER_SNAP_CM, `${id}: the ruler must start off zero`);
    assert.notEqual(rulerLineUpHint(start, task.object!.label), rulerLineUpHint(0, task.object!.label));
    assert(task.options.includes(task.correctAnswer!), `${id}: the answer is one of the choices`);
    count("ruler line-up");
  }
  if (task.kind === "estimateMeasure" && task.scene !== "intro" && (task.unit ?? "cm") === "cm") {
    assert(estimateLineUpTask(task), `${id}: a cm estimate reveal must line the ruler up`);
    count("estimate line-up");
  }
  if (task.kind === "angleQuest" && task.scene === "compareRight") {
    const side = rightAngleSide(task.angle!.turn);
    const expected = { inside: "smaller", "on the edge of": "equal", outside: "larger" }[side];
    assert.equal(expected, task.correctCompare, `${id}: the paper corner must agree with the answer (turn ${task.angle!.turn})`);
    count("right-angle tester");
  }
  if (task.kind === "clockMinute" && task.scene === "build") {
    const granularity = (task.minuteStep ?? 5) === 1 ? "minutes" : "fiveMinutes";
    const hands = clockHandAngles(task.targetHour, task.targetMinute);
    assert.equal(snapMinute(hands.minute, granularity), task.targetMinute, `${id}: the minute hand must be able to stop on ${task.targetMinute}`);
    assert.equal(hourFromHandAngle(hands.hour, task.targetMinute), ((task.targetHour - 1) % 12) + 1, `${id}: the hour hand must read ${task.targetHour}`);
    if (Math.abs(hands.minute - hands.hour) > 20) assert.equal(grabbedHand(hands.minute, 0.8, hands), "minute");
    // Week 8 Lesson 2 reviews Week 6 Lesson 3, so it builds the time too.
    count(week === 6 || id.startsWith("y3-measurement-w8-l2") ? "clock hands" : "clock hands (other week)");
  }
  if ((task.kind === "unitChoice" || task.kind === "massUnit" || task.kind === "capacity" || task.kind === "duration") && task.scene === "sort") {
    const labels = (task.items ?? []).map((item) => item.label);
    assert.equal(new Set(labels).size, labels.length, `${id}: sort cards are keyed by label, so labels must differ`);
    count("unit sort hoops");
  }
}
assert.equal(settleRuler(0.2, 2.5), 0);
assert.equal(settleRuler(9, 2.5), 2.5);

// Object pictures: the map matches the files, folder order kept.
const expectedArt: Record<string, string> = {};
for (const [folder, prefix] of MEASURELANDS_OBJECT_ART_FOLDERS) {
  const dir = path.join(process.cwd(), "public", folder);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith(".png") || !file.startsWith(prefix)) continue;
    const key = file.slice(prefix.length, -4);
    expectedArt[key] ??= `${folder}/${file}`;
  }
}
assert.deepEqual(MEASURELANDS_OBJECT_ART, expectedArt, "lib/measurelands-object-art.ts is out of date with public/: regenerate it");

// ── Chance Hollow ──
for (let w = 1; w <= 3; w++) for (let l = 1; l <= 3; l++) {
  const lessonId = `y3-chance-w${w}-l${l}`;
  const set = getChanceHollowLevel3TaskSet(lessonId)!;
  for (let i = 0; i < ROUNDS; i++) for (const make of [set.teaching, ...set.activities]) {
    const task = make() as Extract<PracticeTask, { kind: "mcq" }>;
    const plan = chanceLinePlan(lessonId, task);
    if (w <= 2) {
      assert(plan, `${lessonId}: "${task.prompt}" must go on the chance line`);
      assert(plan.cards.every((card) => card.label.trim().length > 2), `${lessonId}: every card needs words`);
      if (plan.mode === "pile") {
        assert(plan.cards.some((card) => card.label === task.answer), `${lessonId}: the right card must be on the board`);
        assert(CHANCE_LINE_STOPS.some((stop) => stop.key === plan.pile));
      }
      count(`chance line ${plan.mode}`);
    } else if (/NOT possible\?$/.test(task.prompt)) {
      assert(plan?.mode === "possible", `${lessonId}: "${task.prompt}" must sort into Can and Cannot happen`);
      const placement = Object.fromEntries(plan.cards.map((card) => [card.id, card.label === task.answer ? "cannot" : "can"]));
      assert.equal(cannotHappenAnswer(plan, placement), task.answer);
      count("chance can/cannot");
    } else {
      assert.equal(plan, null, `${lessonId}: "${task.prompt}" keeps its card`);
    }
  }
}
assert.equal(chanceLinePlan("y3-chance-w4-l1", { kind: "mcq", prompt: "Which event is MOST likely to happen?", options: ["a"] }), null);
assert.equal(chanceLinePlan("y4-chance-w1-l1", { kind: "mcq", prompt: "A cat will read a newspaper aloud. Certain or impossible?", options: ["a"] }), null);

// ── Pattern Peaks ──
const greedyTiles = (value: number) => BALANCE_TILES.reduce((acc, tile) => ({ left: acc.left % tile, tiles: acc.tiles + Math.floor(acc.left / tile) }), { left: value, tiles: 0 }).tiles;
for (const week of PATTERN_PEAKS_PROGRAMS["Year 3"]) for (const lesson of week.lessons) for (const activity of lesson.activities ?? []) {
  for (let i = 0; i < ROUNDS; i++) {
    const question = generatePatternPeaksQuestion(3 as never, lesson as never, activity as never);
    const plan = patternLevel3HandsOn(lesson.id, question);
    const equivalent = /^Complete the equivalent sentence:/.test(question.prompt);
    const inverse = /^Use the inverse:/.test(question.prompt);
    if (equivalent && (week.week === 5 || (week.week === 8 && lesson.id.endsWith("-l3")))) {
      assert.equal(plan?.kind, "balance", `${lesson.id}: "${question.prompt}" must go on the balance`);
      if (plan?.kind !== "balance") continue;
      assert.equal(String(plan.answer), (question as { answer: string }).answer);
      assert(greedyTiles(plan.answer) <= BALANCE_MAX_TILES, `${lesson.id}: ${plan.answer} needs too many tiles`);
      assert.equal(balanceTilt(plan.left[0] + plan.left[1], plan.known + plan.answer), 0);
      assert(balanceTilt(plan.left[0] + plan.left[1], plan.known) > 0, "the empty right pan starts high");
      count("balance");
    } else if (inverse && week.week === 4) {
      assert.equal(plan?.kind, "bar", `${lesson.id}: "${question.prompt}" must fill the bar model`);
      count("inverse bar");
    } else {
      assert.equal(plan, null, `${lesson.id}: "${question.prompt}" keeps its card`);
    }
  }
}

// ── Starpath ──
const starpathTasks: PracticeTask[] = [];
for (const content of Object.values(LEVEL_THREE_LESSON_CONTENT)) {
  const set = (content as unknown as { createTaskSet: () => { teaching: () => PracticeTask; activities: Array<() => PracticeTask> } }).createTaskSet();
  starpathTasks.push(set.teaching());
  for (let i = 0; i < 30; i++) for (const make of set.activities) starpathTasks.push(make());
}
for (let w = 1; w <= 7; w++) {
  const mod = await import(`@/data/activities/starpath/level3/week${w}Quiz`) as Record<string, () => PracticeTask[]>;
  starpathTasks.push(...mod[`buildLevelThreeWeek${w}VoyageQuiz`]!());
}
for (const task of starpathTasks) {
  if (task.kind !== "starpathObject" || task.mode !== "find" || !rampTestTask(task)) continue;
  const needsRoll = /\brolls?\b|\broll into\b/i.test(task.prompt) && !/without rolling|stay still/i.test(task.prompt);
  const needsStack = /\bstack|stay still|platform/i.test(task.prompt);
  if (needsRoll) assert(benchResult(task.correctObjectId, "roll"), `"${task.prompt}": the best object must roll on the ramp`);
  if (needsStack) assert(benchResult(task.correctObjectId, "stack"), `"${task.prompt}": the best object must stack on the pad`);
  if (/without rolling|stay still/i.test(task.prompt)) assert(!benchResult(task.correctObjectId, "roll"), `"${task.prompt}": the best object must not roll`);
  count("ramp test");
}

// ── Statistica ──
const buildTasks: PracticeTask[] = [];
for (const id of STATISTICA_LEVEL3_LESSON_IDS) {
  const set = getStatisticaLevel3TaskSet(id)!;
  for (let i = 0; i < 30; i++) for (const make of set.activities) buildTasks.push(make({ round: i } as never));
}
for (let w = 1; w <= 5; w++) buildTasks.push(...(getStatisticaWeeklyQuizTasks(3, w) ?? []));
for (const task of buildTasks) {
  if (task.kind !== "statisticaGraph" || task.mode !== "build") continue;
  assert(dragBarsTask(task) === (task.display === "columns"), "every Level 3 column build gets the drag bars");
  if (!dragBarsTask(task)) continue;
  const max = Math.max(...task.categories.map((cat) => cat.count));
  for (const cat of task.categories) assert.equal(snapBar(cat.count, task.buildStep ?? 1, max), cat.count, "every frequency is a bar height the drag can reach");
  count("drag bars");
}

for (const key of ["ruler line-up", "estimate line-up", "right-angle tester", "clock hands", "unit sort hoops", "chance line place", "chance line pile", "chance can/cannot", "balance", "inverse bar", "ramp test", "drag bars"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}
assert.equal(counts["clock hands (other week)"] ?? 0, 0, "only Week 6 builds the time");
console.log("Level 3 realms hands-on integrity passed:", JSON.stringify(counts));
