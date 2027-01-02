// Which Level 3 Number lesson tasks get a hands-on way to work them out, and the plain facts and
// rules each interaction needs. Pure functions only: the lesson card and the Level 3 integrity
// script share them, so a task can never silently drop out of (or into) a pattern.
// The question data itself is never changed: these rules only read it.
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { moneyPieceFor } from "@/lib/money-pieces";
import type { FactSign } from "@/components/level2/hands-on/FactFamilyBuild";

export type ColumnPlace = "thousands" | "hundreds" | "tens" | "ones";
const PLACE_BY_LABEL: Record<string, ColumnPlace> = { H: "hundreds", T: "tens", O: "ones" };
export const singularPlace = (place: ColumnPlace) => place.slice(0, -1);
export const placeCount = (place: ColumnPlace, count: number) => `${count} ${count === 1 ? singularPlace(place) : place}`;

export type Level3HandsOn =
  /** W5: a place-value mat beside the written column; trades on the mat cross out the digits. */
  | { kind: "column"; operation: "+" | "-"; places: ColumnPlace[]; top: number[]; bottom: number[]; answer: number; check: boolean }
  /** W1 L2: the last three places of the number on the mat; trade 1 hundred for 10 tens, then count the tens. */
  | { kind: "regroup"; number: number; answer: number }
  /**
   * W3 L2-L3, W4 L1-L2: drag chosen jumps onto an open number line. "add" jumps on by `part` from
   * `total`; "back" jumps back by `part` from `total`; "up" counts up from `part` to `total` (the gap
   * is the answer). W4 L1 asks the child to decide between counting back and up first. W3 L3
   * (compensation) also offers `roundUp`, the next ten above the part, then a jump back to fix it.
   */
  | { kind: "jumps"; mode: JumpMode; total: number; part: number; decide?: { quicker: "back" | "up"; reason: string }; roundUp?: number; response: Level3Response }
  /**
   * W4 L3, W6: one part-part-whole bar per step. A take-away step puts its start in the whole; an add
   * step puts both numbers in the parts. W6 L1 asks "add or take away?" for each step before its bar
   * appears; W6 L3 asks for an estimate first.
   */
  | { kind: "bar"; steps: BarStep[]; knownFact?: string; ask?: BarAsk; response: Level3Response }
  /** W7: equal groups as rows; touching each row counts on (and builds the repeated addition), then answer. */
  | { kind: "rows"; rows: number; perRow: number; label: "Group" | "Row"; sentence: boolean; response: Level3Response }
  /** W1-W3 number lines: drag a flag onto the line; W12 fraction lines: drag the fraction card (tapping still works). */
  | { kind: "flag" }
  /** W3 L1: join the blocks of a double (or near double): the tens together, then the ones. */
  | { kind: "join"; a: number; b: number; response: Level3Response }
  /** W2 L2-L3: the number rolls down the hill between two hundreds (or tens) to the nearer one. */
  | { kind: "roll"; value: number; unit: number; response: Level3Response }
  /** W8 L1: copies of the family numbers dragged into the four sentence frames (the Level 2 builder). */
  | { kind: "factFamily"; family: [number, number, number]; frames: FactSign[]; answers: string[] }
  /** W1 L2: the number built the usual way on a mat; trade a block down a column to partition it another way. */
  | { kind: "partition"; target: number; places: ColumnPlace[]; standard: number[] }
  /** W1 L3: drag the numbers onto the podium in order. */
  | { kind: "order"; numbers: number[]; ascending: boolean }
  /** W9 L1: touch the real notes and coins biggest first, counting on in cents. */
  | { kind: "money"; pieces: number[]; response: Level3Response }
  /** W9: count up the change in real coins from the price to the money paid. */
  | { kind: "change"; item: string; cost: number; paid: number; response: Level3Response }
  /** W9 L2: a shop total. The story's card keeps its shopping list and operation choice; the total is typed. */
  | { kind: "shopTotal"; response: Level3Response }
  /** W9 L3: equal prices skip-counted on a price line, one jump per item. */
  | { kind: "priceLine"; item: string; price: number; quantity: number; response: Level3Response }
  /** W10 L1: run the machine one step at a time and type each output on the tape; output 4 is the answer. */
  | { kind: "machine"; start: number; step: number; steps: string[]; outputs: number[]; pattern: PatternCheck }
  /** W10 L2: the number token goes down the rules in order and stops at the first true one; then pick the code. */
  | { kind: "decision"; value: number; rules: DecisionRule[]; options: string[]; answer: string; pattern: PatternCheck };

export type PatternCheck = { options: string[]; answer: string };
/** A decision rule: the test it makes and the code it outputs when the test is true. */
export type DecisionRule = { text: string; test: "endsIn" | "even" | "otherwise"; digit?: number; output: number };

