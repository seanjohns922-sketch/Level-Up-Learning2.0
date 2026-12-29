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
