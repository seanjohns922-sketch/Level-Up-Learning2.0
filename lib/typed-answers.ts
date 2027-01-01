// Marking for answers a child types: where a choice used to be picked (Levels 4-6 "typed, not picked"),
// and the typed questions of the session weekly quizzes (typedQuizAnswerCorrect).
// Each check accepts the sensible ways a child writes the same answer ("2400", "2,400", "2400 g",
// "2400 grams"; "19:45", "1945", "19.45") and nothing else: a different number, or a different unit,
// is wrong. Pure functions, shared by the cards, the session quiz and the marking tests.

/** Every spelling of a unit a child might type, by the unit the task uses. */
const UNIT_WORDS: Record<string, string[]> = {
  mm: ["mm", "millimetre", "millimetres", "millimeter", "millimeters"],
  cm: ["cm", "centimetre", "centimetres", "centimeter", "centimeters"],
  m: ["m", "metre", "metres", "meter", "meters"],
  km: ["km", "kilometre", "kilometres", "kilometer", "kilometers"],
  g: ["g", "gram", "grams", "gm", "gms"],
  kg: ["kg", "kgs", "kilogram", "kilograms", "kilo", "kilos"],
  mg: ["mg", "milligram", "milligrams"],
  t: ["t", "tonne", "tonnes", "ton", "tons"],
  mL: ["ml", "millilitre", "millilitres", "milliliter", "milliliters"],
  L: ["l", "litre", "litres", "liter", "liters", "ltr"],
  kL: ["kl", "kilolitre", "kilolitres", "kiloliter", "kiloliters"],
  second: ["s", "sec", "secs", "second", "seconds"],
  minute: ["min", "mins", "minute", "minutes"],
  hour: ["h", "hr", "hrs", "hour", "hours"],
  day: ["day", "days"],
  week: ["wk", "wks", "week", "weeks"],
  month: ["month", "months"],
  year: ["yr", "yrs", "year", "years"],
};

/** The unit a written unit word names ("grams" -> "g", "mins" -> "minute"), or null when it names none. */
export function unitOf(word: string): string | null {
  const w = word.trim().toLowerCase().replace(/\.$/, "");
  for (const [unit, words] of Object.entries(UNIT_WORDS)) if (words.includes(w)) return unit;
  return null;
}

/**
 * A typed number: thousands commas or spaces ("2,400", "2 400"), a leading "." (".5"), a minus sign
 * written any way ("-3", "−3", "–3") or a leading "+" ("+3"). Anything else, or nothing, is not a number.
 */
export function parseTypedNumber(text: string): number | null {
  const t = text.trim().replace(/[−–]/g, "-").replace(/^\+\s*/, "").replace(/(\d)[, ](?=\d{3}(\D|$))/g, "$1");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const value = Number(t);
  return Number.isFinite(value) ? value : null;
}

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

/** Splits "2400 g" (or "36 m²", "65°", "12 square units") into its number and the unit written after it. */
function splitQuantity(text: string): { number: string; unit: string } {
  const match = /^([−-]?[\d,. ]*\d\.?)\s*([^\d].*)?$/.exec(text.trim());
  return match ? { number: match[1]!.trim(), unit: (match[2] ?? "").trim() } : { number: text.trim(), unit: "" };
}

/** A written unit made comparable: "cm2", "cm ²" and "sq cm" are all "cm²"; "deg" and "degrees" are "°". */
function unitKey(unit: string): string {
  const u = unit.toLowerCase().replace(/\.$/, "").replace(/\s+/g, " ").trim();
  const square = /^(?:sq|square) (.+)$/.exec(u)?.[1] ?? /^(.+?) ?(?:2|²)$/.exec(u)?.[1] ?? /^(.+?) squared$/.exec(u)?.[1];
  if (square) return `${unitOf(square) ?? square.replace(/s$/, "")}²`;
  if (/^(°|deg|degs|degree|degrees)$/.test(u)) return "°";
  if (/^(°c|c|degrees? c(elsius)?)$/.test(u)) return "°C";
  return unitOf(u) ?? u;
}

/**
 * A half typed as a mixed number, "12 1/2" or an equal fraction such as "12 2/4" (with or without its unit:
 * "12 1/2 cm²", "12 1/2 cm2", "12 1/2 square cm"), as the decimal "12.5". Anything else comes back as typed,
 * so "121/2", "12 1/3" and "25/2" stay unmarked as halves.
 */
