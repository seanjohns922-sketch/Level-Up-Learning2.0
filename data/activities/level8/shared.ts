import type { MultipleChoiceQuestion } from "@/data/activities/year2/lessonEngine";
import type { Cave7Visual } from "@/data/activities/cave7/shared";
import type { Level7Answer } from "@/lib/level7-answer";
import type { Level8Realm } from "@/lib/level8-config";
export const LEVEL8_CONTENT_REVISION = 4;

export type QuestionDraft = {
  prompt: string;
  answer: string | number;
  steps: string[];
  visual?: Cave7Visual;
  spaceVisual?: {
    circles?: {radius:number;label:string}[];
    /** floorGuides (3D): mark each raised point's floor point, with dashed guides to its x and y on the axes. */
    coordinate?: {edges?:[number,number][];showCoordinates?:boolean;floorGuides?:boolean;dimensions:2|3;points:{values:number[];label:string}[];caption:string};
    polygons?: import("@/data/assessments/revisions/level8StarpathFiveForms").Polygon8[];
    space?: import("@/data/assessments/revisions/level8StarpathFiveForms").Space8;
  };
  measurementVisual?: import("@/data/assessments/revisions/year8MeasurementFiveForms").Measurement8Visual;
  numberVisual?: import("./number-visual").Number8Visual;
  algebraVisual?: import("./algebra-visual").Algebra8Visual;
  chanceVisual?: import("./chance-visual").Chance8Visual;
  /** Expression answers that must be written expanded or fully factorised, not just equivalent. */
  format?: Level7Answer["format"];
  unit?: string;
  choices?: string[];
  input?: Level7Answer["kind"];
  labels?: string[];
  /**
   * The setup a question asks about ("A fair coin is tossed twice."). A weekly quiz asks about each experiment
   * once, because a second question on it (its probability, then its count) gives the first answer away.
   */
  experiment?: string;
};
export type Level8Question = MultipleChoiceQuestion & {
  lessonId: string;
  version: 1;
  steps: string[];
  answerSpec?: Level7Answer;
  experiment?: string;
};
export type LessonFactory = (seed: number) => QuestionDraft;
/**
 * Where a 3D point lands in the coordinate diagram's view, in grid units: y − x runs across and x + y into the
 * page (each floor step lifts a point about a third of a unit), z straight up. The origin is the nearest corner, as in
 * the rotatable grid's front view, so the x-axis runs off to the left, the y-axis to the right, and every point with
 * positive coordinates, with its drop line, sits behind them. Generators use it to keep points apart.
 */
export const coordinateView3D = (x: number, y: number, z: number) => ({ x: (y - x) * 0.95, y: -(x + y) * 0.34 - z });
/** Rounds half away from zero on the decimal value, so 6.7215 → 6.722 (toFixed gives 6.721). */
export const rounded = (n: number, places = 2) => {
  const text = String(Math.abs(n));
  if (text.includes("e")) return Number(n.toFixed(places));
  return (n < 0 ? -1 : 1) * Number(`${Math.round(Number(`${text}e${places}`))}e-${places}`);
};
/**
 * Puts "a" or "an" before a number or word as it is read aloud: "an 8 h flight",
 * "an $80 fee", "an 11.7 m pipe", "an $18,000 car", "an isosceles", but
 * "a 110 km trip". Pass capital for the start of a sentence.
 */
/**
 * A number answer the question already prints ("Solve p ÷ 2 + 8 = 16." has p = 16), read with true minus signs.
 * A first-wrong-line answer is a line number, not a value, so it never counts.
 */
export function answerIsPrinted(q: { prompt: string; answer: string | number }): boolean {
  const answer = String(q.answer).trim().replace(/−/g, "-");
  if (/\bwrong line\b/.test(q.prompt) || !/^-?\d+(\.\d+)?$/.test(answer)) return false;
  return (q.prompt.replace(/−/g, "-").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).includes(Number(answer));
}

