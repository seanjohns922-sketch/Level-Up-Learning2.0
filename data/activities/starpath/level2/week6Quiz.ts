import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createNextToTaskSet, createAboveBelowTaskSet, createPositionDetectiveTaskSet } from "./week4StarMaps";
export function buildLevelTwoWeek6VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createNextToTaskSet(), createAboveBelowTaskSet(), createPositionDetectiveTaskSet());
}
