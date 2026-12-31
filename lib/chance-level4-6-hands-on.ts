// Chance Hollow Levels 4-6 hands-on rules (round 2): spinners placed on a 0 to 1 chance line before
// they are compared, a probability dragged onto the line, and counts and fractions typed instead of
// picked. Pure functions, shared by the cards and the integrity script. The task data is never
// changed: every placement or typed answer is marked as the matching choice was.
import { parseTypedNumber } from "@/lib/typed-answers";
import { diceTapPlan } from "@/lib/chance-level5-hands-on";

/** The colour Level 4 spinners use for red (data/activities/chanceHollow/level4.ts). */
export const SPINNER_RED = "#e5484d";
/** Where a card settles on the chance line: twelfths, so quarters, thirds and sixths each have a place. */
export const CHANCE_LINE_STEPS = 12;

type Visual = { type: string; wedges?: string[] };
type CompareLike = { kind: string; prompt: string; tools?: Array<{ label: string; visual: Visual }>; options?: string[]; answer?: string };

/** A spinner's red parts out of all its parts. */
export const redParts = (visual: Visual) => ({ red: visual.wedges?.filter((w) => w === SPINNER_RED).length ?? 0, total: visual.wedges?.length ?? 0 });

/** The share of a spinner that is red: 2 red wedges of 4 is 1/2. */
export const redShare = (visual: Visual) => { const { red, total } = redParts(visual); return total ? red / total : 0; };

/** "Which spinner gives a better chance of red?" at Level 4: both spinners go on the chance line first. */
export function chanceLineCompareTask(level: number | null, task: CompareLike): boolean {
  return level === 4 && task.kind === "chanceCompare" && /\bred\b/i.test(task.prompt) && (task.tools?.length ?? 0) >= 2
    && task.tools!.every((tool) => tool.visual.type === "spinner" && (tool.visual.wedges?.length ?? 0) > 0);
}

/** A card dropped at a share of the line settles on the nearest twelfth. */
export const settleOnLine = (share: number) => Math.max(0, Math.min(CHANCE_LINE_STEPS, Math.round(share * CHANCE_LINE_STEPS))) / CHANCE_LINE_STEPS;

/** A place on the chance line in Year 4 words (AC9M4P01). */
export const chanceWord = (share: number) =>
  share <= 0 ? "impossible" : share >= 1 ? "certain" : share < 0.5 ? "unlikely" : share > 0.5 ? "likely" : "even chance";

/**
 * Level 4 marks the chance line by comparison, not by an exact place: each spinner sits on the right
 * side of Even chance (or on it, or on an end, only when that is its chance), and the spinners are in
 * the right order (level when their chances are the same).
 */
export function lineOrderRight(placed: ReadonlyArray<number | undefined>, shares: readonly number[]): boolean {
  if (placed.length !== shares.length || placed.some((at) => at === undefined)) return false;
  const at = placed as number[];
  if (shares.some((share, i) => chanceWord(at[i]!) !== chanceWord(share))) return false;
  return shares.every((share, i) => shares.every((other, j) => Math.sign(at[i]! - at[j]!) === Math.sign(share - other)));
}

/** How spinners sit on the line, for the wrong-answer sheet: "Spinner A unlikely, Spinner B likely — Spinner B more likely". */
export function describeLine(labels: readonly string[], values: readonly number[]): string {
  const words = labels.map((label, i) => `${label} ${chanceWord(values[i]!)}`).join(", ");
  if (labels.length !== 2) return words;
  const [a, b] = values as [number, number];
  return `${words} — ${a === b ? "the same chance" : `${a > b ? labels[0] : labels[1]} more likely`}`;
}

type QuizLike = { kind: string; prompt: string; options?: string[]; answer?: string };
const WHERE = /^Where does (\d+)\/(\d+) sit on a 0 to 1 probability scale\?$/;

/** "Where does 1/4 sit on a 0 to 1 probability scale?" (Level 6 quiz): a marker dragged onto the line. */
export function probabilityPlaceTask(level: number | null, task: QuizLike): boolean {
  const match = WHERE.exec(task.prompt);
  return level === 6 && task.kind === "chanceQuizQuestion" && !!match && !!task.options?.every((o) => parseTypedNumber(o) !== null)
    && parseTypedNumber(task.answer ?? "") === Number(match[1]) / Number(match[2]);
}

