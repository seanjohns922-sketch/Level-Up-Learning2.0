import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { reasonTask as cartReasonTask, changeWhichTask, crossAxisTask, quadrantTask, readWideTask, reverseTask } from "./cartesianTasks";
import { anyCutTask, constantTask, explainTask, prismTask, sliceChangeTask, sliceShapeTask } from "./crossTasks";
import { evidenceEvenTask, explainFitEvenTask, noticeRuleEvenTask, patternRuleEvenTask, varyTask, willTessellateTask } from "./tessellationTasks";
import { findChainTask, orderMattersTask, transformInOrderTask } from "./transformChainTasks";

type TaskFactory = (round: number, target: number) => PracticeTask;

function build(factories: readonly [TaskFactory, TaskFactory, TaskFactory], seed: number): PracticeTask[] {
  const tasks: PracticeTask[] = [];
  let target = 0;
  factories.forEach((factory, lessonIndex) => {
    for (let i = 0; i < 5; i += 1) {
      target += 1;
      tasks.push(factory(seed + lessonIndex * 10 + i, target));
    }
  });
  return tasks;
}

export const buildLevelSixWeek1VoyageQuiz = () => build([sliceShapeTask, sliceChangeTask, anyCutTask], 11);
export const buildLevelSixWeek2VoyageQuiz = () => build([prismTask, constantTask, explainTask], 21);
export const buildLevelSixWeek3VoyageQuiz = () => build([readWideTask, quadrantTask, cartReasonTask], 31);
export const buildLevelSixWeek4VoyageQuiz = () => build([changeWhichTask, crossAxisTask, reverseTask], 41);
export const buildLevelSixWeek5VoyageQuiz = () => build([transformInOrderTask, orderMattersTask, findChainTask], 51);
export const buildLevelSixWeek6VoyageQuiz = () => build([willTessellateTask, patternRuleEvenTask, explainFitEvenTask], 61);
export const buildLevelSixWeek7VoyageQuiz = () => build([noticeRuleEvenTask, varyTask, evidenceEvenTask], 71);

export const buildLevelSixCoordinateReasoningReview = () => build([readWideTask, quadrantTask, cartReasonTask], 81);
