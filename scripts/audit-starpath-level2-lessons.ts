import assert from "node:assert/strict";
import { LEVEL_TWO_LESSON_CONTENT } from "../data/activities/starpath/level2";
import { buildLevelTwoWeek1VoyageQuiz } from "../data/activities/starpath/level2/week1Quiz";
import { buildLevelTwoWeek2VoyageQuiz } from "../data/activities/starpath/level2/week2Quiz";
import { buildLevelTwoWeek3VoyageQuiz } from "../data/activities/starpath/level2/week3Quiz";
import { buildLevelTwoWeek4VoyageQuiz } from "../data/activities/starpath/level2/week4Quiz";
import { buildLevelTwoWeek5VoyageQuiz } from "../data/activities/starpath/level2/week5Quiz";
import { buildLevelTwoWeek6VoyageQuiz } from "../data/activities/starpath/level2/week6Quiz";
import { buildLevelTwoWeek7VoyageQuiz } from "../data/activities/starpath/level2/week7Quiz";
import { starpathQuestionKey } from "../data/activities/starpath/level2/quizUtils";
import { createAboveBelowTaskSet, createNextToTaskSet } from "../data/activities/starpath/level2/week4StarMaps";
import { getL2Shape } from "../data/activities/starpath/level2/l2-shapes";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { advanceTrace, nextStop, parallelSidePairs, pointAt, sidesTraced, traceOutline, traceStatus } from "../lib/starpath-trace";

// Starpath Level 2 lessons, many rounds each: options are distinct and include
// the answer, shape names use Australian terms, and a compare question never
// offers "the colour" as a wrong difference (each shape is drawn in its own colour).
// "Which place is to the right of X?" has exactly one option on that side of X,
// in lessons and weekly quizzes alike. A weekly quiz never asks the same
// question twice, the left/right and above/below lessons stay on their axis,
// and every planned mission can reach its checkpoint and then its goal within
// its move limit.
const ROUNDS = 40;

type Option = { id: string; label?: string };
type Cell = { r: number; c: number };

// Fewest moves from one cell to another around the asteroids, or Infinity.
function moves(from: Cell, to: Cell, rows: number, cols: number, blocked: readonly Cell[]): number {
  const key = (cell: Cell) => `${cell.r}:${cell.c}`;
  const blockedKeys = new Set(blocked.map(key));
  const distance = new Map([[key(from), 0]]);
  const queue = [from];
  while (queue.length) {
    const current = queue.shift()!;
    if (current.r === to.r && current.c === to.c) return distance.get(key(current))!;
    for (const next of [{ r: current.r - 1, c: current.c }, { r: current.r + 1, c: current.c }, { r: current.r, c: current.c - 1 }, { r: current.r, c: current.c + 1 }]) {
      if (next.r < 0 || next.c < 0 || next.r >= rows || next.c >= cols || blockedKeys.has(key(next)) || distance.has(key(next))) continue;
      distance.set(key(next), distance.get(key(current))! + 1);
      queue.push(next);
    }
  }
  return Infinity;
}
type Task = {
  kind: string;
  mode?: string;
  prompt: string;
  speakText?: string;
  options?: Option[];
  correctOptionId?: string;
  shapes?: Array<{ id: string; colour?: string }>;
  landmarks?: Array<{ id: string; label: string; r: number; c: number }>;
  rows?: number;
  cols?: number;
  start?: Cell;
  goal?: Cell;
  blocked?: Cell[];
  checkpoints?: Cell[];
  maxSteps?: number;
  debugSteps?: Array<{ id: string; direction: Direction }>;
  wrongStepId?: string;
};

type Direction = "up" | "down" | "left" | "right";
const STEP: Record<Direction, Cell> = { up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 } };
const debugCorruptions = new Set<Direction>();
// Yes/No and two-choice shape answers per lesson, in the order drawn.
const twoChoiceAnswers = new Map<string, string[]>();

