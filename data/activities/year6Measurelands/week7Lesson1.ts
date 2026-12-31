import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { areaOrPerimeterSolve, convertThenSolve, gaugeStrategy, gaugeConvert } from "@/data/activities/year6Measurelands/week7Common";
import { distinctQuizTasks } from "@/data/activities/year6Measurelands/quizUtils";

// ── Measurelands · Level 6 · Week 7 · Lesson 1 — "Choose the Strategy" ─────────
// Read a Year 6 problem, choose the maths, then solve it.
//   A. area or perimeter   — choose which, then work it out.
//   B. convert, then solve — change to one unit first, then divide.
//   C. Gauge's choice      — name the maths he got wrong.
//   D. Gauge's division    — he divided before changing to one unit.

type LessonMemory = { cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<() => PracticeTask> = [areaOrPerimeterSolve, convertThenSolve, gaugeStrategy, gaugeConvert];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY6MeasurelandsWeek7Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const task = ROTATION[memory.cursor % ROTATION.length]!();
  memory.cursor += 1;
  return task;
}

export function resetY6MeasurelandsWeek7Lesson1TaskSessionState() {
  lessonMemory.clear();
}

// The quiz shows Professor Gauge's finished answer with no strategy chips, and the child names what went wrong.
export function buildY6MeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  return distinctQuizTasks([
    () => gaugeStrategy(),
    () => gaugeConvert(),
    () => gaugeStrategy(),
    () => gaugeConvert(),
    () => gaugeStrategy(),
  ]);
}
