// Pattern Peaks Levels 4-6 hands-on rules (round 2): arrays turned and split, the next stage of a
// growing pattern built, a function machine put together, brackets placed in an expression, and a
// few number choices typed. Pure functions, shared by the cards and the integrity script. The
// question data is never changed: whatever the child builds, the answer marked is the question's own.

type QuestionLike = { kind: string; prompt: string; answer?: unknown; options?: unknown[]; visual?: unknown };
type Visual = { type?: string; rows?: number; columns?: number; splitAfterColumns?: number; stages?: Array<{ count: number }>; rule?: string; input?: string; output?: string; cards?: Array<{ tokens: string[] }> };

export type Pattern46 =
  /** Turn the array on its side (rows and columns swap), then answer. */
  /** Turn the array, then answer. `hideReadout` (Level 5) keeps the rows-and-columns readout hidden until the answer is marked. */
  | { kind: "turn"; rows: number; cols: number; answer: string; typed: boolean; options: string[]; hideReadout?: boolean }
  /** Split the array with a cut between rows (or columns), then answer. `at` is the split asked for, or null for any. */
  /** `axisWord` (Level 5) is how the card names the cut's direction: "columns", not "cols". */
  | { kind: "split"; rows: number; cols: number; axis: "rows" | "cols"; at: number | null; answer: string; typed: boolean; options: string[]; axisWord?: string }
  /** Build the next stage of a growing pattern from tiles, then answer. */
  | { kind: "stage"; stages: number[]; answer: string; typed: boolean; options: string[] }
  /** Put a two-step machine together (× first, then +), then work out the output. */
  | { kind: "machine"; input: number; steps: [string, string]; answer: string }
  /** Place a pair of brackets in "a + b × c", then answer. */
  | { kind: "brackets"; numbers: string[]; ops: string[]; answer: string; typed: boolean; options: string[] }
  /** A number choice typed instead of picked, beside its expression card. */
  | { kind: "typed"; answer: string };

/** "y6-algebra-w5-l2" -> { level: 6, week: 5, lesson: 2 }; anything else -> null. */
export function patternLevel46Lesson(lessonId: string) {
  const match = /^y([456])-algebra-w(\d+)-l(\d)$/.exec(lessonId);
  return match ? { level: Number(match[1]), week: Number(match[2]), lesson: Number(match[3]) } : null;
}

const strings = (q: QuestionLike) => (q.options ?? []).map(String);
const answerOf = (q: QuestionLike) => String(q.answer ?? "");
const isNumber = (text: string) => /^-?\d+$/.test(text);

function arrayPlan(lesson: { level: number; week: number; lesson: number }, q: QuestionLike): Pattern46 | null {
  const v = q.visual as Visual | undefined;
  if (v?.type !== "array" || !v.rows || !v.columns) return null;
  const [rows, cols, answer, options] = [v.rows, v.columns, answerOf(q), strings(q)];
  const typed = q.kind === "typed_response";
  if (!typed && (q.kind !== "multiple_choice" || !options.includes(answer))) return null;
  // "The grid shows 7 × 10 = 70. What is 7 × 11?" adds a column; turning the array does not help with it.
  if (lesson.level === 4 && lesson.week === 5 && lesson.lesson === 1 && /^The grid shows .+ What is \d+ × \d+\?$/.test(q.prompt)) return null;
  if (lesson.level === 4 && lesson.week === 5 && lesson.lesson === 1) return { kind: "turn", rows, cols, answer, typed, options };
  // Level 5 (PP5-04): "5 rows of 7" and "Turned: 5 × 7" would answer "How many rows now?" and "6 × ? = 30".
  if (lesson.level === 5 && lesson.week === 5 && lesson.lesson === 1) return { kind: "turn", rows, cols, answer, typed, options, hideReadout: true };
  if (lesson.level === 4 && lesson.week === 6 && lesson.lesson <= 2) {
    const double = /^Double (\d+) × (\d+) to find (\d+) × (\d+)\.$/.exec(q.prompt);
    const split = /^Split (\d+) into (\d+) and (\d+) to find (\d+) × (\d+)\.$/.exec(q.prompt);
    if (double) {
      const [half, whole] = [Number(double[1]), Number(double[3])];
      const axis = whole === rows ? "rows" : whole === cols ? "cols" : null;
      return axis && half * 2 === whole ? { kind: "split", rows, cols, axis, at: half, answer, typed, options } : null;
    }
    if (split) {
      const [whole, first, second] = [Number(split[1]), Number(split[2]), Number(split[3])];
      const axis = whole === rows ? "rows" : whole === cols ? "cols" : null;
      return axis && first + second === whole ? { kind: "split", rows, cols, axis, at: first, answer, typed, options } : null;
    }
    if (!typed && /^(Which known fact helps you work out|How can you split) \d+ × \d+/.test(q.prompt)) return { kind: "split", rows, cols, axis: "rows", at: null, answer, typed, options };
    return null;
  }
  if (lesson.level === 5 && lesson.week === 6 && lesson.lesson === 1 && typed && v.splitAfterColumns && v.splitAfterColumns < cols) {
    return { kind: "split", rows, cols, axis: "cols", at: v.splitAfterColumns, answer, typed, options, axisWord: "columns" };
  }
  return null;
}

