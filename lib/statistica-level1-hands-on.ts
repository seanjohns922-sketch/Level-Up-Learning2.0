// Statistica Level 1 and 2 hands-on rules: the votes that go onto a picture graph. Kept free of React so the
// integrity scripts can check them against the lessons and quizzes.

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