export type BarStep = { sign: "+" | "-"; from: number; change: number; result: number };
/** What a two-step bar asks before the bar: the operation of each step, or an estimate of the answer. */
export type BarAsk = { kind: "operation" } | { kind: "estimate"; rounded: [number, number, number]; options: number[]; answer: number };
export type JumpMode = "add" | "back" | "up";
/** How the task is answered once the hands-on part is done: the lesson's own choices, or a typed number. */
export type Level3Response =
  | { type: "choice"; options: string[]; answer: string; prefix?: string }
  | { type: "number"; answer: number }
  /** W9 change and totals: dollars and cents typed in two boxes ($3.50); the answer is in dollars (3.5). */
  | { type: "money"; answer: number };

/** "y3-w5-l3" -> { week: 5, lesson: 3 }; anything that is not a Level 3 Number lesson -> null. */
export function level3Lesson(lessonId: string) {
  const match = /^y3-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { week: Number(match[1]), lesson: Number(match[2]) } : null;
}

export const PLACE_VALUE: Record<ColumnPlace, number> = { thousands: 1000, hundreds: 100, tens: 10, ones: 1 };

/** The most blocks a mat column holds: a usual 9, plus 10 from one trade. */
export const PARTITION_COLUMN_MAX = 19;

/**
 * Trade one block of column `from` for 10 of the column on its right. Refused (with why) when there
 * is nothing to trade or the next column is already full.
 */
export function tradePartition(places: ColumnPlace[], counts: number[], from: number): { ok: true; counts: number[] } | { ok: false; reason: string } {
  const place = places[from]!;
  const into = places[from + 1];
  if (!into) return { ok: false, reason: "Ones cannot be traded for anything smaller." };
  if (counts[from] === 0) return { ok: false, reason: `No ${place} to trade.` };
  if (counts[from + 1]! + 10 > PARTITION_COLUMN_MAX) return { ok: false, reason: `The ${into} column is full. Trade from another column.` };
  return { ok: true, counts: counts.map((count, index) => (index === from ? count - 1 : index === from + 1 ? count + 10 : count)) };
}

/** "83 thousands + 3 hundreds + 13 tens + 2 ones": the partition as the typed boxes always recorded it. */
export const partitionExpression = (places: ColumnPlace[], counts: number[]) =>
  places.map((place, index) => `${counts[index]} ${counts[index] === 1 ? singularPlace(place) : place}`).join(" + ");

const digitsOf = (row: string[]) => row.map((digit) => Number(digit || 0));
const valueOf = (digits: number[]) => digits.reduce((sum, digit) => sum * 10 + digit, 0);

/** The hands-on plan for a Level 3 Number task, or null when the task keeps its usual card. */
export function level3HandsOn(lessonId: string, question: Year2QuestionData): Level3HandsOn | null {
  const lesson = level3Lesson(lessonId);
  if (!lesson) return null;

  if (lesson.week === 1 && lesson.lesson === 2 && question.kind === "typed_response") {
    const match = /^Regroup 1 hundred as 10 tens in ([\d,]+)\. How many tens now\?$/.exec(question.prompt);
    const number = match ? Number(match[1]!.replace(/,/g, "")) : NaN;
    const answer = Number(question.answer);
    if (!Number.isInteger(number) || Math.floor(number / 100) % 10 === 0 || answer !== Math.floor(number / 10) % 10 + 10) return null;
    return { kind: "regroup", number, answer };
  }

  if ((lesson.week === 3 && (lesson.lesson === 2 || lesson.lesson === 3)) || (lesson.week === 4 && lesson.lesson <= 2)) {
    const jumps = jumpsPlan(lesson.week, lesson.lesson, question);
    if (jumps) return jumps;
  }

  if (lesson.week === 4 && lesson.lesson === 3) return relatedFactPlan(question);
  if (lesson.week === 6 && question.kind === "mixed_word_problem" && question.mode === "two_step_add_sub") return twoStepPlan(question, lesson.lesson);

  if (question.kind === "number_line" && (question.mode === "placement" || question.mode === "estimate")) return { kind: "flag" };
  // Every Week 12 fraction-line item (place, pick, order) keeps its support bar back until a wrong try.
  if (question.kind === "number_line_place") return { kind: "flag" };
  if (question.kind === "number_order" && !question.fractions && !question.visual && question.numbers.every(Number.isFinite)) return { kind: "order", numbers: question.numbers, ascending: question.ascending };
  if (lesson.week === 2 && lesson.lesson >= 2 && (question.kind === "multiple_choice" || question.kind === "typed_response")) return rollPlan(question);
  if (lesson.week === 3 && lesson.lesson === 1) return joinPlan(question);
  if (lesson.week === 7) return rowsPlan(question);
  if (question.kind === "partition_expand" && question.mode === "flexible_partition") {
    const std = question.standard;
    const hasThousands = (std.thousands ?? 0) > 0 || question.target >= 1000;
    const places: ColumnPlace[] = hasThousands ? ["thousands", "hundreds", "tens", "ones"] : ["hundreds", "tens", "ones"];
    const standard = places.map((place) => Math.floor((std[place as keyof typeof std] ?? 0) / PLACE_VALUE[place]));
    if (standard.reduce((sum, count, index) => sum + count * PLACE_VALUE[places[index]!], 0) !== question.target) return null;
    return { kind: "partition", target: question.target, places, standard };
  }
  if (question.kind === "fact_family" && question.mode === "write_sentences") return factFamilyPlan(question);
  if (lesson.week === 9 && question.kind === "mixed_word_problem") return moneyPlan(question);
  if (lesson.week === 10 && question.kind === "skip_count") return algorithmPlan(question);

  if (lesson.week === 5 && question.kind === "typed_response") {
    const method = question.writtenMethod;
    if (!method || (method.operation !== "+" && method.operation !== "-")) return null;
    const places = method.placeValueLabels.map((label) => PLACE_BY_LABEL[label]);
    if (places.some((place) => !place) || method.top.length !== places.length || method.bottom.length !== places.length) return null;
    const top = digitsOf(method.top);
    const bottom = digitsOf(method.bottom);
    const answer = method.operation === "+" ? valueOf(top) + valueOf(bottom) : valueOf(top) - valueOf(bottom);
    if (String(answer) !== question.answer || answer < 0 || answer >= 10 ** places.length) return null;
    return { kind: "column", operation: method.operation, places: places as ColumnPlace[], top, bottom, answer, check: lesson.lesson === 3 };
  }

  return null;
}

