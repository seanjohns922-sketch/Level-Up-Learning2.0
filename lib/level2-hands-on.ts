// Which Level 2 Number lesson tasks get a hands-on way to work them out, and the plain facts each
// interaction needs. Pure functions only: the lesson card, the weekly quiz and the Level 2 integrity
// scripts share them, so a task can never silently drop out of (or into) a pattern.
// The question data itself is never changed: these rules only read it.
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import type { Year2NumberNexusQuizQuestion } from "@/data/quizzes/year2NumberNexus";
import { COINS } from "@/lib/money-pieces";

export type Place = "hundreds" | "tens" | "ones";
export type Blocks = Record<Place, number>;
export const PLACES: readonly Place[] = ["hundreds", "tens", "ones"];
export const PLACE_VALUE: Record<Place, number> = { hundreds: 100, tens: 10, ones: 1 };

export type Level2HandsOn =
  /** W11 L1: touch each note and coin, biggest first, counting on. */
  | { kind: "money"; values: number[] }
  /** W5 L1, W6 L1, W6 L3: drag +10 / +1 (or -10 / -1) jumps onto an open number line. */
  | { kind: "jumps"; start: number; tens: number; ones: number; direction: 1 | -1 }
  /** W5 L2: join both numbers' tens, then ones, into the total. */
  | { kind: "join"; a: number; b: number }
  /** W6 L2: drag the tens and ones being taken away off the number. */
  | { kind: "takeAway"; total: number; remove: number }
  /** W1 L2: drag the missing blocks in until the mat makes the target. */
  | { kind: "missingPart"; target: number; shown: Blocks; missing: Place }
  /** W2 L1: build the number; the H/T/O boxes fill as the blocks go on. */
  | { kind: "build"; target: number; standard: Blocks }
  /** W1 L2, W2 L3: the number is built; trade a block to partition it another way. */
  | { kind: "trade"; target: number; standard: Blocks }
  /** W2 L3: regroup 1 hundred as 10 tens. */
  | { kind: "regroup"; number: number }
  /** W3 L2: the number rolls down the decade hill to its nearest ten. */
  | { kind: "roll"; value: number }
  /** W4: give every counter a partner; one left over means odd. */
  | { kind: "pairs"; value: number }
  /** W9 L1-L2, W10 L1-L2 "How many?": touch each group or row to count on (10, 20, 30). */
  | { kind: "rows"; rows: number; perRow: number; label: "Group" | "Row" }
  /** W7 L2: drag the family numbers into the sentence frames. */
  | { kind: "factFamily"; family: [number, number, number]; frames: Array<"+" | "-"> };

/** How the task is answered once the hands-on part is done. */
export type Level2Answer =
  | { type: "choice"; options: string[]; answer: string; prefix?: string }
  | { type: "number"; answer: number }
  | { type: "word"; answer: string }
  /** The hands-on board is the answer (built partition, fact-family frames). */
  | { type: "board" };

export const blocksOf = (value: number): Blocks => ({ hundreds: Math.floor(value / 100), tens: Math.floor((value % 100) / 10), ones: value % 10 });
export const valueOf = (blocks: Blocks) => PLACES.reduce((sum, place) => sum + blocks[place] * PLACE_VALUE[place], 0);

/** "4 hundreds + 0 tens + 7 ones", as the typed partition boxes have always recorded an answer. */
export function quantityExpression(blocks: Blocks) {
  return PLACES.map((place) => `${blocks[place]} ${blocks[place] === 1 ? place.slice(0, -1) : place}`).join(" + ");
}

/** A partition is a different valid way when it still makes the number and is not the usual one. */
export function isFlexiblePartition(blocks: Blocks, target: number) {
  const usual = blocksOf(target);
  return valueOf(blocks) === target && PLACES.some((place) => blocks[place] !== usual[place]);
}

export function isStandardPartition(blocks: Blocks, target: number) {
  const usual = blocksOf(target);
  return PLACES.every((place) => blocks[place] === usual[place]);
}

const lessonOf = (lessonId: string) => {
  const match = /^y2-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? `${Number(match[1])}.${match[2]}` : null;
};

const sum = (prompt: string, sign: "+" | "-") => {
  const match = new RegExp(`^Solve (\\d+) \\${sign} (\\d+)\\.$`).exec(prompt);
  return match ? [Number(match[1]), Number(match[2])] as const : null;
};

