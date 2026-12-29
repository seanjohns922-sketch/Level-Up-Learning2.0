import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildY5MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week1Lesson1";
import { buildY5MeasurelandsWeek1Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week1Lesson2";
import { buildY5MeasurelandsWeek1Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week1Lesson3";
import { drawLevel5MeasurelandsQuiz } from "@/data/activities/year5Measurelands/quizSources";

// Measurelands · Level 5 · Week 1 Weekly Quiz — "Metric Mastery"
// 15 questions: 5 from each lesson. Lessons 1 and 3 draw from the same objects, so the whole week
// is drawn together until no object is asked about twice.
export function buildY5MeasurelandsWeek1QuizTasks(): PracticeTask[] {
  return drawLevel5MeasurelandsQuiz(() => [
    ...buildY5MeasurelandsWeek1Lesson1QuizTasks(),
    ...buildY5MeasurelandsWeek1Lesson2QuizTasks(),
    ...buildY5MeasurelandsWeek1Lesson3QuizTasks(),
  ]);
}