/** The lesson's own way of answering a choice or typed task, read from the question. */
export function responseOf(question: Year2QuestionData): Level3Response | null {
  if (question.kind === "multiple_choice") return { type: "choice", options: question.options, answer: question.answer };
  if (question.kind === "addition_strategy" || question.kind === "subtraction_strategy") {
    return { type: "choice", options: question.options.map(String), answer: String(question.answer) };
  }
  if (question.kind === "mixed_word_problem" && question.options.length && !question.optionPrefix) {
    return { type: "choice", options: question.options.map(String), answer: String(question.answer) };
  }
  if (question.kind === "typed_response" && /^\d+$/.test(question.answer)) return { type: "number", answer: Number(question.answer) };
  return null;
}

/**
 * A calculation's answer is typed, never picked: the lesson's own choices become a number box with
 * the same answer (W3 doubles, jumps and compensation, W4 count back or up, difference and related facts).
 */
function typedCalculation(question: Year2QuestionData): Level3Response | null {
  const response = responseOf(question);
  if (!response) return null;
  return /^\d+$/.test(String(response.answer)) ? { type: "number", answer: Number(response.answer) } : null;
}

function jumpsPlan(week: number, lesson: number, question: Year2QuestionData): Level3HandsOn | null {
  const response = typedCalculation(question);
  if (!response || ("visual" in question && question.visual) || ("writtenMethod" in question && question.writtenMethod)) return null;
  const answer = Number(response.answer);
  const prompt = question.prompt;
  if (week === 3) {
    const match = /^Solve (\d+) \+ (\d+)\.$/.exec(prompt);
    if (!match) return null;
    const [a, b] = [Number(match[1]), Number(match[2])];
    if (a + b !== answer) return null;
    // Compensation (Lesson 3): a part just under a ten can be rounded up, then the extra taken back.
    const roundUp = lesson === 3 ? compensationJump(b) : null;
    return { kind: "jumps", mode: "add", total: a, part: b, ...(roundUp ? { roundUp } : {}), response };
  }
  if (lesson === 1) {
    const match = /^Solve (\d+) - (\d+)\. Decide first: count back or count up\.$/.exec(prompt);
    if (!match) return null;
    const [total, part] = [Number(match[1]), Number(match[2])];
    const advice = ("helper" in question && question.helper) || ("hint" in question && question.hint) || "";
    const quicker = /count up/i.test(advice) ? "up" : "back";
    return total - part === answer && total > part ? { kind: "jumps", mode: quicker, total, part, decide: { quicker, reason: advice }, response } : null;
  }
  const match = /^Find the difference between (\d+) and (\d+)\.$/.exec(prompt) ?? /^How much more is (\d+) than (\d+)\?$/.exec(prompt);
  if (!match) return null;
  const [x, y] = [Number(match[1]), Number(match[2])];
  return Math.abs(x - y) === answer && x !== y ? { kind: "jumps", mode: "up", total: Math.max(x, y), part: Math.min(x, y), response } : null;
}

