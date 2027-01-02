// The correct answer and the written explanation on a Year 2 lesson engine task (Levels 2 to 8),
// shared by the lesson card and the audit scripts. Pure: it only reads the question.
import { level7Answer } from "@/lib/level7-answer";
import { level7Shown, withMinusSigns } from "@/lib/level7-text";
import { numberOrderCorrectOrder, type NumberLineQuestion, type Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { fmt, numberLineDisplay, roundTo } from "@/lib/number-line-scale";

/** "Which fraction is bigger?" stores the true symbol (left ☐ right); its answer is the fraction it points to. */
export const visualCompareAnswer = (question: { answer: string; leftFraction: string; rightFraction: string }) =>
  question.answer === ">" ? question.leftFraction : question.answer === "<" ? question.rightFraction : question.answer;

export function getQuestionCorrectAnswer(question: Year2QuestionData | null) {
  // A Level 7 answer reads as it was written (true minus signs, "30 304", "168 ÷ 24"), never as the marker's
  // plain-keyboard copy ("180 - 70 - 45", "30304", "168 / 24"). Level 8 states its own expected answer.
  if(question?.kind==='multiple_choice'){const spec=level7Answer(question);if(spec)return (question as { lessonId?: string }).lessonId?.startsWith('y7-')&&typeof question.answer==='string'?withMinusSigns(question.answer):spec.expected;}
  if (!question) return null;
  if (question.kind === "fraction_compare" && question.mode === "visual_compare") return visualCompareAnswer(question);
  if ("correctAnswers" in question && Array.isArray(question.correctAnswers)) {
    return question.correctAnswers.join(", ");
  }
  // "Build an algorithm": the right answer is its instructions in order, not output 4.
  if (question.kind === "skip_count" && question.mode === "algorithm_create" && question.expectedInstructions?.length) {
    return question.expectedInstructions.join(" → ");
  }
  if (question.kind === "number_order") {
    return numberOrderCorrectOrder(question).join(" → ");
  }
  if ("correctOrder" in question && Array.isArray(question.correctOrder)) {
    return question.correctOrder.join(" → ");
  }
  if ("expected" in question && typeof question.expected === "number") {
    return String(question.expected);
  }
  if (question.kind === "odd_even_sort") {
    // The answer is the two hoops; written out, never "[object Object]".
    const hoop = (odd: boolean) => question.numbers.flatMap((n, i) => (question.answer[odd ? "odd" : "even"].includes(n) ? [question.labels?.[i] ?? String(n)] : [])).join(", ");
    const hoops = `Odd: ${hoop(true)}. Even: ${hoop(false)}.`;
    // Level 4 sorts sums or products with a rule to choose: the answer names the rule too.
    return question.hideTotals && question.patternAnswer ? `${hoops} Rule: ${question.patternAnswer}` : hoops;
  }
  // Level 4 two-step stories write their numbers with a comma, so the answer does too (5,204).
  if (question.kind === "mixed_word_problem" && question.groupThousands) return question.answer.toLocaleString("en-AU");
  if ("answer" in question && question.answer !== undefined && question.answer !== null) {
    return String(question.answer);
  }
  if ("answers" in question && Array.isArray(question.answers)) {
    return question.answers.join(" | ");
  }
  const data = question as unknown as Record<string, unknown>;
  if (Array.isArray(data.sets)) {
    const matches = data.sets
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const set = entry as Record<string, unknown>;
        const values = [set.fraction, set.decimal, set.percent].filter(
          (value): value is string => typeof value === "string"
        );
        return values.length > 0 ? values.join(" = ") : null;
      })
      .filter((value): value is string => Boolean(value));
    if (matches.length > 0) return matches.join("; ");
  }
  if (Array.isArray(data.values)) {
    const placements = data.values
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const value = entry as Record<string, unknown>;
        return typeof value.label === "string" && typeof value.category === "string"
          ? `${value.label} → ${value.category}`
          : null;
      })
      .filter((value): value is string => Boolean(value));
    if (placements.length > 0) return placements.join(", ");
  }
  for (const key of [
    "correctAnswer",
    "correctOptionId",
    "correctChoiceId",
    "correctModelId",
    "correctLabel",
    "correctOperation",
    "correctReason",
    "targetNumber",
  ]) {
    const value = data[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
  }
  return null;
}

/**
 * @param modelShown false when nothing on screen could be called "the model" (a Level 2 choice or
 *   typed task without a picture), so the fallback does not send the child looking for one.
 */
