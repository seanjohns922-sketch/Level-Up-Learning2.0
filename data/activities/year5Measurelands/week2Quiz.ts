import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildY5MeasurelandsWeek2Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson1";
import { buildY5MeasurelandsWeek2Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson2";
import { buildY5MeasurelandsWeek2Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson3";
import { drawLevel5MeasurelandsQuiz } from "@/data/activities/year5Measurelands/quizSources";

// Measurelands · Level 5 · Week 2 Weekly Quiz — "Precision Measurement"
// 15 questions: 5 from each lesson. Lessons 1 and 2 read and match the same objects, so the whole
// week is drawn together until no object is asked about twice.
export function buildY5MeasurelandsWeek2QuizTasks(): PracticeTask[] {
  return drawLevel5MeasurelandsQuiz(() => [
    ...buildY5MeasurelandsWeek2Lesson1QuizTasks(),
    ...buildY5MeasurelandsWeek2Lesson2QuizTasks(),
    ...buildY5MeasurelandsWeek2Lesson3QuizTasks(),
  ]);
}
