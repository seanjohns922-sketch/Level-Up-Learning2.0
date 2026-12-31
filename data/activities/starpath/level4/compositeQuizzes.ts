import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import {
  type CompositeTask, briefBuild, hiddenStructureTask, solidAssemblyTask, viewBuildTask,
  // Weeks 1 and 3 quizzes draw pictures no lesson shows (L4-SP-03).
  quizAlternateShapeTask as alternateShapeTask, quizComponentScanTask as componentScanTask, quizConstructShapeTask as constructShapeTask,
  quizEvaluateModelTask as evaluateModelTask, quizModelTask as modelTask, quizSimplifyTask as simplifyTask,
} from "./composite";

// [offset] moves every round along for a later attempt's own questions (L4-ALL-J01); 0 is the fixed quiz.
const fiveFrom = (offset: number) => (start: number, target: number, generators: Array<(round: number, target: number) => PracticeTask>) => Array.from({ length: 5 }, (_, i) => generators[i % generators.length]!(start + offset + i, target + i));
// A quiz build "from the brief" is worked from the brief alone: no part is outlined, so the quiz gives no help.
const fromBrief = (generator: (round: number, target: number) => CompositeTask) => (round: number, target: number) => briefBuild(generator(round, target));
export function buildLevelFourWeek1VoyageQuiz(offset = 0) { const five = fiveFrom(offset); return assertWeeklyQuizQuestionCount([...five(101, 1, [componentScanTask, constructShapeTask]), ...five(111, 6, [constructShapeTask, fromBrief(modelTask)]), ...five(121, 11, [alternateShapeTask, evaluateModelTask])], "Starpath Level 4 Week 1"); }
export function buildLevelFourWeek2VoyageQuiz(offset = 0) { const five = fiveFrom(offset); return assertWeeklyQuizQuestionCount([...five(131, 1, [solidAssemblyTask, hiddenStructureTask]), ...five(141, 6, [viewBuildTask]), ...five(153, 11, [hiddenStructureTask, viewBuildTask])], "Starpath Level 4 Week 2"); }
export function buildLevelFourWeek3VoyageQuiz(offset = 0) { const five = fiveFrom(offset); return assertWeeklyQuizQuestionCount([...five(161, 1, [fromBrief(simplifyTask), evaluateModelTask]), ...five(171, 6, [fromBrief(modelTask), evaluateModelTask]), ...five(181, 11, [evaluateModelTask, fromBrief(modelTask)])], "Starpath Level 4 Week 3"); }