export function halvesAsDecimal(text: string): string {
  const mixed = /^(\d+)\s+(\d+)\s*\/\s*(\d+)(\s*[^\d\s/.].*)?$/.exec(text.trim());
  if (!mixed || Number(mixed[2]) === 0 || Number(mixed[3]) !== 2 * Number(mixed[2])) return text;
  return `${mixed[1]}.5${mixed[4] ?? ""}`;
}

/** A square unit ("cm²", "m²", "square units"): its box keeps a typed "²" and has room for "square cm". */
export function isSquareUnit(unit: string): boolean {
  return /[a-z]²$/i.test(unit.trim()) || /^square\b/i.test(unit.trim());
}

/**
 * What a typed-answer box keeps of what is typed: digits, letters, spaces and number marks. A box whose unit is
 * a square unit also keeps "²", so "17 1/2 cm²" is not cut to "17 1/2 cm" (marked as the wrong unit); a "/" is
 * kept where a mixed number may be typed.
 */
export function typedBoxText(text: string, { allowSlash = false, squareUnit = false }: { allowSlash?: boolean; squareUnit?: boolean } = {}): string {
  const kept = `0-9a-zA-Z.,:\\s−${allowSlash ? "/" : ""}${squareUnit ? "²" : ""}-`;
  return text.replace(new RegExp(`[^${kept}]`, "g"), "");
}

/** True when the typed text is `value`, written bare or with the task's own unit ("2400", "2400 g", "2,400 grams"). */
export function typedQuantityMatches(text: string, value: number, unit?: string): boolean {
  const { number, unit: word } = splitQuantity(text);
  const typed = parseTypedNumber(number);
  if (typed === null || !close(typed, value)) return false;
  if (!word) return true;
  return !!unit && unitKey(word) === unitKey(unit);
}

/** "1 hour 30 min" -> [{1, "hour"}, {30, "min"}]; "2400 g" -> [{2400, "g"}]; "56" -> [{56, ""}]. */
export function quantityParts(label: string): Array<{ value: number; unit: string }> {
  const parts: Array<{ value: number; unit: string }> = [];
  const pattern = /(-?[\d,]*\.?\d+)\s*([a-zA-Z]+)?/g;
  for (let match = pattern.exec(label); match; match = pattern.exec(label)) {
    const value = parseTypedNumber(match[1]!);
    if (value !== null) parts.push({ value, unit: match[2] ?? "" });
  }
  return parts;
}

/** True when each typed box holds its part of the answer label ("1 hour 30 min" typed as "1" and "30"). */
export function typedPartsMatch(typed: string[], label: string): boolean {
  const parts = quantityParts(label);
  return parts.length === typed.length && parts.every((part, index) => typedQuantityMatches(typed[index] ?? "", part.value, part.unit || undefined));
}

/**
 * Minutes after midnight for a typed 24-hour time: "19:45", "19.45", "19 45", "1945", "7:45", "0745",
 * "00:00". Hours 0-23 and minutes 0-59 only; anything else is not a 24-hour time.
 */
function parseTyped24Hour(text: string): number | null {
  const t = text.trim().replace(/\s*(h|hrs|hours)$/i, "");
  const match = /^(\d{1,2})\s*[:.\s]\s*(\d{2})$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t);
  if (!match) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : null;
}

/** True when the typed 24-hour time is the answer, written as "HH:MM" in the task ("19:45"). */
export function typed24HourMatches(text: string, answer: string): boolean {
  const typed = parseTyped24Hour(text);
  const target = parseTyped24Hour(answer);
  return typed !== null && target !== null && typed === target;
}

/**
 * Minutes after midnight for a typed 12-hour clock time on a known half of the day: "10:25" or "1025"
 * read as am or pm from the period given. Hours 1-12, minutes 0-59.
 */
