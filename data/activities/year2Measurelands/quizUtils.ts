import type { PracticeTask } from "@/data/activities/year1/practice-task";

// Level 2 Measurelands weekly quizzes draw each lesson's five questions at
// random, so now and then two lessons (or two slots of one lesson) land on the
// same question. Draw the quiz again until no question repeats.
const MAX_QUIZ_DRAWS = 50;
const UNSEEN_FIELDS = new Set(["target", "speakText", "feedback"]);

// Week 5 Lesson 3 has only three fraction pictures (halves, quarters, eighths)
// for its five slots, so those questions are allowed to repeat.
const REPEATABLE_KINDS = new Set<PracticeTask["kind"]>(["fractionTurn"]);

// What a child sees, ignoring the order of choices and pictures.
export function measurelandsShownKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(measurelandsShownKey).sort().join(",")}]`;
  if (value && typeof value === "object") {
    const fields = Object.entries(value)
      .filter(([field]) => !UNSEEN_FIELDS.has(field))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([field, inner]) => `${JSON.stringify(field)}:${measurelandsShownKey(inner)}`);
    return `{${fields.join(",")}}`;
  }
  return JSON.stringify(value);
}

export function measurelandsQuizRepeats(quiz: readonly PracticeTask[]): PracticeTask[] {
  const seen = new Set<string>();
  return quiz.filter((task) => {
    if (REPEATABLE_KINDS.has(task.kind)) return false;
    const key = measurelandsShownKey(task);
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

/** A new random order of the items, so a quiz is not the same clocks or turns every attempt. */
export function shuffled<T>(items: readonly T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export function withoutRepeats(build: () => PracticeTask[]): PracticeTask[] {
  let quiz = build();
  for (let draw = 1; draw < MAX_QUIZ_DRAWS && measurelandsQuizRepeats(quiz).length > 0; draw += 1) {
    quiz = build();
  }
  return quiz;
}
