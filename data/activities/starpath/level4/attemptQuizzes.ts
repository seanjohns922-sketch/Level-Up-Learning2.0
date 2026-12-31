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
  // Of the first draws with fifteen different questions, the one sharing the fewest with the fixed quiz:
  // the pictures and boards are few, so a later attempt still shares some.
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
