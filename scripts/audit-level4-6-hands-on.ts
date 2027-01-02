// Levels 4-6 hands-on guard. Three things:
// 1. Switches: each upgrade is on at the levels approved and nowhere else.
// 2. Rules: every lesson task and weekly quiz question that should get a hands-on scene (or a typed box)
//    gets one, and the scene's rules lead to the task's own answer; every wrong choice stays wrong typed.
// 3. Content: the seeded dump of every Level 4-6 lesson task and quiz question is unchanged, so the
//    upgrades changed how tasks are worked, never the tasks. After a deliberate content change, refresh
//    the fingerprint with: npm run qa:level4-6-hands-on -- --update
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { rightAngleSide } from "@/lib/measurelands-level3-hands-on";
import {
  areaTypedTask, clockElapsedTask, conversionTypedTask, dragRectangleTask, journeyTypedTask, knownSweep, mixedReadingTypedTask, perimeterTypedTask, protractorTypedTask,
  temperatureTypedTask, turnRayTask, ELAPSED_MAX_MIN, MEASURELANDS_L4_HANDS_ON_LEVEL, metricTypedTask, pourTypedTask, readingOf,
  RIGHT_ANGLE_TESTER_LEVELS, rulerTypedTask, settleElapsed, time24TypedTask, TYPED_24_HOUR_LEVELS, TYPED_METRIC_LEVEL, weighTypedTask,
} from "@/lib/measurelands-level4-6-hands-on";
import { dragBarsAt, DRAG_BAR_LEVELS, snapBar } from "@/lib/statistica-level3-hands-on";
import {
  buildAxisStep, dotPlotDisplay, dotPlotModeTask, dragPictographTask, optionForPercent, plotLineTask, plotStep, rangeBracketTask, shareGridTask, optionForTyped, pictographRowLimit, placementFromOrder, podiumOrderTask, slimHoopSortTask,
  STATISTICA_L4_HANDS_ON_LEVEL, STATISTICA_SLIM_SORT_LEVELS, typedGraphRead,
} from "@/lib/statistica-level4-6-hands-on";
import { chartNumber, chartRow, conversionTypedMatches, numberLevel46HandsOn, parsePoint, numberPlanPrompt, planeResponse, sameFraction, shiftedValue, tensAndOnes, typedNumberMatches, type NumberHandsOn } from "@/lib/number-level4-6-hands-on";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { fewestTiles, LEVEL4_BALANCE_MAX_TILES, patternLevel4HandsOn } from "@/lib/pattern-level4-hands-on";
import { balanceTilt } from "@/lib/pattern-level3-hands-on";
import { moveRoverTask, optionForTyped as starpathOptionForTyped, typedPointTask, typedReferenceTask } from "@/lib/starpath-level4-6-hands-on";
import { bracketed, bracketValue, patternLevel46HandsOn, stageGrowth } from "@/lib/pattern-level4-6-hands-on";
import { diceCount, diceTapPlan } from "@/lib/chance-level5-hands-on";
import { SPINNER_RED, chanceLineCompareTask, chanceTypedKind, chanceTypedResponse, lineOrderRight, optionAtShare, probabilityPlaceTask, redShare, settleOnLine } from "@/lib/chance-level4-6-hands-on";
import { copyIsRight, flipCopy, markIndex, moveCopyTask, onGrid, patchTask, slideCopy, turnCopy } from "@/lib/starpath-level5-6-hands-on";
import { parseTypedClockTime, quantityParts, typed24HourMatches, typedPartsMatch, typedQuantityMatches } from "@/lib/typed-answers";

/** "10:25 am": how the card writes a time. */
const fmtTime = (min: number) => `${(Math.floor(min / 60) % 12) || 12}:${String(min % 60).padStart(2, "0")} ${min % 1440 < 720 ? "am" : "pm"}`;

const counts: Record<string, number> = {};
const count = (key: string) => { counts[key] = (counts[key] ?? 0) + 1; };