export function parseTypedClockTime(text: string, pm: boolean): number | null {
  const period = /\s*(a\.?m\.?|p\.?m\.?)$/i.exec(text.trim());
  // "am" or "pm" may be typed, but never the wrong one.
  if (period && period[1]!.toLowerCase().startsWith("p") !== pm) return null;
  const t = text.trim().slice(0, period ? text.trim().length - period[0].length : undefined).trim();
  const match = /^(\d{1,2})\s*[:.\s]\s*(\d{2})$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t) ?? /^(\d{1,2})$/.exec(t);
  if (!match) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2] ?? 0)];
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  return (hours % 12) * 60 + minutes + (pm ? 720 : 0);
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** A whole number from -999 to 999 in words ("minus four", "forty two", "three hundred five"); larger numbers stay as digits. */
function numberToWords(n: number): string {
  if (n < 0) return `minus ${numberToWords(-n)}`;
  if (n < 20) return ONES[n]!;
  if (n < 100) return n % 10 === 0 ? TENS[Math.floor(n / 10)]! : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`;
  if (n < 1000) return n % 100 === 0 ? `${ONES[Math.floor(n / 100)]} hundred` : `${ONES[Math.floor(n / 100)]} hundred ${numberToWords(n % 100)}`;
  return String(n);
}

/**
 * Typed text made comparable: case, spaces and punctuation are ignored, as before, but the marks that
 * change a number still count. A decimal point ("4.35" is not "435"), a fraction bar ("3/4" is not "34")
 * and a minus in front of a number ("−4" is not "4", "7 − 3" is not "7 + 3"; written −, – or -, spaced or
 * not) are kept. In a clock time ("7:45") the point is a separator, so "7.45" and "745" still match it.
 */
function answerKey(text: string, clockTime: boolean): string {
  let key = text.toLowerCase().trim().replace(/[−–]/g, "-").replace(/(\d),(?=\d{3}(\D|$))/g, "$1");
  key = key.replace(/-\s*(?=\.?\d)/g, "N").replace(/(?<=\d)\s*\/\s*(?=\d)/g, "F");
  if (!clockTime) key = key.replace(/\.(?=\d)/g, "P");
  return key.replace(/[^a-z0-9NPF]/g, "");
}

/** One typed answer against one accepted answer. */
function typedAnswerMatches(typed: string, correct: string, decimalPlaces?: number): boolean {
  const clockTime = /\d:\d{2}/.test(correct);
  const key = answerKey(typed, clockTime);
  if (key === "") return false;
  const typedNumber = parseTypedNumber(typed);
  const correctNumber = parseTypedNumber(correct);
  // Numbers compare as numbers: 4.5 and 4.50, 2,400 and 2400, -4 and −4 are equal; 435 and 4.35 are not.
  if (typedNumber !== null && correctNumber !== null) {
    if (decimalPlaces !== undefined && (typed.split(".")[1]?.trim().length ?? 0) !== decimalPlaces) return false;
    return close(typedNumber, correctNumber);
  }
  if (key === answerKey(correct, clockTime)) return true;
  return correctNumber !== null && Number.isInteger(correctNumber) && key === answerKey(numberToWords(correctNumber), false);
}

/**
 * A typed answer marked on how it is written (Level 5 fractions, exactText): spaces are tidied
 * ("1  1/2", "3 / 4") and a "$" is ignored, but the digits and the "/" must match, so "11/2" is not
 * "1 1/2". Plain numbers still compare as numbers ("3.250" is "3.25").
 */
function writtenFormMatches(typed: string, correct: string): boolean {
  const tidy = (value: string) => value.trim().toLowerCase().replace(/[−–]/g, "-").replace(/^\$/, "").replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ");
  const written = tidy(typed);
  if (!written) return false;
  const answer = tidy(correct);
  if (written === answer) return true;
  const typedNumber = parseTypedNumber(written);
  const correctNumber = parseTypedNumber(answer);
  return typedNumber !== null && correctNumber !== null && close(typedNumber, correctNumber);
}

/**
 * Marks a typed weekly-quiz answer against the answer and any accepted alternatives. A decimalPlaces
 * question ("Write 2.35 to thousandths") wants exactly that many places: 2.350 is right, 2.35 is not.
 * An exactText question is marked on its written form (see writtenFormMatches).
 */
export function typedQuizAnswerCorrect(
  typed: string | number | null | undefined,
  correct: string | number | null | undefined,
  acceptedValues: readonly string[] = [],
  { decimalPlaces, exactText = false }: { decimalPlaces?: number; exactText?: boolean } = {},
): boolean {
  const text = String(typed ?? "");
  return [String(correct ?? ""), ...acceptedValues].some((answer) =>
    exactText ? writtenFormMatches(text, answer) : typedAnswerMatches(text, answer, decimalPlaces),
  );
}

/** A typed measurement as the review shows it: a bare number takes its unit ("3" → "3 cm"); anything else stays as typed. */
export function typedQuantityWords(typed: string, unit: string): string {
  const text = typed.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return text;
  // Degrees sit against the number (30°); every other unit is spaced (5 cm, 20 °C).
  return unit === "°" ? `${text}°` : `${text} ${unit}`;
}