function relatedFactPlan(question: Year2QuestionData): Level3HandsOn | null {
  const response = typedCalculation(question);
  if (!response) return null;
  const known = /^If (\d+) \+ (\d+) = (\d+), what is (\d+) - (\d+)\?$/.exec(question.prompt);
  const plain = /^Use a related fact to solve (\d+) - (\d+)\.$/.exec(question.prompt);
  const [whole, part] = known ? [Number(known[4]), Number(known[5])] : plain ? [Number(plain[1]), Number(plain[2])] : [NaN, NaN];
  if (!(whole > part) || String(whole - part) !== String(response.answer)) return null;
  if (known && (Number(known[3]) !== whole || Number(known[1]) !== part)) return null;
  return {
    kind: "bar",
    steps: [{ sign: "-", from: whole, change: part, result: whole - part }],
    knownFact: known ? `${known[1]} + ${known[2]} = ${known[3]}` : `${part} + ? = ${whole}`,
    response,
  };
}

/** A number rounded to the nearest ten (a 5 rounds up). */
const nearestTen = (value: number) => Math.round(value / 10) * 10;

/**
 * Lesson 3's estimate: each number rounded to the nearest ten, worked with the story's own signs.
 * The other choices are the same rounded numbers with one step's sign the wrong way round (what a
 * child who misreads the story gets), or 100 more or less when that would not be a fair choice.
 * Every other choice is at least 40 from the estimate, so it is never the closer one to the answer.
 */
export function twoStepEstimate(steps: BarStep[]): Extract<BarAsk, { kind: "estimate" }> | null {
  const [first, second] = steps;
  if (!first || !second) return null;
  const rounded: [number, number, number] = [nearestTen(first.from), nearestTen(first.change), nearestTen(second.change)];
  const apply = (signs: [BarStep["sign"], BarStep["sign"]]) =>
    rounded[0] + (signs[0] === "+" ? rounded[1] : -rounded[1]) + (signs[1] === "+" ? rounded[2] : -rounded[2]);
  const flip = (sign: BarStep["sign"]) => (sign === "+" ? "-" : "+");
  const answer = apply([first.sign, second.sign]);
  const candidates = [apply([flip(first.sign), second.sign]), apply([first.sign, flip(second.sign)]), answer + 100, answer - 100, answer + 200];
  const options = [answer];
  for (const value of candidates) {
    if (options.length < 3 && value > 0 && options.every((other) => Math.abs(other - value) >= 40)) options.push(value);
  }
  return answer > 0 && options.length === 3 ? { kind: "estimate", rounded, options: options.sort((a, b) => a - b), answer } : null;
}

/** A two-step story: its start and two changes, with the signs that make the lesson's own answer. */
function twoStepPlan(question: Extract<Year2QuestionData, { kind: "mixed_word_problem" }>, lessonNumber: number): Level3HandsOn | null {
  // The answer is typed: the bar shows the calculation, so the child works it out.
  const response: Level3Response | null = /^\d+$/.test(String(question.answer)) ? { type: "number", answer: Number(question.answer) } : null;
  const numbers = (question.prompt.replace(/\bYear \d+/g, "").match(/\d+/g) ?? []).map(Number);
  if (!response || numbers.length !== 3) return null;
  const [start, first, second] = numbers as [number, number, number];
  const fits = (["+", "-"] as const).flatMap((a) => (["+", "-"] as const).map((b) => [a, b] as const))
    .filter(([a, b]) => start + (a === "+" ? first : -first) + (b === "+" ? second : -second) === Number(question.answer));
  if (fits.length !== 1) return null;
  const [a, b] = fits[0]!;
  const middle = a === "+" ? start + first : start - first;
  if (middle < 0) return null;
  const steps: BarStep[] = [
    { sign: a, from: start, change: first, result: middle },
    { sign: b, from: middle, change: second, result: Number(question.answer) },
  ];
  const ask: BarAsk | null = lessonNumber === 1 ? { kind: "operation" } : lessonNumber === 3 ? twoStepEstimate(steps) : null;
  return { kind: "bar", steps, ...(ask ? { ask } : {}), response };
}

function rollPlan(question: Year2QuestionData): Level3HandsOn | null {
  const response = responseOf(question);
  const unitText = /nearest (\d[\d,]*)/.exec(question.prompt)?.[1];
  const valueText = /(\d[\d,]*)/.exec(question.prompt)?.[1];
  if (!response || !unitText || !valueText) return null;
  const unit = Number(unitText.replace(/,/g, ""));
  const value = Number(valueText.replace(/,/g, ""));
  // Only a number that lies between two multiples, and only when rounding it gives the lesson's answer.
  if (![10, 100, 1000].includes(unit) || value % unit === 0 || Math.round(value / unit) * unit !== Number(response.answer)) return null;
  return { kind: "roll", value, unit, response };
}

function joinPlan(question: Year2QuestionData): Level3HandsOn | null {
  const response = typedCalculation(question);
  const sum = /^Solve (\d+) \+ (\d+)\.$/.exec(question.prompt) ?? /^A student says "(\d+) \+ (\d+) = \d+"/.exec(question.prompt);
  if (!response || !sum) return null;
  const [a, b] = [Number(sum[1]), Number(sum[2])];
  if (a + b !== Number(response.answer) || a + b > 999) return null;
  return { kind: "join", a, b, response };
}

