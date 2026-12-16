import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createOppositeSidesTaskSet, createParallelTracksTaskSet, createParallelChallengeTaskSet } from "./shapeWeeks";
export function buildLevelTwoWeek3VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createOppositeSidesTaskSet(), createParallelTracksTaskSet(), createParallelChallengeTaskSet())
    .map((task, index) => Object.assign(task, { target: index + 1 }));
}
