import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { buildBuildTask, buildMeaningTask, buildSortTask, buildWhenTask, buildWhichDayTask, buildWhichTask, week7Lesson } from "@/data/activities/year1Measurelands/week7Days";

// ── Measurelands · Level 1 · Week 7 · Lesson 2 — "Today" ──
// AC9M1M03: today is the day happening now, between yesterday and tomorrow. Every question names a
// day, and the child places events and days around today. Activities in turn:
//   What Happens Today? (days train) · Sort the Events · Build My Timeline · Which Day Is Today? · What Does It Mean?

const lesson = week7Lesson(
  {
    kind: "timeSequence",
    scene: "intro",
    prompt: "Today is happening right now.",
    speakText: "Today is happening right now. Yesterday already happened. Tomorrow has not happened yet. If today is Wednesday, yesterday was Tuesday and tomorrow is Thursday.",
    badgeLabel: "Meazurex Mission",
    introLines: ["Today is the day happening right now.", "If today is Wednesday, yesterday was Tuesday and tomorrow is Thursday."],
    introDays: [{ day: "Tuesday", when: "yesterday" }, { day: "Wednesday", when: "today" }, { day: "Thursday", when: "tomorrow" }],
    feedback: { correct: "Let's find today!", wrong: "Let's get ready." },
  },
  [
    () => buildWhichTask("today", "What Happens Today?"),
    () => buildSortTask(),
    () => buildBuildTask("Build My Timeline"),
    () => buildWhichDayTask(),
    () => buildMeaningTask("today"),
  ],
);

export function generateY1MeasurelandsWeek7Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  return lesson.generate(lessonId);
}

export function resetY1MeasurelandsWeek7Lesson2TaskSessionState() {
  lesson.reset();
}

// Lesson 2's five quiz questions. The timeline build is asked once, in Lesson 1's part of the quiz.
export function buildY1MeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  return [buildWhichTask("today", "What Happens Today?"), buildSortTask(), buildWhenTask("today"), buildWhichDayTask(), buildMeaningTask("today")];
}
