export const WEEKLY_QUIZ_LESSON_COUNT = 3;
export const WEEKLY_QUIZ_QUESTIONS_PER_LESSON = 5;
export const WEEKLY_QUIZ_QUESTION_COUNT =
  WEEKLY_QUIZ_LESSON_COUNT * WEEKLY_QUIZ_QUESTIONS_PER_LESSON;

export function assertWeeklyQuizQuestionCount<T>(
  questions: T[],
  context: string
): T[] {
  if (questions.length !== WEEKLY_QUIZ_QUESTION_COUNT) {
    throw new Error(
      `[WeeklyQuiz] ${context} must contain exactly ${WEEKLY_QUIZ_QUESTION_COUNT} questions; received ${questions.length}.`
    );
  }

  return questions;
}

/**
 * A short fingerprint of a quiz's questions as the child sees them. A saved quiz is resumed only when
 * its fingerprint matches, so saved answers never sit under questions the child has not seen.
 */
export function weeklyQuizFingerprint(questions: readonly unknown[]): string {
  const text = JSON.stringify(questions);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${questions.length}:${(hash >>> 0).toString(36)}`;
}

/**
 * Fields that never tell two questions apart: their feedback, read-aloud text, target number and the
 * hidden id a Starpath net carries (two "Build a net" questions with different ids look the same).
 */
const NON_QUESTION_FIELDS = new Set(["feedback", "speakText", "target", "netId"]);

/**
 * A question's identity for repeat checks: everything the child does not see is left out, and answer
 * choices are compared in any order (the same choices shuffled are the same question).
 */
export function quizQuestionKey(question: object): string {
  const shown = Object.fromEntries(Object.entries(question).filter(([field]) => !NON_QUESTION_FIELDS.has(field)));
  for (const field of ["options", "textOptions"]) {
    const choices = shown[field];
    if (Array.isArray(choices)) shown[field] = choices.map((choice: unknown) => JSON.stringify(choice)).sort();
  }
  return JSON.stringify(shown);
}

/**
 * Draws a weekly quiz lesson by lesson, for quizzes whose lessons draw their questions at random. A lesson's
 * questions are drawn again (up to `attempts` times) while any of them repeats a question already in the quiz,
 * compared as the child sees it. A lesson with no repeat keeps its first draw.
 */
export function drawLessonsWithoutRepeats<T extends object>(lessons: ReadonlyArray<() => T[]>, attempts = 40): T[][] {
  const asked = new Set<string>();
  return lessons.map((draw) => {
    let questions = draw();
    for (let attempt = 1; attempt < attempts && repeatsAny(questions, asked); attempt += 1) questions = draw();
    for (const question of questions) asked.add(quizQuestionKey(question));
    return questions;
  });
}

function repeatsAny(questions: readonly object[], asked: ReadonlySet<string>): boolean {
  const keys = questions.map(quizQuestionKey);
  return new Set(keys).size !== keys.length || keys.some((key) => asked.has(key));
}

/**
 * The round offset a quiz attempt draws its questions from. Attempt 0 is the fixed quiz (tests and teacher
 * review); any other attempt number maps to one of 997 offsets, kept small so seeded generators stay exact.
 */
export function quizAttemptRound(attempt: number): number {
  return attempt === 0 ? 0 : 1009 * (1 + (Math.abs(Math.trunc(attempt)) % 997));
}
