import type { PracticeTask } from "@/data/activities/year1/practice-task";
import {
  buildLevelOneWeek1QuizBank,
  buildLevelOneWeek2QuizBank,
  buildLevelOneWeek3QuizBank,
  buildLevelOneWeek4QuizBank,
  buildLevelOneWeek5QuizBank,
  buildLevelOneWeek6QuizBank,
  buildLevelOneWeek7QuizBank,
} from "./quizTasks";

const LEVEL_ONE_QUIZ_BANKS: Record<number, (attempt: number) => PracticeTask[]> = {
  1: buildLevelOneWeek1QuizBank,
  2: buildLevelOneWeek2QuizBank,
  // Week 3's quiz is a hand-built set of pictures, so every attempt gets it until new pictures are drawn.
  3: () => buildLevelOneWeek3QuizBank(),
  4: buildLevelOneWeek4QuizBank,
  5: buildLevelOneWeek5QuizBank,
  6: buildLevelOneWeek6QuizBank,
  7: buildLevelOneWeek7QuizBank,
};

/** A Level 1 Voyage Quiz for one attempt (X2): each retake draws its own questions; attempt 0 is the fixed quiz. */
export function buildLevelOneVoyageQuiz(week: number, attempt = 0): PracticeTask[] {
  const build = LEVEL_ONE_QUIZ_BANKS[week];
  if (!build) throw new Error(`[StarpathLevel1Quiz] No Voyage Quiz for Week ${week}.`);
  return build(attempt);
}
