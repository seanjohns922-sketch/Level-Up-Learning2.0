// Level 1 Week 3 "Split two ways" cards. Kept apart from the card so the audit can check them.

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export type Pair = { a: number; b: number };

/** A two-digit number that is not a multiple of 10, so it always has a tens-and-ones split. */
export function pickPartitionTarget(min: number, max: number) {
  for (;;) {
    const n = randInt(Math.max(min, 21), max);
    if (n % 10 !== 0) return n;
  }
}

/**
 * Level 1 Week 3 · "Split two ways" (AC9M1N02): find two different ways to split a number, the
 * tens-and-ones way (34 = 30 + 4) and a trade of one ten for ten ones (34 = 20 + 14). The two
 * wrong cards are near misses (one ten too many, or one too many ones), so a guess does not work.
 */
export function partitionTwoWaysCards(target: number): { right: Pair[]; nearMisses: Pair[] } {
  const tens = Math.floor(target / 10) * 10;
  const ones = target - tens;
  return {
    right: [{ a: tens, b: ones }, { a: tens - 10, b: ones + 10 }],
    nearMisses: [{ a: tens + 10, b: ones }, { a: tens, b: ones + 1 }],
  };
}
