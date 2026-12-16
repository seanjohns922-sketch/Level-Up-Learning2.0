import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createSameFeatureTaskSet, createWhatIsDifferentTaskSet, createCompareChallengeTaskSet } from "./shapeWeeks";
export function buildLevelTwoWeek4VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createSameFeatureTaskSet(), createWhatIsDifferentTaskSet(), createCompareChallengeTaskSet())
    .map((task, index) => Object.assign(task, { target: index + 1 }));
}