// Test and Fix: the route misses the goal, and changing the marked step, and only that step,
// can make it arrive (the rover stops at the map edge, as the card moves it).
function checkDebug(task: Task, where: string) {
  const steps = task.debugSteps!.map((step) => step.direction);
  const end = (route: Direction[]) => route.reduce((at, direction) => ({
    r: Math.min(task.rows! - 1, Math.max(0, at.r + STEP[direction].r)),
    c: Math.min(task.cols! - 1, Math.max(0, at.c + STEP[direction].c)),
  }), task.start!);
  const arrives = (route: Direction[]) => { const at = end(route); return at.r === task.goal!.r && at.c === task.goal!.c; };
  assert(!arrives(steps), `${where} "${task.prompt}": the broken route already reaches the goal.`);
  const fixes = steps.flatMap((direction, index) => (Object.keys(STEP) as Direction[])
    .filter((other) => other !== direction && arrives(steps.map((step, at) => (at === index ? other : step))))
    .map(() => task.debugSteps![index]!.id));
  assert.deepEqual(fixes, [task.wrongStepId], `${where} "${task.prompt}": the steps that can be fixed are ${fixes.join(", ") || "none"}, not only ${task.wrongStepId}.`);
  debugCorruptions.add(steps[task.debugSteps!.findIndex((step) => step.id === task.wrongStepId)]!);
}

function checkTask(task: Task, where: string) {
  const visible = [task.prompt, task.speakText, ...(task.options ?? []).map((option) => option.label)].join(" ");
  assert.doesNotMatch(visible, /trapezoid/i, `${where} must say trapezium (Australian English).`);
  assert.doesNotMatch(visible, /NaN|undefined|null/, `${where} shows a broken value.`);
  if (task.mode === "mission" && task.start && task.goal && task.checkpoints?.[0]) {
    const { rows = 0, cols = 0, blocked = [], maxSteps = 0 } = task;
    const checkpoint = task.checkpoints[0];
    const steps = moves(task.start, checkpoint, rows, cols, blocked) + moves(checkpoint, task.goal, rows, cols, blocked);
    assert(steps <= maxSteps, `${where} "${task.prompt}" cannot reach its checkpoint and goal in ${maxSteps} moves.`);
    assert(!blocked.some((cell) => [task.start!, checkpoint, task.goal!].some((spot) => spot.r === cell.r && spot.c === cell.c)), `${where} puts an asteroid on the rover, checkpoint or goal.`);
  }
  if (task.mode === "debug" && task.debugSteps && task.start && task.goal) checkDebug(task, where);
  assert.doesNotMatch(JSON.stringify((task as { feedback?: unknown }).feedback ?? ""), /\b[Aa] (oval|octagon|irregular)\b/, `${where} says "a" before a vowel.`);
  if (task.options?.length === 2 && task.correctOptionId) twoChoiceAnswers.set(where, [...(twoChoiceAnswers.get(where) ?? []), task.correctOptionId]);
  if (!task.options?.length) return;
  const ids = task.options.map((option) => option.id);
  assert.equal(new Set(ids).size, ids.length, `${where} repeats an option.`);
  const labels = task.options.map((option) => option.label ?? option.id);
  assert.equal(new Set(labels).size, labels.length, `${where} repeats an option label.`);
  if (task.correctOptionId) assert(ids.includes(task.correctOptionId), `${where} does not offer its answer.`);
  if (task.mode === "compare") {
    // "One is round" and "One has curved edges" say the same thing: never offer both.
    const roundish = labels.filter((label) => /\bround\b|curved/i.test(label));
    assert(roundish.length <= 1, `${where} offers two options that say the same thing: ${roundish.join(" / ")}.`);
  }
  if (task.mode === "compare" && task.shapes?.every((shape) => !shape.colour)) {
    const wrong = task.options.filter((option) => option.id !== task.correctOptionId);
    assert(!wrong.some((option) => /colou?r/i.test(option.label ?? "")), `${where} marks a true colour difference wrong.`);
  }
  const relative = /is (to the right of|to the left of|above|below) (.+)\?$/.exec(task.prompt);
  if (task.mode === "relative" && relative && task.landmarks) {
    const ref = task.landmarks.find((landmark) => landmark.label === relative[2]);
    assert(ref, `${where} names a place that is not on the map.`);
    const onSide = task.options.filter((option) => {
      const place = task.landmarks!.find((landmark) => landmark.id === option.id)!;
      return relative[1] === "to the right of" ? place.c > ref.c : relative[1] === "to the left of" ? place.c < ref.c : relative[1] === "above" ? place.r < ref.r : place.r > ref.r;
    });
    assert.deepEqual(onSide.map((option) => option.id), [task.correctOptionId], `${where} offers more than one place ${relative[1]} ${ref.label}.`);
  }
}

