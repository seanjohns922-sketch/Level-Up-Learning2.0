import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { isPracticeTaskSafe } from "@/lib/task-safety";

/**
 * How a lesson avoids showing the same question, or the same target, twice in a short run. PracticeRunner
 * keeps the recent keys; a candidate that repeats one is rerolled, up to NEXT_TASK_REROLLS times. Kept
 * outside the component so the real lesson sequence can be run in a test (scripts/audit-level5-park-rotation.ts).
 */
export const RECENT_TASK_WINDOW = 6;
export const NEXT_TASK_REROLLS = 8;

export type RecentLessonTasks = { tasks: string[]; targets: string[] };
export type LessonTaskContext = { secondsLeft: number; totalSeconds: number; elapsedSeconds: number; difficulty: Difficulty };

type Scalar = string | number | boolean | null;

function normalizeScalar(value: unknown): Scalar | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value === null) return null;
  return undefined;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableSerialize(entry)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries
      .map(([key, entry]) => `${key}:${stableSerialize(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function buildPracticeTaskRepeatKey(task: PracticeTask) {
  const keyData: Record<string, unknown> = { kind: task.kind };
  for (const [key, rawValue] of Object.entries(task as Record<string, unknown>)) {
    if (
      key === "feedback" ||
      key === "introPrompt" ||
      key === "speakText" ||
      key === "difficulty"
    ) {
      continue;
    }
    if (key === "prompt") {
      const promptValue = normalizeScalar(rawValue);
      if (promptValue !== undefined) keyData.prompt = promptValue;
      continue;
    }
    if (key === "config") {
      continue;
    }
    const scalarValue = normalizeScalar(rawValue);
    if (scalarValue !== undefined) {
      keyData[key] = scalarValue;
      continue;
    }
    if (Array.isArray(rawValue)) {
      keyData[key] = rawValue;
      continue;
    }
    if (rawValue && typeof rawValue === "object") {
      keyData[key] = rawValue;
    }
  }
  return stableSerialize(keyData);
}

export function buildPracticeTaskTargetKey(task: PracticeTask) {
  const targetFields = [
    "targetNumber",
    "target",
    "count",
    "answer",
    "total",
    "start",
    "shownNumeral",
    "shownQuantity",
  ] as const;
  const parts: string[] = [task.kind];
  const scene = (task as Record<string, unknown>).scene;
  if (typeof scene === "string" && scene.trim()) {
    parts.push(`scene:${scene}`);
  }
  // A count with half squares (only Level 4's "Part Units", Week 5 Lesson 1) is its own target, not a repeat of a
  // whole-square count: without this, "Part Units" was always rerolled away after "Count the Squares".
  const halfCells = (task as Record<string, unknown>).halfCells;
  if (Array.isArray(halfCells) && halfCells.length) {
    parts.push(`halves:${halfCells.length}`);
  }
  for (const field of targetFields) {
    const value = (task as Record<string, unknown>)[field];
    if (typeof value === "number") {
      parts.push(`${field}:${value}`);
    }
  }
  if (task.kind === "order3") {
    parts.push(`numbers:${[...task.numbers].sort((a, b) => a - b).join("-")}`);
    parts.push(`direction:${task.direction}`);
  }
  if (task.kind === "groundSequence") {
    parts.push(`sequence:${task.sequence.join("-")}`);
  }
  return parts.join("|");
}

/** The next task to show: the first candidate that is safe and not a recent repeat, else the first safe one. */
export function pickLessonTask(
  getTask: (ctx: LessonTaskContext) => PracticeTask,
  ctx: LessonTaskContext,
  recent: RecentLessonTasks,
): PracticeTask | null {
  let fallbackTask: PracticeTask | null = null;
  for (let attempt = 0; attempt < NEXT_TASK_REROLLS; attempt += 1) {
    const candidate = getTask(ctx);
    if (!isPracticeTaskSafe(candidate)) {
      continue;
    }
    candidate.difficulty = ctx.difficulty;
    // A step of a sequence (decide, then solve the same garden) is shown in order, never rerolled away.
    if (candidate.inSequence) return candidate;
    const repeatKey = buildPracticeTaskRepeatKey(candidate);
    const targetKey = buildPracticeTaskTargetKey(candidate);
    if (!fallbackTask) fallbackTask = candidate;
    const repeatedTask = recent.tasks.includes(repeatKey);
    const repeatedTarget = recent.targets.includes(targetKey);
    if (repeatedTask || repeatedTarget) {
      continue;
    }
    return candidate;
  }
  const emergency = fallbackTask ?? getTask(ctx);
  return isPracticeTaskSafe(emergency) ? emergency : null;
}

/** The recent keys once `task` has been shown. */
export function rememberLessonTask(recent: RecentLessonTasks, task: PracticeTask): RecentLessonTasks {
  return {
    tasks: [buildPracticeTaskRepeatKey(task), ...recent.tasks].slice(0, RECENT_TASK_WINDOW),
    targets: [buildPracticeTaskTargetKey(task), ...recent.targets].slice(0, RECENT_TASK_WINDOW),
  };
}
