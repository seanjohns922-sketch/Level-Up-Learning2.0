import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import {
  buildY4MeasurelandsWeek7Lesson2QuizTasks,
  generateY4MeasurelandsWeek7Lesson2Task,
} from "@/data/activities/year4Measurelands/week7Lesson2";
import { drawWithoutRepeats } from "./quizDraw";

// Level 3 (AC9M3M05) compares angles with a right angle and orders them; naming angles
// (acute, obtuse, reflex) is Level 4 (AC9M4M04). Level 3 reuses Level 4's compare and
// order activities and leaves out its naming activity.
const isNamingTask = (task: PracticeTask) => task.kind === "angleQuest" && task.scene === "classify";

export function generateY3MeasurelandsWeek7Lesson2Task(lessonId: string, difficulty: Difficulty): PracticeTask {
  let task = generateY4MeasurelandsWeek7Lesson2Task(lessonId, difficulty);
  while (isNamingTask(task)) task = generateY4MeasurelandsWeek7Lesson2Task(lessonId, difficulty);
  return task;
}

export function buildY3MeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    const tasks: PracticeTask[] = [];
    while (tasks.length < 5) tasks.push(...buildY4MeasurelandsWeek7Lesson2QuizTasks().filter((task) => !isNamingTask(task)));
    return tasks.slice(0, 5);
  });
}

export { resetY4MeasurelandsWeek7Lesson2TaskSessionState as resetY3MeasurelandsWeek7Lesson2TaskSessionState } from "@/data/activities/year4Measurelands/week7Lesson2";
