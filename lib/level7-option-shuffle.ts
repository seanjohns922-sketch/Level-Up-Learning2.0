/**
 * Answer-choice order for Level 7 generators.
 *
 * The Level 7 Number and Measurement generators draw their numbers from a 32-bit LCG and
 * read its low bits (`state % n`). Those bits repeat in short cycles, so a Fisher–Yates
 * shuffle fed from the same stream puts the correct choice in the same slot far more often
 * than chance. The order is therefore drawn from its own well-mixed stream (mulberry32),
 * seeded from the question seed. The question stream is left untouched, so every prompt,
 * answer and distractor stays exactly the same; only the slot order changes.
 */
export function level7OptionShuffle<T>(items: readonly T[], seed: number): T[] {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
