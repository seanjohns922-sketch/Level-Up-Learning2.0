import type { PracticeTask } from "@/data/activities/year1/practice-task";

// What a student sees: the same scene with the same numbers or scenario counts as a repeat,
// whatever order the options were shuffled into. Feedback text is ignored.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => JSON.stringify(canonical(item))).sort();
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "feedback").sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]));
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
