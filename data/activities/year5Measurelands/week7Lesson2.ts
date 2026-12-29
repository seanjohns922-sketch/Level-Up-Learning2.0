import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { constructTask, recordConstructTask, CONTEXTS, choose, shuffle } from "@/data/activities/year5Measurelands/week7Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 7 · Lesson 2 — "Construct Angles" (AC9M5M04) ──
// Now that they can read a protractor, they build angles with it.
//   A. build 45° — drag the arm to build a 45° angle.
//   B. build 120° — build a 120° angle.
//   C. engineer challenge — construct an angle for a bridge / roof / ramp / road.

type LessonMemory = { cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"build45" | "build120" | "challenge"> = ["build45", "build120", "challenge", "build45", "build120", "challenge"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY5MeasurelandsWeek7Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "build45") return constructTask(45, choose(CONTEXTS));
  if (activity === "build120") return constructTask(120, choose(CONTEXTS));
  return constructTask();
}

export function resetY5MeasurelandsWeek7Lesson2TaskSessionState() {
  lessonMemory.clear();
}

// The quiz builds five different angles, from 10° to 170° to the degree, with no target marker or live
// reading: the child reads the protractor to build each one and records it (L5-3).
const QUIZ_BUILD_ANGLES = Array.from({ length: 161 }, (_, index) => index + 10);
export function buildY5MeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => shuffle(QUIZ_BUILD_ANGLES).slice(0, 5).map(recordConstructTask));
}
