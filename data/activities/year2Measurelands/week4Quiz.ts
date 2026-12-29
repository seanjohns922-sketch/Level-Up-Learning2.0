import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";
import { buildY2MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson1";
import { buildY2MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson2";
import { buildY2MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year2Measurelands/week4Lesson3";

// Measurelands · Level 2 · Week 4 Weekly Quiz — "Measure, Estimate, Compare Units"
// 15 questions: 5 from each lesson, every one marked, none repeated.
export function buildY2MeasurelandsWeek4QuizTasks(): PracticeTask[] {
  return withoutRepeats(() => [
    ...buildY2MeasurelandsWeek4Lesson1QuizTasks(),
    ...buildY2MeasurelandsWeek4Lesson2QuizTasks(),
    ...buildY2MeasurelandsWeek4Lesson3QuizTasks(),
  ]);
}
