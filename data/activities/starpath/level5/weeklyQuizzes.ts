import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { errorTask, orderTask, readTask } from "./coordinateTasks";
import { buildTask } from "./netTasks";
import { shapeKey } from "./lessonNets";
import {
  chooseNetVariedTask, classifyVariedTask, countVariedTask, foldPredictVariedTask, nameSolidVariedTask, prismOrPyramidTask,
  reasonVariedTask, relationVariedTask, selectValidVariedTask, solidFacesVariedTask, solidPartsVariedTask, trackCellVariedTask,
} from "./lessonVariety";
import { commandsVariedTask, moveAxisVariedTask, routeCompareTask, routeVariedTask } from "./lessonMoves";
import {
  checkVariedTask, compareVariedTask, describeVariedTask, invariantTask, reflectVariedTask, reflectWholeVariedTask,
  rotateVariedTask, rotateWholeVariedTask, translateVariedTask,
} from "./lessonTransforms";
import { quizAttemptRound, quizQuestionKey } from "@/lib/weekly-quiz-contract";

type TaskFactory = (round: number, target: number) => PracticeTask;
/** A lesson's five quiz questions: one generator for all five, or one per question. */
type Block = TaskFactory | readonly [TaskFactory, TaskFactory, TaskFactory, TaskFactory, TaskFactory];

const five = (factory: TaskFactory, last: TaskFactory = factory) => [factory, factory, factory, factory, last] as const;
const threeThenTwo = (first: TaskFactory, second: TaskFactory) => [first, first, first, second, second] as const;

/**
 * The quiz shows no fold button and gives no help, so its prompt drops the lessons' "Fold it up" and
 * "Read across first, then up", and its read-aloud reads the question itself, not a strategy tip.
 */
function asQuizQuestion(task: PracticeTask): PracticeTask {
  const { prompt } = task as { prompt?: string };
  if (typeof prompt !== "string") return task;
  const asked = prompt.replace(/^(Fold it up|Read across first, then up)\. /, "");
  return { ...task, prompt: asked, speakText: asked } as PracticeTask;
}

/** Questions whose answer is whether their net folds into a cube. */
const FOLD_QUESTIONS = new Set(["foldPredict", "reason", "classify"]);
/**
 * A net asked about ("Does it fold?", "Why?", "What happens?") is drawn nowhere else in the quiz, so no
 * question shows the answer to another. (Week 2's face questions all use cube nets, which may recur.)
 */
function netsDiffer(tasks: readonly PracticeTask[]): boolean {
  const drawn = tasks.flatMap((task) => (task.kind === "starpathNet" && task.cells?.length ? [{ net: shapeKey(task.cells), asked: FOLD_QUESTIONS.has(task.mode) }] : []));
  return drawn.every(({ net, asked }, index) => !asked || drawn.every((other, at) => at === index || other.net !== net));
}

// Each attempt has its own fifteen questions, the same on every build of that attempt, so a quiz resumed
// after a reload shows the questions its saved answers belong to. The week's seed and the attempt fix the
// start, and each question of a block takes the next round, so the nets, solids and grids differ. A draw
// that repeats a question within the quiz (compared as the child sees it) moves on to the next offset.
// Attempt 0 is the fixed quiz that tests and teacher review use.
function build(blocks: readonly [Block, Block, Block], seed: number, attempt: number): PracticeTask[] {
  let tasks: PracticeTask[] = [];
  for (let draw = 0; draw < 30; draw += 1) {
    const offset = seed + quizAttemptRound(attempt) + draw * 97;
    let target = 0;
    tasks = blocks.flatMap((block, lessonIndex) => Array.from({ length: 5 }, (_, i) => {
      const factory = typeof block === "function" ? block : block[i]!;
      return asQuizQuestion(factory(offset + lessonIndex * 10 + i, (target += 1)));
    }));
    if (new Set(tasks.map(quizQuestionKey)).size === tasks.length && netsDiffer(tasks)) return tasks;
  }
  throw new Error(`[StarpathLevel5Quiz] No draw of fifteen different questions (seed ${seed}, attempt ${attempt}).`);
}

// Every block is drawn from its own lesson's activities.
const WEEKS: Record<number, { blocks: readonly [Block, Block, Block]; seed: number }> = {
  1: { blocks: [five(nameSolidVariedTask, prismOrPyramidTask), threeThenTwo(foldPredictVariedTask, chooseNetVariedTask), reasonVariedTask], seed: 11 },
  2: { blocks: [threeThenTwo(solidFacesVariedTask, solidPartsVariedTask), threeThenTwo(trackCellVariedTask, countVariedTask), relationVariedTask], seed: 21 },
  3: { blocks: [threeThenTwo(solidFacesVariedTask, nameSolidVariedTask), [buildTask, classifyVariedTask, classifyVariedTask, classifyVariedTask, classifyVariedTask], selectValidVariedTask], seed: 31 },
  4: { blocks: [orderTask, readTask, errorTask], seed: 41 },
  5: { blocks: [moveAxisVariedTask, commandsVariedTask, threeThenTwo(routeVariedTask, routeCompareTask)], seed: 51 },
  6: { blocks: [translateVariedTask, describeVariedTask, threeThenTwo(checkVariedTask, invariantTask)], seed: 61 },
  7: { blocks: [threeThenTwo(reflectVariedTask, reflectWholeVariedTask), threeThenTwo(rotateVariedTask, rotateWholeVariedTask), compareVariedTask], seed: 71 },
};

/** A Level 5 week's Voyage Quiz for one attempt (Week 8 has the Post-Test instead). */
export function buildLevelFiveVoyageQuiz(week: number, attempt = 0): PracticeTask[] {
  const plan = WEEKS[week];
  if (!plan) throw new Error(`[StarpathLevel5Quiz] No weekly quiz for Week ${week}.`);
  return build(plan.blocks, plan.seed, attempt);
}

export const buildLevelFiveWeek1VoyageQuiz = () => buildLevelFiveVoyageQuiz(1);
export const buildLevelFiveWeek2VoyageQuiz = () => buildLevelFiveVoyageQuiz(2);
export const buildLevelFiveWeek3VoyageQuiz = () => buildLevelFiveVoyageQuiz(3);
export const buildLevelFiveWeek4VoyageQuiz = () => buildLevelFiveVoyageQuiz(4);
export const buildLevelFiveWeek5VoyageQuiz = () => buildLevelFiveVoyageQuiz(5);
export const buildLevelFiveWeek6VoyageQuiz = () => buildLevelFiveVoyageQuiz(6);
export const buildLevelFiveWeek7VoyageQuiz = () => buildLevelFiveVoyageQuiz(7);