function factFamilyPlan(question: Extract<Year2QuestionData, { kind: "fact_family" }>): Level3HandsOn | null {
  const [a, b, whole] = question.family;
  const frames = question.answers.map((sentence) => /[+\-×÷]/.exec(sentence.replace(/−/g, "-"))?.[0]);
  if (a === undefined || b === undefined || whole === undefined || frames.some((sign) => !sign)) return null;
  return { kind: "factFamily", family: [a, b, whole], frames: frames as FactSign[], answers: question.answers };
}

function rowsPlan(question: Year2QuestionData): Level3HandsOn | null {
  if (question.kind === "equal_groups") {
    return { kind: "rows", rows: question.groups, perRow: question.itemsPerGroup, label: "Group", sentence: false, response: { type: "choice", options: question.options.map(String), answer: String(question.answer) } };
  }
  if (question.kind === "arrays" && (question.mode === "arrays" || question.mode === "repeated_addition")) {
    const sentence = question.mode === "repeated_addition";
    if (sentence && !question.repeatedAddition) return null;
    const answer = sentence ? question.repeatedAddition! : String(question.answer);
    return { kind: "rows", rows: question.rows, perRow: question.columns, label: "Row", sentence, response: { type: "choice", options: question.options.map(String), answer } };
  }
  const groups = /^(?:How many objects are in )?(\d+) groups of (\d+)(?: makes how many)?\?$/.exec(question.prompt);
  const response = responseOf(question);
  if (!groups || !response || Number(response.answer) !== Number(groups[1]) * Number(groups[2])) return null;
  return { kind: "rows", rows: Number(groups[1]), perRow: Number(groups[2]), label: "Group", sentence: false, response };
}

function moneyPlan(question: Extract<Year2QuestionData, { kind: "mixed_word_problem" }>): Level3HandsOn | null {
  // Every money answer is typed: cents as a number, dollars and cents in two boxes.
  const typedMoney = { type: "money" as const, answer: question.answer };
  const visual = question.visual;
  if (question.mode === "money_equivalence" && visual?.type === "australian_money") {
    const pieces = visual.pieces.map((piece) => piece.value);
    // Real pictures only: a value without one keeps the old card.
    if (!pieces.every((value) => moneyPieceFor(value)) || Math.round(pieces.reduce((sum, value) => sum + value, 0) * 100) !== question.answer) return null;
    return { kind: "money", pieces, response: { type: "number", answer: question.answer } };
  }
  const change = /^An? (.+) costs \$(\d+\.\d\d)\. You pay \$(\d+\.\d\d)\. How much change should you receive\?$/.exec(question.prompt);
  if (change && question.correctOperation === "-") {
    const [cost, paid] = [Number(change[2]), Number(change[3])];
    if (Math.round((paid - cost) * 100) !== Math.round(question.answer * 100)) return null;
    return { kind: "change", item: change[1]!, cost, paid, response: typedMoney };
  }
  if (question.visual?.type === "shopping_list" && question.correctOperation === "+" && /What is the total cost\?$/.test(question.prompt)) {
    const prices = question.visual.items.map((item) => item.price);
    if (prices.length !== 2 || Math.round((prices[0]! + prices[1]!) * 100) !== Math.round(question.answer * 100)) return null;
    return { kind: "shopTotal", response: typedMoney };
  }
  const equal = /^One (.+) costs \$(\d+\.\d\d)\. You buy (\d+)\. What is the total cost\?$/.exec(question.prompt);
  if (equal && question.correctOperation === "x") {
    const [price, quantity] = [Number(equal[2]), Number(equal[3])];
    if (quantity < 2 || Math.round(price * quantity * 100) !== Math.round(question.answer * 100)) return null;
    return { kind: "priceLine", item: equal[1]!, price, quantity, response: typedMoney };
  }
  return null;
}

const RULE_FORMS: Array<[RegExp, (match: RegExpExecArray) => Omit<DecisionRule, "text">]> = [
  [/^If (?:the number|it) ends in (\d), output (\d+) and stop\.$/, (m) => ({ test: "endsIn", digit: Number(m[1]), output: Number(m[2]) })],
  [/^If it is even, output (\d+) and stop\.$/, (m) => ({ test: "even", output: Number(m[1]) })],
  [/^Otherwise, output (\d+)\.$/, (m) => ({ test: "otherwise", output: Number(m[1]) })],
];

export const ruleHolds = (rule: DecisionRule, value: number) =>
  rule.test === "otherwise" || (rule.test === "even" ? value % 2 === 0 : value % 10 === rule.digit);

/** The index of the first rule that is true for the number: where the token stops. */
export const stoppingRule = (rules: DecisionRule[], value: number) => rules.findIndex((rule) => ruleHolds(rule, value));

