import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { departureTask, midnightTask, openTask } from "@/data/activities/year5Measurelands/week6Common";
import { lessonTaskDrawer } from "@/data/activities/year5Measurelands/week6Lessons";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 6 · Lesson 3 — "Time Conversion Problems" (AC9M5M03) ──
//   A. departure — a 24-hour departure board, written in 12-hour time with am or pm.
//   B. midnight  — midday and midnight: 12:xx am and pm in 24-hour time.
//   C. open      — opening hours in 24-hour time; is it open when someone arrives?

const drawer = lessonTaskDrawer([departureTask, midnightTask, openTask]);

export function generateY5MeasurelandsWeek6Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  return drawer.next(lessonId);
}

export function resetY5MeasurelandsWeek6Lesson3TaskSessionState() {
  drawer.reset();
}

export function buildY5MeasurelandsWeek6Lesson3QuizTasks(): PracticeTask[] {
  return withoutRepeats(() => [departureTask(), midnightTask(), openTask(), departureTask(), openTask()]);
}