let tasks = 0;
for (const [lessonId, content] of Object.entries(LEVEL_TWO_LESSON_CONTENT)) {
  const taskSet = content.createTaskSet();
  const generators = [taskSet.teaching, ...taskSet.activities];
  for (let round = 0; round < ROUNDS; round += 1) {
    generators.forEach((generate, slot) => {
      tasks += 1;
      checkTask(generate() as unknown as Task, slot ? `${lessonId} activity ${slot}` : `${lessonId}`);
    });
  }
}

const quizzes = [buildLevelTwoWeek1VoyageQuiz, buildLevelTwoWeek2VoyageQuiz, buildLevelTwoWeek3VoyageQuiz, buildLevelTwoWeek4VoyageQuiz, buildLevelTwoWeek5VoyageQuiz, buildLevelTwoWeek6VoyageQuiz, buildLevelTwoWeek7VoyageQuiz];
quizzes.forEach((build, index) => {
  const seen = new Map<string, number>();
  build().forEach((task, question) => {
    tasks += 1;
    checkTask(task as unknown as Task, `Week ${index + 1} quiz`);
    const key = starpathQuestionKey(task);
    assert(!seen.has(key), `Week ${index + 1} quiz Question ${question + 1} repeats Question ${(seen.get(key) ?? 0) + 1}: "${(task as unknown as Task).prompt}"`);
    seen.set(key, question);
  });
});

for (const [create, axis] of [[createNextToTaskSet, /to the (left|right) of/], [createAboveBelowTaskSet, /is (above|below)/]] as const) {
  const taskSet = create();
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const generate of taskSet.activities) {
      const prompt = (generate() as unknown as Task).prompt;
      assert.match(prompt, axis, `"${prompt}" is off the lesson's axis.`);
    }
  }
}


