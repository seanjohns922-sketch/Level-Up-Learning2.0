/**
 * Well-mixed random draws for Level 7 generators.
 *
 * The Level 7 Number and Measurement generators draw their numbers from a 32-bit LCG and
 * read its low bits (`state % n`). Those bits repeat in short cycles, so consecutive draws
 * are correlated and a Fisher–Yates shuffle fed from the same stream puts the correct choice
 * in the same slot far more often than chance. These helpers draw from their own stream
 * (mulberry32) seeded from the question seed, so the question stream is left untouched.
 */
function mulberry(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The items in a random order chosen from the question seed; only the order changes. */
export function level7OptionShuffle<T>(items: readonly T[], seed: number): T[] {
  const next = mulberry(seed ^ 0x9e3779b9);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** An integer from lo to hi chosen from the seed; `salt` keeps separate draws independent. */
export function level7SeedInt(seed: number, salt: number, lo: number, hi: number): number {
  return lo + Math.floor(mulberry(Math.imul(seed >>> 0, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35))() * (hi - lo + 1));
}