const STRATEGY_KINDS = new Set(["multiple_choice", "typed_response", "addition_strategy", "subtraction_strategy"]);

/** The number a W3 L2 rounding task is about: the only number in the prompt that is not the 10 rounded to. */
export function roundingValue(prompt: string): number | null {
  if (!/nearest 10\b/.test(prompt)) return null;
  const asked = new Set([...prompt.replace(/nearest 10\b/g, "").matchAll(/\d+/g)].map((match) => Number(match[0])));
  return asked.size === 1 ? [...asked][0]! : null;
}

/** "Is 13 odd or even?" and 'Type "odd" or "even" for 13.' */
export function oddEvenValue(prompt: string): number | null {
  const match = /^Is (\d+) odd or even\?$/.exec(prompt) ?? /^Type "odd" or "even" for (\d+)\.$/.exec(prompt);
  return match ? Number(match[1]) : null;
}

/** "Regroup 1 hundred as 10 tens in 877. How many tens now?" */
export function regroupNumber(prompt: string): number | null {
  const match = /^Regroup 1 hundred as 10 tens in (\d{3})\. How many tens now\?$/.exec(prompt);
  return match ? Number(match[1]) : null;
}

/** The hands-on form of a Level 2 Number lesson task, or null when it stays as it is. */
export function level2HandsOn(lessonId: string, question: Year2QuestionData): Level2HandsOn | null {
  const lesson = lessonOf(lessonId);
  if (!lesson) return null;
  const q = question as Year2QuestionData & Record<string, unknown>;

  if (lesson === "11.1" && q.kind === "mixed_word_problem" && !q.countUp && q.visual?.type === "australian_money" && q.prompt === "How much money is shown?") {
    const values = q.visual.pieces.map((piece) => piece.value);
    return values.length && values.every(hasPicture) ? { kind: "money", values } : null;
  }

  if ((lesson === "5.1" || lesson === "6.1" || lesson === "6.3") && STRATEGY_KINDS.has(q.kind)) {
    const add = lesson === "5.1";
    const pair = sum(q.prompt, add ? "+" : "-");
    if (!pair || (lesson === "6.3" && q.kind === "subtraction_strategy" && q.mode !== "fact_strategy")) return null;
    const [start, change] = pair;
    return { kind: "jumps", start, tens: Math.floor(change / 10), ones: change % 10, direction: add ? 1 : -1 };
  }

  if (lesson === "5.2" && STRATEGY_KINDS.has(q.kind)) {
    const pair = sum(q.prompt, "+");
    return pair ? { kind: "join", a: pair[0], b: pair[1] } : null;
  }

  if (lesson === "6.2" && STRATEGY_KINDS.has(q.kind)) {
    const pair = sum(q.prompt, "-");
    return pair && pair[0] < 100 ? { kind: "takeAway", total: pair[0], remove: pair[1] } : null;
  }

  if (lesson === "1.2") {
    const mab = q.kind === "place_value_builder" && q.mode === "missing_mab_part" ? q : q.kind === "typed_response" && q.visual?.type === "mab" ? q.visual : null;
    if (mab) {
      const missing = PLACES.filter((place) => mab[place] === null);
      const target = Number(/^The number is (\d{3})\./.exec(q.prompt)?.[1]);
      if (missing.length !== 1 || !Number.isInteger(target)) return null;
      const shown = { hundreds: mab.hundreds ?? 0, tens: mab.tens ?? 0, ones: mab.ones ?? 0 };
      return valueOf(shown) + blocksOf(target)[missing[0]!] * PLACE_VALUE[missing[0]!] === target
        ? { kind: "missingPart", target, shown, missing: missing[0]! }
        : null;
    }
  }

  if (q.kind === "partition_expand" && !q.standard.thousands && q.target < 1000) {
    const standard = { hundreds: q.standard.hundreds / 100, tens: q.standard.tens / 10, ones: q.standard.ones };
    if (lesson === "2.1" && q.mode === "partition") return { kind: "build", target: q.target, standard };
    if ((lesson === "1.2" || lesson === "2.3") && q.mode === "flexible_partition" && (standard.hundreds || standard.tens)) {
      return { kind: "trade", target: q.target, standard };
    }
  }

  if (lesson === "2.3" && q.kind === "typed_response") {
    const number = regroupNumber(q.prompt);
    return number !== null && number >= 100 ? { kind: "regroup", number } : null;
  }

  if (lesson === "3.2" && (q.kind === "multiple_choice" || q.kind === "typed_response" || (q.kind === "number_line" && q.mode === "rounding"))) {
    const value = roundingValue(q.prompt);
    return value === null ? null : { kind: "roll", value };
  }

  if ((lesson === "4.1" || lesson === "4.2" || lesson === "4.3") && (q.kind === "multiple_choice" || q.kind === "typed_response")) {
    const value = oddEvenValue(q.prompt);
    return value !== null && value <= 99 ? { kind: "pairs", value } : null;
  }

  if (["9.1", "9.2", "10.1", "10.2"].includes(lesson)) {
    if (q.kind === "equal_groups" && q.prompt === "How many objects are in all the equal groups?") return { kind: "rows", rows: q.groups, perRow: q.itemsPerGroup, label: "Group" };
    if (q.kind === "arrays" && q.mode === "arrays" && q.prompt === "How many dots are in the array?") return { kind: "rows", rows: q.rows, perRow: q.columns, label: "Row" };
  }

  if (lesson === "7.2" && q.kind === "fact_family" && q.mode === "write_sentences" && (q.familyType ?? "add_sub") === "add_sub") {
    const [a, b, total] = q.family as [number, number, number];
    if (a + b !== total) return null;
    return { kind: "factFamily", family: [a, b, total], frames: a === b ? ["+", "-"] : ["+", "+", "-", "-"] };
  }

  return null;
}