export function aOrAn(text: string, capital = false) {
  const digits = text.replace(/^\$/, "").match(/^[\d,]+/)?.[0].replace(/,/g, "") ?? "";
  // Read aloud, these numbers start with "eight", "eleven" or "eighteen".
  const vowelSound = /^[aeiou]/i.test(text) || digits.startsWith("8") || ([2, 5, 8].includes(digits.length) && /^1[18]/.test(digits));
  const article = vowelSound ? "an" : "a";
  return `${capital ? article[0].toUpperCase() + article.slice(1) : article} ${text}`;
}
const CHOICE_ORDER_SALT = 0x9e3779b9;
export function random(seed: number) {
  let state = seed >>> 0;
  return (min: number, max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((state / 4294967296) * (max - min + 1));
  };
}
export function fraction(n: number, d: number): string {
  if (!d) throw new Error("A fraction needs a nonzero denominator");
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(Math.abs(n), Math.abs(d));
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`;
}
export const table = (
  title: string,
  headers: string[],
  rows: (string | number)[][],
): Cave7Visual => ({
  kind: "table",
  title,
  headers,
  rows: rows.map((row) => row.map(String)),
});
export const formula = (
  title: string,
  value: string,
  meaning = "",
): Cave7Visual => ({ kind: "formula", title, formula: value, meaning });
/** Safety net for display text: 509.99999999999994 → 510, 56.00000000000001 → 56. */
const tidyNumbers = (text: string) =>
  text.replace(/\d+\.\d*?(?:0{7,}|9{7,})\d+/g, (m) => String(Number(Number(m).toPrecision(12))));
/** Display text shows a true minus sign: "(-2, -5)" → "(−2, −5)". Answers keep "-" for marking. */
const trueMinus = (text: string) => tidyNumbers(text).replace(/(^|[\s(,=])-(?=\d)/g, "$1−");
/**
 * Value of a short display calculation such as "π × 6²", "√(5 ÷ π)" or "28,000 ÷ 15", using a small
 * recursive parser (no eval). Returns null for anything that is not plain arithmetic.
 */
export function displayValue(expression: string): number | null {
  const source = expression
    .replace(/\$|\s/g, "")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/½/g, "(1/2)").replace(/²/g, "^2").replace(/³/g, "^3")
    .replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
    .replace(/π/g, "p").replace(/√/g, "s")
    .replace(/(\d|\))(?=[ps(])/g, "$1*");
  if (!source || !/^[\d.+\-*/^()ps]+$/.test(source)) return null;
  const tokens = source.match(/\d+(?:\.\d+)?|[+\-*/^()ps]/g) ?? [];
  let i = 0;
  const atom = (): number => {
    const t = tokens[i++];
    if (t === "(") { const v = sum(); if (tokens[i++] !== ")") throw new Error("bracket"); return v; }
    if (t === "p") return Math.PI;
    if (t === "s") return Math.sqrt(atom());
    if (t === "-") return -atom();
    if (!t || !/^\d/.test(t)) throw new Error("token");
    return Number(t);
  };
  const power = (): number => { const base = atom(); if (tokens[i] !== "^") return base; i++; return base ** atom(); };
  const product = (): number => { let v = power(); while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * power() : v / power(); return v; };
  const sum = (): number => { let v = product(); while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product(); return v; };
  try { const v = sum(); return i === tokens.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
/**
 * Writes "≈" where working states a rounded result: "π × 50 = 157.08" becomes "π × 50 ≈ 157.08".
 * Only a calculation that evaluates to the stated number after rounding to its shown places is changed,
 * so exact results, fractions and statements that are not plain arithmetic keep their "=".
 */
export function markRoundedResults(text: string) {
  return text.replace(/([\d$.,()π√²³½+\−×÷ ]*[\d)²³π])\s=\s(\$?)(−?\d[\d,]*(?:\.(\d+))?)(?![\d/])/g, (whole, left: string, dollar: string, shown: string, places = "") => {
    const calculation = left.trim();
    if (!/[+\−×÷√π²³½]/.test(calculation.replace(/^−/, ""))) return whole;
    const value = displayValue(calculation), stated = Number(shown.replace(/,/g, "").replace("−", "-"));
    if (value === null) return whole;
    const gap = Math.abs(value - stated), halfStep = 0.5 * 10 ** -places.length;
    return gap > 1e-9 * Math.max(1, Math.abs(stated)) && gap <= halfStep + 1e-9 ? `${left} ≈ ${dollar}${shown}` : whole;
  });
}
/**
 * The answer form a prompt tells the student to use, so marking matches the instruction:
 * "simplest form" needs a simplified fraction, "as a fraction" rejects a decimal and
 * "as a decimal" rejects a fraction. "As a fraction" counts only after give/write, because
 * method wording ("by writing each decimal as a fraction") is not about the answer's form.
 */
function answerFormatAsked(kind: Level7Answer["kind"], prompt: string): Level7Answer["format"] {
  if (kind !== "fraction" && kind !== "number") return undefined;
  if (kind === "fraction" && /\bsimplest form\b/i.test(prompt)) return "simplest";
  if (/\b(?:give|write)\b[^.?]*\bas a fraction\b|\bgive a fraction\b/i.test(prompt)) return "fraction";
  if (/\bas a decimal\b|\bgive a decimal\b/i.test(prompt)) return "decimal";
  return undefined;
}
/**
 * Joins working steps into one explanation. "= 72 cubes" continues the last calculation. An operator
 * step ("× $41 = $846.24") restarts from the previous result, so the text never claims a false chain
 * such as "4.8 × 4.3 = 20.64 m² × $41 = $846.24". A step starting with a negative number is a new sentence.
 */
export function joinWorking(steps: string[]) {
  return steps.reduce((text, step, i) => {
    if (!i) return step;
    const open = text.replace(/\.$/, "");
    if (/^[=≈]/.test(step)) return `${open} ${step}`;
    if (!/^(?:[×÷+]|−\s)/.test(step)) return `${text} ${step}`;
    const result = /[=≈]/.test(open) ? open.split(/[=≈]/).at(-1)!.trim() : "";
    return result ? `${open}. ${result} ${step}` : `${open} ${step}`;
  }, "");
}
const PLACES: Record<string, number> = { one: 1, two: 2, three: 3, "1": 1, "2": 2, "3": 3 };
/** The number of decimal places a prompt asks for ("correct to two decimal places", "Round to 1 decimal place"), if any. */
export function decimalPlacesAsked(prompt: string) {
  const words = prompt.match(/\b(one|two|three|[1-3]) decimal places?\b/i)?.[1].toLowerCase();
  return words ? PLACES[words] : undefined;
}
export function question(
  realm: Level8Realm,
  week: number,
  lesson: number,
  seed: number,
  raw: QuestionDraft,
): Level8Question {
  const draft: QuestionDraft = {
    ...raw,
    prompt: trueMinus(raw.prompt),
    answer: typeof raw.answer === "number" ? Number(raw.answer.toPrecision(12)) : tidyNumbers(raw.answer),
    steps: raw.steps.map((step) => markRoundedResults(trueMinus(step))),
    choices: raw.choices?.map(tidyNumbers),
  };
  // "Correct to two decimal places" shows two places, so 2.4 is written 2.40 (marking still accepts 2.4).
  const places = decimalPlacesAsked(draft.prompt);
  const answer = typeof draft.answer === "number" && places ? rounded(draft.answer, places).toFixed(places) : String(draft.answer);
  if (
    !draft.prompt ||
    !draft.steps.length ||
    !answer ||
    /NaN|Infinity/.test(answer)
  )
    throw new Error(`Invalid Level 8 question: ${realm}/${week}/${lesson}`);
  // Keep short conceptual comparisons as choices; calculations use constructed answers.
  const conceptualSets = [
    ["Rational", "Irrational"],
    ["Terminating", "Recurring"],
    ["Congruent", "Similar"],
    ["SSS", "SAS", "RHS", "AAA"],
    ["Sample", "Census"],
    ["Experiment", "Observation"],
    ["Primary", "Secondary"],
    ["Random", "Non-random"],
    ["Selection", "Measurement"],
    ["Yes", "No"],
  ];
  const choices =
    draft.choices ?? conceptualSets.find((set) => set.includes(answer));
  const prompt = choices
    ? draft.prompt
        .replace(/ Type yes or no\./, "")
        .replace(/ Type selection or measurement\./, "")
    : draft.prompt;
  const options = choices ? [...choices] : [answer];
  if (
    choices &&
    (!options.includes(answer) || new Set(options).size !== options.length)
  )
    throw new Error("Invalid choice set");
  // The generators pick their form with random(seed), so the option order uses
  // its own derived seed; otherwise each form's answer always sits in one slot.
  const int = random((seed ^ CHOICE_ORDER_SALT) >>> 0);
  for (let i = options.length - 1; i > 0; i--) {
    const j = int(0, i);
    [options[i], options[j]] = [options[j], options[i]];
  }
  const kind =
    draft.input ??
    (answer.includes("/")
      ? "fraction"
      : /^-?\d+(\.\d+)?$/.test(answer)
        ? "number"
        : "text");
  const format = draft.format ?? answerFormatAsked(kind, draft.prompt);
  return {
    kind: "multiple_choice",
    lessonId: `y8-${realm}-w${week}-l${lesson}`,
    version: 1,
    readabilityRevision: LEVEL8_CONTENT_REVISION,
    prompt,
    answer,
    options,
    explanation: joinWorking(draft.steps),
    steps: draft.steps,
    cave7Visual: draft.visual,
    space8Visual: draft.spaceVisual,
    measurement8Visual: draft.measurementVisual,
    number8Visual: draft.numberVisual,
    algebra8Visual: draft.algebraVisual,
    chance8Visual: draft.chanceVisual,
    ...(draft.experiment ? { experiment: draft.experiment } : {}),
    ...(choices
      ? {}
      : {
          answerSpec: {
            kind,
            expected: answer,
            prompt: draft.prompt,
            unit: draft.unit,
            ...(format ? { format } : {}),
            ...(kind === "list"
              ? {
                  labels:
                    draft.labels ??
                    answer.split(",").map((_, i) => `Value ${i + 1}`),
                }
              : {}),
          },
        }),
  };
}
