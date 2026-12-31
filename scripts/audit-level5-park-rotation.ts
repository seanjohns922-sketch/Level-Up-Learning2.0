import assert from "node:assert/strict";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { resetY5MeasurelandsLessonSessionState, resolveY5MeasurelandsLessonTask } from "@/data/activities/year5Measurelands/registry";
import { pickLessonTask, rememberLessonTask, type LessonTaskContext, type RecentLessonTasks } from "@/lib/lesson-task-repeats";

// Level 5 Measurelands Week 8 park missions (ML5-13): gate, roll and two pens come round evenly in real
// lessons. The round-2 recheck saw gate x6, roll x2 and two pens x2 in ten live missions: every park
// mission shares one target key, so the lesson rerolled a mission that followed another within six
// tasks, and each reroll still used up a step from the shared rotation. This runs the real lesson
// sequence (the same task picker PracticeRunner uses, with its repeat window) and counts the types.
type ParkTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
const ctx: LessonTaskContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" };

/** One lesson, as PracticeRunner runs it: pick a task past the recent repeats, show it, remember it. */
function playLesson(lessonId: string, parkMissions: number) {
  resetY5MeasurelandsLessonSessionState();
  let recent: RecentLessonTasks = { tasks: [], targets: [] };
  const getTask = () => resolveY5MeasurelandsLessonTask(lessonId, ctx.difficulty)!;
  const steps: string[] = [];
  for (let shown = 0; steps.length < parkMissions && shown < parkMissions * 12; shown += 1) {
    const task = pickLessonTask(getTask, ctx, recent);
    assert(task, `${lessonId}: no task`);
    const park = (task as ParkTask).parkStep;
    if (task.kind === "perimeterCalc" && park) steps.push(park.step);
    recent = rememberLessonTask(recent, task);
  }
  assert.equal(steps.length, parkMissions, `${lessonId}: only ${steps.length} park missions in ${parkMissions * 12} tasks`);
  return steps;
}

const LESSONS = ["y5-measurement-w8-l1", "y5-measurement-w8-l2", "y5-measurement-w8-l3"];
const TYPES = ["gate", "roll", "twoPens"] as const;
const totals: Record<string, number> = { gate: 0, roll: 0, twoPens: 0 };
let worst = 0;
for (let run = 0; run < 400; run += 1) {
  for (const lessonId of LESSONS) {
    // The step bag lasts across lessons, so a lesson can start part-way through it: play a short lesson first.
    const earlier = run % 3;
    if (earlier) playLesson(LESSONS[(run + 1) % 3]!, earlier);
    const steps = playLesson(lessonId, 9);
    const counts = TYPES.map((type) => steps.filter((step) => step === type).length);
    for (const [index, type] of TYPES.entries()) totals[type]! += counts[index]!;
    worst = Math.max(worst, ...counts.map((count) => Math.abs(count - 3)));
    // Over 9 park missions each type appears about 3 times: never fewer than 2 or more than 4.
    assert(counts.every((count) => count >= 2 && count <= 4), `${lessonId}: 9 park missions gave ${TYPES.map((type, index) => `${type} x${counts[index]}`).join(", ")} (${steps.join(", ")})`);
    // And one type never runs three times in a row.
    for (let index = 2; index < steps.length; index += 1) assert(!(steps[index] === steps[index - 1] && steps[index] === steps[index - 2]), `${lessonId}: three ${steps[index]} missions in a row (${steps.join(", ")})`);
  }
}
const all = totals.gate! + totals.roll! + totals.twoPens!;
for (const type of TYPES) assert(Math.abs(totals[type]! / all - 1 / 3) < 0.02, `park ${type} is ${((100 * totals[type]!) / all).toFixed(1)}% of missions`);
console.log(`Level 5 park missions: 1,200 lessons of 9 missions, each type 2 to 4 times (most off 3: ${worst}); overall gate ${totals.gate}, roll ${totals.roll}, two pens ${totals.twoPens}.`);