const hasPicture = (value: number) => COINS.some((coin) => coin.value === value);

/** How a hands-on task is answered: the task's own choices or answer, never a new one. */
export function level2Answer(plan: Level2HandsOn, question: Year2QuestionData): Level2Answer {
  if (plan.kind === "build" || plan.kind === "trade" || plan.kind === "factFamily") return { type: "board" };
  const q = question as Year2QuestionData & { answer?: unknown; options?: unknown[]; expected?: number };
  const answer = q.kind === "number_line" ? String(q.expected) : String(q.answer);
  // The approved designs type the jump sum and the nearest ten; money, odd/even and join keep their choices.
  if ((plan.kind === "jumps" || plan.kind === "roll") && /^\d+$/.test(answer)) return { type: "number", answer: Number(answer) };
  if (q.kind === "typed_response" || q.kind === "place_value_builder") return /^\d+$/.test(answer) ? { type: "number", answer: Number(answer) } : { type: "word", answer };
  const options = (q.options ?? []).map(String);
  const prefix = q.kind === "mixed_word_problem" ? q.optionPrefix : undefined;
  return { type: "choice", options, answer, prefix };
}

/** The pieces to count, biggest first, as the child is asked to touch them. */
export function moneyInCountOrder(values: number[]) {
  return [...values].sort((a, b) => b - a);
}

/** The running totals as each piece is counted on: $10, $15, $17. */
export function runningTotals(values: number[]) {
  return values.map((_, index) => values.slice(0, index + 1).reduce((total, value) => total + value, 0));
}

/** The number a W3 L2 number rolls to, and the two tens it sits between. */
export function rollPlan(value: number) {
  const low = Math.floor(value / 10) * 10;
  return { low, high: low + 10, to: value - low >= 5 ? low + 10 : low };
}

/** The W11 L1 weekly quiz "How much money is shown?" items: the pieces, in the order drawn. */
export function quizMoneyValues(question: Pick<Year2NumberNexusQuizQuestion, "id" | "prompt" | "visual">): number[] | null {
  if (!/^y2-number-w11-l1-q\d+$/.test(question.id) || question.visual?.type !== "money" || !/^How much money is shown\?/.test(question.prompt)) return null;
  const values = question.visual.items.map((item) => item.value);
  return values.every(hasPicture) ? values : null;
}

/** The W3 L2 weekly quiz "Which multiple of 10 is the marker closest to?" items: the marked number. */
export function quizRollValue(question: Pick<Year2NumberNexusQuizQuestion, "id" | "prompt" | "visual">): number | null {
  if (!/^y2-number-w03-l2-q\d+$/.test(question.id) || question.visual?.type !== "number_line" || !/closest to\?$/.test(question.prompt)) return null;
  return question.visual.marker;
}

const countOf = (place: Place, count: number) => `${count} ${count === 1 ? place.slice(0, -1) : place}`;

