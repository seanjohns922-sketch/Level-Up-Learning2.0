import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { repairLabelsTask, typeReferenceTask } from "./gridReference";

/** [offset] moves every round along for a later attempt's own questions (L4-ALL-J01); 0 is the fixed quiz. */
export function buildLevelFourWeek4VoyageQuiz(offset = 0): PracticeTask[] {
  const lessonOne = Array.from({ length: 5 }, (_, index) => typeReferenceTask(offset + index + 7, index + 1, false));
  const lessonTwo = Array.from({ length: 5 }, (_, index) => typeReferenceTask(offset + index + 19, index + 6, true));
  const lessonThree = Array.from({ length: 5 }, (_, index) => repairLabelsTask(offset + index + 32, index + 11));
  return assertWeeklyQuizQuestionCount([...lessonOne, ...lessonTwo, ...lessonThree], "Starpath Level 4 Week 4");
}
