import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { diagonalCompleteTask, horizontalCompleteTask, lineCreateTask, lineRepairTask, lineTestTask, rotationCompleteTask, rotationCreateTask, rotationRecordTask, rotationRepairTask, rotationTestTask, verticalCompleteTask } from "./symmetry";

const five = (start: number, target: number, generators: Array<(round: number, target: number) => PracticeTask>) => Array.from({ length: 5 }, (_, i) => generators[i % generators.length]!(start + i, target + i));
// Week 6 rounds are picked so no two questions match: the tests cover all three lines (answers yes, yes,
// no), each completion line appears with different colours, and the four repairs all differ.
export function buildLevelFourWeek6VoyageQuiz() {
  const mirrorMatch = [lineTestTask(200, 1), lineRepairTask(204, 2), lineTestTask(201, 3), lineRepairTask(208, 4), lineTestTask(202, 5)];
  const completeReflection = [verticalCompleteTask(211, 6), horizontalCompleteTask(212, 7), diagonalCompleteTask(213, 8), verticalCompleteTask(215, 9), horizontalCompleteTask(216, 10)];
  const lineDesign = [lineCreateTask(221, 11), lineRepairTask(222, 12), lineCreateTask(223, 13), lineRepairTask(226, 14), lineCreateTask(225, 15)];
  return assertWeeklyQuizQuestionCount([...mirrorMatch, ...completeReflection, ...lineDesign], "Starpath Level 4 Week 6");
}
export function buildLevelFourWeek7VoyageQuiz() { return assertWeeklyQuizQuestionCount([...five(231, 1, [rotationTestTask, rotationRepairTask]), ...five(241, 6, [rotationRecordTask, rotationTestTask]), ...five(251, 11, [rotationCompleteTask, rotationCreateTask, rotationRepairTask])], "Starpath Level 4 Week 7"); }
