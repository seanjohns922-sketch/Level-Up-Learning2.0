import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount, quizAttemptRound, quizQuestionKey } from "@/lib/weekly-quiz-contract";
import { buildLevelFourWeek1VoyageQuiz, buildLevelFourWeek2VoyageQuiz, buildLevelFourWeek3VoyageQuiz } from "./compositeQuizzes";
import { buildLevelFourWeek4VoyageQuiz } from "./week4Quiz";
import { buildLevelFourWeek5VoyageQuiz } from "./week5Quiz";
import { buildLevelFourWeek6VoyageQuiz, buildLevelFourWeek7VoyageQuiz } from "./symmetryQuizzes";

const WEEKS: Record<number, (offset: number) => PracticeTask[]> = {
  1: buildLevelFourWeek1VoyageQuiz,
  2: buildLevelFourWeek2VoyageQuiz,
  3: buildLevelFourWeek3VoyageQuiz,
  4: buildLevelFourWeek4VoyageQuiz,
  5: buildLevelFourWeek5VoyageQuiz,
  6: buildLevelFourWeek6VoyageQuiz,
  7: buildLevelFourWeek7VoyageQuiz,
};

/**
 * Weeks 1 and 3 draw from twelve quiz pictures, so most draws share many questions with some other draw, and
 * a retake drawn the usual way often repeated the one before it. Their retakes take turns through these round
 * offsets instead: each offset's quiz shares at most 3 (Week 1) or 4 (Week 3, retakes 1 to 3) of its fifteen
 * questions with the fixed quiz and with the retakes before it (scripts/audit-level4-lesson-integrity.ts).
 */
const RETAKE_OFFSETS: Partial<Record<number, readonly number[]>> = {
  1: [5, 1, 4, 8, 9],
  3: [1, 6, 7, 10, 11],
};

/**
 * A Level 4 week's Voyage Quiz for one attempt (L4-ALL-J01): each attempt has its own fifteen questions,
 * the same on every build of that attempt, so a resumed quiz shows the questions its saved answers belong
 * to. Attempt 0 is the fixed quiz that tests and teacher review use. A draw that repeats a question
 * (compared as the child sees it) moves on to the next offset. Week 8 has the Post-Test instead.
 */
export function buildLevelFourVoyageQuiz(week: number, attempt = 0): PracticeTask[] {
  const build = WEEKS[week];
  if (!build) throw new Error(`[StarpathLevel4Quiz] No weekly quiz for Week ${week}.`);
  const fixed = build(0);
  if (attempt === 0) return fixed;
  const offsets = RETAKE_OFFSETS[week];
  if (offsets) {
    const turn = ((Math.trunc(attempt) - 1) % offsets.length + offsets.length) % offsets.length;
    return assertDistinct(assertWeeklyQuizQuestionCount(build(offsets[turn]!), `Starpath Level 4 Week ${week}`), week, attempt);
  }
  // Of the first draws with fifteen different questions, the one sharing the fewest with the fixed quiz.
  const asked = new Set(fixed.map(quizQuestionKey));
  let best: { tasks: PracticeTask[]; shared: number } | null = null;
  for (let draw = 0; draw < 12; draw += 1) {
    const tasks = build(quizAttemptRound(attempt) + draw * 97);
    const keys = tasks.map(quizQuestionKey);
    if (new Set(keys).size !== tasks.length) continue;
    const shared = keys.filter((key) => asked.has(key)).length;
    if (!best || shared < best.shared) best = { tasks, shared };
  }
  if (!best) throw new Error(`[StarpathLevel4Quiz] No draw of fifteen different questions (Week ${week}, attempt ${attempt}).`);
  return assertWeeklyQuizQuestionCount(best.tasks, `Starpath Level 4 Week ${week}`);
}

function assertDistinct(tasks: PracticeTask[], week: number, attempt: number): PracticeTask[] {
  if (new Set(tasks.map(quizQuestionKey)).size !== tasks.length) throw new Error(`[StarpathLevel4Quiz] Week ${week} attempt ${attempt} repeats a question.`);
  return tasks;
}
