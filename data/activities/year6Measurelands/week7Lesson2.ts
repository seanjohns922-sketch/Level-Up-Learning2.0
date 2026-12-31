import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { unitThenSolve, efficientSolve, gaugeUnit, GAUGE_UNIT_COUNT, shuffle } from "@/data/activities/year6Measurelands/week7Common";
import { distinctQuizTasks } from "@/data/activities/year6Measurelands/quizUtils";

// ── Measurelands · Level 6 · Week 7 · Lesson 2 — "Optimise the Solution" ───────
// Choose the right unit or the smartest first step, then solve.
//   A. right unit     — choose the unit the answer is in, then work it out.
//   B. most efficient — choose the smartest first step, then work it out.
//   C. Gauge's unit   — his number is right, but name what is wrong with its unit.

type LessonMemory = { cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<() => PracticeTask> = [unitThenSolve, efficientSolve, gaugeUnit];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY6MeasurelandsWeek7Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const task = ROTATION[memory.cursor % ROTATION.length]!();
  memory.cursor += 1;
  return task;
}

export function resetY6MeasurelandsWeek7Lesson2TaskSessionState() {
  lessonMemory.clear();
}

// The quiz shows Professor Gauge's finished answer with no strategy chips, and the child names what went wrong.
// Five different scenarios (rug, track, buckets, boxes, bus trip), so none repeats.
export function buildY6MeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  return distinctQuizTasks(shuffle(Array.from({ length: GAUGE_UNIT_COUNT }, (_, i) => i)).slice(0, 5).map((job) => () => gaugeUnit(job)));
}