/** The choice a marker on the line stands for: the nearest one, when it is within 0.05 of it. */
export function optionAtShare(share: number, options: string[]): string | null {
  const scored = options.map((o) => ({ o, d: Math.abs(Number(o) - share) })).sort((a, b) => a.d - b.d);
  return scored[0] && scored[0].d <= 0.05 + 1e-9 ? scored[0].o : null;
}

type McqLike = { kind: string; prompt: string; options?: string[]; answer?: string };

const TYPED_COUNT_LESSONS = new Set(["y4-chance-w2-l2", "y4-chance-w6-l3", "y5-chance-w3-l1", "y5-chance-w4-l2"]);

/** Level 4 and 5 weekly quiz "How many…?" counts with number choices: typed in the quiz card. */
export function chanceQuizCountTyped(level: number | null, task: { prompt: string; options: readonly string[] }): boolean {
  return (level === 4 || level === 5) && /\bhow many\b/i.test(task.prompt) && task.options.length > 0 && task.options.every((option) => /^\d+$/.test(option));
}

/** Level 5 weekly quiz relative frequencies with fraction choices ("9/25"): typed as a fraction (CH5-15). */
export function chanceQuizFractionTyped(level: number | null, task: { answer: string; options: readonly string[] }): boolean {
  return level === 5 && /^\d+\/\d+$/.test(task.answer) && task.options.length > 0 && task.options.every((option) => /^\d+\/\d+$/.test(option));
}

/** Counts picked from number choices ("How many outcomes…?", "How many target results…"): typed (Levels 4-5 lessons; in Level 5 Week 3 Lesson 1 the dice-grid taps come first). */
export function chanceCountTypedTask(lessonId: string | undefined, task: McqLike): boolean {
  if (task.kind !== "mcq" || !task.options?.length || !/\bHow many\b/.test(task.prompt)) return false;
  if (!TYPED_COUNT_LESSONS.has(lessonId ?? "") || diceTapPlan(lessonId, task)) return false;
  return task.options.every((o) => /^\d+$/.test(o)) && task.options.includes(task.answer ?? "");
}

const TYPED_FRACTION_LESSONS = new Set(["y5-chance-w4-l2", "y5-chance-w6-l3"]);

/** "Write the relative frequency" with fraction choices ("12/20"): typed as a numerator and denominator (Level 5). */
export function chanceFractionTypedTask(lessonId: string | undefined, task: McqLike): boolean {
  return TYPED_FRACTION_LESSONS.has(lessonId ?? "") && task.kind === "mcq" && !!task.options?.length && /^\d+\/\d+$/.test(task.answer ?? "")
    && task.options.every((o) => /^\d+\/\d+$/.test(o));
}

/**
 * The choice two typed boxes stand for: the fraction written exactly so ("12" over "20" is "12/20"), else
 * the choice of equal value ("3" over "5" is also "12/20"). A relative frequency is a value, so a correctly
 * simplified one is the same answer. Null when no choice matches.
 */
export function optionForFraction(numerator: string, denominator: string, options: string[]): string | null {
  const [n, d] = [numerator.trim(), denominator.trim()];
  if (!/^\d+$/.test(n) || !/^\d+$/.test(d) || Number(d) === 0) return null;
  const label = `${Number(n)}/${Number(d)}`;
  if (options.includes(label)) return label;
  return options.find((option) => {
    const [on, od] = option.split("/").map(Number);
    return od! > 0 && on! * Number(d) === Number(n) * od!;
  }) ?? null;
}

export type ChanceTypedKind = "count" | "fraction";

/** Which typed box a Chance Hollow choice question gets in a lesson, if any. */
export function chanceTypedKind(lessonId: string | undefined, task: McqLike): ChanceTypedKind | null {
  return chanceCountTypedTask(lessonId, task) ? "count" : chanceFractionTypedTask(lessonId, task) ? "fraction" : null;
}

/** What the typed boxes answered: the matching choice, or the typed text when none matches. */
export function chanceTypedResponse(kind: ChanceTypedKind, typed: string[], options: string[]): string {
  if (kind === "fraction") return optionForFraction(typed[0] ?? "", typed[1] ?? "", options) ?? `${typed[0] ?? ""}/${typed[1] ?? ""}`;
  const value = parseTypedNumber(typed[0] ?? "");
  return options.find((option) => value !== null && Number(option) === value) ?? (typed[0] ?? "");
}
