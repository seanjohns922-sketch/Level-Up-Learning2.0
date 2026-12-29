import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildY5MeasurelandsWeek5Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week5Lesson1";
import { buildY5MeasurelandsWeek5Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week5Lesson2";
import { buildY5MeasurelandsWeek5Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week5Lesson3";
import { drawLevel5MeasurelandsQuiz } from "@/data/activities/year5Measurelands/quizSources";

// Measurelands · Level 5 · Week 5 Weekly Quiz — "Area or Perimeter?"
// 15 questions: 5 from each lesson. Lessons 1-3 share decision scenarios (with two or three
// choices) and Lesson 2 compares garden pairs, so the whole week is drawn together until no
// scenario or pair of gardens appears twice.
export function buildY5MeasurelandsWeek5QuizTasks(): PracticeTask[] {
  return drawLevel5MeasurelandsQuiz(() => [
    ...buildY5MeasurelandsWeek5Lesson1QuizTasks(),
    ...buildY5MeasurelandsWeek5Lesson2QuizTasks(),
    ...buildY5MeasurelandsWeek5Lesson3QuizTasks(),
  ]);
}
