import { generateY3MeasurelandsWeek5Lesson1Task, buildY3MeasurelandsWeek5Lesson1QuizTasks } from "./week5Lesson1";
import { generateY3MeasurelandsWeek5Lesson2Task, buildY3MeasurelandsWeek5Lesson2QuizTasks } from "./week5Lesson2";
import { generateY3MeasurelandsWeek5Lesson3Task, buildY3MeasurelandsWeek5Lesson3QuizTasks } from "./week5Lesson3";
import { generateY3MeasurelandsWeek6Lesson3Task, buildY3MeasurelandsWeek6Lesson3QuizTasks } from "./week6Lesson3";
import { reviewLesson } from "./week8Mix";

// ── Measurelands · L3 · Week 8 · Lesson 2 — "Time Reasoning" (AC9M3M03, AC9M3M04) ──
// Review: compare and convert durations (Week 5, Lesson 3), time facts (Week 5, Lesson 1), estimates
// (Week 5, Lesson 2) and reading the clock to the minute (Week 6).
const lesson = reviewLesson([
  { key: "w5-l3", generate: generateY3MeasurelandsWeek5Lesson3Task, quiz: buildY3MeasurelandsWeek5Lesson3QuizTasks },
  { key: "w5-l1", generate: generateY3MeasurelandsWeek5Lesson1Task, quiz: buildY3MeasurelandsWeek5Lesson1QuizTasks },
  { key: "w5-l2", generate: generateY3MeasurelandsWeek5Lesson2Task, quiz: buildY3MeasurelandsWeek5Lesson2QuizTasks },
  { key: "w6-l3", generate: generateY3MeasurelandsWeek6Lesson3Task, quiz: buildY3MeasurelandsWeek6Lesson3QuizTasks },
]);

export const generateY3MeasurelandsWeek8Lesson2Task = lesson.generate;
export const resetY3MeasurelandsWeek8Lesson2TaskSessionState = lesson.reset;
export const buildY3MeasurelandsWeek8Lesson2QuizTasks = lesson.quiz;
