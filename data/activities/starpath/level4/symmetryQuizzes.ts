import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { symmetryTasks } from "./symmetry";

// The weekly quizzes draw boards no lesson shows (L4-SP-03).
const { lineTest: lineTestTask, lineRepair: lineRepairTask, lineCreate: lineCreateTask, verticalComplete: verticalCompleteTask, horizontalComplete: horizontalCompleteTask, diagonalComplete: diagonalCompleteTask, rotationTest: rotationTestTask, rotationRecord: rotationRecordTask, rotationComplete: rotationCompleteTask, rotationCreate: rotationCreateTask, rotationRepair: rotationRepairTask } = symmetryTasks("quiz");

// [offset] moves every round along for a later attempt's own questions (L4-ALL-J01); 0 is the fixed quiz.
const fiveFrom = (offset: number) => (start: number, target: number, generators: Array<(round: number, target: number) => PracticeTask>) => Array.from({ length: 5 }, (_, i) => generators[i % generators.length]!(start + offset + i, target + i));
// Week 6 rounds are picked so no two questions match: the tests cover all three lines (answers yes, yes,
// no), each completion line appears with different colours, and the four repairs all differ.
export function buildLevelFourWeek6VoyageQuiz(offset = 0) {
  const at = (round: number) => round + offset;
  const mirrorMatch = [lineTestTask(at(200), 1), lineRepairTask(at(204), 2), lineTestTask(at(201), 3), lineRepairTask(at(208), 4), lineTestTask(at(202), 5)];
  const completeReflection = [verticalCompleteTask(at(211), 6), horizontalCompleteTask(at(212), 7), diagonalCompleteTask(at(213), 8), verticalCompleteTask(at(215), 9), horizontalCompleteTask(at(216), 10)];
  const lineDesign = [lineCreateTask(at(221), 11), lineRepairTask(at(222), 12), lineCreateTask(at(223), 13), lineRepairTask(at(226), 14), lineCreateTask(at(225), 15)];
  return assertWeeklyQuizQuestionCount([...mirrorMatch, ...completeReflection, ...lineDesign], "Starpath Level 4 Week 6");
}
export function buildLevelFourWeek7VoyageQuiz(offset = 0) { const five = fiveFrom(offset); return assertWeeklyQuizQuestionCount([...five(231, 1, [rotationTestTask, rotationRepairTask]), ...five(241, 6, [rotationRecordTask, rotationTestTask]), ...five(251, 11, [rotationCompleteTask, rotationCreateTask, rotationRepairTask])], "Starpath Level 4 Week 7"); }
