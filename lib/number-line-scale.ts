// What the number lines draw: their ends, marks and which marks are numbered. The components draw from
// these functions (moved here from NumberLineActivity, NumberLineTap, IntegerNumberLineVisual,
// FractionNumberLineVisual, NumberLinePlace, CartesianGridVisual and the Level 8 visuals), and the
// content guards (qa:screen-giveaways) read them, so a check sees exactly the numbers the child sees.
// qa:number-line-scale proves they draw what the components drew before the move.
import type { FractionNumberLineVisualData, IntegerNumberLineVisualData, NumberLineQuestion, NumberLinePlaceQuestion } from "@/data/activities/year2/lessonEngine";

/** The most numbered marks a whole-number line draws; more and the labels run into each other. */
export const MAX_NUMBER_LINE_LABEL_GAPS = 20;

/**
 * The gap between numbered marks on a number line: a 1-2-5 step that gives no more than 20 gaps,
 * so the labels never overlap (0 to 100,000 is marked every 10,000; 10,000 to 100,000 every 5,000).
 */
export function niceStep(span: number): number {
  if (span <= 1) return 0.1;
  if (span <= 2) return 0.2;
  if (span <= 5) return 0.5;
  if (span <= 10) return 1;
  if (span <= 20) return 2;
  if (span <= 50) return 5;
  if (span <= 100) return 10;
  if (span <= 200) return 20;
  if (span <= 500) return 50;
  if (span <= 1000) return 100;
  const base = Math.pow(10, Math.floor(Math.log10(span)) - 1);
  return [1, 2, 5, 10].map((k) => k * base).find((step) => span / step <= MAX_NUMBER_LINE_LABEL_GAPS) ?? 10 * base;
}

/** A number as a number line prints it: 10,000 or 2.75. */
export const fmt = (n: number, maxFractionDigits = 3) =>
  n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: n % 1 === 0 ? 0 : maxFractionDigits,
  });

export function decimalPlaces(n: number) {
  if (Number.isInteger(n)) return 0;
  const text = n.toString();
  if (text.includes("e-")) {
    const [, exponent] = text.split("e-");
    return Number(exponent);
  }
  return text.split(".")[1]?.length ?? 0;
}

export function roundTo(value: number, digits: number) {
  return Number(value.toFixed(Math.max(0, digits)));
}

function buildTickRange(min: number, max: number, step: number) {
  const digits = decimalPlaces(step);
  const values: number[] = [];
  for (let value = min; value <= max + step / 2; value += step) {
    values.push(roundTo(value, digits));
  }
  return values;
}

/** What NumberLineActivity draws: the line's ends, its marks, which marks are numbered, and the helper line. */
export type NumberLineDisplay = {
  min: number;
  max: number;
  snapStep: number;
  majorTicks: number[];
  minorTicks: number[];
  labelTicks: number[];
  helper: string;
  fractionDigits: number;
};

/**
 * "Markers show every 100" must name the gap between the marks actually drawn: a long whole-number
 * line draws fewer marks than the question's own step (0 to 10,000 shows every 500).
 */
function markerHelper(helper: string, markStep: number) {
  return helper.replace(/Markers show every \d[\d,]*(?:\.\d+)?/, `Markers show every ${fmt(markStep)}`);
}

/**
 * A rounding line that fits its unit: ten units wide, a mark at every unit, its ends on multiples of five
 * units (2,300 to 2,400 for 2,341 to the nearest 10). The rounded answer always sits strictly inside, so
 * it is never a numbered end: when it would be one, the window moves half its width.
 */
export function roundingLineWindow(value: number, unit: number): { min: number; max: number } {
  const width = 10 * unit;
  const rounded = Math.round(value / unit) * unit;
  let min = Math.floor(value / width) * width;
  if (rounded <= min) min -= width / 2;
  else if (rounded >= min + width) min += width / 2;
  return { min, max: min + width };
}

