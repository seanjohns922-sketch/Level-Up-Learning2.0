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
  | { kind: "jumps"; start: number; tens: number; ones: number; direction: 1 | -1; thinkAddition?: true }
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
  | { kind: "factFamily"; family: [number, number, number]; frames: Array<"+" | "-"> }
  /** W1 L1, W1 L3: put the numbers in order on the podium. */
  | { kind: "order"; numbers: number[]; descending: boolean; record: "arrows" | "typed" }
  /** W1 L3, W3 L1, W3 L3: drag the flag onto the number line. */
  | { kind: "flag" }
  /** W8 L1-L2: Numbot makes the next jump of the skip count; where he lands is the answer. */
  | { kind: "skipJump"; lo: number; hi: number; tick: number; start: number; step: number; labels: number[] }
  /** W8 L3: drag tiles from the palette to build the next terms. */
  | { kind: "patternTiles"; start: number; slots: number; tiles: number[]; expected: number[]; representation: "numbers" | "shapes" | "objects" }
  /** W5 L3: move counters to fill the ten-frame and make a friendly ten, then add the rest. */
  | { kind: "friendlyTen"; a: number; b: number; fill: number }
  /** W11 L2: pay each price into the purse with real notes and coins. */
  | { kind: "purse"; prices: Array<{ item: string; price: number }> }
  /** W4: drag the number cards into the Odd and Even hoops. */
  | { kind: "hoops" }
  /** W7: "If 15 + ? = 18, what is the missing number?" is typed, not picked (L2-NN-J06). */
  | { kind: "missingNumber"; a: number; total: number }
  /** W4 L3 addition facts within 20: both numbers on a double ten-frame, then the sum is typed. */
  | { kind: "addFact"; a: number; b: number; strategy: AddFactStrategy };

/** How a W4 L3 fact is best worked out: a double, a near double (one more than a double), or bridging ten. */
export type AddFactStrategy = "double" | "nearDouble" | "bridge";
export function addFactStrategy(a: number, b: number): AddFactStrategy {
  return a === b ? "double" : Math.abs(a - b) === 1 ? "nearDouble" : "bridge";
}

/** "8 + 8 is double 8. Double 8 is 16." The fact itself, explained by its strategy (L2-NN-03). */
export function addFactExplanation(a: number, b: number): string {
  const small = Math.min(a, b);
  switch (addFactStrategy(a, b)) {
    case "double": return `${a} + ${b} is double ${a}. Double ${a} is ${a + b}.`;
    case "nearDouble": return `${a} + ${b} is a near double: double ${small} is ${small * 2}, and 1 more makes ${a + b}.`;
    case "bridge": { const fill = 10 - a; return `Bridge ten: ${a} + ${fill} makes 10, then ${b - fill} more makes ${a + b}. So ${a} + ${b} = ${a + b}.`; }
  }
}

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

