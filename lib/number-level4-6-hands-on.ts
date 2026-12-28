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
  | { kind: "slide"; start: string; operation: "×" | "÷"; factor: 10 | 100 | 1000; answer: string; places: [PlacePower, PlacePower] }
  /** A fraction (or a benchmark percentage) of a quantity: split the bar, shade the parts, then type. */
  | { kind: "bar"; whole: number; numerator: number; denominator: number; answer: number; percent?: number }
  /** A computation with number choices: typed instead of picked. */
  | { kind: "typed"; answer: string };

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
function slidePlan(question: Year2QuestionData): NumberHandsOn | null {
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
  return { kind: "slide", start: start.replace(/,/g, ""), operation, factor: factor as 10 | 100 | 1000, answer, places: chartPlaces(start, shift) };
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
const FAST_MULTIPLY = /^(?:What is|Which answer matches) (\d+) × (\d+)\?$/;
function typedPlan(question: Year2QuestionData): NumberHandsOn | null {
  if (question.kind !== "multiple_choice" || typeof question.answer !== "string") return null;
  const match = FAST_MULTIPLY.exec(question.prompt);
  const value = num(question.answer);
  if (!match || value === null || Number(match[1]) * Number(match[2]) !== value) return null;
  return (question.options ?? []).every((option) => num(option) !== null) ? { kind: "typed", answer: question.answer } : null;
}

/** The hands-on plan for a Levels 4-6 Number lesson task, or null when the task keeps its usual card. */
export function numberLevel46HandsOn(lessonId: string, question: Year2QuestionData): NumberHandsOn | null {
  const lesson = numberLevel46Lesson(lessonId);
  if (!lesson) return null;
  if (question.kind === "number_line") return { kind: "flag" };
  if (question.kind === "number_line_place" && (question.mode === "place_fraction" || (question.mode === "pick_point" && !question.pointOptions?.length))) return { kind: "flag" };
  if ((lesson.level === 4 && lesson.week === 4 && lesson.lesson <= 2) || (lesson.level === 6 && lesson.week === 3)) return slidePlan(question);
  if ((lesson.level === 6 && lesson.week === 7 && lesson.lesson === 1) || (lesson.level === 6 && lesson.week === 9 && lesson.lesson === 2)) return barPlan(question);
  if (lesson.level === 5 && lesson.week === 5 && lesson.lesson === 1) return typedPlan(question);
  return null;
}

/**
 * The question as the child now works it. "After multiplying by 10, 792 becomes which number?" offered
 * choices; on the chart there are none, so it reads "What is 792 × 10?". The task's data is unchanged.
 */
export function numberPlanPrompt(prompt: string, plan: NumberHandsOn): string {
  const mc = plan.kind === "slide" ? SHIFT_MC.exec(prompt) : null;
  return mc ? `What is ${mc[3]} ${mc[1] === "multiplying" ? "×" : "÷"} ${mc[2]}?` : prompt;
}

/** True when the answer is typed (the wrong-answer sheet then says "You entered"). */
export const numberPlanTyped = (plan: NumberHandsOn) => plan.kind !== "flag";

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