function algorithmPlan(question: Extract<Year2QuestionData, { kind: "skip_count" }>): Level3HandsOn | null {
  const steps = question.algorithmSteps ?? [];
  const patternOptions = question.patternOptions ?? [];
  if (!question.patternDescription || !patternOptions.includes(question.patternDescription)) return null;
  const pattern = { options: patternOptions, answer: question.patternDescription };
  if (question.mode === "algorithm_follow") {
    const outputs = question.algorithmPattern ?? [];
    const start = question.algorithmStart;
    if (start === undefined || outputs.length !== 4 || outputs[3] !== question.answer) return null;
    if (outputs.some((value, index) => value !== start + question.step * index)) return null;
    return { kind: "machine", start, step: question.step, steps, outputs, pattern };
  }
  if (question.mode === "algorithm_decision" && question.algorithmStart !== undefined) {
    const rules: DecisionRule[] = [];
    for (const text of steps) {
      const form = RULE_FORMS.map(([pattern, read]) => { const match = pattern.exec(text); return match ? read(match) : null; }).find(Boolean);
      if (!form) return null;
      rules.push({ text, ...form });
    }
    const stop = stoppingRule(rules, question.algorithmStart);
    if (stop < 0 || rules[stop]!.output !== question.answer) return null;
    return { kind: "decision", value: question.algorithmStart, rules, options: question.options.map(String), answer: String(question.answer), pattern };
  }
  return null;
}

/** Where a jump line starts, and where it must end (null while the end is what the child finds). */
export function jumpLine(mode: JumpMode, total: number, part: number) {
  if (mode === "add") return { start: total, end: total + part, direction: 1 as const, goal: part };
  if (mode === "back") return { start: total, end: total - part, direction: -1 as const, goal: part };
  return { start: part, end: total, direction: 1 as const, goal: total - part };
}

/** The friendly ten a part rounds up to when it is 5 or less below it (19 -> 20, 8 -> 10), or null. */
export function compensationJump(part: number) {
  const roundUp = Math.ceil(part / 10) * 10;
  return roundUp - part >= 1 && roundUp - part <= 5 ? roundUp : null;
}

/** The jump sizes on offer: every one-digit jump, and tens to bridge quickly. */
export const JUMP_SIZES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50] as const;

/*
 * What the jump line writes and says before the answer is typed. Jumping on or back, the last landing is the
 * answer, so none of these names it; counting up, the end is the target and may be named.
 * (qa:number-nexus-year3-full-year checks every one against the end.)
 */
type JumpLineShape = ReturnType<typeof jumpLine>;

/** Beside the jumps back after rounding up (compensation): the method, never the number to land on. */
export const ROUND_UP_BACK_HINT = "Rounded up too far? Jump back the extra.";

/** Why a jump is refused, or "" when it is allowed. `left` is how far is still to jump before this one. */
export function jumpRefusal(mode: JumpMode | null, line: JumpLineShape, left: number, size: number, roundUp?: number): string {
  const isRoundUp = size === roundUp && left > 0 && size - left <= 9;
  if (size > 0 && size > left && !isRoundUp) return left < 0 ? `You went too far. Jump back ${-left}.` : mode === "up" ? `Too far: that jumps past ${line.end}. Try a smaller jump.` : `Too far: only ${left} more to jump.`;
  if (size < 0 && (left >= 0 || -size > -left)) return left >= 0 ? "Jump back only after you round up too far." : `Too far back: jump back ${-left}.`;
  return "";
}

/** The note after the jumps so far. */
export function jumpStatusNote(mode: JumpMode | null, line: JumpLineShape, left: number): string {
  if (left === 0) return mode === "up" ? `· You reached ${line.end}. Add up your jumps.` : "· Your jumps are done.";
  if (left < 0) return `· ${-left} too far: jump back`;
  return mode === "up" ? `· Keep jumping to reach ${line.end}` : `· ${left} more to jump`;
}

/** What is said on landing: the landing, unless it is the answer. */
export function jumpLandingSay(mode: JumpMode | null, line: JumpLineShape, landing: number): string | null {
  return mode !== "up" && landing === line.end ? null : String(landing);
}

/** A landing's label under the line: "?" on the answer. */
export function jumpLandingLabel(mode: JumpMode | null, line: JumpLineShape, value: number, index: number): string {
  return mode !== "up" && index > 0 && value === line.end ? "?" : String(value);
}

// ---------------------------------------------------------------------------------------------
// Column method on a mat (W5). The mat and the written sum are one state, so they always agree.

export type ColumnPlan = Extract<Level3HandsOn, { kind: "column" }>;
export type ColumnState = {
  /** Blocks in each column, left to right. */
  mat: number[];
  /** Subtraction: every value each top digit has had (the first is the written digit). */
  history: number[][];
  /** Addition: tens or hundreds carried into each column. */
  carries: number[];
  /** The digit written under each column, once it is right. */
  written: Array<number | null>;
};

