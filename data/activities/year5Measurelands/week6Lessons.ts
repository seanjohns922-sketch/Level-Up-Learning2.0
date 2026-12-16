import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { measurelandsShownKey } from "@/data/activities/year2Measurelands/quizUtils";

// Week 6 Lessons 2 and 3 take turns through their question types and never show a
// question twice in one lesson.
const MAX_DRAWS = 40;

export function lessonTaskDrawer(builders: ReadonlyArray<() => PracticeTask>) {
  const lessons = new Map<string, { turn: number; seen: Set<string> }>();
  return {
    next(lessonId: string): PracticeTask {
      const lesson = lessons.get(lessonId) ?? { turn: 0, seen: new Set<string>() };
      lessons.set(lessonId, lesson);
      const build = builders[lesson.turn % builders.length]!;
      lesson.turn += 1;
      let task = build();
      for (let draw = 1; draw < MAX_DRAWS && lesson.seen.has(measurelandsShownKey(task)); draw += 1) task = build();
      lesson.seen.add(measurelandsShownKey(task));
      return task;
    },
    reset() {
      lessons.clear();
    },
  };
}
