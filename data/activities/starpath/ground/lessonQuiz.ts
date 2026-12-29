import type { RealmLessonTaskContext, RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

/** "Place It" finishes only when the piece is in the right place, so a quiz could never mark it wrong. */
const UNMARKED: ReadonlySet<PracticeTask["kind"]> = new Set(["starpathPositionPlace"]);
const QUIZ_CONTEXT: RealmLessonTaskContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" };
const PER_LESSON = 5;

/**
 * A Ground Voyage Quiz made from the week's own lessons: five questions from each lesson's activities,
 * in the lesson's rotation, so every block tests its lesson in the same form. The first rotation is
 * skipped so the quiz does not open with a lesson's first question, kinds a quiz cannot mark are left
 * out, and the questions are numbered 1 to 15.
 */
export function voyageQuizFromLessons(lessons: ReadonlyArray<{ createTaskSet: () => RealmLessonTaskSet }>): PracticeTask[] {
  const tasks: PracticeTask[] = [];
  for (const lesson of lessons) {
    const { activities } = lesson.createTaskSet();
    activities.forEach((activity) => activity(QUIZ_CONTEXT));
    let taken = 0;
    for (let turn = 0; taken < PER_LESSON; turn += 1) {
      if (turn > activities.length * PER_LESSON * 2) throw new Error("A Voyage Quiz lesson has too few questions a quiz can mark.");
      const task = activities[turn % activities.length]!(QUIZ_CONTEXT);
      if (UNMARKED.has(task.kind)) continue;
      tasks.push({ ...task, target: tasks.length + 1 } as PracticeTask);
      taken += 1;
    }
  }
  return tasks;
}
