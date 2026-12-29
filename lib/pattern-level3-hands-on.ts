// Pattern Peaks Level 3 hands-on rules: which lesson questions are worked out by hand first, and the
// plain rules each scene follows. Kept free of React so the integrity scripts can check every lesson.
// The question data itself is never changed: these rules only read it.
import type { Level3HandsOn } from "@/lib/level3-hands-on";

type QuestionLike = { kind: string; prompt: string; answer?: unknown; visual?: unknown };

/**
 * W5 L1-L3 and W8 L3 "Complete the equivalent sentence: 22 + 5 = 4 + ?": both sides sit on a balance
 * as weights, and the child drags 10, 5 and 1 tiles onto the light side until the beam is level,
 * then types the missing part. W4 L1 "Use the inverse: 31 − 8 = ?" fills the Level 3 bar model.
 */
export type PatternHandsOn =
  | { kind: "balance"; left: [number, number]; known: number; answer: number; tiles?: readonly number[]; maxTiles?: number }
  | Extract<Level3HandsOn, { kind: "bar" }>;

/** The tiles a child can add to the light pan, biggest first. */
export const BALANCE_TILES = [10, 5, 1] as const;
/** The most tiles the pan holds: enough for any missing part in Level 3 (all under 100). */
export const BALANCE_MAX_TILES = 14;
/** The beam leans this far at most, in degrees, and this much for each unit of difference. */
const MAX_TILT = 14;
const TILT_PER_UNIT = 1.2;

/** "y3-algebra-w5-l1" -> { week: 5, lesson: 1 }; anything else -> null. */
export function patternLevel3Lesson(lessonId: string) {
  const match = /^y3-algebra-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { week: Number(match[1]), lesson: Number(match[2]) } : null;
}

const EQUIVALENT = /^Complete the equivalent sentence: (\d+) \+ (\d+) = (\d+) \+ \?$/;
const INVERSE = /^Use the inverse: (\d+) − (\d+) = \?$/;

/** The hands-on plan for a Level 3 Pattern Peaks lesson question, or null when it keeps its usual card. */
export function patternLevel3HandsOn(lessonId: string, question: QuestionLike): PatternHandsOn | null {
  const lesson = patternLevel3Lesson(lessonId);
  if (!lesson || question.kind !== "typed_response" || typeof question.answer !== "string" || !/^\d+$/.test(question.answer)) return null;
  const answer = Number(question.answer);

  if ((lesson.week === 5 || (lesson.week === 8 && lesson.lesson === 3))) {
    const match = EQUIVALENT.exec(question.prompt);
    if (!match) return null;
    const [a, b, known] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (a + b - known !== answer || answer <= 0) return null;
    return { kind: "balance", left: [a, b], known, answer };
  }

  if (lesson.week === 4 && lesson.lesson === 1) {
    const match = INVERSE.exec(question.prompt);
    const equation = (question.visual as { equation?: unknown } | undefined)?.equation;
    const fact = /^(\d+) \+ (\d+) = (\d+)$/.exec(typeof equation === "string" ? equation : "");
    if (!match || !fact) return null;
    const [whole, part] = [Number(match[1]), Number(match[2])];
    if (whole - part !== answer || Number(fact[3]) !== whole || Number(fact[1]) !== answer || Number(fact[2]) !== part) return null;
    return {
      kind: "bar",
      steps: [{ sign: "-", from: whole, change: part, result: answer }],
      knownFact: `${fact[1]} + ${fact[2]} = ${fact[3]}`,
      response: { type: "number", answer },
    };
  }
  return null;
}

/** How far the beam leans: positive when the left pan is heavier (it goes down), 0 when level. */
export function balanceTilt(left: number, right: number): number {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, (left - right) * TILT_PER_UNIT));
}

/** What the balance tells the child as the tiles go on. */
export function balanceHint(left: number, right: number): string {
  if (left === right) return "Level! Both sides are equal. Now type the missing part.";
  return left > right ? "The left side is heavier. Add to the right." : "The right side is heavier. Take a tile off.";
}
