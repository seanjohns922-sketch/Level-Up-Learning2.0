import type { RealmLessonTaskContext, RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { StarpathBuildObjectId } from "./shape-builds";
import { shapeBuilderTask } from "./week2Tasks";

/** "Place It" finishes only when the piece is in the right place, so a quiz could never mark it wrong. */
const UNMARKED: ReadonlySet<PracticeTask["kind"]> = new Set(["starpathPositionPlace"]);
const QUIZ_CONTEXT: RealmLessonTaskContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" };
const PER_LESSON = 5;
/**
 * The quiz form of a lesson task. A guided build offers only the pieces it needs, so it could never be
 * marked wrong: the quiz keeps the same guided build (the same outline to fill) and adds one shape it
 * does not need among the pieces, so a wrong piece is marked wrong.
 */
function markable(task: PracticeTask, turn: number): PracticeTask {
  if (task.kind !== "starpathShapeBuilder" || task.mode !== "guided") return task;
  const withSpare = shapeBuilderTask([task.objectId as StarpathBuildObjectId], "challenge", turn, task.target);
  return { ...withSpare, mode: "guided" } as PracticeTask;
}

/** What the child reads: the question and, for a clue trail, its clues. */
const shown = (task: PracticeTask) => `${task.kind}|${"prompt" in task ? task.prompt : ""}|${"steps" in task && Array.isArray(task.steps) ? task.steps.map((step: { instruction?: string }) => step.instruction).join("|") : ""}`;

/**
 * A Ground Voyage Quiz made from the week's own lessons: five questions from each lesson's activities,
 * in the lesson's rotation, so every block tests its lesson in the same form. The first rotation is
 * skipped so the quiz does not open with a lesson's first question. Kinds a quiz cannot mark, and
 * repeats of a question in this quiz or in `earlierQuizzes`, are left out; questions are numbered 1 to 15.
 */
export function voyageQuizFromLessons(
  lessons: ReadonlyArray<{ createTaskSet: () => RealmLessonTaskSet }>,
  earlierQuizzes: readonly PracticeTask[] = [],
): PracticeTask[] {
  const tasks: PracticeTask[] = [];
  const asked = new Set(earlierQuizzes.map(shown));
  for (const lesson of lessons) {
    const { activities } = lesson.createTaskSet();
    activities.forEach((activity) => activity(QUIZ_CONTEXT));
    let taken = 0;
    for (let turn = 0; taken < PER_LESSON; turn += 1) {
      if (turn > activities.length * PER_LESSON * 2) throw new Error("A Voyage Quiz lesson has too few questions a quiz can mark.");
      const task = markable(activities[turn % activities.length]!(QUIZ_CONTEXT), turn);
      if (UNMARKED.has(task.kind) || asked.has(shown(task))) continue;
      asked.add(shown(task));
      tasks.push({ ...task, target: tasks.length + 1 } as PracticeTask);
      taken += 1;
    }
  }
  return tasks;
}
