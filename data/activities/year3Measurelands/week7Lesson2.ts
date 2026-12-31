import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import {
  buildY4MeasurelandsWeek7Lesson2QuizTasks,
  generateY4MeasurelandsWeek7Lesson2Task,
} from "@/data/activities/year4Measurelands/week7Lesson2";
import { drawWithoutRepeats } from "./quizDraw";
import { letterAngles } from "./week7Lesson3";

// Level 3 (AC9M3M05) compares angles with a right angle and orders them; naming angles
// (acute, obtuse, reflex) is Level 4 (AC9M4M04). Level 3 reuses Level 4's compare and
// order activities and leaves out its naming activity.
const isNamingTask = (task: PracticeTask) => task.kind === "angleQuest" && task.scene === "classify";
const isCompareTask = (task: PracticeTask) => task.kind === "angleQuest" && task.scene === "compareRight";
/** Level 3's order tasks letter their angles (A, B, C), so the answer names each one apart. */
const lettered = (task: PracticeTask): PracticeTask =>
  task.kind === "angleQuest" && task.scene === "order" && task.figures ? { ...task, figures: letterAngles(task.figures) } : task;

// Level 4 draws "larger than a right angle" 4 times in 7. Level 3 asks smaller, the same and larger
// equally often, so the answer cannot be guessed.
const COMPARE_ANSWERS = ["smaller", "equal", "larger"] as const;

function balancedCompare(): PracticeTask {
  const wanted = COMPARE_ANSWERS[Math.floor(Math.random() * COMPARE_ANSWERS.length)]!;
  let fallback: PracticeTask | undefined;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    for (const task of buildY4MeasurelandsWeek7Lesson2QuizTasks().filter(isCompareTask)) {
      if (task.kind === "angleQuest" && task.correctCompare === wanted) return task;
      fallback ??= task;
    }
  }
  return fallback!;
}

export function generateY3MeasurelandsWeek7Lesson2Task(lessonId: string, difficulty: Difficulty): PracticeTask {
  let task = generateY4MeasurelandsWeek7Lesson2Task(lessonId, difficulty);
  while (isNamingTask(task)) task = generateY4MeasurelandsWeek7Lesson2Task(lessonId, difficulty);
  return isCompareTask(task) ? balancedCompare() : lettered(task);
}

export function buildY3MeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    const tasks: PracticeTask[] = [];
    while (tasks.length < 5) tasks.push(...buildY4MeasurelandsWeek7Lesson2QuizTasks().filter((task) => !isNamingTask(task)));
    return tasks.slice(0, 5).map((task) => (isCompareTask(task) ? balancedCompare() : lettered(task)));
  });
}

export { resetY4MeasurelandsWeek7Lesson2TaskSessionState as resetY3MeasurelandsWeek7Lesson2TaskSessionState } from "@/data/activities/year4Measurelands/week7Lesson2";
