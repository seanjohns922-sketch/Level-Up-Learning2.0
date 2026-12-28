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
  clockElapsedTask, conversionTypedTask, ELAPSED_MAX_MIN, MEASURELANDS_L4_HANDS_ON_LEVEL, metricTypedTask, pourTypedTask, readingOf,
  RIGHT_ANGLE_TESTER_LEVELS, rulerTypedTask, settleElapsed, time24TypedTask, TYPED_24_HOUR_LEVELS, TYPED_METRIC_LEVEL, weighTypedTask,
} from "@/lib/measurelands-level4-6-hands-on";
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
for (const key of ["L4 ruler line-up typed", "L4 weigh typed", "L4 pour typed", "L4 clock finishTime", "L4 clock howLong", "L4 conversion typed", "L5 24-hour typed", "L6 24-hour typed", "L6 metric typed", "L4 right-angle tester"]) {
  assert((counts[key] ?? 0) > 0, `no ${key} tasks were found`);
}

console.log(`Levels 4-6 hands-on guard passed over ${rows.length} tasks (content fingerprint ${fingerprint.slice(0, 12)}):`, JSON.stringify(counts));
