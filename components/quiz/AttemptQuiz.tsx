"use client";

import { useCallback } from "react";
import StarpathVoyageQuiz, { type StarpathVoyageQuizMeta } from "@/components/starpath/StarpathVoyageQuiz";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildLevelOneVoyageQuiz } from "@/data/activities/starpath/level1/voyageQuiz";
import { buildLevelFiveVoyageQuiz } from "@/data/activities/starpath/level5/weeklyQuizzes";
import { buildStatisticaLevel1WeeklyQuiz } from "@/data/activities/statistica/level1";
import { buildStatisticaLevel5WeeklyQuiz } from "@/data/activities/statistica/level5";
import { buildLevelFourVoyageQuiz } from "@/data/activities/starpath/level4/attemptQuizzes";
import { buildStatisticaLevel4WeeklyQuiz } from "@/data/activities/statistica/level4";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";

type BuildQuiz = (week: number, attempt: number) => PracticeTask[];

/**
 * Weekly quizzes that draw their own questions for each attempt, so a retake checks the skill rather
 * than memory (approved X2). Each attempt's questions are fixed by its number, which the quiz saves,
 * so a resume restores the same questions. Attempt 0 is the fixed quiz the tests and teacher review use.
 * The quiz pages choose these levels: Starpath and Statistica Levels 1, 4 and 5, and Pattern Peaks Level 4.
 */
const ATTEMPT_QUIZZES: Record<"space" | "statistics" | "pattern", Partial<Record<number, BuildQuiz>>> = {
  space: { 1: buildLevelOneVoyageQuiz, 4: buildLevelFourVoyageQuiz, 5: buildLevelFiveVoyageQuiz },
  statistics: { 1: (week, attempt) => buildStatisticaLevel1WeeklyQuiz(week, attempt) ?? [], 4: buildStatisticaLevel4WeeklyQuiz, 5: buildStatisticaLevel5WeeklyQuiz },
  pattern: { 4: (week, attempt) => getPatternPeaksWeeklyQuizTasks(4, week, attempt) ?? [] },
};

export default function AttemptQuiz({ realm, level, quiz }: { realm: keyof typeof ATTEMPT_QUIZZES; level: number; quiz: StarpathVoyageQuizMeta }) {
  const buildTasks = useCallback((attempt: number) => {
    const build = ATTEMPT_QUIZZES[realm][level];
    if (!build) throw new Error(`[AttemptQuiz] No per-attempt quiz for ${realm} Level ${level}.`);
    return build(quiz.week, attempt);
  }, [realm, level, quiz.week]);
  return <StarpathVoyageQuiz realm={realm} quiz={quiz} buildTasks={buildTasks} />;
}