export function startColumn(plan: ColumnPlan): ColumnState {
  return {
    mat: plan.operation === "-" ? [...plan.top] : plan.top.map((digit, index) => digit + plan.bottom[index]!),
    history: plan.top.map((digit) => [digit]),
    carries: plan.top.map(() => 0),
    written: plan.top.map(() => null),
  };
}

/** The column being worked on: the rightmost one with nothing written under it yet (-1 when done). */
export function currentColumn(state: ColumnState) {
  for (let index = state.written.length - 1; index >= 0; index -= 1) if (state.written[index] === null) return index;
  return -1;
}

/** Whether the current column must trade before its answer box opens. */
export function columnNeedsTrade(plan: ColumnPlan, state: ColumnState, column = currentColumn(state)) {
  if (column < 0) return false;
  return plan.operation === "-" ? state.mat[column]! < plan.bottom[column]! : state.mat[column]! >= 10;
}

/** The digit the current column's box wants once it has enough. */
export function expectedDigit(plan: ColumnPlan, state: ColumnState, column: number) {
  return plan.operation === "-" ? state.mat[column]! - plan.bottom[column]! : state.mat[column]!;
}

/**
 * Whether a subtraction column has been traded from: its count went down. A trade into it from the column on its left
 * also adds to its history, and does not count (503 − 178: trading a hundred has not yet traded a ten).
 */
export function tradedFrom(state: ColumnState, from: number) {
  return state.history[from]!.some((value, i, values) => i > 0 && value < values[i - 1]!);
}

export type TradeResult = { ok: true; state: ColumnState; from: number } | { ok: false; reason: string; glow?: number };

/**
 * Trade one block from column `from` into the column on its right (subtraction: 1 hundred -> 10
 * tens, 1 ten -> 10 ones), or 10 blocks of column `from` into the column on its left (addition:
 * 10 ones -> 1 ten). A trade that the current column does not need is refused with the reason,
 * and never costs a mark.
 */
export function tradeColumn(plan: ColumnPlan, state: ColumnState, from: number): TradeResult {
  const column = currentColumn(state);
  const place = plan.places[from]!;
  const here = plan.places[column];
  if (column < 0 || !here) return { ok: false, reason: "Every column is done." };

  if (plan.operation === "+") {
    if (from !== column) return { ok: false, reason: `Work on the ${here} first.` };
    if (state.mat[from]! < 10) return { ok: false, reason: `Only ${placeCount(place, state.mat[from]!)}. You need 10 to trade, so no trade is needed.` };
    const mat = [...state.mat];
    const carries = [...state.carries];
    mat[from] -= 10;
    mat[from - 1] += 1;
    carries[from - 1] += 1;
    return { ok: true, from, state: { ...state, mat, carries } };
  }

  if (!columnNeedsTrade(plan, state)) {
    return { ok: false, reason: `${placeCount(here, state.mat[column]!)} is enough to take away ${plan.bottom[column]}. No trade needed.` };
  }
  if (from >= column) return { ok: false, reason: `The ${here} need more. Trade from a bigger column.` };
  if (state.mat[from] === 0) {
    const bigger = plan.places[from - 1];
    return { ok: false, glow: from, reason: bigger ? `No ${place} to trade. Open a ${singularPlace(bigger)} first.` : `No ${place} to trade.` };
  }
  if (from < column - 1 && state.mat[from + 1]! > 0) {
    return { ok: false, reason: `There are ${placeCount(plan.places[from + 1]!, state.mat[from + 1]!)}. Trade a ${singularPlace(plan.places[from + 1]!)} instead.` };
  }
  const mat = [...state.mat];
  mat[from] -= 1;
  mat[from + 1] += 10;
  const history = state.history.map((values, index) => (index === from || index === from + 1 ? [...values, mat[index]!] : values));
  return { ok: true, from, state: { ...state, mat, history } };
}

/** Write a digit under the current column. Right digits are kept; a wrong one changes nothing. */
export function writeDigit(plan: ColumnPlan, state: ColumnState, digit: number): { right: boolean; state: ColumnState } {
  const column = currentColumn(state);
  if (column < 0 || columnNeedsTrade(plan, state) || digit !== expectedDigit(plan, state, column)) return { right: false, state };
  const written = [...state.written];
  written[column] = digit;
  return { right: true, state: { ...state, written } };
}

/** The written answer as a number, once every column is done. */
export const writtenAnswer = (state: ColumnState) => (state.written.every((digit) => digit !== null) ? valueOf(state.written as number[]) : null);

