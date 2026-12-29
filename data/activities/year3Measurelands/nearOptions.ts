// Level 3 Measurelands numeric choices. Wrong values sit next to the answer, but the side they
// sit on is chosen at random (both below, one each side, or both above), so the answer is not
// always the middle or the largest value and a child must read the instrument.

const PATTERNS = [[-2, -1], [-1, 1], [1, 2]] as const;

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

/** The answer and two near values `step` apart, inside [min, max], in a random order. */
export function nearOptions(answer: number, { step = 1, min = 1, max = Number.POSITIVE_INFINITY }: { step?: number; min?: number; max?: number } = {}): number[] {
  const fits = PATTERNS.filter((pattern) => pattern.every((offset) => answer + offset * step >= min && answer + offset * step <= max));
  const pattern = fits[Math.floor(Math.random() * fits.length)] ?? PATTERNS[2];
  return shuffled([answer, ...pattern.map((offset) => answer + offset * step)]);
}

/** `count` items picked at random from a pool, in a random order. */
export function pickSome<T>(pool: readonly T[], count: number): T[] {
  return shuffled(pool).slice(0, count);
}
