import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { buildBeforeTask, buildBuildTask, buildMeaningTask, buildWhenTask, buildWhichTask, week7Lesson } from "@/data/activities/year1Measurelands/week7Days";

// ── Measurelands · Level 1 · Week 7 · Lesson 1 — "Yesterday" ──
// AC9M1M03: yesterday is the day before today. Every question names today, and the child works out
// which day yesterday was (or which time word a named day is). Activities in turn:
//   Which Event Was Yesterday? (days train) · Yesterday, Today or Tomorrow? · What Came First? · Build the Timeline · What Does It Mean?

const lesson = week7Lesson(
  {
    kind: "timeSequence",
    scene: "intro",
    prompt: "Yesterday is the day before today.",
    speakText: "Professor Gauge is on a time journey! Yesterday means the day before today. If today is Wednesday, yesterday was Tuesday. Yesterday happened before today.",
    badgeLabel: "Professor Gauge",
    introLines: ["Yesterday means the day before today.", "If today is Wednesday, yesterday was Tuesday."],
    introDays: [{ day: "Tuesday", when: "yesterday" }, { day: "Wednesday", when: "today" }],
    feedback: { correct: "Let's explore time!", wrong: "Let's get ready." },
  },
  [
    () => buildWhichTask("yesterday", "Which Event Was Yesterday?"),
    () => buildWhenTask("yesterday"),
    () => buildBeforeTask(),
    () => buildBuildTask("Build the Timeline"),
    () => buildMeaningTask("yesterday"),
  ],
);

export function generateY1MeasurelandsWeek7Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  return lesson.generate(lessonId);
}

export function resetY1MeasurelandsWeek7Lesson1TaskSessionState() {
  lesson.reset();
}

// Lesson 1's five quiz questions: one of each activity and what "yesterday" means.
export function buildY1MeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  return [buildWhichTask("yesterday", "Which Event Was Yesterday?"), buildWhenTask("yesterday"), buildBeforeTask(), buildMeaningTask("yesterday"), buildBuildTask("Build the Timeline")];
}