/** What the wrong-answer sheet says for a hands-on task, in the same words as the mat. */
export function level3Explanation(plan: Level3HandsOn): string | null {
  if (plan.kind === "flag" || plan.kind === "shopTotal") return null;
  if (plan.kind === "partition") return `Trade one block for 10 of the next place: ${plan.target.toLocaleString("en-AU")} is still ${plan.target.toLocaleString("en-AU")}, made a different way.`;
  if (plan.kind === "priceLine") return `${plan.quantity} × $${plan.price.toFixed(2)}: jump $${plan.price.toFixed(2)} once for each ${plan.item} to reach $${(plan.price * plan.quantity).toFixed(2)}.`;
  if (plan.kind === "factFamily") return `The family is ${plan.family.join(", ")}: ${plan.answers.join(", ")}. Division facts start with the whole, ${plan.family[2]}.`;
  if (plan.kind === "roll") {
    const lo = Math.floor(plan.value / plan.unit) * plan.unit;
    const middle = lo + plan.unit / 2;
    return `${plan.value.toLocaleString("en-AU")} is between ${lo.toLocaleString("en-AU")} and ${(lo + plan.unit).toLocaleString("en-AU")}. Halfway is ${middle.toLocaleString("en-AU")}, so it rounds to ${(plan.value >= middle ? lo + plan.unit : lo).toLocaleString("en-AU")}.`;
  }
  if (plan.kind === "join") {
    const tens = (n: number) => Math.floor(n / 10) * 10;
    return `Join the tens: ${tens(plan.a)} + ${tens(plan.b)} = ${tens(plan.a) + tens(plan.b)}. Join the ones: ${plan.a % 10} + ${plan.b % 10} = ${(plan.a % 10) + (plan.b % 10)}. Altogether ${plan.a + plan.b}.`;
  }
  if (plan.kind === "order") return `Compare the biggest place first (ten thousands, then thousands, and so on): ${[...plan.numbers].sort((a, b) => (plan.ascending ? a - b : b - a)).map((n) => n.toLocaleString("en-AU")).join(", ")}.`;
  if (plan.kind === "money") return `Count on from the biggest, in cents: 100 cents make 1 dollar. Altogether ${Math.round(plan.pieces.reduce((sum, value) => sum + value, 0) * 100)} cents.`;
  if (plan.kind === "change") return `Count up from $${plan.cost.toFixed(2)} to $${plan.paid.toFixed(2)}: the coins you add make $${(plan.paid - plan.cost).toFixed(2)} change.`;
  if (plan.kind === "rows") {
    const counts = Array.from({ length: plan.rows }, (_, row) => (row + 1) * plan.perRow);
    return plan.sentence
      ? `${plan.rows} rows of ${plan.perRow}: ${Array(plan.rows).fill(plan.perRow).join(" + ")}.`
      : `${plan.rows} groups of ${plan.perRow}. Count on by ${plan.perRow}: ${counts.join(", ")}. That makes ${plan.rows * plan.perRow}.`;
  }
  if (plan.kind === "machine") return `Start at ${plan.start} (output 1), then add ${plan.step} each time: ${plan.outputs.join(", ")}. Output 4 is ${plan.outputs[3]}.`;
  if (plan.kind === "decision") {
    const stop = stoppingRule(plan.rules, plan.value);
    return `Test the rules in order and stop at the first one that is true for ${plan.value}: rule ${stop + 1}. It outputs ${plan.answer}.`;
  }
  if (plan.kind === "bar") {
    return plan.steps.map((step) => `${step.from} ${step.sign === "+" ? "+" : "−"} ${step.change} = ${step.result}.`).join(" Then ") +
      (plan.steps.length > 1 ? " One bar for each step: the answer of the first is the start of the second." : " Take one part from the whole, and the other part is left.");
  }
  if (plan.kind === "jumps") {
    const { total, part } = plan;
    if (plan.mode === "add") return `${total} + ${part} = ${total + part}. Jump on from ${total}: make a friendly ten first, then jump the rest.`;
    const back = `Count back: jump back ${part} from ${total} and land on ${total - part}.`;
    const up = `Count up: jump from ${part} to ${total}. The jumps add up to ${total - part}.`;
    return `${total} − ${part} = ${total - part}. ${plan.decide?.quicker === "back" ? back : up}`;
  }
  if (plan.kind === "regroup") {
    const tens = Math.floor(plan.number / 10) % 10;
    return `1 hundred = 10 tens. There were ${tens} tens, and 10 more makes ${plan.answer} tens.`;
  }
  const top = valueOf(plan.top);
  const bottom = valueOf(plan.bottom);
  return plan.operation === "-"
    ? `${top} − ${bottom} = ${plan.answer}. Start with the ones. When a column does not have enough, trade from the next column (open a hundred first if there are no tens), then take away.`
    : `${top} + ${bottom} = ${plan.answer}. Start with the ones. When a column has 10 or more, trade 10 of them for 1 of the next column.`;
}

/** Whether the child types the answer (the wrong-answer sheet then says "You entered"). */
export const level3Typed = (plan: Level3HandsOn) => plan.kind === "column" || plan.kind === "regroup" || plan.kind === "machine" || ("response" in plan && plan.response.type !== "choice");
