// Statistica Level 3 hands-on rules: which tasks the child builds by dragging, and the plain rules the
// scenes follow. Kept free of React so the integrity scripts can check them against the lessons and quizzes.
// The question data itself is never changed: these rules only read it.
import type { PracticeTask } from "@/data/activities/year1/practice-task";

/** The level whose lessons and weekly quizzes get these scenes. Pre-tests and post-tests never do. */
export const STATISTICA_HANDS_ON_LEVEL = 3;

type GraphTask = Extract<PracticeTask, { kind: "statisticaGraph" }>;

/** "Build the column graph": each bar's top is dragged up to its frequency instead of tapped up with + and −. */
export function dragBarsTask(task: PracticeTask): task is GraphTask {
  return task.kind === "statisticaGraph" && task.mode === "build" && task.display === "columns";
}

/** Where a dragged bar settles: the nearest whole step (1 unless the task counts in bigger steps), from 0 to the top of the scale. */
export function snapBar(units: number, step: number, max: number): number {
  const snapped = Math.round(units / step) * step;
  return Math.max(0, Math.min(max, snapped));
}