/** The line NumberLineActivity draws for a number_line question (moved verbatim from the component). */
export function numberLineDisplay(questionData: NumberLineQuestion): NumberLineDisplay {
  const originalMin = questionData.min;
  const originalMax = questionData.max;
  const originalStep = questionData.step;
  const expectedPlaces = decimalPlaces(questionData.expected);
  const stepPlaces = decimalPlaces(originalStep);

  if (questionData.mode === "rounding" && questionData.roundingWindow) {
    // A mark at every rounding unit; only the ends are numbered, so the rounded answer is never printed.
    const majorTicks = buildTickRange(originalMin, originalMax, originalStep);
    return {
      min: originalMin,
      max: originalMax,
      snapStep: originalStep,
      majorTicks,
      minorTicks: [],
      labelTicks: [originalMin, originalMax],
      helper: `${questionData.helper} Each mark is ${fmt(originalStep)}.`,
      fractionDigits: 0,
    };
  }

  if (questionData.mode === "rounding") {
    const span = originalMax - originalMin;
    const majorStep = niceStep(span);
    const majorTicks = buildTickRange(originalMin, originalMax, majorStep);
    const minorStep = majorStep / 2;
    const minorTicks =
      minorStep >= 1 && span / minorStep <= 40
        ? buildTickRange(originalMin, originalMax, minorStep).filter(
            (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
          )
        : [];
    return {
      min: originalMin,
      max: originalMax,
      snapStep: originalStep,
      majorTicks,
      minorTicks,
      labelTicks: majorTicks,
      helper: questionData.helper,
      fractionDigits: 0,
    };
  }

  const isDecimalQuestion =
    originalStep < 1 || expectedPlaces > 0 || stepPlaces > 0 || originalMax - originalMin <= 6;

  if (!isDecimalQuestion) {
    const span = originalMax - originalMin;
    const majorStep = niceStep(span);
    const majorTicks = buildTickRange(originalMin, originalMax, majorStep);
    const minorStep = majorStep / 2;
    const minorTicks =
      minorStep >= 1 && span / minorStep <= 40
        ? buildTickRange(originalMin, originalMax, minorStep).filter(
            (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
          )
        : [];
    return {
      min: originalMin,
      max: originalMax,
      snapStep: originalStep,
      majorTicks,
      minorTicks,
      labelTicks: majorTicks,
      helper: markerHelper(questionData.helper, minorTicks.length ? minorStep : majorStep),
      fractionDigits: 0,
    };
  }

  // Choose the displayed scale from the target value itself, not the generator's
  // raw step metadata. Otherwise a tenths question like 0.7 can be incorrectly
  // forced into a thousandths window such as 0.70 to 0.71.
  const targetPlaces = expectedPlaces > 0 ? expectedPlaces : stepPlaces;
  const forceFullRange = questionData.displayStyle === "full_range";

  if (targetPlaces >= 3) {
    if (forceFullRange) {
      const min = originalMin;
      const max = originalMax;
      const majorTicks = buildTickRange(min, max, 0.1);
      const minorTicks = buildTickRange(min, max, 0.001).filter(
        (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
      );
      return {
        min,
        max,
        snapStep: 0.001,
        majorTicks,
        minorTicks,
        labelTicks: majorTicks,
        helper: "Each small tick shows 0.001.",
        fractionDigits: 3,
      };
    }
    const windowSize = 0.01;
    const snapStep = 0.001;
    const min = roundTo(Math.floor(questionData.expected / windowSize) * windowSize, 3);
    const max = roundTo(min + windowSize, 3);
    const majorTicks = [min, max];
    const minorTicks = buildTickRange(min, max, snapStep).filter(
      (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
    );
    return {
      min,
      max,
      snapStep,
      majorTicks,
      minorTicks,
      labelTicks: majorTicks,
      helper: "Each small tick shows 0.001.",
      fractionDigits: 3,
    };
  }

  if (targetPlaces === 2) {
    const snapStep = 0.01;
    if (forceFullRange) {
      const min = originalMin;
      const max = originalMax;
      const majorTicks = buildTickRange(min, max, 0.1);
      const minorTicks = buildTickRange(min, max, snapStep).filter(
        (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
      );
      return {
        min,
        max,
        snapStep,
        majorTicks,
        minorTicks,
        labelTicks: majorTicks,
        helper: "Each small tick shows 0.01.",
        fractionDigits: 2,
      };
    }
    const wholeMin = Math.floor(questionData.expected);
    const isLessThanOne = questionData.expected >= 0 && questionData.expected < 1;
    const min = isLessThanOne
      ? roundTo(Math.floor(questionData.expected / 0.1) * 0.1, 2)
      : wholeMin;
    const max = isLessThanOne ? roundTo(min + 0.1, 2) : wholeMin + 1;
    const majorTicks = isLessThanOne ? [min, max] : buildTickRange(min, max, 0.1);
    const minorTicks = buildTickRange(min, max, snapStep).filter(
      (tick) => !majorTicks.some((major) => Math.abs(major - tick) < 1e-9)
    );
    return {
      min,
      max,
      snapStep,
      majorTicks,
      minorTicks,
      labelTicks: isLessThanOne ? majorTicks : [min, max],
      helper: "Each small tick shows 0.01.",
      fractionDigits: 2,
    };
  }

  const useBenchmarks =
    originalMin === 0 &&
    originalMax === 1 &&
    questionData.expected >= 0 &&
    questionData.expected <= 1;

  if (useBenchmarks) {
    const majorTicks = buildTickRange(0, 1, 0.1);
    return {
      min: 0,
      max: 1,
      snapStep: 0.1,
      majorTicks,
      minorTicks: [],
      // Only the whole numbers are labelled: a label on every tenth would print the answer.
      labelTicks: [0, 1],
      helper: "Each interval shows 0.1.",
      fractionDigits: 1,
    };
  }

  const min = Math.floor(questionData.expected);
  const max = min + 1;
  const majorTicks = buildTickRange(min, max, 0.1);
  return {
    min,
    max,
    snapStep: 0.1,
    majorTicks,
    minorTicks: [],
    // Only the whole numbers are labelled: a label on every tenth would print the answer.
    labelTicks: [min, max],
    helper: "Each interval shows 0.1.",
    fractionDigits: 1,
  };
}

// ---------- NumberLineTap: Level 1 lessons, and weekly-quiz number_line questions ----------
/** NumberLineTap's step between numbered marks: a clean step that gives 5–11 labelled marks. */
export function tapLineStep(span: number): number {
  if (span <= 10) return 1;
  if (span <= 20) return 2;
  if (span <= 50) return 5;
  if (span <= 100) return 10;
  if (span <= 200) return 20;
  if (span <= 500) return 50;
  if (span <= 1000) return 100;
  if (span <= 2000) return 200;
  if (span <= 5000) return 500;
  if (span <= 10000) return 1000;
  if (span <= 20000) return 2000;
  if (span <= 50000) return 5000;
  if (span <= 100000) return 10000;
  if (span <= 200000) return 20000;
  if (span <= 500000) return 50000;
  if (span <= 1000000) return 100000;
  return Math.pow(10, Math.floor(Math.log10(span)) - 1);
}

/** NumberLineTap's numbered marks (both ends always) and its unnumbered half-step marks. */
export function tapLineTicks(min: number, max: number): { ticks: number[]; minorTicks: number[] } {
  const span = max - min;
  const step = tapLineStep(span);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(v);
  if (ticks[0] !== min) ticks.unshift(min);
  if (ticks[ticks.length - 1] !== max) ticks.push(max);
  const minorStep = step / 2;
  const minorTicks: number[] = [];
  if (minorStep >= 1 && span / minorStep <= 40) {
    for (let v = Math.ceil(min / minorStep) * minorStep; v <= max; v += minorStep) {
      if (v % step === 0 && v >= min) continue;
      minorTicks.push(v);
    }
  }
  return { ticks, minorTicks };
}

// ---------- IntegerNumberLineVisual: Level 6 integers ----------
/** What IntegerNumberLineVisual draws: a mark on every integer, the numbered ones, and its dots. */
export type IntegerLineLayout = {
  min: number;
  max: number;
  ticks: number[];
  labelled: number[];
  markerValue?: number;
  highlightedValues: number[];
  startValue?: number;
  movement?: number;
  /** The landing dot; left off when `hideEnd` is set and the landing point is the question. */
  endValue?: number;
};

export function integerLineLayout(visual: IntegerNumberLineVisualData): IntegerLineLayout {
  const safeMin = Math.min(visual.min ?? -10, visual.max ?? 10);
  const safeMax = Math.max(visual.min ?? -10, visual.max ?? 10);
  const clampValue = (value: number) => Math.min(safeMax, Math.max(safeMin, value));
  const ticks = Array.from({ length: safeMax - safeMin + 1 }, (_, i) => safeMin + i);
  const markerValue =
    typeof visual.markerValue === "number" ? clampValue(visual.markerValue) : typeof visual.target === "number" ? clampValue(visual.target) : undefined;
  const highlightedValues = (visual.highlightedValues ?? visual.highlights ?? []).map(clampValue);
  const startValue =
    typeof visual.startValue === "number" ? clampValue(visual.startValue) : typeof visual.start === "number" ? clampValue(visual.start) : undefined;
  const movement = typeof visual.movement === "number" ? visual.movement : typeof visual.jump === "number" ? visual.jump : undefined;
  const endValue =
    typeof visual.end === "number"
      ? clampValue(visual.end)
      : startValue !== undefined && typeof movement === "number" && !visual.hideEnd
        ? clampValue(startValue + movement)
        : undefined;
  // Every integer up to 13 marks; past that every second one, plus 0 and (up to 25 marks) both ends.
  const labelStep = ticks.length <= 13 ? 1 : 2;
  const showDenseEndpoints = ticks.length <= 25;
  // Counting every second one from an odd end (-15, -13 … -1, 1 …) would squeeze "-1 0 1" together and
  // make the steps uneven: such a line counts from 0 instead (-14 … -2, 0, 2 … 14) and leaves its odd ends blank.
  const fromZero = labelStep === 2 && safeMin < 0 && safeMax > 0 && safeMin % 2 !== 0;
  const anchor = fromZero ? 0 : safeMin;
  const labelled = ticks.filter((tick) =>
    tick === 0 || labelStep === 1 || (tick - anchor) % labelStep === 0 || (!fromZero && showDenseEndpoints && (tick === safeMin || tick === safeMax)));
  return { min: safeMin, max: safeMax, ticks, labelled, markerValue, highlightedValues, startValue, movement, endValue };
}

/** A mark on every integer from min to max (integer lines, inequality lines, coordinate grid axes). */
export const integerTicks = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i);

/** The whole numbers from min to max: the only numbers FractionNumberLineVisual prints under its marks. */
export function wholeNumbersBetween(min: number, max: number): number[] {
  const wholes: number[] = [];
  for (let value = Math.ceil(min); value <= Math.floor(max); value += 1) wholes.push(value);
  return wholes;
}

/** FractionNumberLineVisual's ends: at least one whole long. */
export function fractionLineRange(visual: Pick<FractionNumberLineVisualData, "min" | "max" | "maxValue">) {
  const min = visual.min ?? 0;
  return { min, max: Math.max(min + 1, visual.max ?? visual.maxValue ?? 1) };
}

/** The weekly-quiz number line picture (Ground to Level 2) numbers its `labels`, or every mark when it has none. */
export const quizLineLabelled = (line: { labels?: number[] }, tick: number) => !line.labels || line.labels.includes(tick);

// ---------- Level 8 diagrams ----------
/** NumberVisual's number line: a mark every `step`; up to 9 marks all numbered, past that every second one. */
export function level8LineTicks(v: { min: number; max: number; step: number; labelTicks?: boolean }) {
  const ticks: number[] = [];
  for (let n = v.min; n <= v.max + 1e-9; n += v.step) ticks.push(Number(n.toFixed(6)));
  const labelled = v.labelTicks === false ? [] : ticks.filter((n) => ticks.length <= 9 || Math.round((n - v.min) / v.step) % 2 === 0);
  return { ticks, labelled };
}

/** AlgebraVisual's inequality line: a mark on every integer; up to 11 all numbered, past that every second one. */
export function inequalityLineTicks(v: { min: number; max: number }) {
  const ticks = integerTicks(v.min, v.max);
  return { ticks, labelled: ticks.filter((n) => ticks.length <= 11 || (n - v.min) % 2 === 0) };
}

/** AlgebraVisual's graph: a 1-2-5 grid step giving about 12 gaps per axis (never below 1). */
export function graphTickStep(span: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, span / 10)));
  return Math.max(1, [1, 2, 5, 10].find((k) => k * base >= span / 12)! * base);
}

/** AlgebraVisual's graph grid lines; every one but 0 is numbered on its axis. */
export function graphAxisTicks(v: { xMin: number; xMax: number; yMin: number; yMax: number; yStep?: number }) {
  const xStep = graphTickStep(v.xMax - v.xMin), yStep = v.yStep ?? graphTickStep(v.yMax - v.yMin);
  const xs: number[] = [], ys: number[] = [];
  for (let x = Math.ceil(v.xMin / xStep) * xStep; x <= v.xMax; x += xStep) xs.push(x);
  for (let y = Math.ceil(v.yMin / yStep) * yStep; y <= v.yMax; y += yStep) ys.push(y);
  return { xs, ys };
}

// ---------- NumberLinePlace: Level 4–5 fractions ----------
export function parseFraction(label: string) {
  const trimmed = label.trim();
  if (!trimmed.includes("/")) {
    const whole = Number(trimmed);
    return { whole, numerator: 0, denominator: 1, value: whole };
  }
  const [wholePart, fractionPart] = trimmed.includes(" ") ? trimmed.split(" ") : ["0", trimmed];
  const [numerator, denominator] = fractionPart.split("/").map(Number);
  const whole = Number(wholePart);
  return { whole, numerator, denominator, value: whole + numerator / denominator };
}

/** NumberLinePlace's line: 0 to `maxWhole`, cut into `denominator` parts per whole; only 0 and `maxWhole` are numbered. */
export function fractionPlaceLine(q: Pick<NumberLinePlaceQuestion, "options" | "targetFraction" | "partitionDenominator" | "denominator" | "maxWhole">) {
  const targetFraction = q.targetFraction ?? (q.options ?? ["1/5", "1/2", "4/5"])[0] ?? "1/2";
  const target = parseFraction(targetFraction);
  const denominator = q.partitionDenominator ?? q.denominator ?? target.denominator ?? 1;
  const maxWhole = q.maxWhole ?? Math.max(1, Math.ceil(target.value));
  return { targetFraction, target, denominator, maxWhole };
}
