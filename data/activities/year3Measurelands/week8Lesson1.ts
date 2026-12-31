import { generateY3MeasurelandsWeek1Lesson2Task, buildY3MeasurelandsWeek1Lesson2QuizTasks } from "./week1Lesson2";
import { generateY3MeasurelandsWeek2Lesson3Task, buildY3MeasurelandsWeek2Lesson3QuizTasks } from "./week2Lesson3";
import { generateY3MeasurelandsWeek3Lesson2ReviewTask, buildY3MeasurelandsWeek3Lesson2QuizTasks } from "./week3Lesson2";
import { generateY3MeasurelandsWeek4Lesson2ReviewTask, buildY3MeasurelandsWeek4Lesson2QuizTasks } from "./week4Lesson2";
import { reviewLesson } from "./week8Mix";

// ── Measurelands · L3 · Week 8 · Lesson 1 — "Estimate and Check" (AC9M3M01, AC9M3M02) ──
// Review: estimate a length (Week 2), then measure and read length, mass and capacity (Weeks 1, 3 and 4),
// every scale and jug reading between the numbered marks.
const lesson = reviewLesson([
  { key: "w2-l3", generate: generateY3MeasurelandsWeek2Lesson3Task, quiz: buildY3MeasurelandsWeek2Lesson3QuizTasks },
  { key: "w1-l2", generate: generateY3MeasurelandsWeek1Lesson2Task, quiz: buildY3MeasurelandsWeek1Lesson2QuizTasks },
  { key: "w3-l2", generate: generateY3MeasurelandsWeek3Lesson2ReviewTask, quiz: buildY3MeasurelandsWeek3Lesson2QuizTasks },
  { key: "w4-l2", generate: generateY3MeasurelandsWeek4Lesson2ReviewTask, quiz: buildY3MeasurelandsWeek4Lesson2QuizTasks },
]);

export const generateY3MeasurelandsWeek8Lesson1Task = lesson.generate;
export const resetY3MeasurelandsWeek8Lesson1TaskSessionState = lesson.reset;
export const buildY3MeasurelandsWeek8Lesson1QuizTasks = lesson.quiz;
