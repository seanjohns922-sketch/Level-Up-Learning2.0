// Which Level 3 Number lesson tasks get a hands-on way to work them out, and the plain facts and
// rules each interaction needs. Pure functions only: the lesson card and the Level 3 integrity
// script share them, so a task can never silently drop out of (or into) a pattern.
// The question data itself is never changed: these rules only read it.
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";

export type ColumnPlace = "hundreds" | "tens" | "ones";
const PLACE_BY_LABEL: Record<string, ColumnPlace> = { H: "hundreds", T: "tens", O: "ones" };
export const singularPlace = (place: ColumnPlace) => place.slice(0, -1);
export const placeCount = (place: ColumnPlace, count: number) => `${count} ${count === 1 ? singularPlace(place) : place}`;

export type Level3HandsOn =
  /** W5: a place-value mat beside the written column; trades on the mat cross out the digits. */
  | { kind: "column"; operation: "+" | "-"; places: ColumnPlace[]; top: number[]; bottom: number[]; answer: number; check: boolean }
  /** W1 L2: the last three places of the number on the mat; trade 1 hundred for 10 tens, then count the tens. */
  | { kind: "regroup"; number: number; answer: number };

/** "y3-w5-l3" -> { week: 5, lesson: 3 }; anything that is not a Level 3 Number lesson -> null. */
export function level3Lesson(lessonId: string) {
  const match = /^y3-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { week: Number(match[1]), lesson: Number(match[2]) } : null;
}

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
export function level3Explanation(plan: Level3HandsOn): string {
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
export const level3Typed = (plan: Level3HandsOn) => plan.kind === "column" || plan.kind === "regroup";