/** "If 15 + ? = 18, what is the missing number?" */
export function missingAddend(prompt: string): { a: number; total: number } | null {
  const match = /^If (\d+) \+ \? = (\d+), what is the missing number\?$/.exec(prompt);
  return match ? { a: Number(match[1]), total: Number(match[2]) } : null;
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
    // Week 6 Lesson 3 subtracts by thinking addition; its jumps check the answer.
    const thinkAddition = lesson === "6.3" ? ({ thinkAddition: true } as const) : {};
    return { kind: "jumps", start, tens: Math.floor(change / 10), ones: change % 10, direction: add ? 1 : -1, ...thinkAddition };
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

  if (lesson === "4.1" && (q.kind === "multiple_choice" || q.kind === "typed_response")) {
    const value = oddEvenValue(q.prompt);
    return value !== null && value <= 99 ? { kind: "pairs", value } : null;
  }

  if (["9.1", "9.2"].includes(lesson)) {
    if (q.kind === "equal_groups" && q.prompt === "How many objects are in all the equal groups?") return { kind: "rows", rows: q.groups, perRow: q.itemsPerGroup, label: "Group" };
    if (q.kind === "arrays" && q.mode === "arrays" && q.prompt === "How many dots are in the array?") return { kind: "rows", rows: q.rows, perRow: q.columns, label: "Row" };
  }

  if ((lesson === "1.1" || lesson === "1.3") && q.kind === "number_order" && !q.fractions?.length && new Set(q.numbers).size === q.numbers.length && q.numbers.length <= 5) {
    return { kind: "order", numbers: q.numbers, descending: !q.ascending, record: "arrows" };
  }
  if (lesson === "1.3" && q.kind === "typed_response") {
    const typedOrder = /^Type the numbers from smallest to largest: ([\d; ]+)\.$/.exec(q.prompt);
    const numbers = typedOrder?.[1]!.split(";").map((value) => Number(value.trim()));
    if (numbers && numbers.length <= 5 && new Set(numbers).size === numbers.length) return { kind: "order", numbers, descending: false, record: "typed" };
  }

  if ((lesson === "1.3" || lesson === "3.1" || lesson === "3.3") && q.kind === "number_line" && (q.mode === "placement" || q.mode === "estimate")) return { kind: "flag" };

  if ((lesson === "8.1" || lesson === "8.2") && q.kind === "skip_count" && ["forward", "backward", "missing"].includes(q.mode)) return skipJumpPlan(q.sequence, q.step);

  if (lesson === "8.3" && q.kind === "skip_count" && q.mode === "create" && q.expectedSequence?.length && q.representation) {
    return { kind: "patternTiles", start: q.sequence[0]!, slots: q.expectedSequence.length, tiles: q.options, expected: q.expectedSequence, representation: q.representation };
  }

  if (lesson === "5.3" && STRATEGY_KINDS.has(q.kind)) {
    const pair = sum(q.prompt, "+");
    const fill = pair ? 10 - (pair[0] % 10) : 0;
    if (pair && fill < 10 && fill <= pair[1]) return { kind: "friendlyTen", a: pair[0], b: pair[1], fill };
  }

  if (lesson === "11.2" && q.kind === "mixed_word_problem" && !q.countUp) {
    const prices = pricesOf(q.prompt);
    if (prices && prices.reduce((total, entry) => total + entry.price, 0) === q.answer) return { kind: "purse", prices };
  }

  if (["4.1", "4.2", "4.3"].includes(lesson) && q.kind === "odd_even_sort" && (q.mode === "identify" || q.mode === "odd_even_sums")) return { kind: "hoops" };

  if (lesson === "4.3" && q.kind === "typed_response") {
    const fact = /^What is (\d+) \+ (\d+)\?$/.exec(q.prompt);
    const [a, b] = fact ? [Number(fact[1]), Number(fact[2])] : [0, 0];
    if (fact && a >= 1 && b >= 1 && a <= 10 && b <= 10 && Number(q.answer) === a + b) return { kind: "addFact", a, b, strategy: addFactStrategy(a, b) };
  }

  if (["7.1", "7.2", "7.3"].includes(lesson) && q.kind === "multiple_choice") {
    const missing = missingAddend(q.prompt);
    if (missing && missing.total > missing.a) return { kind: "missingNumber", ...missing };
  }

  if (lesson === "7.2" && q.kind === "fact_family" && q.mode === "write_sentences" && (q.familyType ?? "add_sub") === "add_sub") {
    const [a, b, total] = q.family as [number, number, number];
    if (a + b !== total) return null;
    return { kind: "factFamily", family: [a, b, total], frames: a === b ? ["+", "-"] : ["+", "+", "-", "-"] };
  }

  return null;
}

const hasPicture = (value: number) => COINS.some((coin) => coin.value === value);

/**
 * A skip count on a number line: Numbot stands on the term before the gap (the last term when the
 * next one is asked) and makes one jump of the count. -1 marks the gap in a missing-term pattern.
 */
export function skipJumpPlan(sequence: number[], step: number): Extract<Level2HandsOn, { kind: "skipJump" }> | null {
  const gap = sequence.indexOf(-1);
  const known = sequence.filter((value) => value >= 0);
  if (known.length < 2 || step <= 0) return null;
  const rising = known[1]! > known[0]!;
  const jump = rising ? step : -step;
  // Standing on the term before the gap; a gap at the very start is reached jumping back from the next term.
  const start = gap < 0 ? known[known.length - 1]! : gap > 0 ? sequence[gap - 1]! : sequence[1]!;
  const landing = gap === 0 ? start - jump : start + jump;
  const all = [...known, landing];
  const lo = Math.max(0, Math.min(...all) - step);
  const hi = Math.max(...all) + step;
  return { kind: "skipJump", lo, hi, tick: hi - lo <= 40 ? 1 : step, start, step, labels: known };
}

