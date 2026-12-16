import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { distinctFifteenFrom } from "./quizUtils";
import { createFollowThePathTaskSet, createPlanAMissionTaskSet, createTestAndFixTaskSet } from "./navWeeks";
export function buildLevelTwoWeek7VoyageQuiz(): PracticeTask[] {
  return distinctFifteenFrom(createFollowThePathTaskSet(), createPlanAMissionTaskSet(), createTestAndFixTaskSet())
    .map((task, index) => Object.assign(task, { target: index + 1 }));
}