// ── The dump: every Level 4-6 lesson task and quiz question, seeded ──
const DUMP_SCRIPT = path.join(process.cwd(), "scripts/dump-level4-6-content.ts");
const FINGERPRINT = path.join(process.cwd(), "scripts/fixtures/level4-6-content.sha256");
const run = spawnSync(process.execPath, ["--no-warnings", "--experimental-strip-types", "--experimental-loader", "./scripts/typescript-alias-loader.mjs", DUMP_SCRIPT], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
assert.equal(run.status, 0, `the Level 4-6 dump failed: ${run.stderr}`);
const dumpText = run.stdout;
const fingerprint = createHash("sha256").update(dumpText).digest("hex");
if (process.argv.includes("--update")) {
  fs.mkdirSync(path.dirname(FINGERPRINT), { recursive: true });
  fs.writeFileSync(FINGERPRINT, `${fingerprint}\n`);
  console.log(`Level 4-6 content fingerprint refreshed: ${fingerprint}`);
}
assert.equal(fingerprint, fs.readFileSync(FINGERPRINT, "utf8").trim(),
  "Level 4-6 lesson or quiz content changed. The hands-on upgrades must not change any task. If the change is a deliberate content fix, refresh with -- --update and list it in the commit.");

type Row = { realm: string; level: number; source: string; id: string; task: PracticeTask };
const rows: Row[] = dumpText.trim().split("\n").map((line) => {
  const [realm, level, source, id, , json] = line.split("\t");
  return { realm: realm!, level: Number(level), source: source!, id: id!, task: JSON.parse(json!) as PracticeTask };
});
const realmRows = (realm: string) => rows.filter((row) => row.realm === realm);

// LATER-119: place-value heads read as written at every level (t, h, th), so tenths never show as "T" for tens.
{
  const card = fs.readFileSync(path.join(process.cwd(), "components/number/NumberLevel46Task.tsx"), "utf8");
  const headLine = card.split("\n").find((line) => line.includes("title={PLACE_NAMES[power]}")) ?? "";
  assert(headLine && !/uppercase/.test(headLine), "The slide chart's place heads must not be set in capitals (t, h, th would read as T, H, TH).");
}

// X-ALL-J01 (LATER-125): a right answer is never the only decimal among whole-number choices.
for (const { id, task } of rows) {
  const q = task as unknown as { options?: unknown[]; answer?: unknown };
  const options = (q.options ?? []).map(String);
  if (options.length < 3 || !options.every((option) => /^\$?-?\d+(?:\.\d+)?$/.test(option))) continue;
  const decimals = options.filter((option) => option.includes("."));
  assert(!(decimals.length === 1 && decimals[0] === String(q.answer)), `${id}: the answer ${q.answer} is the only decimal among ${options.join(", ")}`);
}

// LATER-057-059: these wrong sheets show the working with the task's own numbers, never the helper again.
for (const { id, task } of realmRows("number")) {
  const q = task as unknown as { kind?: string; mode?: string; helper?: string; explanation?: string };
  const worked =
    (id === "y4-w12-l2" && q.kind === "mixed_word_problem") ||
    (id === "y4-w10-l3" && q.kind === "number_line_place" && q.mode !== "order_fractions") ||
    (id === "y5-w6-l2") ||
    ((id === "y5-w4-l3" || id === "y5-w10-l3") && q.kind === "typed_response" && /multiple|pattern|term|percentage|parts|slice/i.test(String((task as { prompt?: string }).prompt)));
  if (!worked) continue;
  assert(q.explanation?.trim() && q.explanation !== q.helper && /\d/.test(q.explanation), `${id}: the wrong sheet needs a worked line, not the helper: ${JSON.stringify(task).slice(0, 160)}`);
}

// ── Measurelands ──
// Switches: the levels each upgrade is on at.
assert.equal(MEASURELANDS_L4_HANDS_ON_LEVEL, 4);
assert.deepEqual([...RIGHT_ANGLE_TESTER_LEVELS], [3, 4]);
assert.deepEqual([...TYPED_24_HOUR_LEVELS], [5, 6]);
assert.equal(TYPED_METRIC_LEVEL, 6);
const wrongTyped = <T extends string | number>(options: T[], correct: T): T[] => options.filter((option) => String(option) !== String(correct));
for (const { level, id, task } of realmRows("measurement")) {
  if (task.kind === "rulerMeasure" && task.scene === "measure" && !task.detectiveOptions?.length && task.displayedMeasurement === undefined) {
    assert(rulerTypedTask(task), `${id}: a ruler reading must line up and be typed`);
    assert(task.options!.includes(task.correctAnswer), `${id}: the answer is one of the old choices`);
    assert(typedQuantityMatches(String(task.correctAnswer), task.correctAnswer, "cm") && typedQuantityMatches(`${task.correctAnswer} cm`, task.correctAnswer, "cm"));
    for (const option of wrongTyped(task.options!, task.correctAnswer)) assert(!typedQuantityMatches(String(option), task.correctAnswer, "cm"), `${id}: ${option} must stay wrong`);
    count(`L${level} ruler line-up typed`);
  }
  if (task.kind === "massScale" && task.scene === "read") {
    assert(weighTypedTask(task), `${id}: a scale reading must be weighed and typed (${task.correctOption})`);
    const reading = readingOf(task.correctOption)!;
    for (const option of wrongTyped(task.options ?? [], task.correctOption)) assert(!typedQuantityMatches(option, reading.value, reading.unit), `${id}: ${option} must stay wrong`);
    assert(typedQuantityMatches(task.correctOption, reading.value, reading.unit) && typedQuantityMatches(String(reading.value), reading.value, reading.unit));
    count(`L${level} weigh typed`);
  }
  if (task.kind === "capacity" && task.scene === "readJug") {
    assert(pourTypedTask(task), `${id}: a jug reading must be poured and typed`);
    for (const option of wrongTyped(task.numberOptions ?? [], task.correctNumber)) assert(!typedQuantityMatches(String(option), task.correctNumber, task.readUnit ?? task.jug.unit));
    count(`L${level} pour typed`);
  }
  if (task.kind === "timeQuest" && (task.scene === "finishTime" || task.scene === "howLong") && level === MEASURELANDS_L4_HANDS_ON_LEVEL) {
    assert(clockElapsedTask(task), `${id}: an elapsed time must go on the clock`);
    assert.equal(settleElapsed(task.durationMin), task.durationMin, `${id}: the hand must be able to stop at ${task.durationMin} minutes`);
    assert(task.durationMin > 0 && task.durationMin <= ELAPSED_MAX_MIN);
    if (task.scene === "finishTime") {
      const pm = task.startMin >= 720;
      assert.equal(Math.floor(task.answerMin! / 720), Math.floor(task.startMin / 720), `${id}: the finish is in the start's half of the day`);
      const written = fmtTime(task.answerMin!).replace(/ (am|pm)$/, "");
      assert.equal(parseTypedClockTime(written, pm), task.answerMin);
      assert.equal(parseTypedClockTime(written.replace(":", ""), pm), task.answerMin);
      assert.notEqual(parseTypedClockTime(fmtTime(task.startMin).replace(/ (am|pm)$/, ""), pm), task.answerMin, `${id}: the start time is not the finish`);
    }
    count(`L${level} clock ${task.scene}`);
  }
  if (task.kind === "timeQuest" && task.scene === "convert") {
    assert(conversionTypedTask(task), `${id}: "${task.prompt}" must be typed`);
    const parts = quantityParts(task.correctOption!);
    assert(typedPartsMatch(parts.map((part) => String(part.value)), task.correctOption!));
    for (const option of wrongTyped(task.options ?? [], task.correctOption!)) {
      const typed = quantityParts(option).map((part) => `${part.value} ${part.unit}`);
      if (typed.length === parts.length) assert(!typedPartsMatch(typed, task.correctOption!), `${id}: ${option} must stay wrong`);
    }
    count(`L${level} conversion typed`);
  }
  if (task.kind === "time24" && (task.scene === "convert" || task.scene === "match" || task.scene === "mistake") && (task.direction ?? "to24") === "to24") {
    assert(time24TypedTask(task), `${id}: "${task.prompt}" must be typed`);
    assert(typed24HourMatches(task.correctOption!, task.correctOption!) && typed24HourMatches(task.correctOption!.replace(":", ""), task.correctOption!));
    for (const option of wrongTyped(task.options ?? [], task.correctOption!)) assert(!typed24HourMatches(option, task.correctOption!), `${id}: ${option} must stay wrong`);
    count(`L${level} 24-hour typed`);
  }
  if (task.kind === "metricConvert" && task.scene === "labRead") {
    assert(metricTypedTask(task), `${id}: a lab reading conversion must be typed`);
    for (const option of task.options ?? []) assert.equal(typedQuantityMatches(String(option), task.answerValue, task.toUnit), Math.abs(option - task.answerValue) < 1e-9, `${id}: ${option}`);
    count(`L${level} metric typed`);
  }
  if (task.kind === "angleQuest" && task.scene === "compareRight") {
    const expected = { inside: "smaller", "on the edge of": "equal", outside: "larger" }[rightAngleSide(task.angle!.turn)];
    assert.equal(expected, task.correctCompare, `${id}: the paper corner must agree with the answer (turn ${task.angle!.turn})`);
    count(`L${level} right-angle tester`);
  }
}
// Round 2: thermometer, drag the rectangle, turn the ray, and typed totals and readings.
const SMALL = { length: ["m", "cm", 100], mass: ["kg", "g", 1000], capacity: ["L", "mL", 1000] } as const;
const mixedLabel = (small: number, attr: keyof typeof SMALL) => {
  const [big, sm, ratio] = SMALL[attr];
  const whole = Math.floor(small / ratio), rest = small % ratio;
  return whole === 0 ? `${rest} ${sm}` : rest === 0 ? `${whole} ${big}` : `${whole} ${big} ${rest} ${sm}`;
};
for (const { level, id, task } of realmRows("measurement")) {
  if (task.kind === "temperature" && task.scene === "read" && level === 4) {
    assert(temperatureTypedTask(level, task), `${id}: a Level 4 reading is taken, then typed`);
    for (const option of task.options ?? []) assert.equal(typedQuantityMatches(String(option), task.correctNumber!, "°C"), option === task.correctNumber);
    count("L4 thermometer typed");
  }
  if (task.kind === "area" && task.scene === "arrayArea" && (level === 5 || level === 6)) {
    assert(dragRectangleTask(level, task), `${id}: a rows-by-columns area is dragged`);
    for (const option of task.options ?? []) assert.equal(typedQuantityMatches(String(option), task.correctNumber!, task.areaUnit ?? "square units"), option === task.correctNumber);
    count(`L${level} drag rectangle`);
  }
  if (task.kind === "angleReason" && (task.scene === "find" || task.scene === "which") && level === 6) {
    assert(turnRayTask(level, task), `${id}: a missing angle turns the ray`);
    const total = task.diagram!.type === "line" ? 180 : 360;
    const answer = task.scene === "find" ? task.answerDeg! : task.correctNumber!;
    assert.equal(knownSweep(task.diagram!) + answer, total);
    assert.equal(knownSweep(task.diagram!) % 5, 0, `${id}: the ray can stop on the known angles`);
    count("L6 turn the ray");
  }
  if (task.kind === "perimeterCalc" && task.options?.length && (level === 4 || level === 5)) {
    assert(perimeterTypedTask(level, task), `${id}: a perimeter total is typed`);
    for (const option of task.options) assert.equal(typedQuantityMatches(String(option), task.correctNumber!, task.answerUnit ?? task.unit), option === task.correctNumber);
    count(`L${level} perimeter typed`);
  }
  if (task.kind === "area" && task.options?.length && ["countSquares", "spotMistake", "chooseArea", "compositeTotal"].includes(task.scene)) {
    assert(areaTypedTask(level, task), `${id}: an area total is typed`);
    for (const option of task.options) assert.equal(typedQuantityMatches(String(option), task.correctNumber!, task.areaUnit ?? "square units"), option === task.correctNumber);
    count(`L${level} area typed`);
  }
  if (task.kind === "precisionMeasure" && task.scene === "readMixed" && level === 5) {
    assert(mixedReadingTypedTask(level, task), `${id}: a mixed reading is typed`);
    assert.equal(task.correctOption, mixedLabel(task.valueSmall!, task.attribute ?? "length"), `${id}: the answer is the reading shown`);
    count("L5 mixed reading typed");
  }
  if (task.kind === "protractor" && (task.scene === "read" || task.scene === "whichScale") && level === 5) {
    assert(protractorTypedTask(level, task), `${id}: a protractor reading is typed`);
    for (const option of task.options ?? []) assert.equal(typedQuantityMatches(String(option), task.correctOption!, "°"), option === task.correctOption);
    count("L5 protractor typed");
  }
  if (task.kind === "timetable" && task.scene === "mcq" && level === 6) {
    assert(journeyTypedTask(level, task), `${id}: a journey time is typed`);
    const minutes = (label: string) => quantityParts(label).reduce((sum, part) => sum + part.value * (part.unit === "h" ? 60 : 1), 0);
    for (const option of task.options ?? []) if (option !== task.correctOption) assert.notEqual(minutes(option), minutes(task.correctOption!), `${id}: ${option} must stay wrong`);
    count("L6 journey typed");
  }
}
for (const key of ["L4 thermometer typed", "L5 drag rectangle", "L6 drag rectangle", "L6 turn the ray", "L4 perimeter typed", "L5 perimeter typed", "L4 area typed", "L6 area typed", "L5 mixed reading typed", "L5 protractor typed", "L6 journey typed", "L4 ruler line-up typed", "L4 weigh typed", "L4 pour typed", "L4 clock finishTime", "L4 clock howLong", "L4 conversion typed", "L5 24-hour typed", "L6 24-hour typed", "L6 metric typed", "L4 right-angle tester"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}

// ── Statistica ──
assert.deepEqual([...DRAG_BAR_LEVELS], [2, 3, 4]);
assert.equal(STATISTICA_L4_HANDS_ON_LEVEL, 4);
assert.deepEqual([...STATISTICA_SLIM_SORT_LEVELS], [5, 6]);
type Opt = { id: string; label: string };
const numeric = (options: unknown): options is Opt[] => Array.isArray(options) && options.length > 0 && options.every((o: Opt) => /^-?\d+(\.\d+)?$/.test(o.label));
for (const { level, id, task } of realmRows("statistics")) {
  if (task.kind === "statisticaGraph" && task.mode === "build" && task.display === "columns") {
    assert(dragBarsAt(level, task), `${id}: a Level ${level} column build must drag its bars`);
    const step = task.buildStep ?? 1;
    const axis = buildAxisStep(level, task.buildStep);
    const max = Math.max(...task.categories.map((cat) => cat.count));
    if (level === 4) assert.equal(axis, step, `${id}: the scale's lines are every ${step}`);
    for (const cat of task.categories) assert.equal(snapBar(cat.count, step, max), cat.count, `${id}: ${cat.count} is a height the drag can reach`);
    count(`L${level} drag bars`);
  }
  if (task.kind === "statisticaPictograph" && task.mode === "build") {
    assert(dragPictographTask(level, task), `${id}: a Level ${level} pictograph build must drag symbols`);
    const targets = task.categories.map((cat) => Math.round(cat.count / task.keyUnits));
    task.categories.forEach((cat, i) => assert.equal(targets[i]! * task.keyUnits, cat.count, `${id}: ${cat.label} is a whole number of symbols`));
    assert(2 * Math.max(...targets) <= pictographRowLimit(targets));
    count(`L${level} pictograph drag`);
  }
  const options = (task as { options?: unknown }).options;
  const correctIds = (task as { correctOptionIds?: string[] }).correctOptionIds ?? [];
  const graphRead = (task.kind === "statisticaGraph" && task.mode === "read" && !/\bMODE\b/.test(task.prompt)) || task.kind === "statisticaInference"
    || (task.kind === "statisticaPictograph" && task.mode !== "build");
  const shouldType = numeric(options) && ((level === 4 && graphRead)
    || (level === 5 && task.kind === "statisticaLineGraph" && (task.mode === "read" || task.mode === "change"))
    || (level === 6 && task.kind === "statisticaInference" && /\bRANGE\b/.test(task.prompt)));
  assert.equal(typedGraphRead(level, task), shouldType, `${id}: "${(task as { prompt: string }).prompt}" typed should be ${shouldType}`);
  if (shouldType) {
    const opts = options as Opt[];
    assert.equal(new Set(opts.map((o) => Number(o.label))).size, opts.length, `${id}: number choices must differ`);
    assert.equal(correctIds.length, 1);
    for (const option of opts) {
      assert.equal(optionForTyped(option.label, opts)?.id, option.id);
      assert.equal(optionForTyped(` ${option.label} `, opts)?.id, option.id);
    }
    count(`L${level} typed graph read`);
  }
  if (task.kind === "statisticaSort" && STATISTICA_SLIM_SORT_LEVELS.includes(level)) {
    if (/\bin order\b/i.test(task.prompt)) {
      assert(podiumOrderTask(level, task), `${id}: "${task.prompt}" goes on the podium`);
      const ranked = ["low", "middle", "high"].map((bin) => task.items.find((item) => item.category === bin)!.id);
      const placement = placementFromOrder(ranked);
      assert(task.items.every((item) => placement[item.id] === item.category), `${id}: the podium in order is the right sort`);
      assert(!task.items.every((item) => placementFromOrder([...ranked].reverse())[item.id] === item.category), `${id}: the podium reversed is wrong`);
      count(`L${level} podium order`);
    } else {
      assert(slimHoopSortTask(level, task), `${id}: "${task.prompt}" sorts into slim hoops`);
      count(`L${level} slim hoops`);
    }
  }
}
// Round 2: dot plots, plotting the line graph, the share on the hundredths grid.
for (const { level, id, task } of realmRows("statistics")) {
  if (task.kind === "statisticaGraph" && task.mode === "read" && /\bMODE\b/.test(task.prompt) && (level === 5 || level === 6)) {
    assert(dotPlotModeTask(level, task), `${id}: a mode is found on the dot plot`);
    const tallest = Math.max(...task.categories.map((cat) => cat.count));
    const correct = task.options!.find((o) => task.correctOptionIds!.includes(o.id))!;
    assert.equal(task.categories.find((cat) => cat.label === correct.label)!.count, tallest, `${id}: the mode is the tallest stack`);
    count(`L${level} dot plot mode`);
  }
  if (task.kind === "statisticaInference" && /\bRANGE\b/.test(task.prompt) && level === 6) {
    assert(rangeBracketTask(level, task), `${id}: a range is bracketed on the dot plot`);
    const values = task.categories.map((cat) => cat.count);
    const correct = task.options.find((o) => task.correctOptionIds.includes(o.id))!;
    assert.equal(Number(correct.label), Math.max(...values) - Math.min(...values), `${id}: the bracket's length is the range`);
    count("L6 range bracket");
  }
  if ((task.kind === "statisticaInference" || task.kind === "statisticaGraph") && dotPlotDisplay(level, task)) count(`L${level} dot plot display`);
  if (task.kind === "statisticaLineGraph" && level === 5) {
    assert(plotLineTask(level, task), `${id}: the line graph is plotted first`);
    const step = plotStep(task.points.map((p) => p.value));
    assert(task.points.every((p) => p.value % step === 0), `${id}: every point is a stop the drag can reach`);
    count("L5 plot the line");
  }
  if (task.kind === "statisticaMediaAnalysis" && task.mode === "calculate" && level === 6) {
    assert(shareGridTask(level, task), `${id}: the share is shaded on the grid`);
    for (const option of task.options) assert.equal(optionForPercent(option.label, task.options)?.id, option.id);
    const correct = task.options.find((o) => task.correctOptionIds.includes(o.id))!;
    assert.equal(optionForPercent(correct.label.replace("%", ""), task.options)?.id, correct.id, `${id}: a bare number is the same percentage`);
    count("L6 share grid");
  }
}
for (const key of ["L5 dot plot mode", "L6 dot plot mode", "L6 range bracket", "L5 dot plot display", "L5 plot the line", "L6 share grid"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);

for (const key of ["L4 drag bars", "L4 pictograph drag", "L4 typed graph read", "L5 typed graph read", "L6 typed graph read", "L5 podium order", "L5 slim hoops", "L6 slim hoops"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}

// ── Number Nexus (lessons; the weekly quizzes keep their cards) ──
for (const { level, source, id, task } of realmRows("number")) {
  if (source !== "lesson") continue;
  const q = task as unknown as Year2QuestionData;
  const plan = numberLevel46HandsOn(id, q);
  const week = Number(/-w(\d+)-/.exec(id)![1]);
  if (q.kind === "number_line" || (q.kind === "number_line_place" && (q.mode === "place_fraction" || (q.mode === "pick_point" && !q.pointOptions?.length)))) {
    assert.equal(plan?.kind, "flag", `${id}: every number line drags its flag`);
    count(`L${level} number line flag`);
    continue;
  }
  const prompt = q.prompt;
  const answer = String((q as { answer?: unknown }).answer ?? "");
  if ((level === 4 && week === 4 && /-l[12]$/.test(id)) || (level === 6 && week === 3)) {
    const isShift = /becomes which number\?$/.test(prompt) || /^(If )?[\d,.]+ [×÷] (10|100|1000) = (\?|___)(, type the answer\.)?$/.test(prompt);
    assert.equal(plan?.kind === "slide", isShift, `${id}: "${prompt}" slide should be ${isShift}`);
    if (plan?.kind === "slide") {
      const shift = (plan.operation === "×" ? 1 : -1) * Math.log10(plan.factor);
      assert(typedNumberMatches(chartNumber(chartRow(plan.start, shift, plan.places)), answer), `${id}: the chart after the slide shows ${answer}`);
      assert(typedNumberMatches(answer, answer) && typedNumberMatches(answer.replace(/,/g, ""), answer));
      assert(!typedNumberMatches(String(shiftedValue(plan.start, 0)), answer), `${id}: not sliding is not the answer`);
      for (const option of (q as { options?: string[] }).options ?? []) if (option !== answer) assert(!typedNumberMatches(option, answer), `${id}: ${option} must stay wrong`);
      // With no choices on screen, "…becomes which number?" reads as the sum itself.
      if (/becomes which number\?$/.test(prompt)) assert.match(numberPlanPrompt(prompt, plan), /^What is [\d,.]+ [×÷] (10|100|1000)\?$/);
      count(`L${level} place-value slide`);
    }
  } else if ((level === 6 && week === 7 && id.endsWith("-l1")) || (level === 6 && week === 9 && id.endsWith("-l2"))) {
    const m = /^(\d+)\/(\d+) of (\d+) = \?$/.exec(prompt) ?? /^(\d+)% of (\d+) = \?$/.exec(prompt);
    if (plan) {
      assert.equal(plan.kind, "bar");
      if (plan.kind === "bar") assert.equal(String(plan.answer), answer, `${id}: the bar's total is the answer`);
      count(`L${level} fraction bar`);
    } else if (m && /^\d+$/.test(answer)) count(`L${level} fraction typed only (not whole parts)`);
  } else if (level === 5 && week === 5 && id.endsWith("-l1") && /^(What is|Which answer matches) \d+ × \d+\?$/.test(prompt)) {
    assert.equal(plan?.kind, "typed", `${id}: "${prompt}" is typed`);
    for (const option of (q as { options?: string[] }).options ?? []) assert.equal(typedNumberMatches(option, answer), option === answer);
    count(`L${level} fast multiplication typed`);
  } else if (plan) {
    checkNumberRound2(id, plan, q, answer);
    count(`L${level} number ${plan.kind}`);
  }
}
for (const key of ["L4 number grid", "L5 number grid", "L4 number wall", "L5 number wall", "L4 number area", "L5 number area", "L4 number money", "L5 number money", "L6 number tiles", "L6 number thermo", "L6 number plane", "L4 number algorithm", "L4 number typed", "L6 number typed"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}
for (const key of ["L4 number line flag", "L5 number line flag", "L4 place-value slide", "L6 place-value slide", "L6 fraction bar", "L5 fast multiplication typed"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}

/** Round 2 Number plans: whatever the child builds, the answer the card marks is the question's own. */
function checkNumberRound2(id: string, plan: NumberHandsOn, q: Year2QuestionData, answer: string) {
  const options = ((q as { options?: Array<string | number> }).options ?? []).map(String);
  const frac = (text: string) => { const [n, d] = text.split("/").map(Number); return { numerator: n!, denominator: d! }; };
  const isPrime = (n: number) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d !== 0);
  switch (plan.kind) {
    case "grid":
      if (plan.convert) {
        assert(conversionTypedMatches(plan.convert.decimalAnswer, plan.convert.percentAnswer, plan.convert), `${id}: the conversion answer marks right`);
        // The grid shows hundredths, so the child often types "0.40" for 0.4: that is the same decimal.
        assert(conversionTypedMatches((plan.hundredths / 100).toFixed(2), plan.convert.percentAnswer.replace("%", ""), plan.convert), `${id}: the hundredths form marks right`);
        assert(typedNumberMatches(String(plan.hundredths / 100), plan.convert.decimalAnswer), `${id}: the shaded grid is the decimal`);
      } else assert(typedNumberMatches(String(plan.hundredths / 100), answer), `${id}: the shaded grid is the answer`);
      break;
    case "wall": {
      const same = plan.options.map((o) => sameFraction(frac(o), plan.source));
      plan.options.forEach((o, i) => assert.equal(o === plan.answer, plan.odd ? !same[i] : same[i], `${id}: ${o} on the wall must agree with the answer`));
      break;
    }
    case "area": {
      const [rows, cols] = [tensAndOnes(plan.left), tensAndOnes(plan.top)];
      const expected = plan.ask ? rows[plan.ask.row]! * cols[plan.ask.col]! : plan.left * plan.top;
      assert(typedNumberMatches(String(expected), plan.answer), `${id}: the area model gives ${plan.answer}`);
      break;
    }
    case "money":
      assert(plan.answer >= 0 && (plan.mode === "pay" || plan.paid >= plan.answer), `${id}: the money adds up`);
      if (options.length) assert.equal(options.filter((o) => typedNumberMatches(o.replace("$", ""), String(plan.answer))).length, 1, `${id}: exactly one choice is the money built`);
      break;
    case "tiles":
      assert.equal(answer, plan.n < 2 ? "Neither" : isPrime(plan.n) ? "Prime" : "Composite", `${id}: the tiles agree with the answer`);
      break;
    case "thermo":
      if (!plan.typed) assert(new RegExp(`${Math.abs(plan.target! - plan.start)}°C`).test(answer) && /rose|dropped/.test(answer), `${id}: the change on the thermometer is the answer`);
      else if (plan.target !== null) assert(typedNumberMatches(String(plan.target - plan.start), answer), `${id}: the move on the thermometer is the change`);
      else for (const option of options) assert.equal(typedNumberMatches(option, answer), option === answer, `${id}: ${option}`);
      break;
    case "plane":
      assert.equal(planeResponse({ x: Number(/-?\d+/.exec(answer.split(",")[0]!)![0]), y: Number(/-?\d+/.exec(answer.split(",")[1]!)![0]) }, options), answer, `${id}: landing on the answer picks it`);
      assert.notEqual(planeResponse(plan.start, options), answer, `${id}: not moving is not the answer`);
      break;
    case "typed":
      for (const option of options) assert.equal(typedNumberMatches(option, answer), option === answer, `${id}: typed ${option}`);
      break;
    default:
      break;
  }
}

// ── Pattern Peaks (Level 4 Weeks 1-2 lessons) ──
for (const { level, source, id, task } of realmRows("pattern")) {
  if (source !== "lesson") continue;
  const q = task as unknown as { kind: string; prompt: string; answer?: string };
  const plan = patternLevel4HandsOn(id, q);
  const week = Number(/-w(\d+)-/.exec(id)![1]);
  const unknown = q.kind === "typed_response" && /(Type the unknown\.|^Use the inverse to find the unknown in .*)$/.test(q.prompt);
  // Week 3 (L4-PP-03): every typed subtraction unknown fills the bar; "A student says …" keeps its card.
  const week3 = level === 4 && week === 3 && q.kind === "typed_response" && /^(\d+ − □ = \d+(\. Type the (missing part|unknown)| can be written as \d+ \+ □ = \d+\. Type the unknown)|□ − \d+ = \d+\. Type the missing whole)\.$/.test(q.prompt);
  if (level !== 4 || (week > 2 && !week3) || (week <= 2 && !unknown)) { assert.equal(plan, null, `${id}: "${q.prompt}" keeps its card`); continue; }
  assert(plan, `${id}: "${q.prompt}" must go on the balance or the bar`);
  const answer = Number(q.answer);
  if (plan.kind === "balance") {
    assert(fewestTiles(answer) <= LEVEL4_BALANCE_MAX_TILES, `${id}: ${answer} needs too many tiles`);
    assert.equal(balanceTilt(plan.left[0] + plan.left[1], plan.known + answer), 0);
    assert.notEqual(balanceTilt(plan.left[0] + plan.left[1], plan.known), 0, "the beam starts tipped");
  } else {
    assert.equal(plan.steps.at(-1)!.result, answer, `${id}: the bar ends on the answer`);
    assert.deepEqual(plan.response, { type: "number", answer });
  }
  count(`L4 pattern ${plan.kind}`);
}
for (const key of ["L4 pattern balance", "L4 pattern bar"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
// Round 2: arrays turned and split, next stages built, machines, brackets, typed number choices.
for (const { level, source, id, task } of realmRows("pattern")) {
  if (source !== "lesson") continue;
  const q = task as unknown as { kind: string; prompt: string; answer?: string; options?: string[] };
  if (patternLevel4HandsOn(id, q)) continue;
  const plan = patternLevel46HandsOn(id, q);
  if (!plan) continue;
  const answer = String(q.answer);
  const options = (q.options ?? []).map(String);
  if (q.kind === "multiple_choice") assert(options.includes(answer), `${id}: the answer is a choice`);
  if (plan.kind === "split" && plan.typed) {
    const other = plan.axis === "rows" ? plan.cols : plan.rows;
    const whole = plan.axis === "rows" ? plan.rows : plan.cols;
    assert([plan.at! * other, (whole - plan.at!) * other, plan.rows * plan.cols].includes(Number(answer)), `${id}: "${q.prompt}" the split parts give ${answer}`);
  }
  if (plan.kind === "stage") assert([plan.stages.at(-1)! + stageGrowth(plan.stages), stageGrowth(plan.stages)].map(String).includes(answer), `${id}: the next stage gives ${answer}`);
  if (plan.kind === "brackets") {
    const spans = [[0, 1], [1, 2], [0, 2]] as const;
    if (plan.typed) assert.equal(Math.max(...spans.map(([a, b]) => bracketValue(plan.numbers, plan.ops, a, b))), Number(answer), `${id}: the largest bracketing is ${answer}`);
    else {
      const target = Number(/= (\d+)\?$/.exec(q.prompt)![1]);
      const right = spans.filter(([a, b]) => bracketValue(plan.numbers, plan.ops, a, b) === target).map(([a, b]) => bracketed(plan.numbers, plan.ops, a, b));
      assert(right.includes(answer), `${id}: placing the brackets as ${answer} makes ${target}`);
      for (const option of options) if (option !== answer) assert(!right.includes(option), `${id}: ${option} must stay wrong`);
    }
  }
  if (plan.kind === "typed") for (const option of options) assert.equal(typedNumberMatches(option, answer), option === answer, `${id}: typed ${option}`);
  count(`L${level} pattern ${plan.kind}`);
}
for (const key of ["L4 pattern turn", "L5 pattern turn", "L4 pattern split", "L5 pattern split", "L6 pattern stage", "L6 pattern machine", "L6 pattern brackets", "L6 pattern typed"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);

// ── Chance Hollow (Level 5 Week 3 Lesson 1 dice grid) ──
for (const { source, id, task } of realmRows("chance")) {
  if (source !== "lesson" || task.kind !== "mcq") continue;
  const plan = diceTapPlan(id, task as never);
  const asks = /^How many ordered dice pairs have a (sum|difference) of \d+\?$/.test(task.prompt);
  if (id !== "y5-chance-w3-l1" || !asks) { assert.equal(plan, null, `${id}: "${task.prompt}" keeps its card`); continue; }
  assert(plan, `${id}: "${task.prompt}" taps the grid`);
  assert.equal(String(diceCount(plan.mode, plan.target)), task.answer, `${id}: the grid count is the answer`);
  for (const option of task.options) if (option !== task.answer) assert.notEqual(Number(option), plan.answer);
  count(`L5 dice tap ${plan.mode}`);
}
for (const key of ["L5 dice tap sum", "L5 dice tap difference"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
// Round 2: spinners on the chance line, a probability placed on the scale, counts and fractions typed.
for (const { level, source, id, task } of realmRows("chance")) {
  // Level 4 bags (L4-CH-02: order three bags, bags with different totals) keep their card; the answer
  // must follow the share of red in each bag, never the number of red counters.
  if (task.kind === "chanceCompare" && level === 4 && /\bred\b/i.test(task.prompt) && task.tools.every((tool) => tool.visual.type === "bag")) {
    assert(!chanceLineCompareTask(level, task), `${id}: "${task.prompt}" is a bag task, not a spinner line`);
    const share = (visual: (typeof task.tools)[number]["visual"]) => (visual.type === "bag" ? visual.counters.filter((c) => c === SPINNER_RED).length / visual.counters.length : NaN);
    const shares = task.tools.map((tool) => share(tool.visual));
    const right = task.tools.length === 3
      ? [...task.tools].sort((a, b) => share(a.visual) - share(b.visual)).map((tool) => tool.label).join(" → ")
      : shares[0] === shares[1] ? "They are the same" : shares[0]! > shares[1]! ? task.tools[0]!.label : task.tools[1]!.label;
    assert.equal(task.answer, right, `${id}: "${task.prompt}" answer follows the share of red`);
    count("L4 bag compare");
    continue;
  }
  if (task.kind === "chanceCompare" && level === 4 && /\bred\b/i.test(task.prompt)) {
    assert(chanceLineCompareTask(level, task), `${id}: "${task.prompt}" puts the spinners on the chance line`);
    const shares = task.tools.map((tool) => redShare(tool.visual));
    // The line is marked by order and side of Even chance, never an exact twelfth (AC9M4P01).
    assert(lineOrderRight(shares.map(settleOnLine), shares), `${id}: each spinner on its share of red is a right line`);
    const nearerEnd = shares.map((share) => settleOnLine(share < 0.5 ? share / 2 : share > 0.5 ? (share + 1) / 2 : share));
    assert(lineOrderRight(nearerEnd, shares), `${id}: another place with the same order and sides is also right`);
    if (shares[0] !== shares[1]) assert(!lineOrderRight([shares[1]!, shares[0]!].map(settleOnLine), shares), `${id}: the spinners swapped is not right`);
    shares.forEach((share, i) => {
      if (share === 0.5) return;
      const mirrored = shares.map((other, j) => settleOnLine(j === i ? 1 - share : other));
      assert(!lineOrderRight(mirrored, shares), `${id}: a spinner on the wrong side of Even chance is not right`);
    });
    // The line agrees with the answer: the further-right spinner has the better chance.
    const [a, b] = shares;
    const expected = a === 0 && b === 0 ? "Red is impossible" : a === b ? "They are the same" : a > b ? task.tools[0]!.label : task.tools[1]!.label;
    assert.equal(task.answer, expected, `${id}: the chance line must agree with the answer`);
    count("L4 chance line compare");
  }
  if (task.kind === "chanceQuizQuestion" && /probability scale/.test(task.prompt) && level === 6) {
    assert(probabilityPlaceTask(level, task), `${id}: "${task.prompt}" places the fraction on the scale`);
    for (const option of task.options) assert.equal(optionAtShare(Number(option), task.options), option, `${id}: ${option} can be chosen on the scale`);
    count("L6 place on the probability scale");
  }
  if (task.kind === "mcq" && source === "lesson") {
    const kind = chanceTypedKind(id, task as never);
    if (!kind) continue;
    assert.equal(diceTapPlan(id, task as never), null, `${id}: typed and dice tap never overlap`);
    const right = kind === "fraction" ? task.answer.split("/") : [task.answer];
    assert.equal(chanceTypedResponse(kind, right, task.options), task.answer, `${id}: typing ${task.answer} is right`);
    for (const option of task.options) if (option !== task.answer) assert.notEqual(chanceTypedResponse(kind, kind === "fraction" ? option.split("/") : [option], task.options), task.answer, `${id}: ${option} must stay wrong`);
    if (kind === "fraction") {
      // A relative frequency is a value: the simplified and doubled forms are the same answer.
      const [n, d] = right.map(Number) as [number, number];
      const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
      const g = gcd(n, d);
      for (const same of [[n / g, d / g], [n * 2, d * 2]]) assert.equal(chanceTypedResponse(kind, same.map(String), task.options), task.answer, `${id}: ${same.join("/")} equals ${task.answer}`);
      assert.notEqual(chanceTypedResponse(kind, [String(n), String(d - n)], task.options), task.answer, `${id}: ${n}/${d - n} must stay wrong`);
    }
    count(`L${level} chance ${kind} typed`);
  }
}
for (const key of ["L4 chance line compare", "L6 place on the probability scale", "L4 chance count typed", "L5 chance count typed", "L5 chance fraction typed"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);

// ── Starpath (Level 5 transformations, Level 6 tessellations; lessons and weekly quizzes) ──
for (const { level, id, task } of realmRows("space")) {
  if (task.kind === "starpathTransform" && task.render === "tap" && ["translate", "reflect", "rotate"].includes(task.mode)) {
    assert(moveCopyTask(task), `${id}: "${task.prompt}" moves a copy`);
    const shape = task.shape;
    const done = task.mode === "reflect" ? flipCopy(shape, task.line)
      : task.mode === "rotate" ? Array.from({ length: (task.rotation ?? 90) / 90 - 1 }).reduce<typeof shape>((turned) => turnCopy(turned, task.centre), turnCopy(shape, task.centre))
        : slideCopy(shape, task.answer!.x - task.markStart!.x, task.answer!.y - task.markStart!.y, task.bounds);
    assert(onGrid(done, task.bounds), `${id}: the image fits on the grid`);
    assert(copyIsRight(task, done), `${id}: the ${task.mode} of the copy lands on the answer`);
    assert(!copyIsRight(task, shape), `${id}: the unmoved copy is not the answer`);
    if (task.mode !== "translate") {
      // L5-12: a copy only slid (or tapped) so its marked corner sits on the answer faces the wrong way.
      const mark = shape[markIndex(task)]!;
      const slid = slideCopy(shape, task.answer!.x - mark.x, task.answer!.y - mark.y, task.bounds);
      assert(!copyIsRight(task, slid), `${id}: a ${task.mode} marked right after only a slide onto the answer`);
      // Every corner counts, in order: the image with two corners swapped is not the move.
      assert(!copyIsRight(task, [done[1]!, done[0]!, ...done.slice(2)]), `${id}: a ${task.mode} marked right with its corners out of order`);
    }
    count(`L${level} move copy ${task.mode}`);
  }
  if (task.kind === "starpathTessellation") { assert(patchTask(task), `${id}: builds a patch`); count(`L${level} tessellation patch`); }
}
for (const key of ["L5 move copy translate", "L5 move copy reflect", "L5 move copy rotate", "L6 tessellation patch"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
// Round 2: references and coordinates typed, the rover dragged across an axis.
for (const { level, id, task } of realmRows("space")) {
  const t = task as unknown as { kind: string; mode?: string; options?: Array<{ id: string; label: string }>; correctOptionId?: string; correctOptionIds?: string[]; points?: Array<{ kind: string; x: number; y: number }>; answer?: { x: number; y: number } };
  if (typedReferenceTask(level, t)) {
    const right = t.options!.find((o) => o.id === t.correctOptionId)!;
    assert.equal(starpathOptionForTyped("reference", [right.label.toLowerCase()], t.options!), right.id, `${id}: typing ${right.label} picks it`);
    for (const o of t.options!) assert.equal(starpathOptionForTyped("reference", [` ${o.label} `], t.options!), o.id);
    count(`L${level} typed grid reference`);
  } else if (t.kind === "starpathGridReference" && level === 4 && (t.mode === "cellToReference" || t.mode === "landmarkToReference")) assert.fail(`${id}: a reference read must be typed`);
  if (typedPointTask(level, t)) {
    const right = t.options!.find((o) => t.correctOptionIds!.includes(o.id))!;
    const p = parsePoint(right.label)!;
    assert.equal(starpathOptionForTyped("point", [String(p.x), String(p.y)], t.options!), right.id, `${id}: typing ${right.label} picks it`);
    assert.equal(starpathOptionForTyped("point", [String(p.x).replace("-", "−"), String(p.y)], t.options!), right.id, `${id}: a true minus reads the same`);
    if (p.x !== p.y) assert.notEqual(starpathOptionForTyped("point", [String(p.y), String(p.x)], t.options!), right.id, `${id}: swapped is not right`);
    count(`L${level} typed coordinates`);
  }
  if (moveRoverTask(level, t)) {
    const rover = t.points!.find((pt) => pt.kind === "rover")!;
    assert(rover.x === t.answer!.x || rover.y === t.answer!.y, `${id}: the rover moves along one direction`);
    assert(Math.sign(rover.x) !== Math.sign(t.answer!.x) || Math.sign(rover.y) !== Math.sign(t.answer!.y), `${id}: the move crosses an axis`);
    count(`L${level} drag the rover`);
  }
}
for (const key of ["L4 typed grid reference", "L5 typed coordinates", "L6 typed coordinates", "L6 drag the rover"]) assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);

console.log(`Levels 4-6 hands-on guard passed over ${rows.length} tasks (content fingerprint ${fingerprint.slice(0, 12)}):`, JSON.stringify(counts));
