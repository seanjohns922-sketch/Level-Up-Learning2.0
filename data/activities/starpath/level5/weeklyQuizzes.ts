import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { GRID_8, commandsTask, errorTask, moveAxisTask, orderTask, readTask, routeTask } from "./coordinateTasks";
import { buildTask, chooseNetTask, classifyTask, foldPredictTask, relationTask, trackCellTask } from "./netTasks";
import { nameSolidTask, solidFacesTask, solidPartsTask } from "./solidTasks";
import { countVariedTask, reasonVariedTask, selectValidVariedTask, varied } from "./lessonVariety";
import { checkTask, compareTask, describeTask, translateTapTask, reflectTapTask, rotateTapTask } from "./transformTasks";
import { quizAttemptRound, quizQuestionKey } from "@/lib/weekly-quiz-contract";

type TaskFactory = (round: number, target: number) => PracticeTask;

/** Two generators taking turns in one lesson block (a lesson that practises both). */
const alternate = (first: TaskFactory, second: TaskFactory): TaskFactory => (round, target) => (round % 2 ? second(round, target) : first(round, target));

// Each attempt has its own fifteen questions, the same on every build of that attempt, so a quiz resumed
// after a reload shows the questions its saved answers belong to. The week's seed and the attempt fix the
// start; a draw that repeats a question within the quiz moves on to the next offset. Attempt 0 is the
// fixed quiz that tests and teacher review use.
function build(factories: readonly [TaskFactory, TaskFactory, TaskFactory], seed: number, attempt: number): PracticeTask[] {
  let tasks: PracticeTask[] = [];
  for (let draw = 0; draw < 30; draw += 1) {
    const offset = seed + quizAttemptRound(attempt) + draw * 97;
    let target = 0;
    tasks = factories.flatMap((factory, lessonIndex) => Array.from({ length: 5 }, (_, i) => factory(offset + lessonIndex * 10 + i, (target += 1))));
    if (new Set(tasks.map(quizQuestionKey)).size === tasks.length) break;
  }
  return tasks;
}

// Every block is drawn from its own lesson: Weeks 1-3 Lesson 1 is about solids and their nets.
const WEEKS: Record<number, { factories: readonly [TaskFactory, TaskFactory, TaskFactory]; seed: number }> = {
  1: { factories: [varied(nameSolidTask), alternate(varied(foldPredictTask), chooseNetTask), reasonVariedTask], seed: 11 },
  2: { factories: [alternate(varied(solidPartsTask), varied(solidFacesTask)), alternate(trackCellTask, countVariedTask), varied(relationTask)], seed: 21 },
  3: { factories: [alternate(varied(nameSolidTask), varied(solidFacesTask)), alternate(buildTask, varied(classifyTask)), selectValidVariedTask], seed: 31 },
  4: { factories: [orderTask, readTask, errorTask], seed: 41 },
  5: {
    factories: [
      (round, target) => moveAxisTask(round, target, GRID_8),
      (round, target) => commandsTask(round, target, GRID_8),
      (round, target) => routeTask(round, target, GRID_8),
    ],
    seed: 51,
  },
  6: { factories: [translateTapTask, describeTask, varied(checkTask)], seed: 61 },
  7: { factories: [reflectTapTask, rotateTapTask, compareTask], seed: 71 },
};

/** A Level 5 week's Voyage Quiz for one attempt (Week 8 has the Post-Test instead). */
export function buildLevelFiveVoyageQuiz(week: number, attempt = 0): PracticeTask[] {
  const plan = WEEKS[week];
  if (!plan) throw new Error(`[StarpathLevel5Quiz] No weekly quiz for Week ${week}.`);
  return build(plan.factories, plan.seed, attempt);
}

export const buildLevelFiveWeek1VoyageQuiz = () => buildLevelFiveVoyageQuiz(1);
export const buildLevelFiveWeek2VoyageQuiz = () => buildLevelFiveVoyageQuiz(2);
export const buildLevelFiveWeek3VoyageQuiz = () => buildLevelFiveVoyageQuiz(3);
export const buildLevelFiveWeek4VoyageQuiz = () => buildLevelFiveVoyageQuiz(4);
export const buildLevelFiveWeek5VoyageQuiz = () => buildLevelFiveVoyageQuiz(5);
export const buildLevelFiveWeek6VoyageQuiz = () => buildLevelFiveVoyageQuiz(6);
export const buildLevelFiveWeek7VoyageQuiz = () => buildLevelFiveVoyageQuiz(7);
