import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { GRID_8, commandsTask, errorTask, moveAxisTask, orderTask, readTask, routeTask } from "./coordinateTasks";
import { buildTask, chooseNetTask, classifyTask, foldPredictTask, relationTask, trackCellTask } from "./netTasks";
import { nameSolidTask, solidFacesTask, solidPartsTask } from "./solidTasks";
import { countVariedTask, reasonVariedTask, selectValidVariedTask, varied } from "./lessonVariety";
import { checkTask, compareTask, describeTask, translateTapTask, reflectTapTask, rotateTapTask } from "./transformTasks";

type TaskFactory = (round: number, target: number) => PracticeTask;

/** Two generators taking turns in one lesson block (a lesson that practises both). */
const alternate = (first: TaskFactory, second: TaskFactory): TaskFactory => (round, target) => (round % 2 ? second(round, target) : first(round, target));

// What a child sees, ignoring target numbers and net ids, for the within-quiz repeat check.
const shownKey = (task: PracticeTask) => JSON.stringify({ ...task, target: 0, netId: "" });

// The same fifteen questions on every build of a week's quiz, so a quiz resumed after a reload shows
// the questions its saved answers belong to. The week's seed fixes the start; a draw that repeats a
// question within the quiz moves on to the next offset.
function build(factories: readonly [TaskFactory, TaskFactory, TaskFactory], seed: number): PracticeTask[] {
  let tasks: PracticeTask[] = [];
  for (let draw = 0; draw < 30; draw += 1) {
    const offset = seed + draw * 97;
    let target = 0;
    tasks = factories.flatMap((factory, lessonIndex) => Array.from({ length: 5 }, (_, i) => factory(offset + lessonIndex * 10 + i, (target += 1))));
    if (new Set(tasks.map(shownKey)).size === tasks.length) break;
  }
  return tasks;
}

// Every block is drawn from its own lesson: Weeks 1-3 Lesson 1 is about solids and their nets.
export const buildLevelFiveWeek1VoyageQuiz = () => build([varied(nameSolidTask), alternate(varied(foldPredictTask), chooseNetTask), reasonVariedTask], 11);
export const buildLevelFiveWeek2VoyageQuiz = () => build([alternate(varied(solidPartsTask), varied(solidFacesTask)), alternate(trackCellTask, countVariedTask), varied(relationTask)], 21);
export const buildLevelFiveWeek3VoyageQuiz = () => build([alternate(varied(nameSolidTask), varied(solidFacesTask)), alternate(buildTask, varied(classifyTask)), selectValidVariedTask], 31);
export const buildLevelFiveWeek4VoyageQuiz = () => build([orderTask, readTask, errorTask], 41);
export const buildLevelFiveWeek5VoyageQuiz = () => build([
  (round, target) => moveAxisTask(round, target, GRID_8),
  (round, target) => commandsTask(round, target, GRID_8),
  (round, target) => routeTask(round, target, GRID_8),
], 51);
export const buildLevelFiveWeek6VoyageQuiz = () => build([translateTapTask, describeTask, varied(checkTask)], 61);
export const buildLevelFiveWeek7VoyageQuiz = () => build([reflectTapTask, rotateTapTask, compareTask], 71);
