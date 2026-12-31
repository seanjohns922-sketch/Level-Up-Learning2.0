import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { investigateTask, anyWhich, anyMistake, choose, type AngleDiagramType } from "@/data/activities/year6Measurelands/week6Common";
import { distinctQuizTasks } from "@/data/activities/year6Measurelands/quizUtils";

// ── Measurelands · Level 6 · Week 6 · Lesson 3 — "Angle Investigations" ────────
// (Enrichment; foundation for Year 7 AC9M7SP03.) Engineering diagrams combining
// 180° and 360° reasoning. Reason, don't measure.
//   A. investigate — missing angle in a real structure (type it).
//   B. which       — which answer is correct?
//   C. mistake     — spot the reasoning error.
// Every round of three has one crossing-lines item (vertically opposite angles), in a different slot
// each round, so a child meets two lines crossing every third item.

type LessonMemory = { cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<(type: AngleDiagramType) => PracticeTask> = [investigateTask, anyWhich, anyMistake];
const lineOrPoint = (): AngleDiagramType => choose(["line", "point"] as const);

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY6MeasurelandsWeek6Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const slot = memory.cursor % ROTATION.length, round = Math.floor(memory.cursor / ROTATION.length);
  const task = ROTATION[slot]!(slot === round % ROTATION.length ? "cross" : lineOrPoint());
  memory.cursor += 1;
  return task;
}

export function resetY6MeasurelandsWeek6Lesson3TaskSessionState() {
  lessonMemory.clear();
}

// Two of the five are crossing lines, as the lesson practises them.
export function buildY6MeasurelandsWeek6Lesson3QuizTasks(): PracticeTask[] {
  return distinctQuizTasks([
    () => investigateTask("cross"),
    () => anyWhich(lineOrPoint()),
    () => anyMistake(),
    () => investigateTask(lineOrPoint()),
    () => anyWhich("cross"),
  ]);
}
