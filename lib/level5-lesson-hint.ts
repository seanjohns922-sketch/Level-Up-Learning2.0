import type { PracticeTask } from "@/data/activities/year1/practice-task";

/**
 * Lesson hint bars show a method line only, what to look at, never the result (Level 5 always; other levels until
 * the child answers, see methodHintBeforeAnswer).
 *
 * A task's feedback is never read here. Its "correct" line names the answer, and its "wrong" line is the
 * full worked explanation for the wrong-answer sheet ("Gold came up 20 times out of all 36 results"), so
 * showing either before an answer hands the answer over. A task gives its own method line in `hint`;
 * without one, the bar falls back to a general method line.
 */
export const LEVEL5_METHOD_HINT = "Read the question, look closely at the picture, then test each choice.";

/** A Level 5 lesson: the lesson ids of every realm start "y5-". */
export const isLevel5LessonId = (lessonId: string | null | undefined) => /^y5-/.test(lessonId ?? "");

/** The method line for the Level 5 hint bar. */
export function level5LessonHint(task: PracticeTask): string {
  const method = "hint" in task && typeof task.hint === "string" ? task.hint.trim() : "";
  return method || LEVEL5_METHOD_HINT;
}

/**
 * Every other level, before an answer: the same method line, so pressing Hint never shows the "Correct…" line that
 * names the answer (X-ALL-J02). Other levels' `hint` lines were not all written as method lines, so one that names
 * the answer gives way to the general line. After an answer the bar shows the task's feedback as before.
 */
export function methodHintBeforeAnswer(task: PracticeTask): string {
  const method = level5LessonHint(task);
  const fields = task as { answer?: unknown; correctOption?: unknown; correctAnswer?: unknown };
  const answer = String(fields.answer ?? fields.correctOption ?? fields.correctAnswer ?? "").trim();
  return answer && method !== LEVEL5_METHOD_HINT && method.toLowerCase().includes(answer.toLowerCase()) ? LEVEL5_METHOD_HINT : method;
}
