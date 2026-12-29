import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { buildMeaningTask, buildNextTask, buildWhenTask, buildWhichTask, week7Lesson } from "@/data/activities/year1Measurelands/week7Days";

// ── Measurelands · Level 1 · Week 7 · Lesson 3 — "Tomorrow" ──
// AC9M1M03: tomorrow is the day after today; it has not happened yet. Every question names today,
// and the child works out which day tomorrow is. Activities in turn:
//   What Happens Tomorrow? (days train) · What Comes Next? · Plan Tomorrow · Yesterday, Today or Tomorrow? · What Does It Mean?

const lesson = week7Lesson(
  {
    kind: "timeSequence",
    scene: "intro",
    prompt: "Tomorrow comes after today.",
    speakText: "Tomorrow has not happened yet. Tomorrow is the day after today. If today is Wednesday, tomorrow is Thursday.",
    badgeLabel: "Meazurex Mission",
    introLines: ["Tomorrow means the day after today.", "If today is Wednesday, tomorrow is Thursday."],
    introDays: [{ day: "Wednesday", when: "today" }, { day: "Thursday", when: "tomorrow" }],
    feedback: { correct: "Let's plan tomorrow!", wrong: "Let's get ready." },
  },
  [
    () => buildWhichTask("tomorrow", "What Happens Tomorrow?"),
    () => buildNextTask("predict"),
    () => buildNextTask("plan"),
    () => buildWhenTask("tomorrow"),
    () => buildMeaningTask("tomorrow"),
  ],
);

export function generateY1MeasurelandsWeek7Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  return lesson.generate(lessonId);
}

export function resetY1MeasurelandsWeek7Lesson3TaskSessionState() {
  lesson.reset();
}

// Lesson 3's five quiz questions: one of each activity and what "tomorrow" means.
export function buildY1MeasurelandsWeek7Lesson3QuizTasks(): PracticeTask[] {
  return [buildWhichTask("tomorrow", "What Happens Tomorrow?"), buildWhenTask("tomorrow"), buildNextTask("predict"), buildNextTask("plan"), buildMeaningTask("tomorrow")];
}