export function getQuestionExplanation(question: Year2QuestionData | null, correctAnswer: string, modelShown = true) {
  if (!question) return `The correct answer is ${correctAnswer}.`;
  const questionRecord = question as unknown as Record<string, unknown>;
  const mabVisual =
    question.kind === "typed_response" && question.visual?.type === "mab"
      ? question.visual as typeof question.visual & { placeValues?: string[] }
      : question.kind === "place_value_builder"
        ? questionRecord as {
            placeValues?: string[];
            hundredThousands?: number;
            tenThousands?: number;
            thousands?: number;
            hundreds?: number;
            tens?: number;
            ones?: number;
          }
        : null;
  if (mabVisual) {
    const places = [
      ["hundred_thousands", mabVisual.hundredThousands, 100000, "hundred thousand"],
      ["ten_thousands", mabVisual.tenThousands, 10000, "ten thousand"],
      ["thousands", mabVisual.thousands, 1000, "thousand"],
      ["hundreds", mabVisual.hundreds, 100, "hundred"],
      ["tens", mabVisual.tens, 10, "ten"],
      ["ones", mabVisual.ones, 1, "one"],
    ] as const;
    const shown = places.filter(
      ([place, count]) =>
        (!mabVisual.placeValues || mabVisual.placeValues.includes(place)) &&
        typeof count === "number" &&
        count > 0
    );
    if (shown.length > 0) {
      const expanded = shown
        .map(([, count, multiplier]) => ((count ?? 0) * multiplier).toLocaleString("en-AU"))
        .join(" + ");
      const working = shown
        .map(([, count, multiplier, label]) =>
          `${count} ${count === 1 ? label : `${label}s`} = ${((count ?? 0) * multiplier).toLocaleString("en-AU")}`
        )
        .join("\n");
      return `${working}\n\n${expanded} = ${correctAnswer}.`;
    }
  }
  if (question.kind === "number_line") {
    const decimal = decimalLineExplanation(question);
    if (decimal) return decimal;
  }
  // A dedicated wrong-answer explanation (e.g. the hidden rule) wins over the
  // helper, which stays the always-visible subtitle.
  if ("explanation" in question && typeof question.explanation === "string" && question.explanation.trim()) {
    return level7Shown((question as { lessonId?: unknown }).lessonId, question.explanation);
  }
  if ("helper" in question && typeof question.helper === "string" && question.helper.trim()) {
    return question.helper;
  }
  // An answer that is itself a sentence ("Odd: …. Even: ….") keeps a single full stop.
  const stated = correctAnswer.replace(/\.$/, "");
  return modelShown
    ? `The correct answer is ${stated}. Check the model and the value of each part.`
    : `The correct answer is ${stated}.`;
}

/** Level 4 Number task kinds that draw a model (a line, chart, blocks, shapes or sets) the child can check against. */
const LEVEL4_MODEL_KINDS = new Set<string>([
  "number_line",
  "number_line_place",
  "place_value_builder",
  "area_model_select",
  "set_model_select",
  "equivalent_fraction_build",
  "build_the_whole",
  "arrays",
  "equal_groups",
  "division_groups",
  "coin",
]);

/** Level 4 Number: whether "Check the model" can point at something on screen. */
export function drawsModelLevel4(question: Year2QuestionData | null) {
  if (!question) return false;
  return Boolean((question as { visual?: unknown }).visual) || LEVEL4_MODEL_KINDS.has(question.kind);
}

/** A fraction-model choice as the fraction it shows ("4/10"), not its internal id ("a"); other answers pass through. */
export function fractionModelChoiceText(question: Year2QuestionData | null, answer: string) {
  if (question?.kind !== "area_model_select") return answer;
  const model = question.models?.find((entry) => entry.id === answer);
  if (!model) return answer;
  // A decimal model reads as its decimal (the hundredths grid of 0.35, not 35/100).
  return question.mode === "decimal_model" ? String(model.numerator / model.denominator) : `${model.numerator}/${model.denominator}`;
}

const DECIMAL_PART_WORDS: Record<number, [string, string]> = { 0.1: ["tenth", "tenths"], 0.01: ["hundredth", "hundredths"], 0.001: ["thousandth", "thousandths"] };

/**
 * A wrong place on a decimal number line: where the answer sits, counted in marks from the numbered mark
 * before it ("1.9 is 9 tenths past 1: count 9 marks along from 1."). The line's helper ("Markers show
 * every 0.1.") only named the gap, not where the answer is. Whole-number lines keep their own words.
 */
export function decimalLineExplanation(question: NumberLineQuestion): string | null {
  if (question.mode !== "placement") return null;
  const line = numberLineDisplay(question);
  const words = DECIMAL_PART_WORDS[line.snapStep];
  if (!words) return null;
  const from = Math.max(...line.labelTicks.filter((tick) => tick <= question.expected + 1e-9));
  const count = Math.round(roundTo((question.expected - from) / line.snapStep, 6));
  if (!Number.isFinite(from) || count < 1) return null;
  const answer = fmt(question.expected, line.fractionDigits);
  const start = fmt(from, line.fractionDigits);
  const marks = (n: number, size = "") => `${n} ${size}${n === 1 ? "mark" : "marks"}`;
  // A line with big marks between its numbers (every 0.1 on 2 to 3 in hundredths): big marks first, then small.
  const bigStep = line.majorTicks.length > 2 ? roundTo(line.majorTicks[1]! - line.majorTicks[0]!, 6) : 0;
  const perBig = bigStep > line.snapStep ? Math.round(bigStep / line.snapStep) : 0;
  if (perBig && count >= perBig) {
    const big = Math.floor(count / perBig), small = count % perBig;
    const bigWords = DECIMAL_PART_WORDS[bigStep];
    if (bigWords) {
      const parts = `${big} ${big === 1 ? bigWords[0] : bigWords[1]}${small ? ` and ${small} ${small === 1 ? words[0] : words[1]}` : ""}`;
      return `${answer} is ${parts} past ${start}: count ${marks(big, "big ")}${small ? `, then ${marks(small, "small ")}` : ""} along from ${start}.`;
    }
  }
  return `${answer} is ${count} ${count === 1 ? words[0] : words[1]} past ${start}: count ${marks(count)} along from ${start}.`;
}

/** Whether a task draws a picture: choice and typed tasks only do when they carry a visual. */
export function drawsModel(question: Year2QuestionData | null) {
  if (!question) return false;
  if (question.kind !== "multiple_choice" && question.kind !== "typed_response") return true;
  return Boolean((question as { visual?: unknown }).visual);
}
