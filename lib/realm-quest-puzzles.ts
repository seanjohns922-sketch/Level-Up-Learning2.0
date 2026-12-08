// The Sealed Gate's puzzle (Pattern Peaks): three rows of rune stones in a repeating pattern, each with the
// next stone missing; tap the rune that comes next. The patterns grow from two-rune repeats to three-rune ones.
// Seeded per student and day, so a reload shows the same gate. Pure, so it can be tested without the app.
import { rexRandom } from "@/lib/rex";

export const RUNES = ["diamond", "circle", "triangle", "star", "square"] as const;
export type Rune = (typeof RUNES)[number];
export type GateRound = { shown: Rune[]; answer: Rune; options: Rune[] };
export const GATE_ROUNDS = 3;

/** The repeating units, easiest first: AB, then AAB or ABB, then ABC. */
const UNITS: readonly (readonly number[])[][] = [[[0, 1]], [[0, 0, 1], [0, 1, 1]], [[0, 1, 2], [0, 1, 2, 2]]];

export function gateRounds(seed: number): GateRound[] {
  const rnd = rexRandom(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
  return UNITS.map((choices) => {
    const unit = pick(choices);
    const runes: Rune[] = [];
    while (runes.length < 3) { const rune = pick(RUNES); if (!runes.includes(rune)) runes.push(rune); }
    // Two full repeats and a bit more, so the rule is clear; the stone after them is the one to find.
    const length = unit.length * 2 + 1 + Math.floor(rnd() * (unit.length - 1));
    const row = Array.from({ length: length + 1 }, (_, k) => runes[unit[k % unit.length]]);
    const answer = row[length];
    const others = RUNES.filter((rune) => rune !== answer);
    const options: Rune[] = [answer];
    // The wrong choices include a rune from the row, so the answer is never the odd one out.
    for (const rune of [...runes.filter((r) => r !== answer), ...others]) if (options.length < 3 && !options.includes(rune)) options.push(rune);
    for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
    return { shown: row.slice(0, length), answer, options };
  });
}

/** "diamond, circle, diamond, circle, diamond" for read-aloud. */
export const runeWords = (runes: readonly Rune[]) => runes.join(", ");
