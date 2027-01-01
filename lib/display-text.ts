/**
 * Final clean-up for generated question text that students read.
 * - Floating-point noise: "55.00000000000001%" → "55%", "28.000000000000004" → "28".
 * - Long repeating decimals in working are cut to four places with "…": "11.3333333" → "11.3333…".
 * - A count of exactly one takes the singular: "1 hours" → "1 hour".
 * - Large whole numbers take Australian spacing (see groupDigits): "40706" → "40 706".
 * Marking never uses this text, so answers are unaffected.
 */
const SINGULAR: Record<string, string> = {
  hours: "hour", minutes: "minute", seconds: "second", days: "day", weeks: "week",
  metres: "metre", litres: "litre", students: "student", people: "person", runners: "runner",
};
export function tidyDisplayText(text: string): string {
  return groupDigits(text
    .replace(/\d+\.\d*?(?:0{6,}|9{6,})\d*/g, (m) => String(Number(Number(m).toPrecision(12))))
    .replace(/(\d+\.\d{4})\d{3,}/g, "$1…")
    .replace(/(^|[^\d.,])1 (hours|minutes|seconds|days|weeks|metres|litres|students|people|runners)\b/g, (_m, lead: string, unit: string) => `${lead}1 ${SINGULAR[unit]}`));
}
/**
 * Australian number style: a whole number of five or more digits is spaced in groups of three
 * ("40706" → "40 706", "10000000" → "10 000 000"); a four-digit number stays closed ("4706").
 * Digits after a decimal point are left alone.
 */
export function groupDigits(text: string): string {
  return text.replace(/(?<![\d.,])\d{5,}/g, (run) => run.replace(/\B(?=(?:\d{3})+$)/g, " "));
}
/** A sentence that ends with one full stop: "12 cm" → "12 cm.", and "It stays the same." is left as it is. */
export const asSentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
/** Undoes groupDigits ("40 706" → "40706") for code that reads numbers back out of text. A mixed number such as "1 125/1000" is left alone. */
export function ungroupDigits(text: string): string {
  return text.replace(/(\d)[ \u00a0\u2009\u202f](?=\d{3}(?![\d/]))/g, "$1");
}
/** True when a number needs no more than two decimal places, so it can be shown as an answer choice. */
export const isTidyNumber = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
