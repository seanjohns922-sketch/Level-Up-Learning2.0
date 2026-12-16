import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createCountTheSidesTaskSet, createSidesSortTaskSet, createSidesChallengeTaskSet } from "./shapeWeeks";
export function buildLevelTwoWeek2VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createCountTheSidesTaskSet(), createSidesSortTaskSet(), createSidesChallengeTaskSet())
    .map((task, index) => Object.assign(task, { target: index + 1 }));
}
