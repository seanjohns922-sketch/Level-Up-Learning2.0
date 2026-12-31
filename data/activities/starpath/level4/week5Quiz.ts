import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { authorRouteTask, checkpointRouteTask, compareGridRouteTask, debugGridRouteTask, missingReferenceTask, traceRouteTask } from "./gridRoute";

/** [offset] moves every round along for a later attempt's own questions (L4-ALL-J01); 0 is the fixed quiz. */
export function buildLevelFourWeek5VoyageQuiz(offset = 0): PracticeTask[] {
  // Lesson 1 items each follow their own command strip (a later round is taken if one would repeat).
  const seenRoutes = new Set<string>();
  let round = 41 + offset;
  const lessonOne = Array.from({ length: 5 }, (_, i) => {
    for (;;) {
      const task = (i % 2 ? missingReferenceTask : traceRouteTask)(round++, i + 1);
      const commands = (task.route ?? []).join(",");
      if (!seenRoutes.has(commands)) { seenRoutes.add(commands); return task; }
    }
  });
  const lessonTwo = Array.from({ length: 5 }, (_, i) => (i % 2 ? checkpointRouteTask : authorRouteTask)(offset + i + 53, i + 6));
  const lessonThree = Array.from({ length: 5 }, (_, i) => (i % 2 ? compareGridRouteTask : debugGridRouteTask)(offset + i + 67, i + 11));
  return assertWeeklyQuizQuestionCount([...lessonOne, ...lessonTwo, ...lessonThree], "Starpath Level 4 Week 5");
}