// Trace the shape (Weeks 1-4 lessons, and the quiz review picture): every shape a task shows traces
// all the way round by finger and by taps, numbers exactly its own sides, and the finished trace
// tells the same story as the answer: curved glows orange, the side count matches, parallel sides
// get rails only when the shape has them.
type FeatureTask = Extract<PracticeTask, { kind: "starpathShapeFeature" }>;
const traceSeen = new Set<string>();
function checkTrace(task: FeatureTask, where: string) {
  const shapeIds = task.shapes.length ? task.shapes.map((shape) => shape.id) : task.options.map((option) => option.shapeId!);
  for (const id of shapeIds) {
    const shape = getL2Shape(id);
    const outline = traceOutline(id);
    let finger = 0;
    for (let step = 1; step <= 120; step += 1) finger = advanceTrace(outline, finger, pointAt(outline, (outline.total * step) / 120));
    assert.equal(finger, outline.total, `${where}: a finger round the ${shape.label} does not finish the trace.`);
    let taps = 0;
    for (let at = 0; at < outline.total; taps += 1) at = nextStop(outline, at);
    assert.equal(taps, shape.curved ? 4 : shape.sides, `${where}: tapping round the ${shape.label} takes ${taps} taps.`);
    assert.equal(sidesTraced(outline, outline.total), shape.sides, `${where}: the ${shape.label} numbers ${sidesTraced(outline, outline.total)} sides, not ${shape.sides}.`);
    assert.equal(outline.curved, shape.curved, `${where}: the ${shape.label} trail would glow the wrong colour.`);
    assert.equal(parallelSidePairs(outline).length, shape.parallelPairs, `${where}: the ${shape.label} shows the wrong number of parallel pairs.`);
    traceSeen.add(id);
  }
  if (task.shapes.length !== 1) return;
  const outline = traceOutline(task.shapes[0]!.id);
  const shown = traceStatus(outline, task.mode, outline.total, null);
  if (task.mode === "edge") assert.equal(task.correctOptionId === "curved", outline.curved, `${where}: the trace says "${shown}" but the answer is ${task.correctOptionId}.`);
  if (task.mode === "sides") assert.equal(task.options.find((option) => option.id === task.correctOptionId)!.label, `${sidesTraced(outline, outline.total)} sides`, `${where}: the trace numbers a different count from the answer.`);
  if (task.mode === "parallel") assert.equal(task.correctOptionId === "yes", parallelSidePairs(outline).length > 0, `${where}: the rails disagree with the answer.`);
}
for (const [lessonId, content] of Object.entries(LEVEL_TWO_LESSON_CONTENT)) {
  const taskSet = content.createTaskSet();
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const generate of taskSet.activities) {
      const task = generate() as PracticeTask;
      if (task.kind === "starpathShapeFeature") checkTrace(task, `${lessonId} round ${round + 1}`);
    }
  }
}
[buildLevelTwoWeek1VoyageQuiz, buildLevelTwoWeek2VoyageQuiz, buildLevelTwoWeek3VoyageQuiz, buildLevelTwoWeek4VoyageQuiz].forEach((build, index) => {
  build().forEach((task, question) => { if (task.kind === "starpathShapeFeature") checkTrace(task, `Week ${index + 1} quiz Question ${question + 1}`); });
});
assert.equal(traceSeen.size, 8, `Trace the shape: only ${traceSeen.size} of the 8 Level 2 shapes were checked.`);

for (const [where, answers] of twoChoiceAnswers) {
  // Two-choice answers (straight/curved, yes/no) come out near even and never run four alike.
  for (const answer of answers.length >= 10 ? new Set(answers) : []) {
    const share = answers.filter((value) => value === answer).length / answers.length;
    assert(share <= 0.65, `${where}: "${answer}" is right on ${Math.round(share * 100)}% of two-choice questions.`);
  }
  answers.forEach((answer, index) => assert(index < 3 || answers.slice(index - 3, index + 1).some((value) => value !== answer), `${where}: "${answer}" is right four times running.`));
}
assert(debugCorruptions.size >= 3, `Test and Fix breaks a step the same way every time: ${[...debugCorruptions].join(", ")}.`);
console.log(`Starpath Level 2 lessons and weekly quizzes: ${Object.keys(LEVEL_TWO_LESSON_CONTENT).length} lessons, ${tasks} generated tasks; options distinct and answered, Australian shape names, no true colour difference marked wrong, one place on the asked side of the map, no repeated quiz questions; every shape traces round and the trace agrees with the answer.`);

// LATER-111: parallel sides are asked only of shapes with straight sides (never "Does this circle have parallel sides?").
{
  const { parallelYesNoTask } = await import("../data/activities/starpath/level2/shapeWeeks");
  for (let round = 0; round < 16; round++) {
    const task = parallelYesNoTask(round, round) as { prompt: string };
    assert(!/\b(circle|oval)\b/.test(task.prompt), `Round ${round} asks a curved shape about parallel sides: "${task.prompt}".`);
  }
  console.log("Level 2 parallel-sides questions ask only about shapes with straight sides.");
}
