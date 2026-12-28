// Which Ground Number questions get a hands-on way to answer, and the plain facts those
// interactions need. Pure functions only: the cards and the Ground integrity scripts share them,
// so a lesson or quiz item can never silently drop out of (or into) a hands-on pattern.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { PrepNumberNexusQuizQuestion } from "@/data/quizzes/prepNumberNexus";

type Task<K extends PracticeTask["kind"]> = Extract<PracticeTask, { kind: K }>;

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const numberWord = (n: number) => NUMBER_WORDS[n] ?? String(n);

/** Quick-look (subitising) items are about seeing an amount at once, so they never become count-by-ones. */
const QUICK_LOOK = /instantly|quick|fast|spot|try not to count/i;

/** Touch to count: a shown collection the child counts one by one before choosing its number. */
export function isTouchCountTask(task: Task<"groundMatch">): boolean {
  if (task.quickLook || typeof task.shownQuantity !== "number") return false;
  if (!["group_to_numeral", "match_pair", "same_or_different_group"].includes(task.promptType)) return false;
  return !QUICK_LOOK.test(`${task.prompt} ${task.speakText ?? ""}`);
}

/** Pair them up: two groups side by side, compared by matching each object with a partner. */
export function isPairUpTask(task: Task<"groundCompare">): boolean {
  return task.groups.length === 2
    && !task.referenceGroup
    && task.helperVariant !== "flash"
    && ["more", "less", "equal", "statement"].includes(task.comparisonType);
}

/**
 * The units a group pairs with: a teen group pairs a whole ten at once, then its extras one by one,
 * so a child matches 17 with 17 in eight moves rather than seventeen.
 */
export function pairUnits(quantity: number, otherQuantity: number): Array<"ten" | "one"> {
  const tens = quantity >= 10 && otherQuantity >= 10 ? 1 : 0;
  return [...Array<"ten">(tens).fill("ten"), ...Array<"one">(quantity - tens * 10).fill("one")];
}

/** How many pairs can be made at most: every object of the smaller group has a partner. */
export function possiblePairs(a: Array<"ten" | "one">, b: Array<"ten" | "one">): number {
  const count = (units: Array<"ten" | "one">, kind: "ten" | "one") => units.filter((unit) => unit === kind).length;
  return Math.min(count(a, "ten"), count(b, "ten")) + Math.min(count(a, "one"), count(b, "one"));
}

/** Hop along the track: a move along the number path from a start number, landing on a target. */
export function isHopTask(task: Task<"groundOrderTap">): boolean {
  return task.uiMode !== "order" && typeof task.startNumber === "number" && Boolean(task.pathNumerals?.length);
}

export type HopTrackPlan = { stones: number[]; startIndex: number; target: number; flagIndex: number | null };

/**
 * The stones for a hop task: two spare stones past each end (within 0–20) so a child can overshoot
 * or go the wrong way. When the prompt gives no number ("Trace the path forward") the old trail's
 * length was the only clue to where to stop, so a flag marks the last stone instead.
 */
export function hopTrackPlan(task: Task<"groundOrderTap">): HopTrackPlan {
  const start = task.startNumber!;
  const target = task.pathNumerals![task.pathNumerals!.length - 1]!;
  const low = Math.max(0, Math.min(start, target) - 2);
  const high = Math.min(20, Math.max(start, target) + 2);
  const stones = Array.from({ length: high - low + 1 }, (_, index) => low + index);
  return { stones, startIndex: stones.indexOf(start), target, flagIndex: /\d/.test(task.prompt) ? null : stones.indexOf(target) };
}

export type GroundQuizHandsOn = "touch" | "pair" | "podium" | "hop" | "act" | "pattern";
type QuizQuestion = Pick<PrepNumberNexusQuizQuestion, "id" | "visual" | "options" | "correctIndex" | "prompt">;

/** The hands-on form of a Ground Number weekly quiz question, or null when it stays as it is. */
export function groundQuizHandsOn(question: QuizQuestion): GroundQuizHandsOn | null {
  if (groundQuizPodium(question)) return "podium";
  const match = /^ground-number-w(\d+)-l(\d)-q\d+$/.exec(question.id);
  const visual = question.visual;
  if (!match || !visual) return null;
  const lesson = `${Number(match[1])}.${match[2]}`;
  if (visual.type === "ground_quiz_collection") {
    if (["1.2", "2.2", "7.1", "12.1"].includes(lesson)) return "touch";
    if (["5.1", "5.2"].includes(lesson)) return "pair";
    return null;
  }
  if (visual.type === "ground_quiz_sequence") return /^(3|8)\./.test(lesson) ? "hop" : null;
  if (visual.type === "ground_quiz_change" || visual.type === "ground_quiz_share") return "act";
  if (visual.type === "ground_quiz_pattern") return "pattern";
  return null;
}

/** Ordering questions answered on the podium: the numbers to place and which way the steps go. */
export function groundQuizPodium(question: QuizQuestion) {
  if (!/^ground-number-w(05-l3|08-l3)-q\d+$/.test(question.id) || !question.options || typeof question.correctIndex !== "number") return null;
  const values = question.options[question.correctIndex]!.split(", ").map(Number);
  const descending = /greatest to least/i.test(question.prompt);
  return { values, descending, prompt: descending ? "Put the numbers in order, from greatest to least." : "Put the numbers in order, from least to most." };
}

/** The quiz questions whose own controls give the answer, so the usual choice buttons are not shown. */
export function groundQuizOwnsAnswer(question: QuizQuestion): boolean {
  const kind = groundQuizHandsOn(question);
  return kind === "pair" || kind === "pattern" || kind === "podium";
}

/** The picture tokens a pattern option stands for: "star then crystal", "star", or "Pattern B". */
export function patternOptionTokens(option: string, choices?: string[][]): string[] {
  const letter = /^Pattern ([A-Z])$/.exec(option);
  if (letter) return choices?.[letter[1]!.charCodeAt(0) - 65] ?? [];
  return option.split(" then ");
}
