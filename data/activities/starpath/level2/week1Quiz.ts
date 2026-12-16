import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createStraightOrCurvedTaskSet, createSortByEdgeTaskSet, createEdgeChallengeTaskSet } from "./shapeWeeks";
export function buildLevelTwoWeek1VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createStraightOrCurvedTaskSet(), createSortByEdgeTaskSet(), createEdgeChallengeTaskSet())
    .map((task, index) => Object.assign(task, { target: index + 1 }));
}
