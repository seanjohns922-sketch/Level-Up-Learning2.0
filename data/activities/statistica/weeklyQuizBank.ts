import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildStatisticaLevel1WeeklyQuiz } from "@/data/activities/statistica/level1";
import { getStatisticaLevel2QuizTasks } from "@/data/activities/statistica/level2";
import { getStatisticaLevel3QuizTasks } from "@/data/activities/statistica/level3";
import { buildStatisticaLevel4WeeklyQuiz } from "@/data/activities/statistica/level4";
import { buildStatisticaLevel5WeeklyQuiz } from "@/data/activities/statistica/level5";
import { buildStatisticaLevel6QuizTask } from "@/data/activities/statistica/level6";

export type StatisticaQuizLevel = 1 | 2 | 3 | 4 | 5 | 6;

export function getStatisticaWeeklyQuizTasks(level: number, week: number): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 1 || level > 6 || !Number.isInteger(week) || week < 1 || week > 5) return null;
  if (level === 1) return buildStatisticaLevel1WeeklyQuiz(week);
  if (level === 2) return getStatisticaLevel2QuizTasks(week);
  if (level === 3) return getStatisticaLevel3QuizTasks(week);
  if (level === 4) return buildStatisticaLevel4WeeklyQuiz(week);
  if (level === 5) return buildStatisticaLevel5WeeklyQuiz(week);
  // Every level builds its quiz from its own lessons (level1.ts to level6.ts).
  return [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => buildStatisticaLevel6QuizTask(week, lesson, variant)),
  );
}

export const STATISTICA_WEEKLY_QUIZ_FORMS = ([1, 2, 3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5].map((week) => ({ level, week, tasks: getStatisticaWeeklyQuizTasks(level, week)! })),
);
