import type { PracticeTask } from "@/data/activities/year1/practice-task";

export type TaskGenerator = (round: number, target: number) => PracticeTask;

/**
 * Three lesson activities built from round-numbered generators. Activities that use the same
 * generator share one round counter, so a lesson steps through every variant before any repeats
 * (separate counters made the second activity replay the first activity's next question).
 */
export function lessonActivities(
  generators: readonly [TaskGenerator, TaskGenerator, TaskGenerator],
  startTarget: number,
  firstRounds: readonly [number, number, number] = [0, 1, 2],
) {
  let target = startTarget;
  const rounds = new Map<TaskGenerator, number>();
  const activity = (index: 0 | 1 | 2) => () => {
    const generator = generators[index];
    const round = rounds.get(generator) ?? firstRounds[index];
    rounds.set(generator, round + 1);
    return generator(round, ++target);
  };
  return [activity(0), activity(1), activity(2)] as const;
}