/** A growing pattern adds the same each stage: 4, 7, 10, 13 adds 3. */
export const stageGrowth = (stages: number[]) => (stages.length > 1 ? stages[1]! - stages[0]! : 0);
const arithmetic = (stages: number[]) => stages.length >= 2 && stages.every((count, i) => i === 0 || count - stages[i - 1]! === stageGrowth(stages)) && stageGrowth(stages) > 0;
/** The most tiles the next stage can hold. */
export const STAGE_MAX_TILES = 40;

function stagePlan(q: QuestionLike): Pattern46 | null {
  const v = q.visual as Visual | undefined;
  if (v?.type !== "growing_pattern" || !v.stages?.length) return null;
  const stages = v.stages.map((s) => s.count);
  const [answer, options, typed] = [answerOf(q), strings(q), q.kind === "typed_response"];
  if (!arithmetic(stages) || stages.at(-1)! + stageGrowth(stages) > STAGE_MAX_TILES) return null;
  if (!typed && (q.kind !== "multiple_choice" || !options.includes(answer))) return null;
  const next = String(stages.at(-1)! + stageGrowth(stages));
  const asked = /^How many tiles (?:will Stage (\d+) have|in the next stage)\?$/.exec(q.prompt);
  if (asked && (asked[1] === undefined || Number(asked[1]) === stages.length + 1) && answer === next) return { kind: "stage", stages, answer, typed, options };
  if (/^How many tiles are added each stage\?$/.test(q.prompt) && answer === String(stageGrowth(stages))) return { kind: "stage", stages, answer, typed, options };
  return null;
}

const RULE = /^× (\d+),? then \+ (\d+)$/;
function machinePlan(q: QuestionLike): Pattern46 | null {
  const v = q.visual as Visual | undefined;
  const answer = answerOf(q);
  if (!isNumber(answer) || (q.kind === "multiple_choice" && !strings(q).every(isNumber))) return null;
  let rule: RegExpExecArray | null = null, input: number | null = null;
  if (v?.type === "function_machine_card" && v.output === "?" && isNumber(v.input ?? "")) {
    rule = RULE.exec(v.rule ?? "");
    input = Number(v.input);
  } else {
    const asked = /^(?:Using|Rule:) × (\d+),? then \+ (\d+)(?:, what is the output for|\. Output for) (\d+)\?$/.exec(q.prompt)
      ?? /^Apply × (\d+) then \+ (\d+) to (\d+)\.$/.exec(q.prompt);
    if (asked) { rule = asked; input = Number(asked[3]); }
  }
  if (!rule || input === null || Number(rule[1]) * input + Number(rule[2]) !== Number(answer)) return null;
  return { kind: "machine", input, steps: [`× ${rule[1]}`, `+ ${rule[2]}`], answer };
}

