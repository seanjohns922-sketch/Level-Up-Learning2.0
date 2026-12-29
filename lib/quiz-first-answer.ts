import type { RecordedReviewAnswer } from "@/lib/practice-task-answer";

/** One hands-on or lesson-activity quiz answer. `review` stays on the device: it is shown in the quiz review only. */
export type QuizActivityResult = { attempted: boolean; correct: boolean; answered?: boolean; response?: string; review?: RecordedReviewAnswer };

type QuizActivityResults = Readonly<Record<string, QuizActivityResult>>;

/**
 * A hands-on weekly quiz question keeps the child's first answer. Many cards let a child try again
 * after a wrong answer, as lessons do; in a quiz that retry must not replace the wrong answer, so the
 * first answer is the one scored and reviewed.
 */
export function recordFirstQuizAnswer(results: QuizActivityResults, questionId: string, answer: { correct: boolean; review?: RecordedReviewAnswer }): QuizActivityResults {
  if (results[questionId]?.answered) return results;
  return { ...results, [questionId]: { attempted: true, answered: true, correct: answer.correct, ...(answer.review ? { review: answer.review } : {}) } };
}

/** The child has started working on a card (a Ground build card) but has not answered it yet. */
export function recordQuizInteraction(results: QuizActivityResults, questionId: string): QuizActivityResults {
  if (results[questionId]?.attempted) return results;
  return { ...results, [questionId]: { attempted: true, correct: false } };
}
