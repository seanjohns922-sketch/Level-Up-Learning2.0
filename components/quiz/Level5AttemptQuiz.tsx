"use client";

import { useCallback } from "react";
import StarpathVoyageQuiz, { type StarpathVoyageQuizMeta } from "@/components/starpath/StarpathVoyageQuiz";
import { buildLevelFiveVoyageQuiz } from "@/data/activities/starpath/level5/weeklyQuizzes";
import { buildStatisticaLevel5WeeklyQuiz } from "@/data/activities/statistica/level5";

/**
 * Level 5 weekly quizzes that draw their own questions for each attempt, so a retake checks the skill
 * rather than memory (approved X2). Each attempt's questions are fixed by its number, which the quiz
 * saves, so a resume restores the same questions.
 */
const LEVEL5_ATTEMPT_QUIZZES = {
  space: buildLevelFiveVoyageQuiz,
  statistics: buildStatisticaLevel5WeeklyQuiz,
} as const;

export type Level5AttemptQuizRealm = keyof typeof LEVEL5_ATTEMPT_QUIZZES;

export default function Level5AttemptQuiz({ realm, quiz }: { realm: Level5AttemptQuizRealm; quiz: StarpathVoyageQuizMeta }) {
  const buildTasks = useCallback((attempt: number) => LEVEL5_ATTEMPT_QUIZZES[realm](quiz.week, attempt), [realm, quiz.week]);
  return <StarpathVoyageQuiz realm={realm} quiz={quiz} buildTasks={buildTasks} />;
}
