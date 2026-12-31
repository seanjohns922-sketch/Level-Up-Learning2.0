// Which Levels 4-6 Number lesson tasks get a hands-on way to work them out, and the plain rules each
// interaction follows. Pure functions only: the lesson card and the integrity script share them, so a
// task can never silently drop out of (or into) a pattern. The question data itself is never changed:
// these rules only read it, and every typed answer is marked against the question's own answer.
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { parseTypedNumber } from "@/lib/typed-answers";

/** A place on the place-value chart, as a power of ten: 5 is hundred thousands, 0 ones, -3 thousandths. */
export type PlacePower = number;

export type NumberHandsOn =
  /** Every number line: the flag (or fraction card) is dragged onto the line; tapping still works. */
  | { kind: "flag" }
  /** × or ÷ by 10, 100 or 1000: the digits slide across a place-value chart, then the answer is typed. */
  /** `matchSlide` (Level 4): the answer box opens only once the slide matches the question's × or ÷, so it cannot be skipped. */
  | { kind: "slide"; start: string; operation: "×" | "÷"; factor: 10 | 100 | 1000; answer: string; places: [PlacePower, PlacePower]; headsAsWritten?: true; matchSlide?: true }
  /** A fraction (or a benchmark percentage) of a quantity: split the bar, shade the parts, then type. */
  | { kind: "bar"; whole: number; numerator: number; denominator: number; answer: number; percent?: number }
  /** A computation with number choices: typed instead of picked. */
  | { kind: "typed"; answer: string }
  /** Shade the hundredths grid to the fraction, then type the decimal (and the percentage). */
  | { kind: "grid"; fraction: string; hundredths: number; answer: string; convert?: { decimalAnswer: string; percentAnswer: string } }
  /** The fraction wall: the fraction's strip is shaded; each choice is built on its own strip, then picked. */
  /** `revealAfterPick` (Level 5): whether a strip lines up is shown only after the pick, so the child judges it (L5-1). */
  | { kind: "wall"; source: { numerator: number; denominator: number }; options: string[]; answer: string; odd: boolean; revealAfterPick: boolean }
  /** The area model for a 2-digit × 2-digit product: split both sides into tens and ones, then type. */
  | { kind: "area"; left: number; top: number; answer: string; ask: { row: number; col: number } | null }
  /** Real Australian money: pay the total, or give the change (or the money left), by dragging notes and coins. */
  /** `countPaid` (Level 4): the money paid is shown only as notes and coins, so the till never prints its total. */
  | { kind: "money"; mode: "pay" | "change"; paid: number; cents: boolean; answer: number; options: string[]; left: boolean; countPaid?: boolean }
  /** Prime or composite: arrange the number as tiles in equal rows before choosing. */
  | { kind: "tiles"; n: number }
  /** A temperature change on a draggable thermometer, then typed (or the change chosen). */
  | { kind: "thermo"; start: number; min: number; max: number; startLabel: string; changeText: string; answer: string; typed: boolean; target: number | null; asks: "temperature" | "change" }
  /** Move the point on the Cartesian plane; where it lands is the answer. */
  | { kind: "plane"; start: { x: number; y: number }; bounds: { xMin: number; xMax: number; yMin: number; yMax: number }; move: string; options: string[]; answer: string }
  /** "What is output 4?" in a followed algorithm: typed instead of picked (the pattern is still chosen after). */
  | { kind: "algorithm" };

/** "y5-w8-l3" -> { level: 5, week: 8, lesson: 3 }; anything that is not a Levels 4-6 Number lesson -> null. */
export function numberLevel46Lesson(lessonId: string) {
  const match = /^y([456])-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { level: Number(match[1]), week: Number(match[2]), lesson: Number(match[3]) } : null;
}

const num = (text: string) => parseTypedNumber(text.replace(/,/g, ""));
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

/** The digits of a number with their place powers: "47" -> 4 at 1, 7 at 0; "0.032" -> 3 at -2, 2 at -3. */
export function placeDigits(value: string): Array<{ digit: number; power: PlacePower }> {
  const [whole = "", fraction = ""] = value.replace(/,/g, "").split(".");
  const out: Array<{ digit: number; power: PlacePower }> = [];
  [...whole].forEach((d, i) => out.push({ digit: Number(d), power: whole.length - 1 - i }));
  [...fraction.replace(/0+$/, "")].forEach((d, i) => out.push({ digit: Number(d), power: -1 - i }));
  // Leading zeros ("0.032", "047") are not digits of the number; the chart fills in the zeros it needs.
  while (out.length > 1 && out[0]!.digit === 0) out.shift();
  // Trailing whole-number zeros ("4,700") are placeholders too: the digits that move are 4 and 7.
  while (out.length > 1 && out.at(-1)!.digit === 0 && out.at(-1)!.power >= 0) out.pop();
  return out;
}