/** "A drink costs $8. An apple costs $4." and "A muffin costs $3. You buy 5.": each price to pay. */
export function pricesOf(prompt: string): Array<{ item: string; price: number }> | null {
  const two = /^An? (.+?) costs \$(\d+)\. An? (.+?) costs \$(\d+)\. How much do they cost altogether\?$/.exec(prompt);
  if (two) return [{ item: two[1]!, price: Number(two[2]) }, { item: two[3]!, price: Number(two[4]) }];
  const many = /^An? (.+?) costs \$(\d+)\. You buy (\d+)\. How much do they cost altogether\?$/.exec(prompt);
  if (many) return Array.from({ length: Number(many[3]) }, () => ({ item: many[1]!, price: Number(many[2]) }));
  return null;
}

const TYPED_KINDS = new Set<Level2HandsOn["kind"]>(["jumps", "roll", "takeAway", "friendlyTen", "rows", "missingNumber", "addFact"]);

/** How a hands-on task is answered: the task's own choices or answer, never a new one. */
export function level2Answer(plan: Level2HandsOn, question: Year2QuestionData): Level2Answer {
  if (["build", "trade", "factFamily", "order", "flag", "skipJump", "patternTiles", "hoops"].includes(plan.kind)) return { type: "board" };
  const q = question as Year2QuestionData & { answer?: unknown; options?: unknown[]; expected?: number };
  const answer = q.kind === "number_line" ? String(q.expected) : String(q.answer);
  // Numbers worked out are typed: the jump sum, the nearest ten, the take-away, the friendly ten, the count
  // on the rows and the missing number (L2-NN-J06). Money, odd/even and join keep their approved choices.
  if (TYPED_KINDS.has(plan.kind) && /^\d+$/.test(answer)) return { type: "number", answer: Number(answer) };
  if (q.kind === "typed_response" || q.kind === "place_value_builder") return /^\d+$/.test(answer) ? { type: "number", answer: Number(answer) } : { type: "word", answer };
  const options = (q.options ?? []).map(String);
  const prefix = q.kind === "mixed_word_problem" ? q.optionPrefix : undefined;
  return { type: "choice", options, answer, prefix };
}

/** The question as the hands-on card asks it: an order typed as a list is put in order on the podium. */
export function level2Prompt(plan: Level2HandsOn, question: Year2QuestionData): string {
  if (plan.kind === "order" && plan.record === "typed") return "Put the numbers in order, smallest first.";
  return question.prompt;
}

