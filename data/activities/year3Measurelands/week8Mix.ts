import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { drawWithoutRepeats } from "./quizDraw";

// Level 3 Week 8 "Measurement Mastery" reviews: each lesson mixes tasks from several earlier lessons
// (one source at a time, in turn), so a review day revisits more than one week.

export type ReviewSource = {
  /** The earlier lesson, as a key for its own lesson memory ("w2-l3"). */
  key: string;
  generate: (lessonId: string, difficulty: Difficulty) => PracticeTask;
  quiz: () => PracticeTask[];
};

const isIntro = (task: PracticeTask) => "scene" in task && task.scene === "intro";

/**
 * A review lesson's generator. The first task is the first source's own intro; after that each source
 * takes a turn, and an earlier lesson's intro is skipped (its own lesson already showed it).
 */
export function reviewLesson(sources: ReviewSource[]) {
  const cursors = new Map<string, number>();
  return {
    generate(lessonId: string, difficulty: Difficulty): PracticeTask {
      const cursor = cursors.get(lessonId) ?? 0;
      cursors.set(lessonId, cursor + 1);
      if (cursor === 0) return sources[0]!.generate(`${lessonId}:${sources[0]!.key}`, difficulty);
      const source = sources[(cursor - 1) % sources.length]!;
      let task = source.generate(`${lessonId}:${source.key}`, difficulty);
      for (let guard = 0; guard < 4 && isIntro(task); guard += 1) task = source.generate(`${lessonId}:${source.key}`, difficulty);
      return task;
    },
    reset() {
      cursors.clear();
    },
    /** Five quiz questions: taken in turn from each source's own quiz questions. */
    quiz(): PracticeTask[] {
      return drawWithoutRepeats(() => {
        const banks = sources.map((source) => source.quiz());
        return Array.from({ length: 5 }, (_, index) => banks[index % banks.length]![Math.floor(index / banks.length)]!);
      });
    },
  };
}