/** The number a row of digits shows once it has slid `shift` places left (negative: right). */
export function shiftedValue(start: string, shift: number): number {
  return Number(placeDigits(start).reduce((sum, { digit, power }) => sum + digit * 10 ** (power + shift), 0).toPrecision(12));
}

/** The places the chart shows: from the highest any digit reaches to the lowest, always including ones. */
function chartPlaces(start: string, shift: number): [PlacePower, PlacePower] {
  const powers = placeDigits(start).map((d) => d.power);
  const all = [...powers, ...powers.map((p) => p + shift), 0];
  return [Math.max(...all), Math.min(...all)];
}

const SHIFT_MC = /^After (multiplying|dividing) by (10|100|1000), ([\d,]+(?:\.\d+)?) becomes which number\?$/;
const SHIFT_EQUATION = /^(?:If )?([\d,]*\.?\d+) ([×÷]) (10|100|1000) = (?:\?|___)(?:, type the answer\.)?$/;

/** × or ÷ by 10, 100, 1000 worked on the place-value chart, when the question's answer is that shift exactly. */
/** [headsAsWritten]: Level 6 shows the column heads as written (t, h, th), so tenths do not read as tens. [matchSlide]: Level 4 opens the box only on the matching slide. */
function slidePlan(question: Year2QuestionData, headsAsWritten = false, matchSlide = false): NumberHandsOn | null {
  if (question.kind !== "multiple_choice" && question.kind !== "typed_response") return null;
  const answer = String(question.answer ?? "");
  const mc = SHIFT_MC.exec(question.prompt);
  const eq = SHIFT_EQUATION.exec(question.prompt);
  const start = mc?.[3] ?? eq?.[1];
  const operation: "×" | "÷" | undefined = mc ? (mc[1] === "multiplying" ? "×" : "÷") : (eq?.[2] as "×" | "÷" | undefined);
  const factor = Number(mc?.[2] ?? eq?.[3]);
  if (!start || !operation || ![10, 100, 1000].includes(factor)) return null;
  const shift = (operation === "×" ? 1 : -1) * Math.log10(factor);
  const expected = num(answer);
  if (expected === null || !close(shiftedValue(start, shift), expected)) return null;
  if (question.kind === "multiple_choice" && !(question.options ?? []).includes(answer)) return null;
  return { kind: "slide", start: start.replace(/,/g, ""), operation, factor: factor as 10 | 100 | 1000, answer, places: chartPlaces(start, shift), ...(headsAsWritten ? { headsAsWritten: true as const } : {}), ...(matchSlide ? { matchSlide: true as const } : {}) };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** The most parts the bar is split into. */
export const BAR_MAX_PARTS = 12;
const FRACTION_OF = /^(\d+)\/(\d+) of (\d+) = \?$/;
const PERCENT_OF = /^(\d+)% of (\d+) = \?$/;

/** "4/7 of 42 = ?" (or a benchmark "25% of 80 = ?") with a whole-number answer: split and shade a bar. */
function barPlan(question: Year2QuestionData): NumberHandsOn | null {
  if (question.kind !== "typed_response" || typeof question.answer !== "string" || !/^\d+$/.test(question.answer)) return null;
  const answer = Number(question.answer);
  const fraction = FRACTION_OF.exec(question.prompt);
  const percent = PERCENT_OF.exec(question.prompt);
  let numerator: number, denominator: number, whole: number, pct: number | undefined;
  if (fraction) [numerator, denominator, whole] = [Number(fraction[1]), Number(fraction[2]), Number(fraction[3])];
  else if (percent) {
    pct = Number(percent[1]);
    const g = gcd(pct, 100);
    [numerator, denominator, whole] = [pct / g, 100 / g, Number(percent[2])];
  } else return null;
  if (denominator < 2 || denominator > BAR_MAX_PARTS || numerator < 1 || numerator >= denominator || whole % denominator !== 0) return null;
  if ((whole / denominator) * numerator !== answer) return null;
  return { kind: "bar", whole, numerator, denominator, answer, percent: pct };
}

/** "What is 900 × 2?" with number choices (Level 5 W5 L1 fast multiplication): typed instead of picked. */
const FAST_MULTIPLY = /^(?:What is|Which answer matches) ([\d,]+) × ([\d,]+)\?$/;
function typedPlan(question: Year2QuestionData): NumberHandsOn | null {
  if (question.kind !== "multiple_choice" || typeof question.answer !== "string") return null;
  const match = FAST_MULTIPLY.exec(question.prompt);
  const value = num(question.answer);
  if (!match || value === null || (num(match[1]!) ?? NaN) * (num(match[2]!) ?? NaN) !== value) return null;
  return (question.options ?? []).every((option) => num(option) !== null) ? { kind: "typed", answer: question.answer } : null;
}

// ── Round 2 ──

type Loose = Year2QuestionData & { options?: Array<string | number>; answer?: string | number; visual?: Record<string, unknown> & { type?: string } };
const optionStrings = (q: Loose) => (q.options ?? []).map(String);
const answerOf = (q: Loose) => String(q.answer ?? "");

/** "Which decimal matches 6/10?", "Write the decimal that matches 2/10." (tenths) and "Convert 4/5" (to a decimal and a percentage). */
function gridPlan(q: Loose): NumberHandsOn | null {
  const visual = q.visual;
  const tenths = /^(?:Which decimal matches|Write the decimal that matches) (\d+)\/10\.?\??$/.exec(q.prompt);
  if (tenths && visual?.type === "decimal_model" && visual.model === "tenths_bar" && Number(visual.numerator) === Number(tenths[1])) {
    const n = Number(tenths[1]);
    if (n < 1 || n > 10 || !typedNumberMatches(String(n / 10), answerOf(q))) return null;
    if (q.kind === "multiple_choice" && !optionStrings(q).includes(answerOf(q))) return null;
    return q.kind === "multiple_choice" || q.kind === "typed_response" ? { kind: "grid", fraction: `${n}/10`, hundredths: n * 10, answer: answerOf(q) } : null;
  }
  const convert = /^Convert (\d+)\/(\d+)$/.exec(q.prompt);
  if (convert && q.kind === "typed_response" && visual?.type === "fraction_decimal_percent_conversion") {
    const hundredths = (100 * Number(convert[1])) / Number(convert[2]);
    if (!Number.isInteger(hundredths) || hundredths < 1 || hundredths > 100) return null;
    return { kind: "grid", fraction: `${convert[1]}/${convert[2]}`, hundredths, answer: answerOf(q), convert: { decimalAnswer: String(visual.decimalAnswer), percentAnswer: String(visual.percentAnswer) } };
  }
  return null;
}

const FRACTION = /^(\d+)\/(\d+)$/;
/** The most parts a strip of the wall is split into. */
export const WALL_MAX_PARTS = 24;
const WALL_PROMPT = /^(?:Choose the equivalent fraction for|Which fraction is equivalent to|Which fraction matches|Which fraction shows the same value as|Which fraction does not belong with|Which one does not match) (\d+)\/(\d+)[.?]$/;
/** "Which fraction is equivalent to 1/4?" (or "does not belong with 3/4") with fraction choices: built on the wall. */
function wallPlan(q: Loose, revealAfterPick: boolean): NumberHandsOn | null {
  const match = WALL_PROMPT.exec(q.prompt);
  if (!match || q.kind !== "multiple_choice") return null;
  const options = optionStrings(q);
  const fractions = options.map((o) => FRACTION.exec(o));
  if (!fractions.every((f) => f && Number(f[2]) >= 2 && Number(f[2]) <= WALL_MAX_PARTS && Number(f[1]) <= Number(f[2]))) return null;
  const source = { numerator: Number(match[1]), denominator: Number(match[2]) };
  if (source.denominator > WALL_MAX_PARTS || !options.includes(answerOf(q))) return null;
  return { kind: "wall", source, options, answer: answerOf(q), odd: /does not/.test(q.prompt), revealAfterPick };
}

/** The tens and ones of a 2-digit number: 39 -> [30, 9]; a whole number of tens stays whole (50 -> [50]). */
export const tensAndOnes = (n: number) => (n >= 10 && n % 10 ? [n - (n % 10), n % 10] : [n]);
const AREA_TOTAL = /^(?:Use the box method idea to work out (\d+) × (\d+)\.|(\d+) × (\d+))$/;
const AREA_BOX = /^In the box method for (\d+) × (\d+), what is (\d+) × (\d+)\?$/;
/**
 * A box method or multiplication strategy question, worked on a split area model: 2-digit × 2-digit,
 * or at Level 4 (AC9M4N06) a 1-digit × 2-digit product, which splits into one row.
 */
function areaPlan(q: Loose, level: number): NumberHandsOn | null {
  if (q.kind !== "typed_response") return null;
  const visual = q.visual;
  const left = Number(visual?.leftValue ?? visual?.topValue);
  const top = Number(visual?.type === "box_method" ? visual.topValue : visual?.bottomValue);
  const side = (n: number, min: number) => n >= min && n <= 99;
  const sized = (side(left, 10) && side(top, 10)) || (level === 4 && ((side(left, 2) && side(top, 10)) || (side(left, 10) && side(top, 2))));
  if ((visual?.type !== "box_method" && visual?.type !== "multiplication_strategy") || !sized) return null;
  const total = AREA_TOTAL.exec(q.prompt);
  if (total) {
    const [a, b] = [Number(total[1] ?? total[3]), Number(total[2] ?? total[4])];
    return a * b === left * top && typedNumberMatches(String(left * top), answerOf(q)) ? { kind: "area", left, top, answer: answerOf(q), ask: null } : null;
  }
  const box = AREA_BOX.exec(q.prompt);
  if (!box || Number(box[1]) * Number(box[2]) !== left * top) return null;
  const [rows, cols] = [tensAndOnes(left), tensAndOnes(top)];
  const [a, b] = [Number(box[3]), Number(box[4])];
  const row = rows.indexOf(a) >= 0 && cols.indexOf(b) >= 0 ? rows.indexOf(a) : rows.indexOf(b);
  const col = rows.indexOf(a) >= 0 && cols.indexOf(b) >= 0 ? cols.indexOf(b) : cols.indexOf(a);
  if (row < 0 || col < 0 || !typedNumberMatches(String(a * b), answerOf(q))) return null;
  return { kind: "area", left, top, answer: answerOf(q), ask: { row, col } };
}

/** "How much change…" or "What is the total cost…" with real money (Level 4 W8, Level 5 W2 L1): paid or given in notes and coins. */
function moneyPlan(lesson: { level: number; week: number; lesson: number }, q: Loose): NumberHandsOn | null {
  const visual = q.visual;
  const answer = num(answerOf(q).replace("$", ""));
  if (answer === null || answer < 0 || (q.kind !== "multiple_choice" && q.kind !== "typed_response" && q.kind !== "mixed_word_problem")) return null;
  const options = optionStrings(q);
  if (q.kind !== "typed_response" && !options.some((o) => num(o) === answer)) return null;
  const cents = !Number.isInteger(answer * 1) || options.some((o) => /\.\d/.test(o));
  const level4 = lesson.level === 4 && lesson.week === 8 && lesson.lesson <= 2;
  const level5 = lesson.level === 5 && lesson.week === 2 && lesson.lesson === 1;
  if (!level4 && !level5) return null;
  if (visual?.type === "australian_money" && /How much change/.test(q.prompt)) {
    const paid = ((visual.pieces as Array<{ value: number }> | undefined) ?? []).reduce((sum, piece) => sum + piece.value, 0);
    return paid > 0 && paid >= answer ? { kind: "money", mode: "change", paid, cents, answer, options, left: false, ...(level4 ? { countPaid: true } : {}) } : null;
  }
  if ((visual?.type === "australian_money" || visual?.type === "shopping_list") && /What is the total cost/.test(q.prompt)) return { kind: "money", mode: "pay", paid: 0, cents: cents || level5, answer, options, left: false };
  if (visual?.type === "shopping_list" && typeof visual.budget === "number" && /How much money is left\?$/.test(q.prompt)) return { kind: "money", mode: "change", paid: visual.budget, cents, answer, options, left: true };
  return null;
}

/** "Is 57 prime, composite, or neither?": the tiles are arranged in equal rows first. */
export const TILE_MAX_ROWS = 12;
function tilesPlan(q: Loose): NumberHandsOn | null {
  const match = /^Is (\d+) prime, composite, or neither\?$/.exec(q.prompt);
  return match && q.kind === "multiple_choice" && Number(match[1]) >= 1 && Number(match[1]) <= 120 ? { kind: "tiles", n: Number(match[1]) } : null;
}

/** Temperature contexts (Level 6 W4): the change is made on a draggable thermometer. */
function thermoPlan(q: Loose): NumberHandsOn | null {
  const visual = q.visual;
  if (visual?.type !== "integer_context" || visual.context !== "temperature") return null;
  const line = visual.numberLine as { min?: number; max?: number } | undefined;
  const [start, change] = [Number(visual.currentValue), Number(visual.change)];
  const min = Math.min(Number(line?.min ?? -12), start, start + change, start - change);
  const max = Math.max(Number(line?.max ?? 12), start, start + change, start - change);
  const answer = answerOf(q);
  const end = typeof visual.endValue === "number" ? visual.endValue : null;
  // "What was the starting temperature?": the thermometer starts at the end and the rise is taken back.
  const reverse = /starting temperature/.test(q.prompt);
  const expected = reverse ? start - change : start + change;
  const typedAnswer = num(answer) !== null && num(answer) === expected && (q.kind === "typed_response" || optionStrings(q).every((o) => num(o) !== null));
  const what = /What happened\?$/.test(q.prompt) && end !== null && q.kind === "multiple_choice";
  // "A temperature moves from 2°C to −6°C. What is the change?": move it from start to end, then type the change.
  const changeAsked = /What is the (?:total )?change\?$/.test(q.prompt) && end !== null && q.kind === "typed_response" && num(answer) === end - start;
  if (!typedAnswer && !what && !changeAsked) return null;
  const unit = "°C";
  const changeText = what || changeAsked ? `Start ${fmtSigned(start)}${unit} · End ${fmtSigned(end!)}${unit}` : `${String(visual.changeLabel ?? (change > 0 ? "Rise" : "Drop"))} ${Math.abs(change)}${unit}`;
  return { kind: "thermo", start, min, max, startLabel: String(visual.currentLabel ?? "Start"), changeText, answer, typed: !what, target: what || changeAsked ? end : null, asks: changeAsked ? "change" : "temperature" };
}
/** −5 written with a true minus, as the cards write it. */
export const fmtSigned = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

/** "(−2, 1)", "(-2,1)" and "-2, 1" as a point, or null. */
export function parsePoint(text: string): { x: number; y: number } | null {
  const match = /^\(?\s*([−-]?\d+)\s*,\s*([−-]?\d+)\s*\)?$/.exec(text.trim());
  return match ? { x: Number(match[1]!.replace("−", "-")), y: Number(match[2]!.replace("−", "-")) } : null;
}
/** "Point (3, -2) moves left 5 and up 3. New coordinate?": the point is dragged there on the plane. */
function planePlan(q: Loose): NumberHandsOn | null {
  const visual = q.visual;
  const match = /^Point (\(-?\d+, -?\d+\)) moves ((?:left|right|up|down) \d+(?: and (?:left|right|up|down) \d+)?)\. New coordinate\?$/.exec(q.prompt);
  if (!match || q.kind !== "multiple_choice" || visual?.type !== "cartesian_grid") return null;
  const start = parsePoint(match[1]!)!;
  const options = optionStrings(q);
  if (!options.every((o) => parsePoint(o)) || !options.includes(answerOf(q))) return null;
  let [x, y] = [start.x, start.y];
  for (const [, dir, n] of match[2]!.matchAll(/(left|right|up|down) (\d+)/g)) {
    if (dir === "left") x -= Number(n); if (dir === "right") x += Number(n);
    if (dir === "up") y += Number(n); if (dir === "down") y -= Number(n);
  }
  const answer = parsePoint(answerOf(q))!;
  if (answer.x !== x || answer.y !== y) return null;
  const bounds = { xMin: Number(visual.xMin), xMax: Number(visual.xMax), yMin: Number(visual.yMin), yMax: Number(visual.yMax) };
  return { kind: "plane", start, bounds, move: match[2]!, options, answer: answerOf(q) };
}
/** The choice a point on the plane stands for, or the point written "(x, y)". */
export const planeResponse = (point: { x: number; y: number }, options: string[]) =>
  options.find((o) => { const p = parsePoint(o); return p?.x === point.x && p.y === point.y; }) ?? `(${point.x}, ${point.y})`;

/** Number choices typed instead of picked: the missing digit (L4 W5 L1) and square numbers (L6 W2 L3). */
const DIGIT_BOX = /^Which digit goes in the box\? /;
const SQUARES = /^(?:What is \d+²\?|What is √\d+\?|__² = \d+|What is the next square after \d+²?\?)$/;
function typedListPlan(lesson: { level: number; week: number; lesson: number }, q: Loose): NumberHandsOn | null {
  if (q.kind !== "multiple_choice" || !optionStrings(q).every((o) => /^\d+$/.test(o)) || !optionStrings(q).includes(answerOf(q))) return null;
  if (lesson.level === 4 && lesson.week === 5 && lesson.lesson === 1 && DIGIT_BOX.test(q.prompt)) return { kind: "typed", answer: answerOf(q) };
  if (lesson.level === 6 && lesson.week === 2 && lesson.lesson === 3 && SQUARES.test(q.prompt)) return { kind: "typed", answer: answerOf(q) };
  return null;
}

/** The hands-on plan for a Levels 4-6 Number lesson task, or null when the task keeps its usual card. */
export function numberLevel46HandsOn(lessonId: string, question: Year2QuestionData): NumberHandsOn | null {
  const lesson = numberLevel46Lesson(lessonId);
  if (!lesson) return null;
  if (question.kind === "number_line") return { kind: "flag" };
  if (question.kind === "number_line_place" && (question.mode === "place_fraction" || (question.mode === "pick_point" && !question.pointOptions?.length))) return { kind: "flag" };
  if ((lesson.level === 4 && lesson.week === 4 && lesson.lesson <= 2) || (lesson.level === 6 && lesson.week === 3)) return slidePlan(question, lesson.level === 6, lesson.level === 4);
  if ((lesson.level === 6 && lesson.week === 7 && lesson.lesson === 1) || (lesson.level === 6 && lesson.week === 9 && lesson.lesson === 2)) return barPlan(question);
  if (lesson.level === 5 && lesson.week === 5 && lesson.lesson === 1) return typedPlan(question);
  const q = question as Loose;
  const at = (level: number, week: number, lessons: number[]) => lesson.level === level && lesson.week === week && lessons.includes(lesson.lesson);
  if (at(4, 9, [2]) || at(4, 12, [1]) || at(5, 9, [1]) || at(5, 10, [1, 3])) { const plan = gridPlan(q); if (plan) return plan; }
  if (at(4, 9, [1, 3]) || at(5, 7, [1])) { const plan = wallPlan(q, lesson.level === 5); if (plan) return plan; }
  if (at(4, 6, [2]) || at(5, 5, [2])) { const plan = areaPlan(q, lesson.level); if (plan) return plan; }
  { const plan = moneyPlan(lesson, q); if (plan) return plan; }
  if (at(6, 2, [1])) { const plan = tilesPlan(q); if (plan) return plan; }
  if (at(6, 4, [2, 3])) { const plan = thermoPlan(q); if (plan) return plan; }
  if (at(6, 10, [3])) { const plan = planePlan(q); if (plan) return plan; }
  if (at(4, 11, [1, 2, 3]) && question.kind === "skip_count" && (question.mode === "algorithm_follow" || question.mode === "algorithm_decision")) return { kind: "algorithm" };
  return typedListPlan(lesson, q);
}

/**
 * The question as the child now works it. "After multiplying by 10, 792 becomes which number?" offered
 * choices; on the chart there are none, so it reads "What is 792 × 10?". The task's data is unchanged.
 */
export function numberPlanPrompt(prompt: string, plan: NumberHandsOn): string {
  const mc = plan.kind === "slide" ? SHIFT_MC.exec(prompt) : null;
  return mc ? `What is ${mc[3]} ${mc[1] === "multiplying" ? "×" : "÷"} ${mc[2]}?` : prompt;
}

/** What the child does, as the activity chip and the card's badge say it. */
export const NUMBER_PLAN_LABEL: Record<NumberHandsOn["kind"], string> = {
  flag: "Number line", slide: "Slide the digits", bar: "Split and shade", typed: "Typed answer", grid: "Shade the grid", wall: "Fraction wall",
  area: "Area model", money: "Real money", tiles: "Make rectangles", thermo: "Thermometer", plane: "Move the point", algorithm: "Typed answer",
};

/** True when the answer is typed (the wrong-answer sheet then says "You entered"). */
export const numberPlanTyped = (plan: NumberHandsOn) => ["slide", "bar", "typed", "grid", "area", "algorithm"].includes(plan.kind) || (plan.kind === "thermo" && plan.typed);

/**
 * The decimal and percentage typed for "Convert 4/5", marked as the conversion card marks them. Both are
 * compared as numbers, so "0.8", "0.80" and ".8" all pass (the hundredths grid shows 80 squares, which
 * leads to "0.80"), and the percentage may be typed with or without its "%".
 */
export function conversionTypedMatches(decimal: string, percent: string, expected: { decimalAnswer: string; percentAnswer: string }): boolean {
  const withoutPercent = (value: string) => value.trim().replace(/\s*%$/, "");
  return typedNumberMatches(decimal, expected.decimalAnswer) && typedNumberMatches(withoutPercent(percent), withoutPercent(expected.percentAnswer));
}

/** Two fractions with the same value. */
export const sameFraction = (a: { numerator: number; denominator: number }, b: { numerator: number; denominator: number }) => a.numerator * b.denominator === b.numerator * a.denominator;

/** A typed answer against the question's own: "4,700", "4700" and "4 700" are the same number. */
export function typedNumberMatches(typed: string, answer: string | number): boolean {
  const a = num(String(answer));
  const t = num(typed.trim().replace(/\s+(?=\d{3}\b)/g, ""));
  return a !== null && t !== null && close(t, a);
}

/** Names of the chart's columns, by place power, read aloud. */
export const PLACE_NAMES: Record<number, string> = {
  5: "hundred thousands", 4: "ten thousands", 3: "thousands", 2: "hundreds", 1: "tens", 0: "ones", [-1]: "tenths", [-2]: "hundredths", [-3]: "thousandths",
};
/** The short heads drawn on the chart. */
export const PLACE_HEADS: Record<number, string> = { 5: "HTh", 4: "TTh", 3: "Th", 2: "H", 1: "T", 0: "O", [-1]: "t", [-2]: "h", [-3]: "th" };

/**
 * What the chart shows after a slide: each column's digit, with a placeholder 0 in an empty column
 * between the digits and the ones (and from the point to a decimal's first digit), or nothing.
 */
export function chartRow(start: string, shift: number, places: [PlacePower, PlacePower]): Array<{ power: PlacePower; digit: number | null; placeholder: boolean }> {
  const digits = new Map(placeDigits(start).map(({ digit, power }) => [power + shift, digit]));
  const top = Math.max(0, ...digits.keys());
  const bottom = Math.min(...digits.keys());
  const row: Array<{ power: PlacePower; digit: number | null; placeholder: boolean }> = [];
  for (let power = places[0]; power >= places[1]; power--) {
    if (digits.has(power)) row.push({ power, digit: digits.get(power)!, placeholder: false });
    // Zeros hold the empty places from the highest digit down to the ones, and after the point up to the digits.
    else if (power <= top && power >= Math.min(0, bottom)) row.push({ power, digit: 0, placeholder: true });
    else row.push({ power, digit: null, placeholder: false });
  }
  return row;
}

/** The number a chart row shows, written as the child would ("4700", "0.032"). */
export function chartNumber(row: ReturnType<typeof chartRow>): string {
  const whole = row.filter((cell) => cell.power >= 0 && cell.digit !== null).map((cell) => cell.digit).join("") || "0";
  const fraction = row.filter((cell) => cell.power < 0 && cell.digit !== null).map((cell) => cell.digit).join("");
  return fraction ? `${whole}.${fraction}` : whole;
}

/** The fraction-of-a-quantity steps, as the bar says them. */
export function barHint(plan: Extract<NumberHandsOn, { kind: "bar" }>, parts: number, shaded: number): string {
  if (parts !== plan.denominator) return `Split the bar into ${plan.denominator} equal parts: the bottom number of ${plan.numerator}/${plan.denominator}.`;
  if (shaded !== plan.numerator) return `Each part is 1/${plan.denominator} of ${plan.whole}. Shade ${plan.numerator} of them.`;
  return `${plan.numerator} of ${plan.denominator} equal parts are shaded. Work out one part, then the shaded total.`;
}