/**
 * The method behind a hands-on task, said after a wrong answer in place of a line that points at a
 * model the task never drew. Null when the task keeps its own explanation.
 */
export function level2Explanation(plan: Level2HandsOn, question: Year2QuestionData): string | null {
  switch (plan.kind) {
    case "money": {
      const totals = runningTotals(moneyInCountOrder(plan.values));
      return `Start with the biggest and count on: ${totals.map((total) => `$${total}`).join(", ")}. That is $${totals[totals.length - 1]}.`;
    }
    case "jumps": {
      const sign = plan.direction === 1 ? "+" : "−";
      const afterTens = plan.start + plan.direction * plan.tens * 10;
      const end = afterTens + plan.direction * plan.ones;
      const tens = plan.tens ? `${plan.start} ${Array.from({ length: plan.tens }, () => `${sign} 10`).join(" ")} = ${afterTens}` : "";
      const ones = plan.ones ? `${afterTens} ${sign} ${plan.ones} = ${end}` : "";
      return `Start at ${plan.start}. Jump the tens, then the ones: ${[tens, ones].filter(Boolean).join(", then ")}.`;
    }
    case "join": {
      const tens = (Math.floor(plan.a / 10) + Math.floor(plan.b / 10)) * 10;
      const ones = (plan.a % 10) + (plan.b % 10);
      return `Tens: ${Math.floor(plan.a / 10) * 10} + ${Math.floor(plan.b / 10) * 10} = ${tens}. Ones: ${plan.a % 10} + ${plan.b % 10} = ${ones}. ${tens} + ${ones} = ${tens + ones}.`;
    }
    case "takeAway": {
      const afterTens = plan.total - Math.floor(plan.remove / 10) * 10;
      return `Take away the tens, then the ones: ${plan.total} − ${Math.floor(plan.remove / 10) * 10} = ${afterTens}, then ${afterTens} − ${plan.remove % 10} = ${afterTens - (plan.remove % 10)}.`;
    }
    case "missingPart": {
      const count = blocksOf(plan.target)[plan.missing];
      const parts = blocksOf(plan.target);
      const worth = plan.missing === "ones" ? "" : `, worth ${count * PLACE_VALUE[plan.missing]}`;
      return `${plan.target} is ${countOf("hundreds", parts.hundreds)}, ${countOf("tens", parts.tens)} and ${countOf("ones", parts.ones)}. The missing part is ${countOf(plan.missing, count)}${worth}.`;
    }
    case "regroup": {
      const parts = blocksOf(plan.number);
      return `${plan.number} has ${countOf("tens", parts.tens)}. Trading 1 hundred gives 10 more tens: ${parts.tens} + 10 = ${parts.tens + 10} tens.`;
    }
    case "roll": {
      const { low, high, to } = rollPlan(plan.value);
      if (plan.value === to) return `${plan.value} is already a ten.`;
      if (plan.value - low === 5) return `${plan.value} is halfway, on the top of the hill, so it rolls on to ${high}.`;
      return `${plan.value} is ${Math.abs(plan.value - to)} from ${to} and ${10 - Math.abs(plan.value - to)} from ${to === low ? high : low}, so it rolls to ${to}.`;
    }
    case "pairs": {
      const pairs = Math.floor(plan.value / 2);
      return plan.value % 2
        ? `${plan.value} makes ${pairs} ${pairs === 1 ? "pair" : "pairs"} with 1 left over, so ${plan.value} is odd.`
        : `${plan.value} makes ${pairs} pairs with none left over, so ${plan.value} is even.`;
    }
    case "build":
      return `${plan.target} is ${quantityExpression(plan.standard)}.`;
    case "trade":
      return `Trade a block and the number stays the same: ${plan.target} = ${quantityExpression(plan.standard.hundreds ? { ...plan.standard, hundreds: plan.standard.hundreds - 1, tens: plan.standard.tens + 10 } : { ...plan.standard, tens: plan.standard.tens - 1, ones: plan.standard.ones + 10 })}.`;
    case "rows": {
      const totals = Array.from({ length: plan.rows }, (_, row) => (row + 1) * plan.perRow);
      return `Count on ${plan.perRow} for each ${plan.label.toLowerCase()}: ${totals.join(", ")}. That is ${plan.rows * plan.perRow}.`;
    }
    case "factFamily":
      return question.kind === "fact_family" ? `The family ${plan.family.join(", ")} makes: ${question.answers.join(", ")}.` : null;
  }
}
