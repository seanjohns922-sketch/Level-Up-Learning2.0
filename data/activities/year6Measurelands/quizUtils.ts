import type { PracticeTask } from "@/data/activities/year1/practice-task";

// What a student sees: the same scene with the same numbers or scenario counts as a repeat,
// whatever order the options were shuffled into. Feedback text is ignored, and so are the
// distractors: Level 6 answers are typed or dragged, so the shuffled choices are hidden and two
// tasks that differ only there look identical.
const IGNORED_KEYS = new Set(["feedback", "options", "reasonOptions"]);
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => JSON.stringify(canonical(item))).sort();
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !IGNORED_KEYS.has(key)).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]));
  }
  return value;
}

export function quizTaskKey(task: PracticeTask): string {
  return JSON.stringify(canonical(task));
}

/** Builds a lesson's weekly-quiz slots, redrawing any slot that would repeat an earlier question. */
export function distinctQuizTasks(makers: ReadonlyArray<() => PracticeTask>, tries = 30): PracticeTask[] {
  const seen = new Set<string>();
  return makers.map((make) => {
    let task = make();
    for (let attempt = 1; attempt < tries && seen.has(quizTaskKey(task)); attempt += 1) task = make();
    seen.add(quizTaskKey(task));
    return task;
  });
}

/**
 * Builds a whole weekly quiz from its three lesson blocks, redrawing a lesson block that would
 * repeat a question from an earlier lesson (Week 7's L1 and L2 blocks both draw the best-strategy
 * scenarios, so a lesson-only check let the same question appear twice).
 */
export function distinctWeekQuizTasks(builders: ReadonlyArray<() => PracticeTask[]>, tries = 30): PracticeTask[][] {
  const seen = new Set<string>();
  return builders.map((build) => {
    let tasks = build();
    for (let attempt = 1; attempt < tries && tasks.some((task) => seen.has(quizTaskKey(task))); attempt += 1) tasks = build();
    tasks.forEach((task) => seen.add(quizTaskKey(task)));
    return tasks;
  });
}
