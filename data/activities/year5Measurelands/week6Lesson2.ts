import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { orderTask, sameTask, type24Task } from "@/data/activities/year5Measurelands/week6Common";
import { lessonTaskDrawer } from "@/data/activities/year5Measurelands/week6Lessons";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 6 · Lesson 2 — "Compare Time Systems" (AC9M5M03) ──
//   A. same   — a 12-hour time and a 24-hour station clock: same moment or not?
//   B. order  — drag five mixed 12-hour and 24-hour times into order.
//   C. type24 — type a story time in 24-hour time.

const drawer = lessonTaskDrawer([sameTask, orderTask, type24Task]);

export function generateY5MeasurelandsWeek6Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  return drawer.next(lessonId);
}

export function resetY5MeasurelandsWeek6Lesson2TaskSessionState() {
  drawer.reset();
}

export function buildY5MeasurelandsWeek6Lesson2QuizTasks(): PracticeTask[] {
  return withoutRepeats(() => [sameTask(), orderTask(), type24Task(), sameTask(), type24Task()]);
}
