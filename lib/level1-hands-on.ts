// Which Level 1 Number questions get a hands-on way to answer, and the plain facts those
// interactions need. Pure functions only: the cards, the quiz and the Level 1 integrity scripts
// share them, so a lesson task or quiz question can never silently drop out of (or into) a pattern.
// The question data itself is never changed: these rules only read it.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { Year1NumberNexusQuizQuestion } from "@/data/quizzes/year1NumberNexus";

type Task<K extends PracticeTask["kind"]> = Extract<PracticeTask, { kind: K }>;

/** A number line for Numbot to jump along: where he starts, the marks drawn and the numbers printed. */
export type JumpPlan = { lo: number; hi: number; tick: number; start: number; step: number; labels: number[]; answer: number };

/** Marks one apart while they stay wide enough for a finger; on longer lines, one every 5. */
const tickFor = (span: number, step: number) => (span <= 40 || step % 5 !== 0 ? 1 : 5);

function plan(lo: number, hi: number, start: number, step: number, labels: number[], answer: number): JumpPlan {
  return { lo, hi, tick: tickFor(hi - lo, step), start, step, labels: [...new Set([lo, ...labels])], answer };
}

/** A skip-count list read from text like "5, 10, __, 20": the numbers, the gap and the step. */
function skipList(list: string) {
  const items = list.split(",").map((item) => item.trim());
  const blank = items.findIndex((item) => /^_+$/.test(item));
  const values = items.map((item) => (/^_+$/.test(item) ? null : Number(item)));
  if (blank < 1 || values.some((value, index) => index !== blank && !Number.isInteger(value))) return null;
  const pair = values.findIndex((value, index) => value !== null && values[index + 1] != null);
  if (pair < 0) return null;
  const step = values[pair + 1]! - values[pair]!;
  const first = values[pair]! - pair * step;
  if (step <= 0 || values.some((value, index) => value !== null && value !== first + index * step)) return null;
  return { values, blank, step, first };
}

/**
 * Level 1 Week 4 Lesson 2 skip counting ("Tap the next number. Start at 15, count by 5s." and
 * "Fill the missing number: 5, 10, __, 20"): Numbot jumps from the number before the gap, and
 * where he lands is the answer.
 */
export function skipJumpPlan(task: PracticeTask): JumpPlan | null {
  if (task.kind !== "mcq") return null;
  const answer = Number(task.answer);
  const next = /^Tap the next number\. Start at (\d+), count by (\d+)s\.$/.exec(task.prompt);
  if (next) {
    const start = Number(next[1]);
    const step = Number(next[2]);
    if (answer !== start + step) return null;
    return plan(Math.max(0, start - step), start + step * 3, start, step, [start], answer);
  }
  const missing = /^Fill the missing number: (.+)$/.exec(task.prompt);
  const list = missing ? skipList(missing[1]!) : null;
  if (!list || answer !== list.first + list.blank * list.step) return null;
  const known = list.values.filter((value): value is number => value !== null);
  return plan(list.first, list.first + list.values.length * list.step, list.first + (list.blank - 1) * list.step, list.step, known, answer);
}

/** What the card asks above a skip-count jump, in place of "Tap the next number". */
export function skipJumpPrompt(task: Task<"mcq">, jump: JumpPlan): string {
  return /^Tap the next number/.test(task.prompt) ? `Start at ${jump.start}, count by ${jump.step}s. Where does Numbot land next?` : task.prompt;
}

/** W2 L3 "Jump forward 10s": a line around the start and target, with landings only a whole jump away. */
export function lineJumpPlan(task: Task<"numberLineJump">) {
  const step = Math.abs(task.steps?.[0] ?? 1);
  const low = Math.min(task.start, task.target);
  const high = Math.max(task.start, task.target);
  // One spare jump past each end when the range allows it, so the ends stay whole jumps from the start.
  const lo = low - step >= task.min ? low - step : low;
  const hi = high + step <= task.max ? high + step : high;
  return { lo, hi, step, tick: hi - lo <= 40 ? 1 : step };
}

/** W1 L3 / W2 L2 Number Ladder: stones from two below to two above, kept inside the task's range. */
export function ladderStones(task: Task<"numberLadder">): number[] {
  const low = Math.max(task.min, Math.min(task.start, task.target) - 2);
  const high = Math.min(task.max, Math.max(task.start, task.target) + 2);
  return Array.from({ length: high - low + 1 }, (_, index) => low + index);
}

/** The hands-on form of a Level 1 Number weekly quiz question, or null when it stays as it is. */
export type Level1QuizHandsOn = "split" | "jump" | "join" | "takeAway" | "share" | "group" | "array";

export function level1QuizHandsOn(question: Pick<Year1NumberNexusQuizQuestion, "id" | "visual" | "prompt">): Level1QuizHandsOn | null {
  const match = /^y1-number-w(\d+)-l(\d)-q\d+$/.exec(question.id);
  if (!match) return null;
  const lesson = `${Number(match[1])}.${match[2]}`;
  const visual = question.visual;
  if (lesson === "3.2") return splitQuizTarget(question.prompt) === null ? null : "split";
  if (lesson === "4.2") return skipQuizPlan(question.prompt) ? "jump" : null;
  if (lesson === "5.1" && visual?.type === "collection_change" && visual.action === "add") return "join";
  if (lesson === "6.1" && visual?.type === "collection_change" && visual.action === "remove") return "takeAway";
  if ((lesson === "9.1" || lesson === "9.2") && visual?.type === "rows") return "share";
  if (lesson === "10.2" && visual?.type === "rows") return "array";
  if (lesson === "10.3" && visual?.type === "rows") return "group";
  return null;
}

/** "Which partition makes 24?" and "37 = 20 + __": the number to split. */
export function splitQuizTarget(prompt: string): number | null {
  const match = /makes (\d+)\?$/.exec(prompt) ?? /^(\d+) = \d+ \+ __/.exec(prompt);
  return match ? Number(match[1]) : null;
}

/** "Continue the count: 4, 6, 8, __": Numbot stands on the last number given. */
export function skipQuizPlan(prompt: string): JumpPlan | null {
  const match = /^Continue the count: (.+)$/.exec(prompt);
  const list = match ? skipList(match[1]!) : null;
  if (!list || list.blank !== list.values.length - 1) return null;
  const known = list.values.filter((value): value is number => value !== null);
  const start = known[known.length - 1]!;
  return plan(list.first, start + list.step * 3, start, list.step, known, start + list.step);
}

/** The equal rows a quiz picture used to draw: how many groups, and how many in each. */
export function quizRows(question: Pick<Year1NumberNexusQuizQuestion, "visual">) {
  const visual = question.visual;
  if (visual?.type !== "rows" || !visual.rows.length || visual.rows.some((count) => count !== visual.rows[0])) return null;
  return { groups: visual.rows.length, each: visual.rows[0]!, total: visual.rows.length * visual.rows[0]! };
}