function bracketsPlan(q: QuestionLike): Pattern46 | null {
  const where = /^Where do the brackets go to make (\d+) ([+×]) (\d+) ([+×]) (\d+) = (\d+)\?$/.exec(q.prompt);
  const largest = /^Place brackets in (\d+) ([+×]) (\d+) ([+×]) (\d+) to make the largest value\. What is it\?$/.exec(q.prompt);
  const m = where ?? largest;
  if (!m) return null;
  const [numbers, ops] = [[m[1]!, m[3]!, m[5]!], [m[2]!, m[4]!]];
  const [answer, options] = [answerOf(q), strings(q)];
  if (where && (q.kind !== "multiple_choice" || !options.includes(answer))) return null;
  if (largest && (q.kind !== "typed_response" || !isNumber(answer))) return null;
  return { kind: "brackets", numbers, ops, answer, typed: !!largest, options };
}

/** The expression written with a pair of brackets around numbers `from` to `to`: "(11 + 7) × 5". */
export function bracketed(numbers: string[], ops: string[], from: number, to: number): string {
  return numbers.map((n, i) => `${i === from ? "(" : ""}${n}${i === to ? ")" : ""}`).reduce((text, n, i) => (i ? `${text} ${ops[i - 1]} ${n}` : n), "");
}
/** The value of "a + b × c" with brackets around `from`..`to`: brackets first, then × before +. */
export function bracketValue(numbers: string[], ops: string[], from: number, to: number): number {
  const evaluate = (nums: number[], signs: string[]) => {
    const terms = [nums[0]!];
    signs.forEach((sign, i) => (sign === "×" ? (terms[terms.length - 1]! *= nums[i + 1]!) : terms.push(nums[i + 1]!)));
    return terms.reduce((a, b) => a + b, 0);
  };
  const nums = numbers.map(Number);
  const inner = evaluate(nums.slice(from, to + 1), ops.slice(from, to));
  return evaluate([...nums.slice(0, from), inner, ...nums.slice(to + 1)], [...ops.slice(0, from), ...ops.slice(to)]);
}

const TYPED = /^(?:What is \d+ [×÷] \d+\?|First step: what is \d+ ÷ \d+\?)$/;

/** The hands-on plan for a Pattern Peaks Levels 4-6 lesson question, or null when it keeps its usual card. */
export function patternLevel46HandsOn(lessonId: string, question: QuestionLike): Pattern46 | null {
  const lesson = patternLevel46Lesson(lessonId);
  if (!lesson) return null;
  const at = (level: number, week: number, lessons: number[]) => lesson.level === level && lesson.week === week && lessons.includes(lesson.lesson);
  if (at(4, 5, [1]) || at(4, 6, [1, 2]) || at(5, 5, [1]) || at(5, 6, [1])) return arrayPlan(lesson, question);
  if (at(6, 1, [1, 3]) || at(6, 8, [1, 3])) return stagePlan(question);
  if (at(6, 3, [1, 3]) || at(6, 4, [1, 3])) return machinePlan(question);
  if (at(6, 5, [2])) { const plan = bracketsPlan(question); if (plan) return plan; }
  if ((at(6, 5, [3]) || at(6, 6, [2]) || at(6, 8, [2])) && question.kind === "multiple_choice" && TYPED.test(question.prompt)
    && strings(question).every(isNumber) && strings(question).includes(answerOf(question))) return { kind: "typed", answer: answerOf(question) };
  return null;
}

/** What the child does, as the activity chip and the card's badge say it. */
export const PATTERN46_LABEL: Record<Pattern46["kind"], string> = {
  turn: "Turn the array", split: "Split the array", stage: "Build the next stage", machine: "Build the machine", brackets: "Place the brackets", typed: "Typed answer",
};
/** True when the answer is typed (the wrong-answer sheet then says "You entered"). */
export const pattern46Typed = (plan: Pattern46) => plan.kind === "machine" || plan.kind === "typed" || ("typed" in plan && plan.typed);
