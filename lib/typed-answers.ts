// Marking for answers a child types where a choice used to be picked (Levels 4-6 "typed, not picked").
// Each check accepts the sensible ways a child writes the same answer ("2400", "2,400", "2400 g",
// "2400 grams"; "19:45", "1945", "19.45") and nothing else: a different number, or a different unit,
// is wrong. Pure functions, shared by the cards and the marking tests.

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
 * written either way ("-3", "−3"). Anything else, or nothing, is not a number.
 */
export function parseTypedNumber(text: string): number | null {
  const t = text.trim().replace(/[−–]/g, "-").replace(/(\d)[, ](?=\d{3}(\D|$))/g, "$1");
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
  const square = /^(?:sq|square) (.+)$/.exec(u)?.[1] ?? (/^(.+?) ?(?:2|²)$/.exec(u)?.[1]);
  if (square) return `${unitOf(square) ?? square.replace(/s$/, "")}²`;
  if (/^(°|deg|degs|degree|degrees)$/.test(u)) return "°";
  if (/^(°c|c|degrees? c(elsius)?)$/.test(u)) return "°C";
  return unitOf(u) ?? u;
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
