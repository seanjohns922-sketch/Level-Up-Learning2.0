import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createReadingAMapTaskSet, createWhatIsHereTaskSet, createMapReadingChallengeTaskSet } from "./week4StarMaps";
export function buildLevelTwoWeek5VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createReadingAMapTaskSet(), createWhatIsHereTaskSet(), createMapReadingChallengeTaskSet());
}
