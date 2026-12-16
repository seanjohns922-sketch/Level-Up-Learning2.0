import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";
import { buildY5MeasurelandsWeek6Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week6Lesson1";
import { buildY5MeasurelandsWeek6Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week6Lesson2";
import { buildY5MeasurelandsWeek6Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week6Lesson3";

// Measurelands · Level 5 · Week 6 Weekly Quiz — "Time Travellers"
// 15 questions: 5 from each lesson. All three lessons draw 24-hour time
// questions, so the whole week is drawn together until no question repeats.
export function buildY5MeasurelandsWeek6QuizTasks(): PracticeTask[] {
  return withoutRepeats(() => [
    ...buildY5MeasurelandsWeek6Lesson1QuizTasks(),
    ...buildY5MeasurelandsWeek6Lesson2QuizTasks(),
    ...buildY5MeasurelandsWeek6Lesson3QuizTasks(),
  ]);
}
