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

/** Column graphs are built by dragging at Levels 2, 3 and 4 (lessons and weekly quizzes). */
export const DRAG_BAR_LEVELS: readonly number[] = [2, STATISTICA_HANDS_ON_LEVEL, 4];

/** True when this task, at this lesson level, builds its columns by dragging the bars. */
export function dragBarsAt(level: number | null, task: PracticeTask): boolean {
  return level != null && DRAG_BAR_LEVELS.includes(level) && dragBarsTask(task);
}

/** Where a dragged bar settles: the nearest whole step (1 unless the task counts in bigger steps), from 0 to the top of the scale. */
export function snapBar(units: number, step: number, max: number): number {
  const snapped = Math.round(units / step) * step;
  return Math.max(0, Math.min(max, snapped));
}
