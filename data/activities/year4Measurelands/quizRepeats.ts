import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { measurelandsShownKey } from "@/data/activities/year2Measurelands/quizUtils";

// Level 4 Measurelands weekly quizzes: no question may come back in the same quiz, either inside one
// lesson's five slots or across the week's three lessons. Two questions count as the same when the child
// would measure or name the same thing: layout-only fields (how long the ruler is drawn, how an angle is
// turned on the page, how long its arms are) and the wording around it do not make a new question.
const MAX_DRAWS = 60;
const LAYOUT_FIELDS = new Set(["rulerCm", "rot", "arm1", "arm2", "id", "correctId", "prompt", "speakText", "badgeLabel", "feedback", "options", "differenceOptions"]);

function stripLayout(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripLayout);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([field]) => !LAYOUT_FIELDS.has(field)).map(([field, inner]) => [field, stripLayout(inner)]));
  }
  return value;
}

/** What is measured or named in a question. A single ruler object is keyed by what it is and how long it is. */
export function y4MeasurelandsQuestionKey(task: PracticeTask): string {
  if (task.kind === "rulerMeasure" && task.object && task.scene !== "whichRuler") {
    return `ruler|${task.object.label}|${task.object.lengthCm}|${task.object.startCm ?? 0}`;
  }
  return measurelandsShownKey(stripLayout(task));
}

function hasRepeat(tasks: readonly PracticeTask[], seen: ReadonlySet<string>): boolean {
  const keys = new Set(seen);
  for (const task of tasks) {
    const key = y4MeasurelandsQuestionKey(task);
    if (keys.has(key)) return true;
    keys.add(key);
  }
  return false;
}

/** Redraw one lesson's quiz slots until none repeats another, or one already used earlier in the week. */
export function y4WithoutRepeats(build: () => PracticeTask[], seen: ReadonlySet<string> = new Set()): PracticeTask[] {
  let tasks = build();
  for (let draw = 1; draw < MAX_DRAWS && hasRepeat(tasks, seen); draw += 1) tasks = build();
  return tasks;
}

/** The week's lesson contributions, each drawn so it repeats nothing from an earlier lesson. */
export function y4WeekWithoutRepeats(builders: ReadonlyArray<() => PracticeTask[]>): PracticeTask[][] {
  const seen = new Set<string>();
  return builders.map((build) => {
    const tasks = y4WithoutRepeats(build, seen);
    tasks.forEach((task) => seen.add(y4MeasurelandsQuestionKey(task)));
    return tasks;
  });
}
