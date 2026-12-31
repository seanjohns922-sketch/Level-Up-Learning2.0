import { generateY3MeasurelandsWeek7Lesson1Task, buildY3MeasurelandsWeek7Lesson1QuizTasks } from "./week7Lesson1";
import { generateY3MeasurelandsWeek7Lesson2Task, buildY3MeasurelandsWeek7Lesson2QuizTasks } from "./week7Lesson2";
import { generateY3MeasurelandsWeek7Lesson3Task, buildY3MeasurelandsWeek7Lesson3QuizTasks } from "./week7Lesson3";
import { reviewLesson } from "./week8Mix";

// ── Measurelands · L3 · Week 8 · Lesson 3 — "Angle Mission" (AC9M3M05) ──
// Review: compare with a right angle (Week 7, Lesson 2), quarter, half and three-quarter turns
// (Week 7, Lesson 1) and ordering angles (Week 7, Lesson 3).
const lesson = reviewLesson([
  { key: "w7-l2", generate: generateY3MeasurelandsWeek7Lesson2Task, quiz: buildY3MeasurelandsWeek7Lesson2QuizTasks },
  { key: "w7-l1", generate: generateY3MeasurelandsWeek7Lesson1Task, quiz: buildY3MeasurelandsWeek7Lesson1QuizTasks },
  { key: "w7-l3", generate: generateY3MeasurelandsWeek7Lesson3Task, quiz: buildY3MeasurelandsWeek7Lesson3QuizTasks },
]);

export const generateY3MeasurelandsWeek8Lesson3Task = lesson.generate;
export const resetY3MeasurelandsWeek8Lesson3TaskSessionState = lesson.reset;
export const buildY3MeasurelandsWeek8Lesson3QuizTasks = lesson.quiz;
