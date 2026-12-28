import type { GroundCountCheck } from "@/data/activities/year1/practice-task";

/**
 * The "How many?" step after a Ground hands-on task (W9 adding/taking, W10 sharing/grouping).
 * Three numeral tiles: the answer plus two wrong tiles, taken first from the likely mistakes
 * (for example the start amount, or the number of teams) and then from one either side.
 */
export function makeCountCheck(
  prompt: string,
  answer: number,
  likelyMistakes: readonly number[],
  random: () => number = Math.random,
): GroundCountCheck {
  const wrong: number[] = [];
  for (const value of [...likelyMistakes, answer + 1, answer - 1, answer + 2]) {
    if (wrong.length === 2) break;
    if (value >= 0 && value !== answer && !wrong.includes(value)) wrong.push(value);
  }
  const options = [answer, ...wrong];
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [options[index], options[swap]] = [options[swap]!, options[index]!];
  }
  return { prompt, options, answer };
}
