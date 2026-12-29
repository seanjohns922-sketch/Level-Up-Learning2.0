// Level 1 Week 12 mixed review sprint questions (pressed answers, four choices). Kept apart from the
// card so the Level 1 answer-integrity audit can check every kind.

import { patternTokenName, type Year1PatternToken } from "./practice-task";
import { YEAR1_PATTERN_TOKENS, YEAR1_PATTERN_UNITS } from "./week11";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * `near` lists the believable slips for this item (one ten off, the number before), used as choices
 * first. A pattern question shows Week 11's tokens: `answer` is the place of the next token in
 * `pattern.choices`, and the choices are pressed as pictures.
 */
export type SprintQ = {
  prompt: string;
  speakText?: string;
  answer: number;
  near?: number[];
  twoDollarCoins?: number;
  pattern?: { shown: Year1PatternToken[]; choices: Year1PatternToken[] };
};

export function buildOptions(answer: number, near: number[] = []) {
  const set = new Set<number>([answer]);
  for (const n of near) if (n >= 0 && set.size < 4) set.add(n);
  for (let spread = 1; set.size < 4; spread += 1) {
    for (const n of [answer + spread, answer - spread]) if (n >= 0 && set.size < 4) set.add(n);
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

/** The choices for a question: four numbers, or each of a pattern question's token choices once. */
export function sprintOptions(question: SprintQ): number[] {
  if (question.pattern) return question.pattern.choices.map((_, index) => index).sort(() => Math.random() - 0.5);
  return buildOptions(question.answer, question.near);
}

// The Week 12 review checks every Level 1 number topic: adding and taking away within 20, sharing
// and grouping, and also tens and ones, numbers before and after to 120, skip counting by 2s, 5s
// and 10s, counting $2 coins, and the next number in a repeating pattern.
const SPRINT_KINDS = 11;

export function makeQuestion(kind = randInt(0, SPRINT_KINDS - 1)): SprintQ {
  if (kind === 0) {
    const a = randInt(3, 15);
    const b = randInt(2, 10);
    if (a + b > 20) return makeQuestion(kind);
    return { prompt: `${a} + ${b} = ?`, answer: a + b };
  }
  if (kind === 1) {
    const a = randInt(6, 20);
    const b = randInt(2, 10);
    if (a - b < 0) return makeQuestion(kind);
    return { prompt: `${a} − ${b} = ?`, answer: a - b };
  }
  if (kind === 2) {
    const a = randInt(3, 12);
    const sum = randInt(a + 3, Math.min(20, a + 10));
    return { prompt: `__ + ${a} = ${sum}`, answer: sum - a };
  }
  if (kind === 3) {
    const a = randInt(2, 9);
    return { prompt: `${a} + __ = 10`, answer: 10 - a };
  }
  if (kind === 4) {
    const total = randInt(6, 20);
    const groups = randInt(2, 5);
    if (total % groups !== 0) return makeQuestion(kind);
    return { prompt: `Share ${total} between ${groups}. Each gets?`, answer: total / groups };
  }
  if (kind === 5) {
    const total = randInt(8, 20);
    const perGroup = randInt(2, 5);
    if (total % perGroup !== 0) return makeQuestion(kind);
    return { prompt: `Make groups of ${perGroup} from ${total}. How many groups?`, answer: total / perGroup };
  }
  if (kind === 6) {
    // Week 3 practises tens and ones from 10 to 99.
    const tens = randInt(1, 9);
    const ones = randInt(1, 9);
    const answer = tens * 10 + ones;
    return { prompt: `${tens} tens and ${ones} ones = ?`, answer, near: [answer + 10, answer - 10, ones * 10 + tens] };
  }
  if (kind === 7) {
    const after = randInt(0, 1) === 0;
    const n = after ? randInt(29, 119) : randInt(30, 120);
    const answer = after ? n + 1 : n - 1;
    return { prompt: after ? `What number comes after ${n}?` : `What number comes before ${n}?`, answer, near: [after ? n - 1 : n + 1, answer + 10] };
  }
  if (kind === 8) {
    const step = [2, 5, 10][randInt(0, 2)]!;
    const start = step * randInt(1, step === 10 ? 8 : 6);
    const answer = start + step * 3;
    return { prompt: `Count by ${step}s: ${start}, ${start + step}, ${start + step * 2}, __`, answer, near: [answer + 1, answer - 1, answer + step] };
  }
  if (kind === 9) {
    const coins = randInt(2, 6);
    return { prompt: "How many dollars are these $2 coins worth?", answer: coins * 2, near: [coins, coins * 2 + 1], twoDollarCoins: coins };
  }
  // A repeating pattern of Week 11's shape and colour tokens, as Level 1 teaches patterns.
  const unit = YEAR1_PATTERN_UNITS[randInt(0, YEAR1_PATTERN_UNITS.length - 1)]!;
  const length = randInt(unit.length + 1, unit.length * 2);
  const shown = Array.from({ length }, (_, i) => unit[i % unit.length]!);
  const next = unit[length % unit.length]!;
  const choices = [...new Set(unit), YEAR1_PATTERN_TOKENS.find((token) => !unit.includes(token))!];
  return {
    prompt: "What comes next in the pattern?",
    speakText: `What comes next? ${shown.map(patternTokenName).join(", ")}.`,
    answer: choices.indexOf(next),
    pattern: { shown, choices },
  };
}
