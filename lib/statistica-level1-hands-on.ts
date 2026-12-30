// Statistica Level 1 and 2 hands-on rules: the votes that go onto a picture graph. Kept free of React so the
// integrity scripts can check them against the lessons and quizzes.

import type { PracticeTask } from "@/data/activities/year1/practice-task";

export type Vote = { id: string; label: string; category: string };
export type VoteColumn = { id: string; label: string };

/** Spread a survey's votes so neighbours differ, the way answers really come in: one from each group in turn. */
export function interleaveVotes(votes: Vote[], columns: VoteColumn[]): Vote[] {
  const queues = columns.map((column) => votes.filter((vote) => vote.category === column.id));
  const total = queues.reduce((sum, queue) => sum + queue.length, 0);
  const out: Vote[] = [];
  for (let round = 0; out.length < total; round += 1) {
    for (const queue of queues) if (queue[round]) out.push(queue[round]!);
  }
  return out;
}

/** A build task's data as vote cards: one card for each vote, so the finished graph matches the data one-to-one. */
export function votesForCounts(columns: Array<VoteColumn & { count: number }>): Vote[] {
  return interleaveVotes(columns.flatMap((column) => Array.from({ length: column.count }, (_, k) => ({ id: `${column.id}_${k}`, label: column.label, category: column.id }))), columns);
}

/** The most tally marks the tap-to-draw box takes, the same cap as the old + button. */
export const MAX_TALLY_MARKS = 25;

/** A picture graph column takes about 6 pictures before they shrink, and never more than 12. */
export const MAX_VOTES_IN_COLUMN = 12;

/** True when the vote cards are exactly the survey's items, each once. */
export function dealsEachVoteOnce(votes: Array<{ id: string }>, items: Array<{ id: string }>): boolean {
  const ids = new Set(votes.map((vote) => vote.id));
  return votes.length === items.length && ids.size === votes.length && items.every((item) => ids.has(item.id));
}

/** The levels whose counts read off a tally or a graph are typed: Level 1 (L1-10), Levels 2 and 3 (L2-ST-J02). */
export const TYPED_COUNT_LEVELS: readonly number[] = [1, 2, 3];

/**
 * Levels 1 to 3 read a count off a tally or a graph ("How many chose Swimming?"). The child types the
 * number; the choices only mark which number is right. Pressing one of three buttons let a child
 * pick the answer's slot instead of counting.
 */
export function typedCountRead(level: number | null, task: PracticeTask): boolean {
  if (level === null || !TYPED_COUNT_LEVELS.includes(level)) return false;
  if (task.kind !== "statisticaTally" && task.kind !== "statisticaGraph") return false;
  return task.mode === "read" && (task.options ?? []).length > 0 && (task.options ?? []).every((option) => /^\d+$/.test(option.label));
}
