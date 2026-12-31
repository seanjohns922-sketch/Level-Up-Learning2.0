import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount, WEEKLY_QUIZ_QUESTIONS_PER_LESSON } from "@/lib/weekly-quiz-contract";

// Level 2 weekly quizzes take five questions from each of the week's three
// lessons. The lesson generators cycle through small pools, and two lessons of
// a week often share a generator, so drawing in order repeats questions. Skip
// any question the quiz already holds and keep drawing from the same lesson.
const MAX_DRAWS_PER_LESSON = 60;

// Two questions are the same when a student would see the same thing: same
// prompt, same picture and the same choices, in any order.
const UNSEEN_FIELDS = new Set(["target", "speakText", "feedback"]);

// Test and Fix step ids carry the question number ("dstep-<target>-<index>"), which the child
// never sees: key the steps by their directions and the broken step by its position.
const stepIndex = (id: unknown) => (typeof id === "string" ? Number(id.split("-").at(-1)) : id);

export function starpathQuestionKey(task: PracticeTask): string {
  const shown = Object.entries(task)
    .filter(([field]) => !UNSEEN_FIELDS.has(field))
    .map(([field, value]) => [
      field,
      field === "options" && Array.isArray(value)
        ? value.map((option) => JSON.stringify(option)).sort()
        : field === "debugSteps" && Array.isArray(value)
          ? value.map((step: { direction: string }) => step.direction)
          : field === "wrongStepId"
            ? stepIndex(value)
            : value,
    ]);
  return JSON.stringify(Object.fromEntries(shown));
}

const LESSON_ONLY_KINDS = new Set<PracticeTask["kind"]>(["starpathHoopSort", "starpathOppositeSide"]);

function distinctFromLesson(taskSet: RealmLessonTaskSet, used: Set<string>): PracticeTask[] {
  const picked: PracticeTask[] = [];
  const repeats: PracticeTask[] = [];
  for (let draw = 0; picked.length < WEEKLY_QUIZ_QUESTIONS_PER_LESSON && draw < MAX_DRAWS_PER_LESSON; draw += 1) {
    const activity = taskSet.activities[draw % taskSet.activities.length];
    if (!activity) throw new Error("Starpath Level 2 quiz activity is missing");
    const task = activity();
    // Sorting in hoops and finding the opposite side are lesson activities (L2-SP-01); the quiz keeps
    // its one-tap shape-feature questions, which the Voyage Quiz can mark and let the child change.
    if (LESSON_ONLY_KINDS.has(task.kind)) continue;
    const key = starpathQuestionKey(task);
    if (used.has(key)) {
      repeats.push(task);
      continue;
    }
    used.add(key);
    picked.push(task);
  }
  // A pool too small for five new questions still yields a full lesson share;
  // scripts/audit-starpath-level2-weekly-quizzes.ts fails if that ever happens.
  return [...picked, ...repeats].slice(0, WEEKLY_QUIZ_QUESTIONS_PER_LESSON);
}

export function distinctFifteenFrom(
  a: RealmLessonTaskSet,
  b: RealmLessonTaskSet,
  c: RealmLessonTaskSet
): PracticeTask[] {
  const used = new Set<string>();
  return assertWeeklyQuizQuestionCount(
    [a, b, c].flatMap((taskSet) => distinctFromLesson(taskSet, used)),
    "Starpath Level 2 quiz composition"
  );
}
