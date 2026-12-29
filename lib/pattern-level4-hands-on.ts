// Pattern Peaks Level 4 hands-on rules (Weeks 1-2, unknowns): which lesson questions go on the balance
// and which fill the inverse bar model before the answer is typed. Reuses Level 3's balance and bar
// model. Pure functions only, so the integrity script can check every question. The question data
// itself is never changed: these rules only read it, and the typed answer is the question's own.
import type { PatternHandsOn } from "@/lib/pattern-level3-hands-on";

type QuestionLike = { kind: string; prompt: string; answer?: unknown };

/** Level 4 tiles: bigger numbers need a 50 as well, so no balance takes more than a handful. */
export const LEVEL4_BALANCE_TILES = [50, 10, 5, 1] as const;
export const LEVEL4_BALANCE_MAX_TILES = 14;

/** "y4-algebra-w1-l2" -> { week: 1, lesson: 2 }; anything else -> null. */
export function patternLevel4Lesson(lessonId: string) {
  const match = /^y4-algebra-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { week: Number(match[1]), lesson: Number(match[2]) } : null;
}

const N = "(\\d+)";
/** "K + □ = A + B" or "A + B = □ + K" (the unknown with K, a complete sum on the other side). */
const BALANCE = [
  new RegExp(`^(?:${N} \\+ □|□ \\+ ${N}) = ${N} \\+ ${N}\\. Type the unknown\\.$`),
  new RegExp(`^${N} \\+ ${N} = (?:${N} \\+ □|□ \\+ ${N})\\. Type the unknown\\.$`),
];
/** "□ + K = T", "K + □ = T", "T = □ + K", "T = K + □", or "Use the inverse to find the unknown in K + □ = T." */
const MISSING_PART = [
  new RegExp(`^(?:□ \\+ ${N}|${N} \\+ □) = ${N}\\. Type the unknown\\.$`),
  new RegExp(`^${N} = (?:□ \\+ ${N}|${N} \\+ □)\\. Type the unknown\\.$`),
  new RegExp(`^Use the inverse to find the unknown in ${N} \\+ □ = ${N}\\.$`),
];
const THREE_PARTS = new RegExp(`^${N} \\+ ${N} \\+ □ = ${N}\\. Type the unknown\\.$`);
const WHOLE = new RegExp(`^${N} \\+ ${N} = □\\. Type the unknown\\.$`);

const nums = (match: RegExpExecArray) => match.slice(1).filter((v) => v !== undefined).map(Number);
const bar = (steps: Array<{ sign: "+" | "-"; from: number; change: number; result: number }>, answer: number): PatternHandsOn =>
  ({ kind: "bar", steps, response: { type: "number", answer } });

/** The hands-on plan for a Level 4 Weeks 1-2 Pattern Peaks question, or null when it keeps its usual card. */
export function patternLevel4HandsOn(lessonId: string, question: QuestionLike): PatternHandsOn | null {
  const lesson = patternLevel4Lesson(lessonId);
  if (!lesson || lesson.week > 2 || question.kind !== "typed_response" || typeof question.answer !== "string" || !/^\d+$/.test(question.answer)) return null;
  const answer = Number(question.answer);
  const prompt = question.prompt;

  for (const [index, pattern] of BALANCE.entries()) {
    const match = pattern.exec(prompt);
    if (!match) continue;
    const values = nums(match);
    const [known, a, b] = index === 0 ? values : [values[2]!, values[0]!, values[1]!];
    if (a! + b! - known! !== answer) return null;
    return { kind: "balance", left: [a!, b!], known: known!, answer, tiles: LEVEL4_BALANCE_TILES, maxTiles: LEVEL4_BALANCE_MAX_TILES };
  }
  for (const [index, pattern] of MISSING_PART.entries()) {
    const match = pattern.exec(prompt);
    if (!match) continue;
    const values = nums(match);
    const [known, total] = index === 1 ? [values[1]!, values[0]!] : [values[0]!, values[1]!];
    return total - known === answer ? bar([{ sign: "-", from: total, change: known, result: answer }], answer) : null;
  }
  const three = THREE_PARTS.exec(prompt);
  if (three) {
    const [a, b, total] = nums(three) as [number, number, number];
    return total - a - b === answer ? bar([{ sign: "-", from: total, change: a, result: total - a }, { sign: "-", from: total - a, change: b, result: answer }], answer) : null;
  }
  const whole = WHOLE.exec(prompt);
  if (whole) {
    const [a, b] = nums(whole) as [number, number];
    return a + b === answer ? bar([{ sign: "+", from: a, change: b, result: answer }], answer) : null;
  }
  return null;
}

/** The fewest tiles that make a missing part: the balance must be able to hold them. */
export function fewestTiles(value: number, tiles: readonly number[] = LEVEL4_BALANCE_TILES): number {
  return tiles.reduce((acc, tile) => ({ left: acc.left % tile, count: acc.count + Math.floor(acc.left / tile) }), { left: value, count: 0 }).count;
}