/** The activity chip names how the child answers: a board, a typed answer or a choice. */
export function level2ActivityLabel(plan: Level2HandsOn, question: Year2QuestionData): string {
  const { type } = level2Answer(plan, question);
  return type === "board" ? "HANDS-ON" : type === "choice" ? "MULTIPLE CHOICE" : "TYPED RESPONSE";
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
export function rollPlan(value: number, unit = 10) {
  const low = Math.floor(value / unit) * unit;
  return { low, high: low + unit, to: value - low >= unit / 2 ? low + unit : low };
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
      const change = plan.tens * 10 + plan.ones;
      if (plan.thinkAddition) return `Think addition: ${change} + ${plan.start - change} = ${plan.start}, so ${plan.start} − ${change} = ${plan.start - change}.`;
      const afterTens = plan.start + plan.direction * plan.tens * 10;
      const end = afterTens + plan.direction * plan.ones;
      const tens = plan.tens ? `${plan.start} ${Array.from({ length: plan.tens }, () => `${sign} 10`).join(" ")} = ${afterTens}` : "";
      const ones = plan.ones ? `${afterTens} ${sign} ${plan.ones} = ${end}` : "";
      // Name only the jumps there are: "Jump the ones" when there are no tens to jump.
      const what = tens && ones ? "Jump the tens, then the ones" : tens ? "Jump the tens" : "Jump the ones";
      return `Start at ${plan.start}. ${what}: ${[tens, ones].filter(Boolean).join(", then ")}.`;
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
        : `${plan.value} makes ${pairs} ${pairs === 1 ? "pair" : "pairs"} with none left over, so ${plan.value} is even.`;
    }
    case "build":
      return `${plan.target} is ${quantityExpression(plan.standard)}.`;
    case "trade":
      return `Trade a block and the number stays the same: ${plan.target} = ${quantityExpression(plan.standard.hundreds ? { ...plan.standard, hundreds: plan.standard.hundreds - 1, tens: plan.standard.tens + 10 } : { ...plan.standard, tens: plan.standard.tens - 1, ones: plan.standard.ones + 10 })}.`;
    case "rows": {
      const totals = Array.from({ length: plan.rows }, (_, row) => (row + 1) * plan.perRow);
      return `Count on ${plan.perRow} for each ${plan.label.toLowerCase()}: ${totals.join(", ")}. That is ${plan.rows * plan.perRow}.`;
    }
    case "order": {
      const sorted = [...plan.numbers].sort((a, b) => (plan.descending ? b - a : a - b));
      return `Compare the hundreds first, then the tens, then the ones: ${sorted.join(", ")}.`;
    }
    case "flag":
      return null;
    case "skipJump": {
      const answer = (question as { answer?: number }).answer;
      return `Count by ${plan.step}s from ${plan.start}: one jump of ${plan.step} lands on ${answer}.`;
    }
    case "patternTiles": {
      const down = plan.expected[0]! < plan.start;
      return `Start at ${plan.start} and ${down ? "take away" : "add"} ${Math.abs(plan.expected[0]! - plan.start)} each time: ${[plan.start, ...plan.expected].join(", ")}.`;
    }
    case "friendlyTen":
      return `Make a friendly ten: ${plan.a} + ${plan.fill} = ${plan.a + plan.fill}. Then add the rest: ${plan.a + plan.fill} + ${plan.b - plan.fill} = ${plan.a + plan.b}.`;
    case "purse": {
      const totals = runningTotals(plan.prices.map((entry) => entry.price));
      return `Pay each price and count on: ${totals.map((total) => `$${total}`).join(", ")}. That is $${totals[totals.length - 1]}.`;
    }
    case "hoops":
      return "Even numbers end in 0, 2, 4, 6 or 8: every counter has a partner. Odd numbers end in 1, 3, 5, 7 or 9: one is left over.";
    case "addFact":
      return addFactExplanation(plan.a, plan.b);
    case "missingNumber":
      return `Count on from ${plan.a} to ${plan.total}: that is ${plan.total - plan.a}. So ${plan.a} + ${plan.total - plan.a} = ${plan.total}.`;
    case "factFamily":
      return question.kind === "fact_family" ? `The family ${plan.family.join(", ")} makes: ${question.answers.join(", ")}.` : null;
  }
}

/** "1 of 4 parts shaded": a Level 2 fraction picture named in words, never by its letter (L2-NN-J03). */
export function fractionPictureWords(question: Year2QuestionData | null, modelId: string): string {
  if (question?.kind !== "area_model_select") return modelId;
  const model = question.models?.find((entry) => entry.id === modelId);
  if (!model) return modelId;
  const shaded = model.shadedParts?.length ?? model.numerator;
  return `${shaded} of ${model.denominator} ${model.denominator === 1 ? "part" : "parts"} shaded`;
}

/**
 * The right answer as the Level 2 wrong sheet shows it, for the tasks whose answer is built or picked
 * rather than one stored value (L2-NN-J02, J03, J05). Null keeps the task's own answer.
 */
export function level2CorrectAnswer(question: Year2QuestionData | null): string | null {
  if (!question) return null;
  switch (question.kind) {
    case "arrays":
      return question.mode === "repeated_addition" && question.repeatedAddition ? question.repeatedAddition : null;
    case "area_model_select":
      if (question.mode === "shade_fraction") return `${question.numerator} of ${question.denominator} parts shaded`;
      if (question.mode === "repeated_halving") return question.connectionAnswer ?? null;
      return question.correctModelId ? fractionPictureWords(question, question.correctModelId) : null;
    case "partition_expand": {
      if (question.standard.thousands || question.target >= 1000) return null;
      const standard = { hundreds: question.standard.hundreds / 100, tens: question.standard.tens / 10, ones: question.standard.ones };
      if (question.mode === "expand") return PLACES.map((place) => String(standard[place] * PLACE_VALUE[place])).join(" + ");
      if (question.mode === "partition") return quantityExpression(standard);
      // Any other way is right; one trade shows a way that works.
      const traded = standard.hundreds ? { ...standard, hundreds: standard.hundreds - 1, tens: standard.tens + 10 } : standard.tens ? { ...standard, tens: standard.tens - 1, ones: standard.ones + 10 } : null;
      return traded ? `Another way, such as ${quantityExpression(traded)}` : null;
    }
    default:
      return null;
  }
}
