import type {
  BalanceEquationCardVisualData,
  BracketEquationCardVisualData,
  DecisionPathCardVisualData,
  ExpressionFlowVisualData,
  FactorPairTreeVisualData,
  FunctionMachineCardVisualData,
  GrowingPatternVisualData,
  InputOutputTableVisualData,
  InverseStepCardVisualData,
  PatternSequenceStripVisualData,
  SupportedMathLevel,
  UnknownTileEquationVisualData,
  Year2QuestionData,
} from "@/data/activities/year2/lessonEngine";
import type { Lesson } from "@/data/programs/year1";
import type { LessonActivity } from "@/data/programs/types";

type QuestionVisual =
  | { type: "array"; rows: number; columns: number; highlightedRows?: number[]; rotatable?: boolean; splitAfterColumns?: number; coveredColumns?: boolean }
  | PatternSequenceStripVisualData
  | GrowingPatternVisualData
  | FunctionMachineCardVisualData
  | InputOutputTableVisualData
  | ExpressionFlowVisualData
  | FactorPairTreeVisualData
  | BalanceEquationCardVisualData
  | InverseStepCardVisualData
  | UnknownTileEquationVisualData
  | DecisionPathCardVisualData
  | BracketEquationCardVisualData;
type RotationRole = "fast_thinking" | "reasoning" | "apply_create";
export type PatternPeaksQuestion = Extract<Year2QuestionData, { kind: "multiple_choice" | "typed_response" }>;

const PATTERN_VISUAL_TYPES = new Set([
  "array",
  "pattern_sequence_strip",
  "growing_pattern",
  "function_machine_card",
  "input_output_table",
  "expression_flow",
  "factor_pair_tree",
  "balance_equation_card",
  "inverse_step_card",
  "unknown_tile_equation",
  "bracket_equation_card",
  "decision_path_card",
]);

export const PATTERN_YEAR3_DOUBLE_STARTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 25] as const;
export const PATTERN_YEAR3_HALVING_FINAL_TERMS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20] as const;
export const PATTERN_YEAR3_WEEK3_RULE_LABELS = ["×2", "+5", "−3"] as const;
export const PATTERN_YEAR3_WEEK5_RECENT_WINDOW = 12;
export const PATTERN_YEAR3_WEEK7_FACTORS = [3, 4, 5, 10] as const;
export const PATTERN_YEAR3_WEEK7_LESSON3_TARGET_FACTORS = [2, 3, 4, 5] as const;
export const PATTERN_YEAR3_WEEK8_LESSON1_RULE_LABELS = [
  "+2",
  "+4",
  "+5",
  "+10",
  "−2",
  "−5",
  "Double",
  "Halve",
] as const;

const recentYear3Week5NumberSets = new Map<number, string[]>();
const year3Week7FactorBags = new Map<number, number[]>();
let year3Week8RuleBag: string[] = [];
let year4Week2EquationFormBag: number[] = [];

export function isPatternPeaksQuestion(question: unknown): question is PatternPeaksQuestion {
  if (!question || typeof question !== "object") return false;
  const candidate = question as { kind?: unknown; visual?: { type?: unknown } };
  if (candidate.kind !== "multiple_choice" && candidate.kind !== "typed_response") return false;
  // A visual is optional. When one is present it must be a supported type, but
  // text-only reasoning questions (e.g. mental-strategy or "spot the error")
  // are allowed to render with no visual rather than a card that restates the
  // working or gives the answer away.
  if (candidate.visual == null) return true;
  return typeof candidate.visual.type === "string" && PATTERN_VISUAL_TYPES.has(candidate.visual.type);
}

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(items: readonly T[]) => items[rand(0, items.length - 1)]!;

function freshYear3Week5Numbers(lessonNumber: number) {
  const recent = recentYear3Week5NumberSets.get(lessonNumber) ?? [];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const a = rand(8, 24);
    const b = rand(5, 18);
    const total = a + b;
    const c = rand(4, total - 4);
    const signature = `${a}:${b}:${c}`;
    if (recent.includes(signature)) continue;
    recent.push(signature);
    recentYear3Week5NumberSets.set(
      lessonNumber,
      recent.slice(-PATTERN_YEAR3_WEEK5_RECENT_WINDOW),
    );
    return { a, b, total, c, d: total - c };
  }

  // The value space is large enough that this should never be reached, but a
  // valid fallback keeps generation safe if Math.random is mocked in a test.
  const a = rand(8, 24);
  const b = rand(5, 18);
  const total = a + b;
  const c = rand(4, total - 4);
  return { a, b, total, c, d: total - c };
}

function shuffle<T>(items: readonly T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = rand(0, index);
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}

function nextYear3Week7Factor(
  lessonNumber: number,
  factors: readonly number[] = PATTERN_YEAR3_WEEK7_FACTORS,
) {
  let bag = year3Week7FactorBags.get(lessonNumber) ?? [];
  if (bag.length === 0) {
    bag = shuffle(factors);
  }
  const factor = bag.shift()!;
  year3Week7FactorBags.set(lessonNumber, bag);
  return factor;
}

function nextYear3Week8RuleLabel() {
  if (year3Week8RuleBag.length === 0) {
    year3Week8RuleBag = shuffle(PATTERN_YEAR3_WEEK8_LESSON1_RULE_LABELS);
  }
  return year3Week8RuleBag.shift()!;
}

function nextYear4Week2EquationForm() {
  if (year4Week2EquationFormBag.length === 0) {
    year4Week2EquationFormBag = shuffle([0, 1, 2, 3, 4]);
  }
  return year4Week2EquationFormBag.shift()!;
}

function uniqueOptions(answer: string, distractors: Array<string | number>) {
  return shuffle([...new Set([answer, ...distractors.map(String)])]).slice(0, 4);
}

function mcq(
  prompt: string,
  answer: string | number,
  distractors: Array<string | number>,
  helper: string,
  visual?: QuestionVisual,
  explanation?: string,
): Year2QuestionData {
  return {
    kind: "multiple_choice",
    prompt,
    answer: String(answer),
    options: uniqueOptions(String(answer), distractors),
    helper,
    explanation,
    visual,
  };
}

function typed(
  prompt: string,
  answer: string | number,
  helper: string,
  visual?: QuestionVisual,
  acceptedAnswers?: string[],
  explanation?: string,
): Year2QuestionData {
  return {
    kind: "typed_response",
    prompt,
    answer: String(answer),
    acceptedAnswers,
    helper,
    explanation,
    placeholder: "Type your answer",
    visual,
  };
}

function sequenceVisual(title: string, terms: Array<string | number>, arrows?: Array<string | null>): QuestionVisual {
  return {
    type: "pattern_sequence_strip",
    title,
    terms: terms.map(String),
    arrowLabels: arrows,
  };
}

function growingVisual(title: string, counts: number[], style: "dots" | "tiles" = "tiles"): QuestionVisual {
  return {
    type: "growing_pattern",
    title,
    stages: counts.map((count, index) => ({ label: `Stage ${index + 1}`, count, style })),
  };
}

function machineVisual(title: string, input: string | number, rule: string, output: string | number): QuestionVisual {
  return { type: "function_machine_card", title, input: String(input), rule, output: String(output) };
}

function tableVisual(title: string, pairs: Array<[string | number, string | number]>): QuestionVisual {
  return {
    type: "input_output_table",
    title,
    pairs: pairs.map(([input, output]) => ({ input: String(input), output: String(output) })),
  };
}

/** `relation`: what sits between the sides; "?" while the child decides whether they are equal. */
function balanceVisual(title: string, left: string, right: string, unknownSymbol = "□", relation?: string): QuestionVisual {
  return { type: "balance_equation_card", title, left, right, unknownSymbol, ...(relation ? { relation } : {}) };
}

function inverseVisual(title: string, equation: string, inverseOperation: string): QuestionVisual {
  return { type: "inverse_step_card", title, equation, inverseOperation, focusLabel: "Undo and check" };
}

function unknownVisual(title: string, left: string, right: string, unknownSymbol = "□"): QuestionVisual {
  return { type: "unknown_tile_equation", title, left, right, unknownSymbol };
}

// A problem/clue presentation card: the big expression-token chips (like the
// worked-flow cards) but WITHOUT a "Result" line, so it looks rich without
// revealing the answer. Use it for reasoning/mental questions.
function promptVisual(
  title: string,
  cards: Array<{ label?: string; tokens: string[]; note?: string }>,
): QuestionVisual {
  return { type: "expression_flow", title, cards };
}

// The Gatekeeper flowchart: a number arrives, a decision routes it down one of
// two labelled exits. Leave outputs undefined to show the gate without giving
// the answer away; pass activeBranch to highlight the traced path.
function decisionVisual(opts: {
  title: string;
  input: string | number;
  decision: string;
  passLabel: string;
  failLabel: string;
  passOutput?: string | number;
  failOutput?: string | number;
  activeBranch?: "pass" | "fail";
}): QuestionVisual {
  return {
    type: "decision_path_card",
    title: opts.title,
    input: String(opts.input),
    decision: opts.decision,
    passLabel: opts.passLabel,
    failLabel: opts.failLabel,
    passOutput: opts.passOutput === undefined ? undefined : String(opts.passOutput),
    failOutput: opts.failOutput === undefined ? undefined : String(opts.failOutput),
    activeBranch: opts.activeBranch,
  };
}

function roleFor(activity: LessonActivity): RotationRole {
  const role = activity.config?.rotationRole;
  return role === "reasoning" || role === "apply_create" ? role : "fast_thinking";
}

function year3Question(week: number, lessonNumber: number, role: RotationRole): Year2QuestionData {
  if (week === 2) {
    const base = pick([2, 3, 5, 10]);
    const startMultiplier = rand(1, 5);
    const multiples = Array.from({ length: 6 }, (_, index) => base * (startMultiplier + index));

    if (lessonNumber === 1) {
      if (role === "reasoning") {
        return mcq(
          "Which rule generates every number?",
          `Add ${base}`,
          [`Add ${base + 1}`, `Double each number`, `Subtract ${base}`],
          "Check the same rule between every pair.",
          sequenceVisual("Find the rule", multiples.slice(0, 5)),
        );
      }
      const missingIndex = role === "apply_create" ? 4 : 2;
      return typed(
        "Type the missing multiple.",
        multiples[missingIndex]!,
        `These are multiples of ${base}.`,
        sequenceVisual(
          `Follow the multiples of ${base}`,
          multiples.slice(0, 5).map((value, index) => index === missingIndex ? "?" : value),
          Array.from({ length: 4 }, () => `+${base}`),
        ),
      );
    }

    if (lessonNumber === 2) {
      const input = rand(12, 49);
      const even = input % 2 === 0;
      const output = even ? input / 2 : input + 1;
      const visual = decisionVisual({
        title: "Odd or even path",
        input,
        decision: "Is the number even?",
        passLabel: "Yes: halve it",
        failLabel: "No: add 1",
      });
      if (role === "reasoning") {
        return mcq(
          `Which path does ${input} follow?`,
          even ? "Even path" : "Odd path",
          [even ? "Odd path" : "Even path", "Both paths"],
          "Decide whether the input can be shared into pairs with none left over.",
          visual,
        );
      }
      return typed("Follow the decision path. What is the output?", output, "Apply only the matching branch.", visual);
    }

    const input = rand(3, 12);
    const add = pick([2, 3, 5, 10]);
    const output = (input + add) * 2;
    const flow: QuestionVisual = {
      type: "expression_flow",
      title: "Two-step number algorithm",
      cards: [
        { label: "Input", tokens: [String(input)] },
        { label: "Step 1", tokens: ["add", String(add)] },
        { label: "Step 2", tokens: ["double"], result: "?" },
      ],
    };
    if (role === "reasoning") {
      // "Create and Check" (L3-PP-01): check someone else's run of the algorithm. The claim is right,
      // or it doubled first, or it left the doubling out; exactly one choice says which.
      const slip = pick(["right", "doubledFirst", "stopped"] as const);
      const claim = slip === "right" ? output : slip === "doubledFirst" ? input * 2 + add : input + add;
      const verdicts = { right: "Yes — both steps are done in order", doubledFirst: "No — the doubling was done first", stopped: "No — the doubling was left out" } as const;
      return mcq(
        `Kai ran this algorithm and got ${claim}. Is Kai right?`,
        verdicts[slip],
        (Object.keys(verdicts) as Array<keyof typeof verdicts>).filter((key) => key !== slip).map((key) => verdicts[key]),
        "Run both steps yourself, in order, then compare with Kai's output.",
        flow,
      );
    }
    return typed("Follow both steps. What is the final output?", output, "Keep the steps in the stated order.", flow);
  }

  if (week <= 2) {
    // Keep the arithmetic varied while ensuring every halving sequence stays in whole numbers.
    // Lesson 1.2 deliberately includes both operations in every three-activity rotation.
    const doubling = week === 1 && lessonNumber === 2
      ? role !== "reasoning" && (role === "fast_thinking" || rand(0, 1) === 0)
      : rand(0, 1) === 0;
    const start = doubling ? pick(PATTERN_YEAR3_DOUBLE_STARTS) : pick(PATTERN_YEAR3_HALVING_FINAL_TERMS) * 8;
    const values = doubling
      ? [start, start * 2, start * 4, start * 8]
      : [start, start / 2, start / 4, start / 8];
    const rule = doubling ? "Double each term" : "Halve each term";
    const compactRule = doubling ? "Double" : "Halve";
    const next = doubling ? values[3]! * 2 : values[3]! / 2;

    if (week === 1 && lessonNumber === 2) {
      if (role === "fast_thinking") {
        return typed(
          "Type the missing term.",
          next,
          `Use the rule: ${rule.toLowerCase()}.`,
          sequenceVisual("Continue the pattern", [...values, "?"], [compactRule, compactRule, compactRule, compactRule]),
        );
      }
      if (role === "reasoning") {
        return typed(
          "Type the missing term.",
          values[2]!,
          `Check the term on both sides using the rule: ${rule.toLowerCase()}.`,
          sequenceVisual("Restore the pattern", [values[0]!, values[1]!, "?", values[3]!], [compactRule, compactRule, compactRule]),
        );
      }
      return typed(
        "Type the missing term.",
        values[0]!,
        `Work backwards from ${values[1]} by undoing the rule.`,
        sequenceVisual("Work backwards", ["?", values[1]!, values[2]!, values[3]!], [compactRule, compactRule, compactRule]),
      );
    }

    // Lesson 3 breaks one of terms 2-4 by a small amount, so the broken term's place and size vary.
    const brokenIndex = rand(1, 3);
    const brokenValue = pick([-2, -1, 1, 2].map((error) => values[brokenIndex]! + error).filter((value) => value > 0 && !values.includes(value)));
    const shown = lessonNumber === 3 ? values.map((value, index) => (index === brokenIndex ? brokenValue : value)) : values;
    const visual = sequenceVisual(lessonNumber === 3 ? "Find the broken step" : "Follow the pattern", [...shown, "?"], [rule, rule, rule, null]);
    if (role === "fast_thinking") {
      // The arrows stay unlabelled here: the rule is the answer.
      const unlabelled = sequenceVisual("Follow the pattern", [...shown, "?"], [null, null, null, null]);
      return mcq("Which rule controls this sequence?", rule, [doubling ? "Add 2 each time" : "Subtract 2 each time", doubling ? "Halve each term" : "Double each term"], "Compare one term with the next, then test the same rule again.", unlabelled);
    }
    if (role === "reasoning") {
      if (lessonNumber === 3) {
        return mcq("Which term breaks the rule?", shown[brokenIndex]!, shown.filter((_, index) => index !== brokenIndex), "Test every jump using the same operation.", visual);
      }
      // The arrows are unlabelled and every choice is true arithmetic, so the child must find the rule.
      const unlabelled = sequenceVisual("Follow the pattern", [...shown, "?"], [null, null, null, null]);
      return mcq("Which sentence finds the next term?", `${values[3]} ${doubling ? "doubled" : "halved"} is ${next}`, [`${values[3]} + 2 is ${values[3]! + 2}`, `${values[3]} − 2 is ${values[3]! - 2}`], "Find the rule from the terms, then use it on the last term.", unlabelled);
    }
    const missingIndex = lessonNumber === 2 ? 2 : 4;
    const missingAnswer = missingIndex === 2 ? values[2]! : next;
    const terms = missingIndex === 2 ? [values[0]!, values[1]!, "?", values[3]!] : [...values, "?"];
    return typed("Type the missing term.", missingAnswer, `Use the rule: ${rule.toLowerCase()}.`, sequenceVisual("Complete the sequence", terms));
  }

  if (week === 3) {
    const operations = [
      { label: PATTERN_YEAR3_WEEK3_RULE_LABELS[0], apply: (value: number) => value * 2, minimumInput: 1 },
      { label: PATTERN_YEAR3_WEEK3_RULE_LABELS[1], apply: (value: number) => value + 5, minimumInput: 1 },
      { label: PATTERN_YEAR3_WEEK3_RULE_LABELS[2], apply: (value: number) => value - 3, minimumInput: 3 },
    ] as const;
    // Every Week 3 lesson practises all three rules. Subtraction starts at 3 or
    // above so Level 3 learners never encounter a negative input or output.
    const operation = pick(operations);
    const others = operations.filter((item) => item.label !== operation.label);
    const input = rand(Math.max(3, operation.minimumInput), 12);
    const output = operation.apply(input);
    const tableStart = rand(operation.minimumInput, Math.max(operation.minimumInput, 5));
    const pairs: Array<[number, number]> = [tableStart, tableStart + 1, tableStart + 2].map((value) => [value, operation.apply(value)]);

    // Lesson 2 "Discover the Rule" (L3-PP-01): the rule is found from pairs, then used.
    if (lessonNumber === 2) {
      if (role === "fast_thinking") {
        return mcq("Which rule matches every input-output pair?", operation.label, others.map((item) => item.label), "A rule must work for every row, not just one.", tableVisual("Rule decoder", pairs));
      }
      if (role === "reasoning") {
        // 2 -> 4 fits both +2 and ×2; only ×2 fits the later pairs.
        const start = rand(2, 4);
        const doubles: Array<[number, number]> = [start, start + 1, start + 3].map((value) => [value, value * 2]);
        return mcq("Two rules fit the first pair. Which rule fits every pair?", "×2", [`+${start}`, "+5"], "Test each rule on every pair, not just the first.", tableVisual("Test every pair", doubles));
      }
      const asked = tableStart + 4;
      return typed(`Find the rule from the table. What is the output for ${asked}?`, operation.apply(asked), "Work out the rule from the pairs first.", tableVisual("Discover, then use, the rule", [...pairs, [asked, "?"]]));
    }

    // Lesson 3 "Build a Rule Machine" (L3-PP-01): choose or test the rule a machine needs.
    if (lessonNumber === 3) {
      if (role === "fast_thinking") {
        return mcq(`Which rule turns ${input} into ${output}?`, operation.label, others.map((item) => item.label).filter((label) => operations.find((item) => item.label === label)!.apply(input) !== output), "Try each rule on the input.", machineVisual("Build the machine", input, "?", output));
      }
      if (role === "reasoning") {
        // The pairs fit only the chosen rule; each other rule fails at least one of them.
        const two: Array<[number, number]> = [input, input + 2].map((value) => [value, operation.apply(value)]);
        return mcq("Which rule should the machine use to make both outputs?", operation.label, others.map((item) => item.label), "A machine uses one rule for every input. Test it on both.", tableVisual("Build a machine for both", two));
      }
      return typed(`The machine uses ${operation.label}. Which input makes ${output}?`, input, "Work backwards: undo the rule.", machineVisual("Test the machine", "?", operation.label, output));
    }

    // Lesson 1 "Inputs and Outputs": run the machine, and check a whole table of outputs.
    if (role === "fast_thinking") {
      // Wrong choices are real slips: another rule's output, or the input left unchanged.
      const slips = [...new Set([...operations.map((item) => item.apply(input)), input])].filter((value) => value !== output && value > 0);
      return mcq("What output does the machine make?", output, slips.slice(0, 3), "Apply the operation to the input once.", machineVisual("Function machine", input, operation.label, "?"));
    }
    if (role === "reasoning") {
      // One output in the table is off by 1 or 2; the child runs the rule on every input to find it.
      const wrongRow = rand(0, 2);
      const slip = pick([-2, -1, 1, 2].filter((change) => pairs[wrongRow]![1] + change > 0));
      const shown = pairs.map(([inp, out], row): [number, number] => [inp, row === wrongRow ? out + slip : out]);
      const rowLabel = ([inp, out]: [number, number]) => `${inp} → ${out}`;
      return mcq(`The machine uses ${operation.label}. Which row of the table is wrong?`, rowLabel(shown[wrongRow]!), shown.filter((_, row) => row !== wrongRow).map(rowLabel), "Run the rule on every input and compare.", tableVisual(`Check every row (rule ${operation.label})`, shown));
    }
    return typed("Use the rule to calculate the missing output.", output, `Start with ${input}, then apply ${operation.label}.`, machineVisual("Build the output", input, operation.label, "?"));
  }

  if (week === 4) {
    if (lessonNumber === 1) {
      const a = rand(18, 45);
      const b = rand(6, 17);
      const total = a + b;
      if (role === "apply_create") {
        const visual = inverseVisual("Addition and subtraction undo", `${a} + ${b} = ${total}`, `${total} − ${b} = ?`);
        return typed(
          `Use the inverse: ${total} − ${b} = ?`,
          a,
          "Subtraction undoes the addition.",
          visual,
        );
      }
      const visual = inverseVisual(
        "Addition and subtraction undo",
        `${a} + ${b} = ${total}`,
        "Choose the subtraction equation that reverses the addition.",
      );
      return mcq("Which equation proves the addition fact?", `${total} − ${b} = ${a}`, [`${total} + ${b} = ${a}`, `${a} − ${b} = ${total}`], "Use subtraction to undo the addition.", visual);
    }
    const factorA = pick([3, 4, 5, 10]);
    const factorB = rand(2, 10);
    const product = factorA * factorB;
    const visual = { type: "array" as const, rows: factorA, columns: factorB };
    if (role === "apply_create") return typed(`${product} ÷ ${factorA} = ?`, factorB, "Division undoes multiplication.", visual);
    const answer = lessonNumber === 2 ? `${product} ÷ ${factorA} = ${factorB}` : `${factorA} × ${factorB} = ${product}`;
    return mcq(lessonNumber === 2 ? "Which division fact belongs to this array?" : "Which fact checks the division?", answer, [`${product} ÷ ${factorB} = ${product}`, `${factorA} + ${factorB} = ${product}`], "Use the same two factors and product.", visual);
  }

  if (week === 5) {
    const { a, b, total, c, d } = freshYear3Week5Numbers(lessonNumber);
    const visual = balanceVisual("Keep both sides equal", `${a} + ${b}`, `${c} + ${d}`);
    // L3-PP-01: each lesson has its own task (Lesson 1 compares the sides, Lesson 2 tests true and false
    // sentences, Lesson 3 chooses an equivalent sentence); every lesson ends on the balance.
    if (lessonNumber === 1 && role === "reasoning") {
      const off = pick([-3, -2, -1, 1, 2, 3].filter((change) => d + change > 0));
      const answer = off > 0 ? "The right side" : "The left side";
      return mcq("Are the sides equal? If not, which side is worth more?", answer, [off > 0 ? "The left side" : "The right side", "Both sides are worth the same"], "Work out each side, then compare.", balanceVisual("Which side is heavier?", `${a} + ${b}`, `${c} + ${d + off}`, "□", "?"));
    }
    if (lessonNumber === 2 && role === "fast_thinking") {
      // The usual slip: reading "=" as "write the answer next", so the total is carried on (a + b = total + c).
      const form = pick(["running", "swap", "split", "splitOff"] as const);
      const sentence = form === "running" ? [`${a} + ${b}`, `${total} + ${c}`] : form === "swap" ? [`${a} + ${b}`, `${b} + ${a}`] : form === "split" ? [`${a} + ${b}`, `${c} + ${d}`] : [`${a} + ${b}`, `${c} + ${d + 1}`];
      const isTrue = form === "swap" || form === "split";
      return mcq(`True or false? ${sentence[0]} = ${sentence[1]}`, isTrue ? "True" : "False", [isTrue ? "False" : "True"], "Work out both sides before you decide.", balanceVisual("True or false?", sentence[0]!, sentence[1]!, "□", "?"));
    }
    if (lessonNumber === 2 && role === "reasoning") {
      // Two true sentences and one false one (off by 1 or 2), so only one choice is false.
      const off = pick([-2, -1, 1, 2].filter((change) => d + change > 0));
      const sentences = [`${a} + ${b} = ${b} + ${a}`, `${a} + ${b} = ${c} + ${d}`, `${a} + ${b} = ${c} + ${d + off}`];
      return mcq("Which number sentence is false?", sentences[2]!, sentences.slice(0, 2), "Work out both sides of every sentence.", promptVisual("Test each sentence", sentences.map((sentence) => ({ tokens: sentence.split(" ") }))));
    }
    if (lessonNumber === 3 && role === "fast_thinking") {
      // Wrong choices: one part off by 1, and the total carried on as a part.
      return mcq(`Which sentence is equivalent to ${a} + ${b}?`, `${a} + ${b} = ${c} + ${d}`, [`${a} + ${b} = ${c} + ${d + 1}`, `${a} + ${b} = ${total} + ${c}`], "Both sides must make the same total.", balanceVisual("Make it balance", `${a} + ${b}`, `${c} + ?`));
    }
    if (role === "fast_thinking") {
      // About half the balances are off by 1-3, so "Yes" is not always the answer. The child decides,
      // so the card puts "?" between the sides, never "=".
      const off = rand(0, 1) === 0 ? 0 : pick([-3, -2, -1, 1, 2, 3].filter((change) => d + change > 0));
      return mcq("Are both sides equal?", off ? "No" : "Yes", [off ? "Yes" : "No"], "Calculate both sides separately.", balanceVisual("Is it balanced?", `${a} + ${b}`, `${c} + ${d + off}`, "□", "?"));
    }
    if (role === "reasoning") return mcq("Which explanation proves the equation is true?", `Both sides equal ${total}`, [`Only the left side equals ${total}`, "The equals sign means calculate next"], "The equals sign compares two values.", visual);
    return typed(`Complete the equivalent sentence: ${a} + ${b} = ${c} + ?`, d, "Find the total first, then the missing part.", unknownVisual("Build an equivalent sentence", `${a} + ${b}`, `${c} + □`));
  }

  if (week === 6) {
    const multiplication = lessonNumber === 2;
    if (multiplication) {
      const factor = pick([3, 4, 5, 10]);
      const missing = rand(2, 10);
      const product = factor * missing;
      const visual = unknownVisual("Find the missing fact value", `${factor} × □`, String(product));
      return role === "apply_create"
        ? typed(`${factor} × □ = ${product}. Type the unknown.`, missing, "Use the related division fact.", visual)
        : mcq("Which inverse finds the unknown?", `${product} ÷ ${factor}`, [`${product} − ${factor}`, `${product} + ${factor}`], "Division undoes multiplication.", visual);
    }
    const known = rand(12, 35);
    const missing = rand(6, 20);
    const total = known + missing;
    const visual = unknownVisual("Hidden rune equation", `${known} + □`, String(total));
    if (lessonNumber === 1) {
      const prompt = role === "fast_thinking"
        ? `${known} + □ = ${total}. Type the missing addend.`
        : role === "reasoning"
          ? `What value makes ${known} + □ = ${total} true?`
          : `Complete the equation: ${known} + □ = ${total}.`;
      const helper = role === "reasoning"
        ? `Use the inverse: subtract ${known} from ${total}.`
        : "Find the missing part of the total.";
      return typed(prompt, missing, helper, visual);
    }
    if (role === "apply_create") return typed(`${known} + □ = ${total}. Type the unknown.`, missing, "Subtract the known part from the whole.", visual);
    if (role === "reasoning") return mcq("Which check proves the unknown?", `${total} − ${known} = ${missing}`, [`${known} − ${missing} = ${total}`, `${total} + ${known} = ${missing}`], "Use the inverse and substitute the result.", visual);
    // Near values below, either side or above, so the answer is not always the smallest.
    const fromBelow = rand(0, 2);
    const near = [...[missing - 1, missing - 2].slice(0, fromBelow), ...[missing + 1, missing + 2].slice(0, 2 - fromBelow)];
    return mcq("What is the unknown?", missing, near, "Find the missing part.", visual);
  }

  if (week === 7) {
    if (lessonNumber === 1) {
      // Adding 10 keeps the ones, adding 1 (inside one decade) keeps the tens, adding 11 changes both,
      // so "The ones digit" is not always the answer.
      const pattern = [
        { step: 10, base: rand(3, 9), same: "The ones digit", helper: "The ones stay the same while the tens increase." },
        { step: 1, base: rand(2, 5) * 10 + rand(1, 4), same: "The tens digit", helper: "The tens stay the same while the ones increase." },
        { step: 11, base: rand(11, 14), same: "Every digit changes", helper: "Both the tens and the ones increase each time." },
      ][rand(0, 2)]!;
      const { step, base } = pattern;
      const visual = sequenceVisual("Related addition facts", [base, base + step, base + 2 * step, base + 3 * step, "?"], [`+${step}`, `+${step}`, `+${step}`, null]);
      return role === "apply_create"
        ? typed("Type the next related value.", base + 4 * step, pattern.helper, visual)
        : mcq("What stays the same in this fact pattern?", pattern.same, ["The ones digit", "The tens digit", "Every digit changes"].filter((option) => option !== pattern.same), "Compare place values in each term.", visual);
    }

    if (lessonNumber === 2) {
      const factor = nextYear3Week7Factor(lessonNumber);
      const firstMultiplier = rand(1, 5);
      const multipliers = Array.from({ length: 5 }, (_, index) => firstMultiplier + index);
      const products = multipliers.map((multiplier) => multiplier * factor);
      if (role === "fast_thinking") {
        // The ladder's jumps are unlabelled: the rule is the answer.
        return mcq(
          `Which rule grows this ${factor} times table pattern?`,
          `Add ${factor} each time`,
          [`Add 1 each time`, `Multiply by ${factor} each time`, `Subtract ${factor} each time`],
          "Compare each product with the next one.",
          sequenceVisual(`${factor} times table ladder`, products, Array.from({ length: products.length - 1 }, () => null)),
        );
      }

      if (role === "reasoning") {
        return mcq(
          "What happens to the product when the multiplier increases by 1?",
          `The product increases by ${factor}`,
          [`The product increases by 1`, `The product doubles`, `The product decreases by ${factor}`],
          "Compare the output in each row with the output directly below it.",
          tableVisual(
            `${factor} times table`,
            multipliers.map((multiplier, index) => [multiplier, products[index]!] as [number, number]),
          ),
        );
      }

      const missingIndex = rand(1, products.length - 2);
      const missingProduct = products[missingIndex]!;
      const terms = products.map((product, index) => index === missingIndex ? "?" : product);
      return typed(
        `Type the missing product in this ${factor} times table pattern.`,
        missingProduct,
        `The products increase by ${factor} each time. Check the fact ${factor} × ${multipliers[missingIndex]}.`,
        sequenceVisual(
          `${factor} times table: missing product`,
          terms,
          Array.from({ length: terms.length - 1 }, () => `+${factor}`),
        ),
      );
    }

    const factor = nextYear3Week7Factor(lessonNumber, PATTERN_YEAR3_WEEK7_LESSON3_TARGET_FACTORS);
    const n = rand(3, 9);
    const product = factor * n;
    const knownFactor = factor - 1;
    const knownProduct = knownFactor * n;
    const nextFactVisual: QuestionVisual = {
      type: "expression_flow",
      title: "Step to the next fact",
      cards: [
        {
          label: "Known fact",
          tokens: [String(knownFactor), "×", String(n), "=", String(knownProduct)],
        },
        {
          label: "Add one equal group",
          tokens: ["+", String(n)],
        },
        {
          label: "Next fact",
          tokens: [String(factor), "×", String(n), "="],
          result: "?",
        },
      ],
    };

    if (role === "reasoning") {
      return typed(
        `How much do you add to move from ${knownFactor} × ${n} to ${factor} × ${n}?`,
        n,
        `One more group contains ${n}.`,
        {
          type: "expression_flow",
          title: "Find the size of one more group",
          cards: [
            {
              label: "Known fact",
              tokens: [String(knownFactor), "×", String(n), "=", String(knownProduct)],
            },
            {
              label: "One more group",
              tokens: ["Add"],
              result: "?",
            },
            {
              label: "Next fact",
              tokens: [String(factor), "×", String(n)],
            },
          ],
        },
      );
    }

    return typed(
      `Use ${knownFactor} × ${n} = ${knownProduct} to work out ${factor} × ${n}.`,
      product,
      `Add one more group of ${n}: ${knownProduct} + ${n}.`,
      nextFactVisual,
    );
  }

  if (week === 8 && lessonNumber === 1) {
    const rules = [
      { label: "+2", apply: (value: number) => value + 2, start: () => rand(2, 15) },
      { label: "+4", apply: (value: number) => value + 4, start: () => rand(2, 15) },
      { label: "+5", apply: (value: number) => value + 5, start: () => rand(2, 15) },
      { label: "+10", apply: (value: number) => value + 10, start: () => rand(2, 15) },
      { label: "−2", apply: (value: number) => value - 2, start: () => rand(12, 28) },
      { label: "−5", apply: (value: number) => value - 5, start: () => rand(25, 45) },
      { label: "Double", apply: (value: number) => value * 2, start: () => rand(2, 6) },
      { label: "Halve", apply: (value: number) => value / 2, start: () => rand(1, 8) * 16 },
    ] as const;
    const nextRuleLabel = nextYear3Week8RuleLabel();
    const rule = rules.find((candidate) => candidate.label === nextRuleLabel)!;
    const terms = [rule.start()];
    while (terms.length < 5) terms.push(rule.apply(terms.at(-1)!));

    if (role === "fast_thinking") {
      return mcq(
        "Which rule generates every term in this investigation?",
        rule.label,
        PATTERN_YEAR3_WEEK8_LESSON1_RULE_LABELS.filter((label) => label !== rule.label).slice(0, 3),
        "Test the same rule on at least two jumps.",
        sequenceVisual("Test the rule", terms),
      );
    }

    if (role === "reasoning") {
      return mcq(
        "Which observation is supported by every step?",
        `Every step follows the ${rule.label} rule`,
        ["Only the first step follows the rule", "The rule changes after each term", "The terms have no rule"],
        "Check each neighbouring pair, not just the first pair.",
        sequenceVisual("Check all the evidence", terms),
      );
    }

    return typed(
      `Use the ${rule.label} rule to complete the investigation.`,
      terms[4]!,
      "Apply the same rule one more time.",
      sequenceVisual("Complete the investigation", [...terms.slice(0, 4), "?"], Array.from({ length: 4 }, () => rule.label)),
    );
  }

  if (week === 8 && lessonNumber === 2) {
    const [smallerStep, largerStep] = pick([[2, 5], [3, 6], [4, 7], [5, 10]] as const);
    const start = rand(2, 12);
    const swapRules = rand(0, 1) === 1;
    const stepA = swapRules ? largerStep : smallerStep;
    const stepB = swapRules ? smallerStep : largerStep;
    // The slower rule may start level, far enough ahead to meet the faster one after four steps,
    // or further ahead still, so "larger" and "equal" both need working out. The gap question
    // never asks about results that meet.
    const lead = [0, 4 * (largerStep - smallerStep), 4 * (largerStep - smallerStep) + rand(2, 4)][role === "reasoning" ? pick([0, 2]) : rand(0, 2)]!;
    const startA = stepA < stepB ? start + lead : start;
    const startB = stepB < stepA ? start + lead : start;
    const termsA = Array.from({ length: 5 }, (_, index) => startA + index * stepA);
    const termsB = Array.from({ length: 5 }, (_, index) => startB + index * stepB);
    // Results stay hidden when comparing them is the question; the typed item hides only its own rule.
    const comparisonVisual = (shown?: "A" | "B"): QuestionVisual => ({
      type: "expression_flow",
      title: "Two rules, four steps each",
      cards: [
        { label: `Rule A: add ${stepA}`, tokens: [String(startA), "+", String(stepA), "+", String(stepA), "+", String(stepA), "+", String(stepA)], result: shown === "A" ? String(termsA[4]) : "?" },
        { label: `Rule B: add ${stepB}`, tokens: [String(startB), "+", String(stepB), "+", String(stepB), "+", String(stepB), "+", String(stepB)], result: shown === "B" ? String(termsB[4]) : "?" },
      ],
    });
    const larger = termsA[4]! > termsB[4]! ? "Rule A" : termsB[4]! > termsA[4]! ? "Rule B" : "They are equal";

    if (role === "fast_thinking") {
      return mcq(
        "After four steps, which rule produces the larger number?",
        larger,
        ["Rule A", "Rule B", "They are equal"].filter((option) => option !== larger),
        "Work out where each rule ends after four steps, then compare.",
        comparisonVisual(),
      );
    }

    if (role === "reasoning") {
      const gap = Math.abs(termsA[4]! - termsB[4]!);
      const stepGap = Math.abs(stepA - stepB);
      // Slips on both sides: one step's difference, or a result miscounted by 2.
      const below = [gap - stepGap, gap - 2].filter((value) => value > 0 && value !== gap);
      const above = [gap + stepGap, gap + 2];
      const fromBelow = Math.min(below.length, rand(0, 2));
      return mcq(
        "How far apart are the two results after four steps?",
        gap,
        [...shuffle(below).slice(0, fromBelow), ...shuffle(above).slice(0, 3 - fromBelow)],
        "Work out both results, then subtract the smaller from the larger.",
        comparisonVisual(),
      );
    }

    const targetRule = rand(0, 1) === 0 ? "A" : "B";
    return typed(
      `Complete Rule ${targetRule} after four steps.`,
      targetRule === "A" ? termsA[4]! : termsB[4]!,
      `Start at ${targetRule === "A" ? startA : startB} and add ${targetRule === "A" ? stepA : stepB} four times.`,
      comparisonVisual(targetRule === "A" ? "B" : "A"),
    );
  }

  if (week === 8 && lessonNumber === 3) return year3JustifyAndDiagnose(role);

  const mixedWeek = ((lessonNumber - 1) % 3) + 3;
  return year3Question(mixedWeek, lessonNumber, role);
}

/**
 * Level 3 Week 8 Lesson 3 "Justify and Diagnose" (L3-PP-01): Mia claims a doubling pattern adds the
 * first term each time. The child checks the claim, finds the first jump that breaks it, and corrects
 * the pattern with the real rule.
 */
function year3JustifyAndDiagnose(role: RotationRole): Year2QuestionData {
  const start = pick([2, 3, 4, 5, 10]);
  const terms = [start, start * 2, start * 4, start * 8];
  const claim = `add ${start}`;
  const strip = sequenceVisual("Check Mia's claim", terms, [null, null, null]);
  if (role === "fast_thinking") {
    return mcq(`Mia says this pattern is "${claim} each time". Is she right?`, "No — each term doubles", [`Yes — each term adds ${start}`, "No — each term halves"], "Test the claim on every jump, not just the first.", strip);
  }
  if (role === "reasoning") {
    const jump = (index: number) => `${terms[index]} to ${terms[index + 1]}`;
    return mcq(`Mia says "${claim} each time". Which is the first jump that breaks her rule?`, jump(1), [jump(0), jump(2)], `Try ${claim} on each jump in order.`, strip);
  }
  return typed("Correct the pattern with the real rule. What comes next?", terms[3]! * 2, "Find the rule that works for every jump, then use it.", sequenceVisual("Correct the pattern", [...terms, "?"]));
}

/** A whole number from min to max that is not `avoid`. */
function drawOtherThan(min: number, max: number, avoid: number) {
  let value = rand(min, max);
  while (value === avoid) value = rand(min, max);
  return value;
}

/**
 * The first addend of the complete side of a Level 4 balance (A + B = known + □). Neither part may
 * be the known addend or the missing value, or the answer could be copied across the equals sign.
 */
function year4CompletePart(total: number, known: number, missing: number) {
  const clashes = (part: number) => [known, missing].includes(part) || [known, missing].includes(total - part);
  let part = rand(20, total - 20);
  while (clashes(part)) part = rand(20, total - 20);
  return part;
}

/** Level 4 Week 1 Lesson 3 "True, False or Repair" (AC9M4A01: is 27 − 14 = 17 − 4 true?). */
function year4TrueFalseOrRepair(role: RotationRole): Year2QuestionData {
  const subtraction = rand(0, 1) === 0;
  const a = rand(35, 90);
  const b = rand(25, 45);
  const shift = pick([10, 20]);
  // About half the equations are true. A true one compensates (one side up, the other down by the
  // same amount for addition, both down for subtraction); a false one moves both numbers the same
  // way for addition, or opposite ways for subtraction.
  const holds = rand(0, 1) === 0;
  const leftValue = subtraction ? a : a + b;
  const left = subtraction ? `${a + b} − ${b}` : `${a} + ${b}`;
  const right = subtraction
    ? holds ? `${a + b - shift} − ${b - shift}` : `${a + b + shift} − ${b - shift}`
    : holds ? `${a + shift} + ${b - shift}` : `${a + shift} + ${b + shift}`;
  const rightValue = subtraction
    ? holds ? a : a + 2 * shift
    : holds ? a + b : a + b + 2 * shift;
  // A false equation is shown either way round, so either side can be the larger one.
  const flip = !holds && rand(0, 1) === 0;
  const visual = flip ? balanceVisual("True or false?", right, left) : balanceVisual("True or false?", left, right);
  if (role === "fast_thinking") {
    return mcq("Is this equation true or false?", holds ? "True" : "False", [holds ? "False" : "True"], "Work out each side, then compare.", visual);
  }
  if (role === "reasoning") {
    const answer = holds ? `Both sides equal ${leftValue}` : (rightValue > leftValue) !== flip ? "The right side is larger" : "The left side is larger";
    return mcq(
      "What makes this equation true or false?",
      answer,
      [`Both sides equal ${leftValue}`, "The right side is larger", "The left side is larger"].filter((option) => option !== answer),
      "Work out the value of each side before you decide.",
      visual,
    );
  }
  // Repair: a false equation with its last number ten too big; the child finds the number that makes it true.
  const known = subtraction ? a + b + shift : a + shift;
  const repaired = subtraction ? known - leftValue : leftValue - known;
  const sign = subtraction ? "−" : "+";
  return typed(
    `${left} = ${known} ${sign} ${repaired + 10} is false. What should the last number be to make it true?`,
    repaired,
    `Work out ${left} first. The right side must have the same value.`,
    unknownVisual("Repair the equation", left, `${known} ${sign} □`),
  );
}

/** Level 4 Week 3 "Subtraction Unknowns": each lesson asks its own kind of question. */
function year4SubtractionUnknown(lessonNumber: number, role: RotationRole): Year2QuestionData {
  const known = rand(35, 140);
  const missing = rand(12, 70);
  const total = known + missing;
  const equation = `${total} − □ = ${known}`;

  if (lessonNumber === 1) {
    // Missing Parts: an unknown part, or an unknown whole.
    if (role === "reasoning") {
      return mcq(
        `Which equation proves the missing value in ${equation}?`,
        `${known} + ${missing} = ${total}`,
        [`${known} + ${missing} = ${total + 10}`, `${total} − ${missing} = ${known + 10}`],
        "Use the inverse relationship, then check both sides.",
        unknownVisual("Missing part", `${total} − □`, String(known)),
      );
    }
    if (role === "apply_create" || rand(0, 1) === 0) {
      return typed(
        `□ − ${missing} = ${known}. Type the missing whole.`,
        total,
        "The whole is both parts added together.",
        unknownVisual("Missing whole", `□ − ${missing}`, String(known)),
      );
    }
    return typed(`${equation}. Type the missing part.`, missing, "Find the part that is missing from the whole.", unknownVisual("Missing part", `${total} − □`, String(known)));
  }

  if (lessonNumber === 2) {
    // Undo with Addition: rewrite the subtraction as an addition, then solve it.
    if (role === "reasoning") {
      return mcq(
        `Which addition matches ${equation}?`,
        `${known} + □ = ${total}`,
        [`${total} + □ = ${known}`, `${known} − □ = ${total}`],
        "The part you know plus the missing part makes the whole.",
        unknownVisual("Undo with addition", `${total} − □`, String(known)),
      );
    }
    if (role === "apply_create") {
      return typed(`${equation}. Type the unknown.`, missing, "Use addition to undo the subtraction.", unknownVisual("Undo with addition", `${total} − □`, String(known)));
    }
    return typed(
      `${equation} can be written as ${known} + □ = ${total}. Type the unknown.`,
      missing,
      `What do you add to ${known} to make ${total}?`,
      inverseVisual("Undo with addition", equation, `${known} + □ = ${total}`),
    );
  }

  // Diagnose the Difference: the student added instead of subtracting, or slipped by ten.
  const addedInstead = rand(0, 1) === 0;
  const studentValue = addedInstead ? total + known : missing + 10;
  const visual = unknownVisual("Check the student's answer", `${total} − □`, String(known));
  if (role === "reasoning") {
    const added = `They added ${total} + ${known}`;
    const slipped = "They were 10 out when they subtracted";
    return mcq(
      `A student says □ = ${studentValue} in ${equation}. What went wrong?`,
      addedInstead ? added : slipped,
      [addedInstead ? slipped : added, "Nothing: their answer is right"],
      "Put their answer into the equation and check both sides.",
      visual,
    );
  }
  return typed(
    `A student says □ = ${studentValue} in ${equation}. What is the correct value?`,
    missing,
    `Check: ${known} + □ must make ${total}.`,
    visual,
  );
}

/**
 * Level 4 Week 4 "Equivalent Additive Equations": reorder, regroup, then build an equivalent
 * expression. Every item stays a typed number (the property is taught first, not quizzed by name);
 * the unknown changes position so the lesson is not one form copied nine times.
 */
function year4EquivalentAddition(lessonNumber: number, role: RotationRole): Year2QuestionData {
  if (lessonNumber === 1) {
    const a = rand(20, 160);
    const b = drawOtherThan(20, 160, a);
    const c = rand(12, 60);
    const forms: Array<[string, string, number]> = [
      [`${a} + ${b}`, `${b} + □`, a],
      [`${a} + ${b}`, `□ + ${a}`, b],
      [`□ + ${b}`, `${b} + ${a}`, a],
      [`${a} + ${b} + ${c}`, `${c} + □ + ${b}`, a],
    ];
    const [left, right, answer] = pick(forms);
    return typed(
      `${left} = ${right}. Type the unknown.`,
      answer,
      "Commutative means order can change: the same addends appear on both sides.",
      unknownVisual("Order can change — commutative", left, right),
    );
  }

  if (lessonNumber === 2) {
    const a = rand(20, 80);
    const b = rand(15, 70);
    const c = rand(10, 60);
    // The bracket moves either way: (a + b) + c = a + □, or a + (b + c) = □ + c.
    const groupLast = role === "apply_create" || rand(0, 1) === 0;
    const [left, right] = groupLast ? [`(${a} + ${b}) + ${c}`, `${a} + □`] : [`${a} + (${b} + ${c})`, `□ + ${c}`];
    return typed(
      `${left} = ${right}. Type the value of the regrouped part.`,
      groupLast ? b + c : a + b,
      groupLast
        ? "Associative means grouping can change without changing the total. Add the final two parts to find the value of the new group."
        : "Associative means grouping can change without changing the total. Add the first two parts to find the value of the new group.",
      unknownVisual("Grouping can change — associative", left, right),
    );
  }

  const a = rand(25, 110);
  const b = rand(15, 80);
  const total = a + b;
  const missing = rand(8, 35);
  const largerNumber = total + missing;
  const unknownFirst = role === "apply_create" || (role === "reasoning" && rand(0, 1) === 0);
  return typed(
    unknownFirst ? `${largerNumber} − □ = ${a} + ${b}. Type the unknown.` : `${a} + ${b} = ${largerNumber} − □. Type the unknown.`,
    missing,
    `Equivalent means the same value. Make the subtraction equal ${total}.`,
    unknownFirst
      ? unknownVisual("Different expression, same value — equivalent", `${largerNumber} − □`, `${a} + ${b}`)
      : unknownVisual("Different expression, same value — equivalent", `${a} + ${b}`, `${largerNumber} − □`),
  );
}

function year4Question(
  week: number,
  lessonNumber: number,
  role: RotationRole,
  useDedicatedLessons = false,
): Year2QuestionData {
  if (week === 1 && lessonNumber <= 2) {
    const known = rand(35, 140);
    const missing = rand(12, 70);
    const total = known + missing;

    if (lessonNumber === 1) {
      const unknownPosition = rand(0, 2);
      const left = unknownPosition === 2
        ? String(total)
        : unknownPosition === 1
          ? `□ + ${known}`
          : `${known} + □`;
      const right = unknownPosition === 2 ? `${known} + □` : String(total);
      const helper = role === "reasoning"
        ? `Both sides must equal ${total}. Find the missing part.`
        : `Subtract ${known} from ${total}.`;
      return typed(
        `${left} = ${right}. Type the unknown.`,
        missing,
        helper,
        unknownVisual("Make both sides equal", left, right),
      );
    }

    const completePartA = year4CompletePart(total, known, missing);
    const completePartB = total - completePartA;
    const mysterySide = rand(0, 1) === 0 ? `${known} + □` : `□ + ${known}`;
    const completeSide = `${completePartA} + ${completePartB}`;
    const unknownOnLeft = rand(0, 1) === 0;
    const left = unknownOnLeft ? mysterySide : completeSide;
    const right = unknownOnLeft ? completeSide : mysterySide;
    const helper = role === "reasoning"
      ? `The complete side totals ${total}. What must the other side add to ${known}?`
      : "Calculate the complete side first, then find the missing part.";
    return typed(
      `${left} = ${right}. Type the unknown.`,
      missing,
      helper,
      unknownVisual("Balance both number sentences", left, right),
    );
  }

  if (week === 1) return year4TrueFalseOrRepair(role);
  if (week === 3) return year4SubtractionUnknown(lessonNumber, role);

  if (week === 2 && useDedicatedLessons) {
    if (lessonNumber === 1) {
      const knownA = rand(20, 90);
      const knownB = rand(10, 60);
      const missing = rand(12, 70);
      const total = knownA + knownB + missing;
      return typed(
        `${knownA} + ${knownB} + □ = ${total}. Type the unknown.`,
        missing,
        role === "reasoning"
          ? `Combine the known parts first: ${knownA} + ${knownB} = ${knownA + knownB}.`
          : `Subtract both known parts from ${total}.`,
        unknownVisual("Combine, then find the missing part", `${knownA} + ${knownB} + □`, String(total)),
      );
    }

    if (lessonNumber === 2) {
      const known = rand(35, 140);
      const missing = rand(12, 70);
      const total = known + missing;
      const form = nextYear4Week2EquationForm();
      let left: string;
      let right: string;
      let answer = missing;

      if (form === 0) {
        left = `□ + ${known}`;
        right = String(total);
      } else if (form === 1) {
        left = `${known} + □`;
        right = String(total);
      } else if (form === 2) {
        left = String(total);
        right = `□ + ${known}`;
      } else if (form === 3) {
        left = `${known} + ${missing}`;
        right = "□";
        answer = total;
      } else {
        const completePartA = year4CompletePart(total, known, missing);
        const completePartB = total - completePartA;
        left = `${completePartA} + ${completePartB}`;
        right = `${known} + □`;
      }

      return typed(
        `${left} = ${right}. Type the unknown.`,
        answer,
        role === "reasoning"
          ? "Treat the equals sign as a balance: both complete sides need the same value."
          : "Calculate the known value, then find what is missing.",
        unknownVisual("Track the moving unknown", left, right),
      );
    }

    const known = rand(35, 160);
    const missing = rand(12, 80);
    const total = known + missing;
    return typed(
      `Use the inverse to find the unknown in ${known} + □ = ${total}.`,
      missing,
      role === "reasoning"
        ? `Check that ${total} − ${known} gives the same missing value.`
        : "Undo the addition with subtraction.",
      inverseVisual("Solve, then check", `${known} + □ = ${total}`, `${total} − ${known} = ?`),
    );
  }

  if (week === 4 && useDedicatedLessons) return year4EquivalentAddition(lessonNumber, role);

  if (week === 4) {
    const c = rand(8, 30);
    const a = rand(20, 60);
    const b = rand(20, 60);
    const answer = a + b + c;
    const visual = balanceVisual("Reorder and regroup", `${a} + ${b} + ${c}`, `${a} + (${b} + ${c})`);
    if (role === "apply_create") return typed(`Calculate ${a} + (${b} + ${c}).`, answer, "Regroup friendly parts without changing the total.", visual);
    return mcq(lessonNumber === 1 ? "Which property lets the addends change order?" : "Why can the addends be regrouped?", lessonNumber === 1 ? "Commutative property" : "The total is preserved", ["Division property", "The equals sign changes the answer"], "Reordering or regrouping addition does not change its value.", visual);
  }

  // Week 5 — "Multiplication Fact Patterns". Each lesson targets its own idea:
  // L1 reads the array (symmetry + related products), L2 derives a fact from
  // known nearby facts, L3 reveals the related division facts.
  if (week === 5) {
    // Derived facts use n up to 9: with n = 10 the tens fact itself is the quickest route (PP4-16).
    const n = lessonNumber === 2 ? rand(3, 9) : rand(4, 10);

    if (lessonNumber === 1) {
      // Read the Array — symmetry (a×b = b×a) and related products. A square array
      // would make the turned fact the same fact, so the factors always differ.
      const factor = drawOtherThan(3, 9, n);
      const product = factor * n;
      const visual = { type: "array" as const, rows: factor, columns: n };
      if (role === "apply_create") {
        return typed(
          `The array shows ${factor} × ${n} = ${product}. What is ${factor} × ${n + 1}?`,
          product + factor,
          `One more column adds ${factor} more to ${product}.`,
          visual,
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Why do ${factor} × ${n} and ${n} × ${factor} give the same product?`,
          "It is the same array, just turned on its side",
          ["Because the two numbers are added", "Because the larger factor always wins"],
          "Rows become columns when you turn the array — the product does not change.",
          visual,
        );
      }
      return mcq(
        "Which fact shows the same product with the array turned on its side?",
        `${n} × ${factor} = ${product}`,
        [`${factor} + ${n} = ${product}`, `${factor} × ${n + 1} = ${product}`],
        "Turn the array and the product stays the same: a × b = b × a.",
        visual,
      );
    }

    if (lessonNumber === 2) {
      // Connect Related Facts — derive a fact from known nearby facts.
      const factor = [6, 7, 9][rand(0, 2)]!;
      const product = factor * n;
      const visual = { type: "array" as const, rows: factor, columns: n };
      const strategyText =
        factor === 6 ? `double 3 × ${n} (= ${3 * n})`
        : factor === 9 ? `10 × ${n} then take away one ${n} (${10 * n} − ${n})`
        : `5 × ${n} + 2 × ${n} (${5 * n} + ${2 * n})`;
      if (role === "reasoning") {
        const correct =
          factor === 6 ? `Double 3 × ${n}`
          : factor === 9 ? `10 × ${n} − ${n}`
          : `5 × ${n} + 2 × ${n}`;
        return mcq(
          `Which known facts build ${factor} × ${n}?`,
          correct,
          [`${factor} + ${n}`, `${product} + ${factor}`],
          "Break the harder fact into facts you already know.",
          visual,
        );
      }
      return typed(
        `Use a known fact to work out ${factor} × ${n}.`,
        product,
        `Try ${strategyText}.`,
        visual,
      );
    }

    // Reveal the Division Facts — turn a known product into its division facts. The factors
    // differ so every wrong choice below is a false fact.
    const factor = drawOtherThan(3, 10, n);
    const product = factor * n;
    const visual = { type: "array" as const, rows: factor, columns: n };
    if (role === "apply_create") {
      return typed(
        `${factor} × ${n} = ${product}. Work out ${product} ÷ ${factor}.`,
        n,
        "Divide the product by one factor to find the other.",
        visual,
      );
    }
    if (role === "reasoning") {
      return mcq(
        `${factor} × ${n} = ${product}. Which division fact does the same array show?`,
        `${product} ÷ ${n} = ${factor}`,
        [`${product} ÷ ${n} = ${n}`, `${product} ÷ ${factor} = ${factor}`],
        "The same array splits back into equal groups.",
        visual,
      );
    }
    return mcq(
      "Which related division fact is true?",
      `${product} ÷ ${factor} = ${n}`,
      [`${product} ÷ ${factor} = ${n + 1}`, `${product} ÷ ${n} = ${n}`],
      "Use the rows and columns as factors, then reverse it.",
      visual,
    );
  }

  // Week 6 — "Derive Harder Facts". Each lesson teaches its own strategy:
  // L1 sixes by doubling threes, L2 sevens by the 5+2 split, L3 nines by 10×−1.
  if (week === 6) {
    const n = rand(3, 9);
    const factor = [6, 7, 9][lessonNumber - 1]!;
    const product = factor * n;
    const visual = { type: "array" as const, rows: factor, columns: n };

    if (lessonNumber === 1) {
      if (role === "reasoning") {
        return mcq(
          `Which known fact helps you work out 6 × ${n}?`,
          `Double 3 × ${n}`,
          [`Add 3 + ${n}`, `Double 6 × ${n}`],
          "6 is double 3, so 6 × n is double 3 × n.",
          visual,
        );
      }
      if (role === "apply_create") {
        return typed(
          `3 × ${n} = ${3 * n}. Use it to work out 6 × ${n}.`,
          product,
          `6 is double 3, so double ${3 * n}.`,
          visual,
        );
      }
      return typed(
        `Double 3 × ${n} to find 6 × ${n}.`,
        product,
        `3 × ${n} = ${3 * n}, then double it.`,
        visual,
      );
    }

    if (lessonNumber === 2) {
      if (role === "reasoning") {
        return mcq(
          `How can you split 7 × ${n} into easier facts?`,
          `5 × ${n} + 2 × ${n}`,
          [`7 + ${n}`, `5 × ${n} − 2 × ${n}`],
          "Split 7 into 5 and 2, then add the two products.",
          visual,
        );
      }
      if (role === "apply_create") {
        return typed(
          `5 × ${n} = ${5 * n} and 2 × ${n} = ${2 * n}. What is 7 × ${n}?`,
          product,
          `Add the two parts: ${5 * n} + ${2 * n}.`,
          visual,
        );
      }
      return typed(
        `Split 7 into 5 and 2 to find 7 × ${n}.`,
        product,
        `7 × ${n} = 5 × ${n} + 2 × ${n}.`,
        visual,
      );
    }

    // L3 — nines via ten times minus one.
    if (role === "reasoning") {
      return mcq(
        `Which known fact helps you work out 9 × ${n}?`,
        `10 × ${n} − ${n}`,
        [`10 × ${n} + ${n}`, `9 + ${n}`],
        `9 is one less than 10, so take one ${n} off 10 × ${n}.`,
        visual,
      );
    }
    if (role === "apply_create") {
      return typed(
        `10 × ${n} = ${10 * n}. Use it to work out 9 × ${n}.`,
        product,
        `9 × ${n} = 10 × ${n} − ${n}.`,
        visual,
      );
    }
    return typed(
      `Use 10 × ${n} then subtract one ${n} to find 9 × ${n}.`,
      product,
      `10 × ${n} = ${10 * n}, then take away one ${n}.`,
      visual,
    );
  }

  // Week 7 — "Efficient Fact Strategies" (AC9M4A02): select and apply fact
  // strategies to larger calculations. L1 choose the fastest known fact,
  // L2 scale a fact up by 10, L3 mental strategy for a two-digit product.
  if (week === 7) {
    const n = lessonNumber === 1 ? rand(3, 9) : rand(4, 10);

    if (lessonNumber === 1) {
      // Every route offered works; the child compares a quick known-fact route with slower ones.
      const factor = [6, 7, 8, 9][rand(0, 3)]!;
      const product = factor * n;
      const visual = { type: "array" as const, rows: factor, columns: n };
      const routes = {
        6: { best: `Double 3 × ${n}`, slower: `4 × ${n} + 2 × ${n}`, startFactor: 3, step: "double it" },
        7: { best: `5 × ${n} + 2 × ${n}`, slower: `2 × ${n} + 2 × ${n} + 3 × ${n}`, startFactor: 5, step: `add 2 × ${n}` },
        8: { best: `Double 4 × ${n}`, slower: `5 × ${n} + 3 × ${n}`, startFactor: 4, step: "double it" },
        9: { best: `10 × ${n} − ${n}`, slower: `5 × ${n} + 4 × ${n}`, startFactor: 10, step: `take away one ${n}` },
      }[factor as 6 | 7 | 8 | 9];
      if (role === "reasoning") {
        return mcq(
          `All three ways work. Which is the most efficient way to work out ${factor} × ${n}?`,
          routes.best,
          [routes.slower, `Count by ${factor} a total of ${n} times`],
          "Pick the known fact that reaches the answer in the fewest steps.",
          visual,
        );
      }
      if (role === "apply_create") {
        return typed(
          `Use a known fact to work out ${factor} × ${n}.`,
          product,
          "Start from a fact you know well, then adjust.",
          visual,
        );
      }
      // The 4s and 8s as facts of their own (AC9M4A02, L4-PP-02): double the 2s to get the 4s, double the 4s to get the 8s.
      if (rand(0, 1) === 0) {
        const [from, to] = rand(0, 2) === 0 ? [2, 4] : [4, 8];
        return typed(
          `Double the ${from}s to get the ${to}s. ${from} × ${n} = ${from * n}. What is ${to} × ${n}?`,
          to * n,
          `${to} is double ${from}, so ${to} × ${n} is double ${from} × ${n}.`,
          { type: "array" as const, rows: to, columns: n },
        );
      }
      return typed(
        `${routes.startFactor} × ${n} = ${routes.startFactor * n}. Use it to work out ${factor} × ${n}.`,
        product,
        `Start from ${routes.startFactor} × ${n}, then ${routes.step}.`,
        visual,
      );
    }

    if (lessonNumber === 2) {
      const factor = rand(3, 9);
      const product = factor * n;
      const visual = { type: "array" as const, rows: factor, columns: n };
      if (role === "reasoning") {
        return mcq(
          `You know ${factor} × ${n} = ${product}. Which fact does that help you find?`,
          `${factor} × ${n * 10} = ${product * 10}`,
          [`${factor} × ${n + 10} = ${product * 10}`, `${factor} × ${n} = ${product * 10}`],
          "Ten times a factor makes the product ten times as big.",
          visual,
        );
      }
      return typed(
        `Use ${factor} × ${n} = ${product} to work out ${factor} × ${n * 10}.`,
        product * 10,
        "The factor is 10 times bigger, so the product is 10 times bigger.",
        visual,
      );
    }

    // L3 Mental Strategy Challenge — two-digit × one-digit by partitioning.
    // No worked visual: the split IS what the student has to find/apply.
    const factor = rand(3, 8);
    const twoDigit = drawOtherThan(12, 24, 20);
    const tensPart = Math.floor(twoDigit / 10) * 10;
    const onesPart = twoDigit - tensPart;
    const product = factor * twoDigit;
    if (role === "reasoning") {
      return mcq(
        `Which split makes ${factor} × ${twoDigit} easiest to do mentally?`,
        `${factor} × ${tensPart} + ${factor} × ${onesPart}`,
        [`${factor} × ${twoDigit} × 10`, `${factor} + ${twoDigit}`],
        "Only one option has the same value as the original — work each out to check.",
        promptVisual("Mental multiplication", [
          { label: "Which split?", tokens: [`${factor}`, "×", `${twoDigit}`] },
        ]),
      );
    }
    // "?" becomes the answer box the student types into.
    return typed(
      "Work it out in your head.",
      product,
      `Split ${twoDigit} into ${tensPart} and ${onesPart}, multiply each by ${factor}, then add the parts.`,
      promptVisual("Mental multiplication", [
        { label: "Work it out", tokens: [`${factor}`, "×", `${twoDigit}`, "=", "?"] },
      ]),
    );
  }

  // Week 8 — "Equation Expedition" (AC9M4A01 + AC9M4A02): a multiplication fact
  // and a missing number in one equation, plus efficiency and error-spotting.
  // The card carries the maths so the prompts stay short.
  if (week === 8) {
    const f1 = rand(3, 9);
    const f2 = rand(3, 9);
    const product = f1 * f2;

    if (lessonNumber === 1) {
      const missing = rand(6, 40);
      const total = product + missing;
      const equationCard = promptVisual("Find the missing number", [
        { tokens: [`${f1}`, "×", `${f2}`, "+", "?", "=", `${total}`] },
      ]);
      if (role === "reasoning") {
        return mcq(
          "What should you work out first?",
          `${f1} × ${f2}`,
          [`? + ${total}`, "the ? on its own"],
          "Do the multiplication first, then find the missing part.",
          equationCard,
        );
      }
      return typed(
        "Find the missing number.",
        missing,
        `First work out ${f1} × ${f2}, then find what to add to reach ${total}.`,
        equationCard,
      );
    }

    if (lessonNumber === 2) {
      // Two people, two ways, one clearly quicker. Who has the quicker way, and which fact it is, both change.
      const even = pick([6, 8, 12, 14, 16, 18]);
      const n = rand(3, 9);
      const pair = pick([
        { a: 5, b: even, quick: `half of ${even}, then × 10`, slow: `add ${even} five times` },
        { a: 9, b: n, quick: `10 × ${n}, then take away ${n}`, slow: `add ${n} nine times` },
        { a: 6, b: n, quick: `double 3 × ${n}`, slow: `count by 6, ${n} times` },
      ]);
      const answer = pair.a * pair.b;
      if (role === "apply_create") {
        return typed(
          `Use a known fact to work out ${pair.a} × ${pair.b}.`,
          answer,
          `Try ${pair.quick}.`,
          promptVisual("Work it out", [{ tokens: [`${pair.a}`, "×", `${pair.b}`, "=", "?"] }]),
        );
      }
      const [quickName, slowName] = shuffle(["Ari", "Bo", "Cass", "Dev"]).slice(0, 2) as [string, string];
      return mcq(
        "Whose way is more efficient?",
        `${quickName}: ${pair.quick}`,
        [`${slowName}: ${pair.slow}`],
        `Both reach ${pair.a} × ${pair.b} = ${answer} — pick the way with fewer steps.`,
        promptVisual("Same answer, two ways", [
          { tokens: [`${pair.a}`, "×", `${pair.b}`, "=", `${answer}`] },
        ]),
      );
    }

    // L3 Spot the mistake: the student either added the two factors instead of multiplying,
    // or slipped by ten when finding the missing part.
    const missing = rand(12, 30);
    const total = product + missing;
    const addedFactors = rand(0, 1) === 0;
    const studentAnswer = addedFactors ? total - (f1 + f2) : missing + 10;
    const card = promptVisual("A student's answer", [
      { tokens: [`${f1}`, "×", `${f2}`, "+", "?", "=", `${total}`], note: `The student answered ${studentAnswer}.` },
    ]);
    if (role === "reasoning") {
      const added = `They added ${f1} + ${f2} instead of multiplying`;
      const slipped = "They were 10 out when they found the missing part";
      return mcq(
        "What did the student do wrong?",
        addedFactors ? added : slipped,
        [addedFactors ? slipped : added, `They worked out ${f1} × ${f2} first`],
        `Work out ${f1} × ${f2}, then check the student's answer.`,
        card,
      );
    }
    return typed(
      "Spot the mistake. What is the correct answer?",
      missing,
      `Work out ${f1} × ${f2}, then check the student's answer.`,
      card,
    );
  }

  return year4Question(lessonNumber === 1 ? 2 : lessonNumber === 2 ? 6 : 3, lessonNumber, role);
}

function year5Question(week: number, lessonNumber: number, role: RotationRole): Year2QuestionData {
  // Level 5 pattern: prompts stay short, the card carries the maths, and the
  // "?" token is the answer box the student types into. Cards never show the
  // answer. Each week's three lessons have distinct focuses (see level5Seeds).

  // Weeks 1–2 — multiplication/division inverse relationships (AC9M5A01).
  if (week === 1 || week === 2) {
    const a = pick([6, 7, 8, 9]);
    const b = pick([11, 12, 13, 14]);
    const product = a * b;
    const scale = week === 2 ? 10 : 1;
    const left = a * scale;
    const total = product * scale;
    const known = { tokens: [`${a}`, "×", `${b}`, "=", `${product}`] };
    // Week 2 cards always start from the known fact; in Week 1 the scaled fact is the known fact.
    const withKnown = (card: { tokens: string[] }) => (week === 2 ? [known, card] : [card]);
    if (lessonNumber === 1) {
      if (role === "reasoning") return mcq(
        `Which division fact checks ${left} × ${b} = ${total}?`,
        `${total} ÷ ${left} = ${b}`,
        [`${total} ÷ ${left} = ${left}`, `${left} ÷ ${total} = ${b}`],
        "Multiplication and division undo each other. Keep the whole and the two factors connected.",
        promptVisual("Connected facts", [known]),
      );
      // Week 1 shows the known fact beside the related fact to complete: reading one fact family
      // is the skill. Week 2 shows the unscaled fact and asks a scaled quotient never printed.
      if (week === 1) return typed("Use the known fact to complete the related division.", b,
        "The product is the whole. Dividing by one factor gives the other factor.",
        promptVisual("Fact family", [known, { tokens: [`${product}`, "÷", `${a}`, "=", "?"] }]),
      );
      return typed("Use the known fact to complete the scaled division.", b * 10,
        "The whole is ten times as big, so the quotient is too.",
        promptVisual("Scale a known fact", [known, { tokens: [`${product * 10}`, "÷", `${a}`, "=", "?"] }]),
      );
    }
    if (lessonNumber === 2) {
      if (role === "reasoning") return mcq(
        `Which multiplication checks ${total} ÷ ${b} = ${left}?`,
        `${left} × ${b} = ${total}`,
        [`${total} × ${b} = ${left}`, `${left} + ${b} = ${total}`],
        "Which operation undoes division?",
        promptVisual("Check the inverse", withKnown({ tokens: [`${total}`, "÷", `${b}`, "=", `${left}`] })),
      );
      if (week === 1) return typed("Complete the multiplication using the given division fact.", product,
        "Use the inverse relationship between the division and multiplication facts.",
        promptVisual("Related multiplication", [{ tokens: [`${product}`, "÷", `${b}`, "=", `${a}`] }, { tokens: [`${a}`, "×", `${b}`, "=", "?"] }]),
      );
      return typed("Use the known fact to complete the scaled multiplication.", product * 10,
        "Ten times one factor makes ten times the product.",
        promptVisual("Scale a known fact", [known, { tokens: [`${a * 10}`, "×", `${b}`, "=", "?"] }]),
      );
    }
    if (role === "reasoning") return mcq(
      `A student says ${b} ÷ ${total} = ${left}. Which repair belongs to this fact family?`,
      `${total} ÷ ${b} = ${left}`,
      [`${total} + ${b} = ${left}`, `${left} ÷ ${b} = ${total}`],
      "Which number is the whole in this fact family?",
      promptVisual("Repair the family", withKnown({ tokens: [`${left}`, "×", `${b}`, "=", `${total}`] })),
    );
    return typed(`There are ${total} counters, with ${b} in each group. How many groups?`, left,
      "Use the related division fact.",
      promptVisual("Use a fact family", [known, { tokens: ["?", "×", `${b}`, "=", `${total}`] }]),
    );
  }

  // Week 3 — Unknown Multiplicative Parts (AC9M5A02).
  if (week === 3) {
    // Two different factors, so the unknown is never a number already on the card.
    const a = rand(4, 11);
    let b = rand(4, 11);
    while (b === a) b = rand(4, 11);
    const p = a * b;

    if (lessonNumber === 1) {
      // Unknown Products and Factors.
      if (role === "apply_create") {
        return typed(
          "Find the unknown factor.",
          b,
          "Divide to undo the multiplication.",
          promptVisual("Unknown factor", [{ tokens: [`${a}`, "×", "?", "=", `${p}`] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `In ${a} × ? = ${p}, which operation finds the unknown?`,
          `${p} ÷ ${a}`,
          [`${p} × ${a}`, `${p} − ${a}`],
          "Which operation undoes ×?",
          promptVisual("Choose the inverse", [{ tokens: [`${a}`, "×", "?", "=", `${p}`] }]),
        );
      }
      return typed(
        "Find the missing product.",
        p,
        "Multiply the two factors.",
        promptVisual("Unknown product", [{ tokens: [`${a}`, "×", `${b}`, "=", "?"] }]),
      );
    }

    if (lessonNumber === 2) {
      // Unknown Dividends and Divisors.
      if (role === "apply_create") {
        return typed(
          "Find the unknown divisor.",
          b,
          `${p} ÷ ? = ${a} means ? × ${a} = ${p}.`,
          promptVisual("Unknown divisor", [{ tokens: [`${p}`, "÷", "?", "=", `${a}`] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `In ? ÷ ${b} = ${a}, how do you find the dividend?`,
          `${a} × ${b}`,
          [`${a} ÷ ${b}`, `${a} + ${b}`],
          "Which operation undoes ÷?",
          promptVisual("Choose the inverse", [{ tokens: ["?", "÷", `${b}`, "=", `${a}`] }]),
        );
      }
      return typed(
        "Find the missing dividend.",
        p,
        "Multiply back to the total.",
        promptVisual("Unknown dividend", [{ tokens: ["?", "÷", `${b}`, "=", `${a}`] }]),
      );
    }

    // L3 Large-Number Inverses — same small fact, scaled up.
    const tens = a * 10;
    const bigP = tens * b;
    if (role === "apply_create") {
      return typed(
        "Find the unknown factor.",
        b,
        // The method, never the unknown factor itself (screen-giveaways "answer in the helper").
        `Both numbers are ten times bigger: think ${a} × ? = ${p}.`,
        promptVisual("Large-number inverse", [{ tokens: [`${tens}`, "×", "?", "=", `${bigP}`] }]),
      );
    }
    if (role === "reasoning") {
      return typed(
        `You know ${a} × ${b} = ${p}. What is ${tens} × ${b}?`,
        bigP,
        "Ten times one factor gives ten times the product.",
        promptVisual("Scale the fact", [{ label: "You know", tokens: [`${a}`, "×", `${b}`, "=", `${p}`] }, { tokens: [`${tens}`, "×", `${b}`, "=", "?"] }]),
      );
    }
    return typed(
      "Divide using the matching small fact.",
      b,
      `${bigP} ÷ ${tens} — think ${p} ÷ ${a}.`,
      promptVisual("Large-number inverse", [{ tokens: [`${bigP}`, "÷", `${tens}`, "=", "?"] }]),
    );
  }

  // Week 4 — Equivalent Multiplicative Equations (AC9M5A02).
  if (week === 4) {
    // b is even, so double/halve stays whole; b never equals a or 2a, where reordering or
    // double/halve would just swap the two factors.
    let a = rand(3, 9);
    let b = 2 * rand(2, 5);
    while (b === a || b === 2 * a) { a = rand(3, 9); b = 2 * rand(2, 5); }
    const p = a * b;

    if (lessonNumber === 1) {
      // Same Value, Different Form.
      if (role === "apply_create") {
        return typed(
          "Make both sides equal.",
          b,
          "The same factors in any order give the same product.",
          promptVisual("Same value", [{ tokens: [`${a}`, "×", `${b}`, "=", "?", "×", `${a}`] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Which expression has the same value as ${a} × ${b}?`,
          `${b} × ${a}`,
          [`${a} + ${b}`, `${a} × ${b + 1}`],
          "Test each option: does it give the same product?",
          promptVisual("Same value", [{ tokens: [`${a}`, "×", `${b}`] }]),
        );
      }
      // True or not true: a reordered product, a sum, or a changed factor pair.
      const options = [
        { right: `${b} × ${a}`, value: b * a },
        { right: `${a} + ${b}`, value: a + b },
        { right: `${a + 1} × ${b - 1}`, value: (a + 1) * (b - 1) },
        { right: `${b} × ${a}`, value: b * a },
      ];
      const chosen = pick(options);
      const claim = { right: chosen.right, holds: chosen.value === p };
      return mcq(
        `Is ${a} × ${b} equal to ${claim.right}?`,
        claim.holds ? "Yes" : "No",
        claim.holds ? ["No"] : ["Yes"],
        "Work out both sides.",
        promptVisual("Same value?", [{ tokens: [`${a}`, "×", `${b}`, "=", claim.right] }]),
      );
    }

    if (lessonNumber === 2) {
      // True or False Relationships.
      if (role === "apply_create") {
        // The reasoning item's own relationship: a groups of b is a groups of (b − 1) and one more a.
        return typed(
          "Find the value that makes both sides equal.",
          a,
          "Work out each side. What must be added to make them equal?",
          promptVisual("Make it true", [{ tokens: [`${a}`, "×", `${b}`, "=", `${a}`, "×", `${b - 1}`, "+", "?"] }]),
          undefined,
          `${a} groups of ${b} is ${a} groups of ${b - 1}, plus one more ${a}.`,
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Which statement about ${a} × ${b} is true?`,
          `${a} × ${b} = ${a} × ${b - 1} + ${a}`,
          [`${a} × ${b} = ${a} × ${b - 1}`, `${a} × ${b} = ${a} × ${b - 1} − ${a}`],
          "Work out each side and compare.",
          promptVisual("True or false?", [{ tokens: [`${a}`, "×", `${b}`] }]),
          `${a} groups of ${b} is ${a} groups of ${b - 1}, plus one more ${a}.`,
        );
      }
      // Half the draws judge a division equation (PP5-15): 15 ÷ 3 = 30 ÷ 6 is true; 15 ÷ 3 = 30 ÷ 3 and
      // 15 ÷ 3 = 18 ÷ 3 are not. Every side divides exactly.
      if (rand(0, 1) === 1) {
        const k = rand(2, 3);
        const holds = rand(0, 1) === 1;
        const [top, bottom] = holds ? [p * k, a * k] : pick([[p * k, a], [p + a, a]] as const);
        return mcq(
          `Is ${p} ÷ ${a} = ${top} ÷ ${bottom} true?`,
          holds ? "True" : "False",
          [holds ? "False" : "True"],
          "Work out each side, then compare.",
          promptVisual("True or false?", [{ tokens: [`${p}`, "÷", `${a}`, "=", `${top}`, "÷", `${bottom}`] }]),
          `${p} ÷ ${a} = ${b}, and ${top} ÷ ${bottom} = ${top / bottom}.`,
        );
      }
      return mcq(
        "Which statement is FALSE?",
        `${a} × ${b} = ${a} + ${b}`,
        [`${a} × ${b} = ${b} × ${a}`, `${a} × ${b} = ${p}`],
        "Check each one with the values.",
        promptVisual("Test the relationship", [{ tokens: [`${a}`, "×", `${b}`, "=", `${p}`] }]),
      );
    }

    // L3 Construct an Equivalent — double one factor, halve the other.
    if (role === "apply_create") {
      // Half the draws mix × and ÷ (PP5-15): 3 × 5 = 30 ÷ ? keeps the value with a division.
      if (rand(0, 1) === 1) {
        // The unknown is never a number already on the card.
        const k = pick([2, 3, 4, 5].filter((n) => n !== a && n !== b));
        return typed(
          "Find the value that makes both sides equal.",
          k,
          "Work out the left side first. What do you divide the right side's number by to get the same value?",
          promptVisual("Make it true", [{ tokens: [`${a}`, "×", `${b}`, "=", `${p * k}`, "÷", "?"] }]),
          undefined,
          `${a} × ${b} = ${p}, and ${p * k} ÷ ${k} = ${p}.`,
        );
      }
      return typed(
        "Build an equivalent expression.",
        b / 2,
        `Double ${a} to ${a * 2}, so halve ${b}.`,
        promptVisual("Construct an equivalent", [{ tokens: [`${a}`, "×", `${b}`, "=", `${a * 2}`, "×", "?"] }]),
      );
    }
    if (role === "reasoning") {
      return mcq(
        `Which keeps the same value as ${a} × ${b}?`,
        `${a * 2} × ${b / 2}`,
        [`${a * 2} × ${b}`, `${a + 2} × ${b}`],
        "Which pair still multiplies to the same product?",
        promptVisual("Construct an equivalent", [{ tokens: [`${a}`, "×", `${b}`] }]),
      );
    }
    return typed(
      "Calculate the missing factor.",
      b / 2,
      `The original product is ${p}. Doubling ${a} means the other factor must be halved to keep the product equal.`,
      promptVisual("Keep the product equal", [
        { label: "Original", tokens: [`${a}`, "×", `${b}`, "=", `${p}`] },
        { label: "Equivalent", tokens: [`${a * 2}`, "×", "?", "=", `${p}`] },
      ]),
    );
  }

  // Week 5 — Properties of Multiplication (AC9M5A02).
  if (week === 5) {
    if (lessonNumber === 1) {
      // Turn the Array — physically transpose the model and calculate what stays invariant.
      // Rows never equal columns: a square looks the same turned, and would answer "how many rows now?".
      const a = rand(3, 8);
      let b = rand(3, 8);
      while (b === a) b = rand(3, 8);
      const product = a * b;
      const visual = { type: "array" as const, rows: a, columns: b, rotatable: true };
      if (role === "apply_create") {
        return typed(
          `Turn the array. Complete ${b} × ? = ${product}.`,
          a,
          "Turning swaps the rows and columns while keeping the total number of dots unchanged.",
          visual,
        );
      }
      if (role === "reasoning") {
        return typed(
          "Turn the array. How many rows does it have now?",
          b,
          "The original columns become the rows after the array is turned.",
          visual,
        );
      }
      return typed(
        "Turn the array. What product stays the same?",
        product,
        "Turning changes the arrangement, but it does not change the number of dots.",
        visual,
      );
    }

    if (lessonNumber === 2) {
      // Regroup Three Factors — calculate both bracketed paths instead of judging a preferred strategy.
      // Exactly one pair in each trio multiplies to a multiple of ten: the easy pair to start with.
      const trio = pick([
        [2, 7, 5], [4, 7, 5], [5, 9, 2], [2, 13, 5], [6, 3, 5], [5, 11, 4],
        [5, 7, 6], [25, 3, 4], [2, 9, 5], [5, 8, 3], [3, 4, 5], [4, 9, 5],
      ]);
      const [x, y, z] = trio as [number, number, number];
      const answer = x * y * z;
      if (role === "reasoning") {
        // The child chooses the grouping: only one pair makes a multiple of ten, and its product is typed.
        const pairs = [[x, y], [y, z], [x, z]] as const;
        const easy = pairs.find(([m, n]) => (m * n) % 10 === 0)!;
        return typed(
          "Which two factors make a multiple of ten? Multiply that pair first and type its product.",
          easy[0] * easy[1],
          "Factors can be grouped in any order.",
          promptVisual("Choose the easy pair", [{ tokens: [`${x}`, "×", `${y}`, "×", `${z}`] }, { label: "Easy pair", tokens: ["?"] }]),
          undefined,
          `${easy[0]} × ${easy[1]} = ${easy[0] * easy[1]}, and multiplying by a multiple of ten is quick.`,
        );
      }
      if (role === "apply_create") {
        return typed(
          "Calculate the full product.",
          answer,
          "Work inside the brackets first, then multiply by the remaining factor.",
          promptVisual("Regroup three factors", [{ tokens: [`(${x}`, "×", `${y})`, "×", `${z}`, "=", "?"] }]),
        );
      }
      // Both groupings are practised: about half the draws bracket the last two factors.
      if (rand(0, 1) === 1) {
        return typed(
          "Calculate the value inside the brackets.",
          y * z,
          "Multiply the two factors inside the brackets and enter that subtotal.",
          promptVisual("Group the last two factors", [{ tokens: [`${x}`, "×", `(${y}`, "×", `${z})`, "=", `${x}`, "×", "?"] }]),
        );
      }
      return typed(
        "Calculate the value inside the brackets.",
        x * y,
        "Multiply the two factors inside the brackets and enter that subtotal.",
        promptVisual("Group the first two factors", [{ tokens: [`(${x}`, "×", `${y})`, "×", `${z}`, "=", "?", "×", `${z}`] }]),
      );
    }

    // L3 Why Division Is Different — calculate both paths and compare their values.
    // Redrawn until no answer (either result or their difference) is a number already on its card.
    let m: number, n: number, leftAnswer: number, start: number, rightAnswer: number;
    do {
      m = rand(2, 4);
      n = m * rand(2, 3);
      leftAnswer = rand(2, 5);
      start = n * m * leftAnswer;
      rightAnswer = start / (n / m);
    } while ([m, n, leftAnswer, start, rightAnswer].includes(rightAnswer - leftAnswer) || [m, n].includes(leftAnswer) || [m, n].includes(rightAnswer));
    if (role === "apply_create") {
      return typed(
        "Calculate the left-grouped division.",
        leftAnswer,
        "Work inside the left-hand brackets first, then divide that result by the final divisor.",
        promptVisual("Divide in two steps", [{ tokens: [`(${start}`, "÷", `${n})`, "÷", `${m}`, "=", "?"] }]),
      );
    }
    if (role === "reasoning") {
      return typed(
        "Calculate the right-grouped division.",
        rightAnswer,
        "Work inside the right-hand brackets first, then divide the starting number by that result.",
        promptVisual("Divide inside the brackets first", [{ tokens: [`${start}`, "÷", `(${n}`, "÷", `${m})`, "=", "?"] }]),
      );
    }
    const groupedCards = [
      { label: "Left grouped", tokens: [`(${start}`, "÷", `${n})`, "÷", `${m}`, "=", `${leftAnswer}`] },
      { label: "Right grouped", tokens: [`${start}`, "÷", `(${n}`, "÷", `${m})`, "=", `${rightAnswer}`] },
    ];
    // Half the draws ask which reason is right (PP5-14): the lesson explains, not only calculates.
    if (rand(0, 1) === 1) {
      return mcq(
        "Why do the two groupings give different answers?",
        "Moving the brackets changes the number you divide by",
        ["One of the two calculations must have a mistake", "Division gives the same answer however you group it"],
        "Look at what each side divides by.",
        promptVisual("Explain the difference", groupedCards),
        `The left side divides by ${n} and then by ${m}. The right side divides by ${n} ÷ ${m} = ${n / m}. Division cannot be regrouped like multiplication.`,
      );
    }
    return typed(
      "How much larger is the right-grouped result?",
      rightAnswer - leftAnswer,
      "Subtract the smaller displayed result from the larger one. Different results show that division cannot be regrouped like multiplication.",
      promptVisual("Compare the grouped results", [...groupedCards, { label: "Difference", tokens: [`${rightAnswer}`, "−", `${leftAnswer}`, "=", "?"] }]),
    );
  }

  // Week 6 — Distributive Reasoning (AC9M5A02).
  if (week === 6) {
    // c never equals f, or "f × 10 + f × f" would print the hidden factor twice.
    const f = rand(3, 8);
    let c = rand(2, 6);
    while (c === f) c = rand(2, 6);
    const target = 10 + c;
    const total = f * target;

    if (lessonNumber === 1) {
      // Split an Array.
      const splitArray = { type: "array" as const, rows: f, columns: target, splitAfterColumns: 10 };
      if (role === "apply_create") {
        return typed(
          "Cut after 10 columns. How many dots are in the whole array?",
          total,
          "Work out the dots in each part, then add the two parts.",
          splitArray,
        );
      }
      // The parts are named by where they sit, not by a colour the array has before it is cut (PP5-16).
      if (role === "reasoning") {
        return typed(
          "Cut after 10 columns. How many dots are in the second part?",
          f * c,
          "Multiply the second part's rows by its columns.",
          splitArray,
        );
      }
      return typed(
        "Cut after 10 columns. How many dots are in the first part?",
        f * 10,
        "Multiply the first part's rows by its columns.",
        splitArray,
      );
    }

    if (lessonNumber === 2) {
      // Build from Friendly Numbers.
      if (role === "apply_create") {
        return typed(
          "Use the ten fact to finish.",
          total,
          `Add ${f} × ${c} to ${f * 10}.`,
          promptVisual("Build from friendly numbers", [
            { label: "You know", tokens: [`${f}`, "×", "10", "=", `${f * 10}`] },
            { label: "Now find", tokens: [`${f}`, "×", `${target}`, "=", "?"] },
          ]),
        );
      }
      if (role === "reasoning") {
        return typed(
          `How much must be added to ${f} × 10 to make ${f} × ${target}?`,
          f * c,
          "Multiply the extra columns by the shared factor.",
          promptVisual("Build from friendly numbers", [
            { label: "Friendly fact", tokens: [`${f}`, "×", "10", "=", `${f * 10}`] },
            { label: "Extra part", tokens: [`${f}`, "×", `${c}`, "=", "?"] },
          ]),
        );
      }
      return typed(
        "Add the two parts.",
        total,
        "Work out each part, then add.",
        promptVisual("Build from friendly numbers", [
          { label: "You know", tokens: [`${f}`, "×", "10", "=", `${f * 10}`] },
          { tokens: [`${f}`, "×", "10", "+", `${f}`, "×", `${c}`, "=", "?"] },
        ]),
      );
    }

    // L3 Find the Hidden Factor.
    if (role === "apply_create") {
      return typed(
        "Find the missing part.",
        c,
        `Undo the known part: ${total} − ${f * 10}, then divide by ${f}.`,
        promptVisual("Find the hidden factor", [
          { tokens: [`${f}`, "×", "10", "+", `${f}`, "×", "?", "=", `${total}`] },
        ]),
      );
    }
    if (role === "reasoning") {
      return typed(
        "Both boxes hold the same number. Find the hidden factor.",
        f,
        `The hidden factor multiplies 10 + ${c}.`,
        promptVisual("Find the shared factor", [
          { tokens: ["□", "×", "10", "+", "□", "×", `${c}`, "=", `${total}`], note: "Both boxes hold the same number." },
          { tokens: ["□", "=", "?"] },
        ]),
      );
    }
    // The distributed equation is the lesson: spot the factor shared by both partial products.
    return typed(
      `${f} × 10 + ${f} × ${c} = ? × (10 + ${c}). What is the shared factor?`,
      f,
      "The factor that multiplies both parts.",
      promptVisual("Spot the shared factor", [{ tokens: [`${f}`, "×", "10", "+", `${f}`, "×", `${c}`, "=", "?", "×", `(10 + ${c})`] }]),
    );
  }

  // Week 7 — Factors, Multiples and Constraints (AC9M5A02, AC9M5N10).
  if (week === 7) {
    if (lessonNumber === 1) {
      // Use Factor Clues.
      const set = pick([
        { n: 36, factors: [2, 3, 4, 6, 9, 12, 18], pairs: [[1, 36], [2, 18], [3, 12], [4, 9], [6, 6]] },
        { n: 40, factors: [2, 4, 5, 8, 10, 20], pairs: [[1, 40], [2, 20], [4, 10], [5, 8]] },
        { n: 48, factors: [2, 3, 4, 6, 8, 12, 16, 24], pairs: [[1, 48], [2, 24], [3, 16], [4, 12], [6, 8]] },
        { n: 60, factors: [2, 3, 4, 5, 6, 10, 12, 15, 20, 30], pairs: [[1, 60], [2, 30], [3, 20], [4, 15], [5, 12], [6, 10]] },
      ]);
      const aFactor = pick(set.factors);
      const partner = set.n / aFactor;
      if (role === "apply_create") {
        const missingIndex = rand(0, set.pairs.length - 1);
        const missingPair = set.pairs[missingIndex]!;
        const tree: FactorPairTreeVisualData = {
          type: "factor_pair_tree",
          title: "Complete the factor-pair tree",
          product: set.n,
          pairs: set.pairs.map(([left, right], index) => ({
            left: String(left),
            right: index === missingIndex ? "?" : String(right),
          })),
        };
        return typed(
          `Complete the missing factor pair for ${set.n}.`,
          missingPair[1]!,
          "Every branch must multiply to make the number at the top. Use the known factor on the incomplete branch.",
          tree,
        );
      }
      if (role === "reasoning") {
        return typed(
          "Find the missing factor partner.",
          partner,
          "Find the whole number that multiplies by the known factor to make the product.",
          unknownVisual("Build a factor pair", `${aFactor} × □`, `${set.n}`),
        );
      }
      // Find every value that works (PP5-14): every factor of a smaller number, typed in order. There are
      // always ten boxes (no number here has more than eight factors), so the boxes never say when the
      // list is complete; the child leaves the spare ones empty.
      const n = pick([12, 18, 20, 24, 28, 30, 32]);
      const factors = Array.from({ length: n }, (_, index) => index + 1).filter((value) => n % value === 0);
      const question = typed(
        `Find every factor of ${n}. Type the numbers from smallest to largest. Leave any spare boxes empty.`,
        factors.join(", "),
        `Test each whole number in order, starting from 1. Every factor has a partner that multiplies to make ${n}.`,
        // Boxes, not "?": the answer goes in the ordered boxes below, not on the card.
        promptVisual("Find every factor", [{ tokens: ["□", "×", "□", "=", `${n}`], note: "Every whole-number pair counts." }]),
        undefined,
        `The factor pairs of ${n} are ${factors.slice(0, Math.ceil(factors.length / 2)).map((value) => `${value} × ${n / value}`).join(", ")}.`,
      );
      return question.kind === "typed_response" ? { ...question, answerBoxes: 10 } : question;
    }

    if (lessonNumber === 2) {
      // Use Multiple Clues — combine constraints.
      const factor = pick([4, 6, 7, 8, 9]);
      const k = rand(5, 12);
      const target = factor * k;
      if (role === "apply_create") {
        const smallest = factor * (Math.floor(target / factor) + 1);
        return typed(
          `Type the smallest multiple of ${factor} greater than ${target}.`,
          smallest,
          `Count up in ${factor}s from ${target}.`,
          promptVisual("Continue the multiples", [
            { tokens: [`${target - factor}`, "→", `${target}`, "→", "?"] },
          ]),
        );
      }
      if (role === "reasoning") {
        // The bound is never itself a multiple, so exactly one value fits both clues.
        const below = target + rand(1, factor - 1);
        return typed(
          `Type the largest multiple of ${factor} that is less than ${below}.`,
          target,
          "Both clues must be true.",
          promptVisual("Use both clues", [
            { label: "Clue 1", tokens: ["multiple", "of", `${factor}`] },
            { label: "Clue 2", tokens: ["value", "<", `${below}`] },
          ]),
        );
      }
      // Exactly one multiple of the factor lies between the two bounds; no chain shows it.
      const lo = target - rand(1, factor - 1);
      const top = target + rand(1, factor - 1);
      return typed(
        `Type the multiple of ${factor} between ${lo} and ${top}.`,
        target,
        "Both clues must be true.",
        promptVisual("Use both clues", [
          { label: "Clue 1", tokens: ["multiple", "of", `${factor}`] },
          { label: "Clue 2", tokens: [`${lo}`, "<", "value", "<", `${top}`] },
        ]),
      );
    }

    // L3 Find All Solutions.
    const set = pick([
      { n: 18, pairs: [[1, 18], [2, 9], [3, 6]] },
      { n: 24, pairs: [[1, 24], [2, 12], [3, 8], [4, 6]] },
      { n: 30, pairs: [[1, 30], [2, 15], [3, 10], [5, 6]] },
      { n: 36, pairs: [[1, 36], [2, 18], [3, 12], [4, 9], [6, 6]] },
      { n: 40, pairs: [[1, 40], [2, 20], [4, 10], [5, 8]] },
      { n: 48, pairs: [[1, 48], [2, 24], [3, 16], [4, 12], [6, 8]] },
      { n: 60, pairs: [[1, 60], [2, 30], [3, 20], [4, 15], [5, 12], [6, 10]] },
      { n: 72, pairs: [[1, 72], [2, 36], [3, 24], [4, 18], [6, 12], [8, 9]] },
    ]);
    const count = set.pairs.length;
    if (role === "apply_create") {
      // One or two branches are left off the tree, so the child must find every pair, not count lines.
      const hidden = new Set(shuffle(set.pairs.map((_, index) => index).slice(1)).slice(0, rand(1, 2)));
      return typed(
        `Some branches are missing. How many factor pairs does ${set.n} have in total?`,
        count,
        "Test each factor in order. Stop when the two factors meet or cross.",
        {
          type: "factor_pair_tree",
          title: "Find the missing branches",
          product: set.n,
          pairs: set.pairs.filter((_, index) => !hidden.has(index)).map(([left, right]) => ({ left: String(left), right: String(right) })),
        },
      );
    }
    const missingIndex = rand(0, set.pairs.length - 1);
    const missingPair = set.pairs[missingIndex]!;
    const hideRight = role === "reasoning";
    return typed(
      hideRight ? "Complete the missing factor partner." : "Complete the missing factor-pair branch.",
      hideRight ? missingPair[1]! : missingPair[0]!,
      // The partner of 1 is the product itself, so the helper names the method, not the product.
      "Use the visible factor: every completed branch must multiply to the number at the top of the tree.",
      {
        type: "factor_pair_tree",
        title: "Find every solution",
        product: set.n,
        pairs: set.pairs.map(([left, right], index) => ({
          left: index === missingIndex && !hideRight ? "?" : String(left),
          right: index === missingIndex && hideRight ? "?" : String(right),
        })),
      },
    );
  }

  // Week 8 — Multiplicative Mystery (AC9M5A02): integrate inverse,
  // property and equivalence reasoning across a connected investigation.
  if (week === 8) {
    // Two different factors, so the unknown is never a number already on the card.
    const a = rand(4, 10);
    let b = rand(4, 10);
    while (b === a) b = rand(4, 10);
    const p = a * b;

    if (lessonNumber === 1) {
      // Analyse the Evidence — reconstruct a missing value from the fact family.
      if (role === "apply_create") {
        return typed(
          "Reconstruct the missing factor.",
          b,
          `Use the fact family: ${p} ÷ ${a}.`,
          promptVisual("Analyse the evidence", [{ tokens: [`${a}`, "×", "?", "=", `${p}`] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Which fact recovers the missing factor in ${a} × ? = ${p}?`,
          `${p} ÷ ${a}`,
          [`${p} × ${a}`, `${p} − ${a}`],
          "Which operation undoes ×?",
          promptVisual("Analyse the evidence", [{ tokens: [`${a}`, "×", "?", "=", `${p}`] }]),
        );
      }
      // The lesson's array, with each row covered so the columns are worked out, not counted.
      return typed(
        `An array holds ${p} counters in ${a} rows. How many columns?`,
        b,
        "Divide the total by the rows.",
        { type: "array" as const, rows: a, columns: b, coveredColumns: true },
      );
    }

    if (lessonNumber === 2) {
      // Solve the Connected Equations: the same box links the two equations, so the second
      // can only be finished once the first is solved.
      let m = rand(4, 9);
      while (m === a || m === b) m = rand(4, 9);
      const second = b * m;
      if (role === "apply_create") {
        return typed(
          "Solve the first equation, then use □ to finish the second.",
          second,
          "Find □ first.",
          promptVisual("Connected equations", [
            { label: "First", tokens: [`${a}`, "×", "□", "=", `${p}`] },
            { label: "Second", tokens: ["□", "×", `${m}`, "=", "?"] },
          ]),
        );
      }
      if (role === "reasoning") {
        return typed(
          "Use □ from the first equation to find ?.",
          m,
          "Find □ first.",
          promptVisual("Connected equations", [
            { label: "First", tokens: [`${a}`, "×", "□", "=", `${p}`] },
            { label: "Second", tokens: ["□", "×", "?", "=", `${second}`] },
          ]),
        );
      }
      return typed(
        "Find □, the number that links both equations.",
        b,
        "Which operation undoes ×?",
        promptVisual("Connected equations", [
          { label: "First", tokens: [`${a}`, "×", "□", "=", `${p}`] },
          { label: "Second", tokens: ["□", "×", `${m}`, "=", `${second}`] },
          { tokens: ["□", "=", "?"] },
        ]),
      );
    }

    // L3 Expose the Flawed Argument — repair a distributive error with concise calculations.
    // The partial product is never a number already on the card (5 × 2 = 10 beside a 10).
    let extraColumns = rand(2, 4);
    while ([a, b, p].includes(a * extraColumns)) extraColumns = rand(2, 4);
    const target = b + extraColumns;
    const extraProduct = a * extraColumns;
    const correctTotal = a * target;
    if (role === "apply_create") {
      return typed(
        "Fix the total.",
        correctTotal,
        "Multiply the outside factor by both parts, then add.",
        promptVisual("Expose the flaw", [
          { label: "Incorrect", tokens: [`${a}`, "×", `(${b}`, "+", `${extraColumns})`, "=", `${p}`, "+", `${extraColumns}`] },
          { label: "Correct", tokens: [`${a}`, "×", `(${b}`, "+", `${extraColumns})`, "=", "?"] },
        ]),
      );
    }
    if (role === "reasoning") {
      return typed(
        "Find the missing partial product.",
        extraProduct,
        `Multiply ${a} by the extra ${extraColumns} columns.`,
        promptVisual("Repair the split", [
          { tokens: [`${a}`, "×", `(${b}`, "+", `${extraColumns})`, "=", `${a}`, "×", `${b}`, "+", "?"] },
        ]),
      );
    }
    return typed(
      `What should replace + ${extraColumns}?`,
      extraProduct,
      "The outside factor must multiply the extra part too.",
      promptVisual("Replace the incorrect term", [
        { label: "Original", tokens: [`${a}`, "×", `(${b}`, "+", `${extraColumns})`] },
        { label: "Incorrect", tokens: [`${p}`, "+", `${extraColumns}`] },
        { label: "Correct", tokens: [`${p}`, "+", "?"] },
      ]),
    );
  }

  return year5Question(lessonNumber === 1 ? 2 : lessonNumber === 2 ? 6 : 7, lessonNumber, role);
}

function year6Question(week: number, lessonNumber: number, role: RotationRole): Year2QuestionData {
  // Level 6 pattern (same house rules as Level 5): short prompts, the card
  // carries the maths, the "?" is the typed answer box, cards never reveal the
  // answer, and each week's three lessons are differentiated (see level6Seeds).
  // Value questions are typed; concept questions are multiple choice with no
  // "?" card.

  // Week 1 — Visually Growing Patterns (AC9M6A01).
  if (week === 1) {
    const growth = rand(3, 6);
    // A start equal to the growth makes "multiply the stage by the growth" a second right rule.
    const start = pick([1, 2, 3, 4].filter((value) => value !== growth));
    const counts = [start, start + growth, start + growth * 2, start + growth * 3];
    const nextCount = start + growth * 4;
    const laterStage = rand(10, 18);
    const laterCount = start + growth * (laterStage - 1);
    const tiles = growingVisual("Growing pattern", counts, "tiles");

    if (lessonNumber === 1) {
      // Build the Next Stage.
      if (role === "apply_create") {
        return typed("How many tiles in the next stage?", nextCount, "Add the same amount one more time.", tiles);
      }
      if (role === "reasoning") {
        return mcq(
          "What is the same from each stage to the next?",
          `It adds ${growth}`,
          ["It doubles", "It adds a different amount each time"],
          "Compare each stage with the one before it.",
          tiles,
        );
      }
      return mcq(
        "How many tiles are added each stage?",
        growth,
        [growth + 1, growth - 1, growth * 2],
        "Look at the jump between two stages.",
        tiles,
      );
    }

    if (lessonNumber === 2) {
      // From Picture to Table.
      const pairs: Array<[number | string, number | string]> = [
        [1, counts[0]!], [2, counts[1]!], [3, counts[2]!], [4, counts[3]!],
      ];
      if (role === "apply_create") {
        return typed(
          "Complete the table for Stage 5.",
          nextCount,
          "Keep adding the same step down the table.",
          tableVisual("Picture to table", [...pairs, [5, "?"]]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          "As the stage goes up by 1, the count goes up by...?",
          `${growth}`,
          [`${start}`, "double", `${growth + 1}`],
          "Read down the count column.",
          tableVisual("Picture to table", pairs),
        );
      }
      // Any of Stages 2–4, so the answer is not always 3.
      const asked = rand(2, 4);
      return mcq(
        `Which stage has ${counts[asked - 1]} tiles?`,
        `${asked}`,
        ["1", "2", "3", "4"].filter((stage) => stage !== `${asked}`),
        "Find that count in the table.",
        tableVisual("Picture to table", pairs),
      );
    }

    // L3 State and Use the Rule (predict a non-consecutive stage).
    if (role === "apply_create") {
      return typed(
        `How many tiles at Stage ${laterStage}?`,
        laterCount,
        `Rule: start at ${start}, add ${growth} each stage.`,
        tiles,
      );
    }
    if (role === "reasoning") {
      return mcq(
        "Which rule gives the count at any stage?",
        `Start at ${start}, add ${growth} each stage`,
        [`Multiply the stage by ${growth}`, `Add ${growth} to the stage`],
        "Test it on Stage 2 and Stage 3.",
        tiles,
      );
    }
    return mcq(
      `The pattern adds ${growth} each stage. How much does the count grow over 2 stages?`,
      growth * 2,
      [growth, growth * 3],
      "Add the growth once for each stage.",
      tiles,
    );
  }

  // Week 2 — Rational Number Patterns (AC9M6A01).
  if (week === 2) {
    if (lessonNumber === 1) {
      // Fraction Sequences — real fractions (whole-number numerator answer).
      const den = pick([4, 5, 6, 8, 10, 12]);
      const s = rand(2, 6);
      const terms = [s, s + 1, s + 2, s + 3, s + 4].map((n) => `${n}/${den}`);
      if (role === "apply_create") {
        return typed(
          `The next fraction is ?/${den}. Type the missing numerator.`,
          s + 5,
          "Look at how the top number changes each step.",
          sequenceVisual("Fraction sequence", terms),
        );
      }
      if (role === "reasoning") {
        return mcq(
          "What is added each step?",
          `1/${den}`,
          [`${den}/1`, `2/${den}`, `1/${den + 1}`],
          "Compare two neighbouring fractions.",
          sequenceVisual("Fraction sequence", terms),
        );
      }
      return mcq(
        "Which is the largest fraction shown?",
        `${s + 4}/${den}`,
        [`${s}/${den}`, `${s + 2}/${den}`],
        "The biggest top number makes the largest fraction.",
        sequenceVisual("Fraction sequence", terms),
      );
    }

    // L2 Decimal Sequences (missing middle term) and L3 Reverse the Pattern.
    const reverse = lessonNumber === 3;
    const step = pick([0.4, 0.6, 0.75, 1.2, 1.25]);
    const start = pick([1.5, 2.4, 3.6, 0.8, 2.5]);
    const t = [0, 1, 2, 3, 4].map((i) => Number((start + step * i).toFixed(2)));
    const show = t.map((v) => `${v}`);

    if (reverse) {
      // Reverse the Pattern — recover an earlier term by reasoning backwards.
      if (role === "apply_create") {
        return typed(
          "Type the starting term.",
          t[0]!.toFixed(2),
          "Work out the step, then step back from the first number.",
          sequenceVisual("Reverse the sequence", ["?", show[1]!, show[2]!, show[3]!, show[4]!]),
          [String(t[0]), t[0]!.toFixed(2)],
        );
      }
      if (role === "reasoning") {
        // Every choice is off the strip (two terms shown on it were the distractors, so the only
        // unseen number was the answer): two steps back, or half a step either side.
        const round2 = (value: number) => Number(value.toFixed(2));
        const wrong = [round2(t[1]! - 2 * step), round2(t[1]! - step / 2), round2(t[1]! + step / 2)]
          .filter((value) => value > 0 && !t.includes(value))
          .slice(0, 2);
        return mcq(
          `What number comes just before ${t[1]}?`,
          `${t[0]}`,
          wrong.map(String),
          "Step back once from the first number shown.",
          sequenceVisual("Reverse the sequence", [show[1]!, show[2]!, show[3]!, show[4]!]),
        );
      }
      // Two steps back from the first term shown (Lesson 2 already asks for the step itself); the
      // other choices are one step back and three steps back (or half a step, if that is below 0).
      const threeBack = Number((t[0]! - step).toFixed(2));
      return mcq(
        `What is the term two steps before ${show[2]}?`,
        `${t[0]}`,
        [`${t[1]}`, `${threeBack > 0 ? threeBack : Number((t[0]! + step / 2).toFixed(2))}`],
        "Work out the step, then step back twice.",
        sequenceVisual("Reverse the sequence", [show[2]!, show[3]!, show[4]!]),
      );
    }

    // L2 Decimal Sequences (missing middle term).
    if (role === "apply_create") {
      return typed(
        "Type the missing term.",
        t[2]!.toFixed(2),
        "Work out the step from two terms you can see, then fill the gap.",
        sequenceVisual("Decimal sequence", [show[0]!, show[1]!, "?", show[3]!, show[4]!]),
        [String(t[2]), t[2]!.toFixed(2)],
      );
    }
    if (role === "reasoning") {
      return mcq(
        "Each term goes up by the same amount. What is it?",
        `${step}`,
        [`${Number((step * 2).toFixed(2))}`, `${Number((step / 2).toFixed(2))}`],
        "Subtract one term from the next.",
        sequenceVisual("Decimal sequence", show),
      );
    }
    return mcq(
      "Which is the largest term shown?",
      `${t[4]}`,
      [`${t[0]}`, `${t[2]}`],
      "The terms increase from left to right.",
      sequenceVisual("Decimal sequence", show),
    );
  }

  // Week 3 — Rules Across Representations (AC9M6A01, AC9M6A03).
  if (week === 3) {
    const mult = rand(2, 5);
    const add = rand(4, 14);
    const rule = (x: number) => x * mult + add;
    const pairs: Array<[number | string, number | string]> = [
      [1, rule(1)], [2, rule(2)], [3, rule(3)],
    ];

    if (lessonNumber === 1) {
      // Match Pattern, Table and Rule.
      if (role === "apply_create") {
        return typed(
          `Rule: × ${mult} then + ${add}. Fill in Stage 10.`,
          rule(10),
          "Put 10 through both steps in order.",
          tableVisual("Match the rule", [...pairs, [10, "?"]]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          "Which rule matches the table?",
          `× ${mult}, then + ${add}`,
          [`+ ${add}, then × ${mult}`, `× ${mult}, then − ${add}`],
          "Test it against two rows.",
          tableVisual("Match the rule", pairs),
        );
      }
      return mcq(
        `Using × ${mult} then + ${add}, what is the output for 5?`,
        rule(5),
        [`${5 * mult}`, `${rule(5) + add}`],
        `Multiply by ${mult}, then add ${add}.`,
        tableVisual("Match the rule", pairs),
      );
    }

    if (lessonNumber === 2) {
      // Compare Growth — additive vs multiplicative.
      const s = rand(2, 4);
      if (role === "apply_create") {
        return typed(
          `A pattern multiplies by ${mult} each step from ${s}. Type step 3.`,
          s * mult * mult,
          "Multiply, then multiply again.",
          sequenceVisual("Multiplying growth", [`${s}`, `${s * mult}`, "?"]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Adding ${add} each step from ${s}: ${s}, ${s + add}, ... What comes next?`,
          s + 2 * add,
          [s + 3 * add, s + add],
          `Add ${add} once more.`,
          sequenceVisual("Adding growth", [`${s}`, `${s + add}`]),
        );
      }
      return mcq(
        `Multiplying by ${mult} from ${s}: ${s}, ${s * mult}, ${s * mult * mult}, ... What comes next?`,
        s * mult * mult * mult,
        [s * mult * mult + mult, s * mult * mult + 1],
        `Multiply by ${mult} once more.`,
        sequenceVisual("Multiplying growth", [`${s}`, `${s * mult}`, `${s * mult * mult}`]),
      );
    }

    // L3 Transfer the Rule (same rule, new representation).
    const input = rand(6, 12);
    if (role === "apply_create") {
      return typed(
        `Rule: × ${mult} then + ${add}. Output for ${input}?`,
        rule(input),
        "The rule works the same in a table.",
        tableVisual("Transfer the rule", [[input, "?"]]),
      );
    }
    if (role === "reasoning") {
      return mcq(
        `Apply × ${mult} then + ${add} to ${input + 3}.`,
        rule(input + 3),
        [`${(input + 3) * mult}`, `${rule(input + 3) + add}`],
        `Multiply by ${mult}, then add ${add}.`,
        machineVisual("Transfer the rule", input + 3, `× ${mult}, then + ${add}`, "?"),
      );
    }
    return mcq(
      `Which shows the same rule as × ${mult} then + ${add}?`,
      `input × ${mult} + ${add}`,
      [`input + ${mult} × ${add}`, `(input + ${mult}) × ${add}`],
      "Match both the operations and their order.",
      machineVisual("Transfer the rule", "input", `× ${mult}, then + ${add}`, "output"),
    );
  }

  // Week 4 — Function Machines and Algorithms (AC9M6A03).
  if (week === 4) {
    const mult = rand(4, 9);
    const add = rand(6, 20);
    const rule = (x: number) => x * mult + add;

    const ruleLabel = `× ${mult}, then + ${add}`;

    if (lessonNumber === 1) {
      // Follow a Multi-Step Machine.
      const input = rand(8, 20);
      if (role === "apply_create") {
        return typed(
          "Run the machine.",
          rule(input),
          "Multiply first, then add.",
          machineVisual("Multi-step machine", input, ruleLabel, "?"),
        );
      }
      if (role === "reasoning") {
        return mcq(
          "Which step happens first?",
          `× ${mult}`,
          [`+ ${add}`, "either order"],
          "Follow the steps in the order written.",
          machineVisual("Multi-step machine", input, ruleLabel, rule(input)),
        );
      }
      const fastIn = rand(5, 9);
      return typed(
        "Run the machine.",
        rule(fastIn),
        "Multiply first, then add.",
        machineVisual("Multi-step machine", fastIn, ruleLabel, "?"),
      );
    }

    if (lessonNumber === 2) {
      // Discover the Algorithm — read the input/output table, find the rule.
      // Inferring a rule is harder than applying one, so this lesson uses a
      // smaller multiplier and a round constant: once you spot the step, the
      // offset is easy to work out.
      const dMult = rand(2, 5);
      const dAdd = pick([3, 5, 10]);
      const dRule = (x: number) => x * dMult + dAdd;
      const pairs: Array<[number | string, number | string]> = [
        [2, dRule(2)], [3, dRule(3)], [4, dRule(4)],
      ];
      const ruleReveal = `The rule is × ${dMult} then + ${dAdd}.`;
      if (role === "apply_create") {
        return typed(
          "Work out the rule, then fill in for 7.",
          dRule(7),
          "Find what turns each input into its output.",
          tableVisual("Discover the rule", [...pairs, [7, "?"]]),
          undefined,
          ruleReveal,
        );
      }
      if (role === "reasoning") {
        return mcq(
          "Which rule fits the table?",
          `× ${dMult}, then + ${dAdd}`,
          [`+ ${dMult + dAdd}`, `× ${dMult + 1}`],
          "A good rule works on every row.",
          tableVisual("Discover the rule", pairs),
          ruleReveal,
        );
      }
      return typed(
        "Work out the rule, then fill in for 6.",
        dRule(6),
        "Find what turns each input into its output.",
        tableVisual("Discover the rule", [[2, dRule(2)], [3, dRule(3)], [4, dRule(4)], [6, "?"]]),
        undefined,
        ruleReveal,
      );
    }

    // L3 Create and Test a Machine (edge cases).
    if (role === "apply_create") {
      return typed(
        "Test your machine on 0.",
        add,
        `Multiply first: ${mult} × 0 = 0, then add ${add}.`,
        machineVisual("Test on 0", 0, ruleLabel, "?"),
      );
    }
    if (role === "reasoning") {
      return mcq(
        `Why does input 0 give ${add}?`,
        `${mult} × 0 = 0, then + ${add}`,
        ["0 skips the × step", "0 always gives 0"],
        "Follow both steps on 0.",
        machineVisual("Test on 0", 0, ruleLabel, add),
      );
    }
    const edge = rand(6, 11);
    return typed(
      `Test your machine on ${edge}.`,
      rule(edge),
      "Multiply first, then add.",
      machineVisual(`Test on ${edge}`, edge, ruleLabel, "?"),
    );
  }

  // Week 5 — Brackets and Operation Order (AC9M6A02).
  if (week === 5) {
    const a = rand(6, 15);
    const b = rand(4, 12);
    const c = rand(3, 8);
    const bracketed = (a + b) * c;
    // Half the bracket questions divide instead of multiply (AC9M6A02 uses all four operations):
    // the bracketed sum is a whole multiple of the divisor, so every answer is a whole number.
    const divide = lessonNumber <= 2 && rand(0, 1) === 1;
    const divisor = rand(2, 6);
    const sum = divisor * rand(3, 9);
    const p = rand(Math.max(2, sum - 12), sum - 1);
    const q = sum - p;

    if (lessonNumber === 1 && divide) {
      if (role === "apply_create") {
        return typed(
          `Work out (${p} + ${q}) ÷ ${divisor}.`,
          sum / divisor,
          "Do the brackets first.",
          { type: "bracket_equation_card", title: "Brackets first", left: `(${p} + ${q}) ÷ ${divisor}`, right: "?", bracketGroup: `${p} + ${q}`, outsideFactor: `÷ ${divisor}` },
          undefined,
          `Brackets first: ${p} + ${q} = ${sum}, then ${sum} ÷ ${divisor} = ${sum / divisor}.`,
        );
      }
      if (role === "fast_thinking") {
        return mcq(
          `In (${p} + ${q}) ÷ ${divisor}, what do you do first?`,
          `${p} + ${q}`,
          [`${q} ÷ ${divisor}`, `${p} ÷ ${divisor}`],
          "Whatever is inside the brackets.",
          promptVisual("Brackets first", [{ tokens: ["(", `${p}`, "+", `${q}`, ")", "÷", `${divisor}`] }]),
        );
      }
    }

    if (lessonNumber === 2 && divide && role === "fast_thinking") {
      // Without brackets, division comes before subtraction: pick a q the divisor goes into.
      const big = divisor * rand(3, 8), start = big + rand(4, 20);
      const right = start - big / divisor;
      const leftFirst = (start - big) / divisor;
      return mcq(
        `Without brackets, ${start} − ${big} ÷ ${divisor} = ?`,
        right,
        [Number.isInteger(leftFirst) && leftFirst !== right ? `${leftFirst}` : `${right + divisor}`, `${big / divisor}`].filter((value) => value !== `${right}`),
        `Do ${big} ÷ ${divisor} first, then subtract it from ${start}.`,
        promptVisual("Follow the operation order", [{ tokens: [`${start}`, "−", `${big}`, "÷", `${divisor}`, "=", "?"] }]),
        `${big} ÷ ${divisor} = ${big / divisor}, then ${start} − ${big / divisor} = ${right}.`,
      );
    }

    if (lessonNumber === 1) {
      // Why Brackets Matter.
      if (role === "apply_create") {
        return typed(
          `Work out (${a} + ${b}) × ${c}.`,
          bracketed,
          "Do the brackets first.",
          {
            type: "bracket_equation_card",
            title: "Brackets first",
            left: `(${a} + ${b}) × ${c}`,
            right: "?",
            bracketGroup: `${a} + ${b}`,
            outsideFactor: `× ${c}`,
          },
        );
      }
      if (role === "reasoning") {
        // The target is either the bracketed or the plain value, so the matching expression changes.
        const forms = [
          { text: `(${a} + ${b}) × ${c}`, value: (a + b) * c },
          { text: `${a} + ${b} × ${c}`, value: a + b * c },
          { text: `${a} × ${b} + ${c}`, value: a * b + c },
        ];
        const keyed = forms[rand(0, 1)]!;
        return mcq(
          `Which expression equals ${keyed.value}?`,
          keyed.text,
          forms.filter((form) => form !== keyed && form.value !== keyed.value).map((form) => form.text),
          "Brackets change which operation you do first.",
          promptVisual("Compare the operation order", [
            { tokens: ["(", `${a}`, "+", `${b}`, ")", "×", `${c}`] },
            { tokens: [`${a}`, "+", `${b}`, "×", `${c}`] },
          ]),
        );
      }
      return mcq(
        `In (${a} + ${b}) × ${c}, what do you do first?`,
        `${a} + ${b}`,
        [`${b} × ${c}`, `${a} + ${b} + ${c}`],
        "Whatever is inside the brackets.",
        promptVisual("Brackets first", [{ tokens: ["(", `${a}`, "+", `${b}`, ")", "×", `${c}`] }]),
      );
    }

    if (lessonNumber === 2) {
      // Place the Brackets — choose the bracketing that hits a target value.
      const exprCard = promptVisual("Place the brackets", [{ tokens: [`${a}`, "+", `${b}`, "×", `${c}`] }]);
      if (role === "apply_create") {
        return mcq(
          `Where do the brackets go to make ${a} + ${b} × ${c} = ${bracketed}?`,
          `(${a} + ${b}) × ${c}`,
          [`${a} + (${b} × ${c})`, `(${a} + ${b} × ${c})`],
          "Group the part that must happen first.",
          exprCard,
          `(${a} + ${b}) × ${c} = ${bracketed}. The brackets make the addition happen first.`,
        );
      }
      if (role === "reasoning") {
        return typed(
          `Place brackets in ${a} + ${b} × ${c} to make the largest value. What is it?`,
          bracketed,
          "Grouping the addition first gives the bigger result.",
          exprCard,
          undefined,
          `(${a} + ${b}) × ${c} = ${bracketed} is the largest.`,
        );
      }
      return mcq(
        `Without brackets, ${a} + ${b} × ${c} = ?`,
        a + b * c,
        [`${(a + b) * c}`, `${b * c}`],
        `Do ${b} × ${c} first, then add ${a}.`,
        promptVisual("Follow the operation order", [{ tokens: [`${a}`, "+", `${b}`, "×", `${c}`, "=", "?"] }]),
      );
    }

    // L3 Construct an Equivalent Expression (evaluate a distributed form).
    if (role === "apply_create") {
      return typed(
        "Work out this equivalent expression.",
        bracketed,
        "Add the two products.",
        promptVisual("Equivalent expression", [{ tokens: [`${c}`, "×", `${a}`, "+", `${c}`, "×", `${b}`, "=", "?"] }]),
      );
    }
    if (role === "reasoning") {
      return mcq(
        `Which is equivalent to (${a} + ${b}) × ${c}?`,
        `${c} × ${a} + ${c} × ${b}`,
        [`${c} × ${a} + ${b}`, `${a} + ${c} × ${b}`],
        `Multiply ${c} by each part inside the brackets.`,
        promptVisual("Distribute the factor", [{ tokens: ["(", `${a}`, "+", `${b}`, ")", "×", `${c}`] }]),
      );
    }
    return mcq(
      `What is ${c} × ${a}?`,
      c * a,
      [`${c * a + c}`, `${c * a - c}`],
      "This is one of the two products you add.",
      promptVisual("Build the equivalent expression", [
        { tokens: [`${c}`, "×", `${a}`, "+", `${c}`, "×", `${b}`] },
      ]),
    );
  }

  // Week 6 — Complex Unknowns (AC9M6A02).
  if (week === 6) {
    const mult = rand(3, 8);
    const add = rand(4, 15);
    const unknown = rand(5, 25);
    const total = (unknown + add) * mult;

    if (lessonNumber === 1) {
      // Unknown Inside the Brackets.
      if (role === "apply_create") {
        return typed(
          "Find the unknown.",
          unknown,
          `Divide ${total} by ${mult}, then subtract ${add}.`,
          promptVisual("Unknown in brackets", [{ tokens: ["(", "?", "+", `${add}`, ")", "×", `${mult}`, "=", `${total}`] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          `In (? + ${add}) × ${mult} = ${total}, which do you undo first?`,
          `Divide by ${mult}`,
          [`Subtract ${add}`, `Multiply by ${mult}`],
          "Undo the outer operation first.",
          promptVisual("Undo from the outside", [{ tokens: ["(", "?", "+", `${add}`, ")", "×", `${mult}`, "=", `${total}`] }]),
        );
      }
      return mcq(
        `To undo × ${mult}, you...?`,
        `divide by ${mult}`,
        [`multiply by ${mult}`, `subtract ${mult}`],
        "Division reverses multiplication.",
        promptVisual("Undo the outside step", [{ tokens: ["(", "?", "+", `${add}`, ")", "×", `${mult}`, "=", `${total}`] }]),
      );
    }

    if (lessonNumber === 2) {
      // Unknown on Either Side.
      if (role === "apply_create") {
        return typed(
          "Find the unknown.",
          unknown,
          `Divide ${total} by ${mult}, then subtract ${add}.`,
          promptVisual("Unknown on the right", [{ tokens: [`${total}`, "=", `${mult}`, "×", "(", "?", "+", `${add}`, ")"] }]),
        );
      }
      if (role === "reasoning") {
        return mcq(
          "What is the first step to find the unknown?",
          `Divide ${total} by ${mult}`,
          [`Subtract ${add} from ${total}`, `Multiply ${total} by ${mult}`],
          "An equation balances both ways.",
          promptVisual("Both sides stay equal", [{ tokens: [`${total}`, "=", `${mult}`, "×", "(", "?", "+", `${add}`, ")"] }]),
        );
      }
      return mcq(
        `What is ${total} ÷ ${mult}?`,
        total / mult,
        [`${total - mult}`, `${total + mult}`],
        "Dividing undoes the outer × first.",
        promptVisual("Undo the outer step", [{ tokens: [`${total}`, "÷", `${mult}`, "=", "?"] }]),
      );
    }

    // L3 Find Pairs of Unknowns.
    const target = rand(18, 40);
    const firstNumber = rand(4, target - 6);
    const secondNumber = target - firstNumber;
    const shift = rand(1, Math.min(4, secondNumber - 1));
    if (role === "apply_create") {
      return typed(
        "Complete the pair.",
        firstNumber,
        `Subtract ${secondNumber} from ${target}.`,
        promptVisual("Pair that fits", [{ tokens: ["?", "+", `${secondNumber}`, "=", `${target}`] }]),
      );
    }
    if (role === "reasoning") {
      return typed(
        "Keep the total the same.",
        secondNumber - shift,
        "Compare the first numbers. What must the second number do to keep the total?",
        promptVisual("Linked pairs", [
          { label: "First pair", tokens: [`${firstNumber}`, "+", `${secondNumber}`, "=", `${target}`] },
          { label: "New pair", tokens: [`${firstNumber + shift}`, "+", "?", "=", `${target}`] },
        ]),
      );
    }
    return typed(
      "Complete the pair.",
      secondNumber,
      `Subtract ${firstNumber} from ${target}.`,
      promptVisual("Pair that fits", [{ tokens: [`${firstNumber}`, "+", "?", "=", `${target}`] }]),
    );
  }

  // Week 7 — The Number Gatekeeper (AC9M6A03): algorithms that branch on a
  // decision. A number reaches the gate; a divisibility rule routes it down one
  // of two exits. Every question shows the branching flowchart so students
  // trace, debug, and program the gate.
  if (week === 7) {
    const d = pick([3, 4, 6, 9]);

    if (lessonNumber === 1) {
      // Follow the Gate — trace one number down to its output.
      const input = pick([d * rand(4, 12), d * rand(4, 12) + 1]);
      const divisible = input % d === 0;
      const output = divisible ? input / d : input - 1;
      const gateReveal = divisible
        ? `${input} is a multiple of ${d}, so it takes the Yes exit: ${input} ÷ ${d} = ${output}.`
        : `${input} is not a multiple of ${d}, so it takes the No exit: ${input} − 1 = ${output}.`;
      const gate = decisionVisual({
        title: "The Gatekeeper",
        input,
        decision: `Multiple of ${d}?`,
        passLabel: `÷ ${d}`,
        failLabel: "− 1",
      });
      if (role === "apply_create") {
        return typed(
          `Trace ${input} through the gate. What number comes out?`,
          output,
          `First decide: is ${input} a multiple of ${d}?`,
          gate,
          undefined,
          gateReveal,
        );
      }
      if (role === "reasoning") {
        return mcq(
          `Which exit does ${input} take at the gate?`,
          divisible ? `Yes exit: ÷ ${d}` : "No exit: − 1",
          [divisible ? "No exit: − 1" : `Yes exit: ÷ ${d}`, "It stops at the gate"],
          `A multiple of ${d} divides by ${d} with nothing left over.`,
          gate,
          gateReveal,
        );
      }
      return mcq(
        `Does ${input} pass the gate?`,
        divisible ? "Yes" : "No",
        [divisible ? "No" : "Yes", "Cannot tell"],
        `To pass, a number must be a multiple of ${d}.`,
        gate,
      );
    }

    if (lessonNumber === 2) {
      // Debug the Gate — a multiple was misrouted down the No exit.
      const multiple = d * rand(5, 12);
      const correct = multiple / d;
      const wrong = multiple - 1;
      const buggyGate = decisionVisual({
        title: "Gate malfunction",
        input: multiple,
        decision: `Multiple of ${d}?`,
        passLabel: `÷ ${d}`,
        failLabel: "− 1",
        failOutput: wrong,
        activeBranch: "fail",
      });
      const debugReveal = `${multiple} is a multiple of ${d}, so it should take the Yes exit: ${multiple} ÷ ${d} = ${correct}.`;
      if (role === "apply_create") {
        return typed(
          `The gate sent ${multiple} down the wrong exit. What number should come out?`,
          correct,
          `Is ${multiple} a multiple of ${d}? Then which exit is correct?`,
          buggyGate,
          undefined,
          debugReveal,
        );
      }
      if (role === "reasoning") {
        return mcq(
          `The gate output ${wrong} for ${multiple}. What went wrong?`,
          "It took the No exit by mistake",
          ["The number was too big", "Nothing — that is correct"],
          `Check whether ${multiple} divides by ${d} with nothing left over, then compare the exit it took.`,
          buggyGate,
          debugReveal,
        );
      }
      return mcq(
        `${multiple} reaches the gate. Which exit is correct?`,
        `Yes exit: ÷ ${d}`,
        ["No exit: − 1", "Neither exit"],
        `A multiple of ${d} divides by ${d} with nothing left over.`,
        decisionVisual({
          title: "The Gatekeeper",
          input: multiple,
          decision: `Multiple of ${d}?`,
          passLabel: `÷ ${d}`,
          failLabel: "− 1",
        }),
      );
    }

    // L3 Program the Gate — choose the rule so only the right numbers pass.
    const sample = d * rand(6, 14);
    if (role === "apply_create") {
      return typed(
        `You program the gate to pass multiples of ${d} and divide them by ${d}. ${sample} arrives — what comes out?`,
        sample / d,
        `Check whether ${sample} is a multiple of ${d}, then follow its exit.`,
        decisionVisual({
          title: "Your gate",
          input: sample,
          decision: `Multiple of ${d}?`,
          passLabel: `÷ ${d}`,
          failLabel: "block",
        }),
        undefined,
        `${sample} passes, then ${sample} ÷ ${d} = ${sample / d}.`,
      );
    }
    if (role === "reasoning") {
      return mcq(
        `You want the gate to let through ONLY numbers in the ${d} times table. Which rule should the gate use?`,
        `Multiple of ${d}?`,
        [`Greater than ${d}?`, `Factor of ${d}?`],
        `Numbers in the ${d} times table are the multiples of ${d}.`,
        decisionVisual({
          title: "Program the gate",
          input: sample,
          decision: "? ? ?",
          passLabel: "let through",
          failLabel: "block",
        }),
      );
    }
    return mcq(
      `The gate passes only multiples of ${d}. Which number gets through?`,
      sample,
      [`${sample + 1}`, `${sample - 1}`],
      `A number gets through only if it is in the ${d} times table.`,
      decisionVisual({
        title: "The Gatekeeper",
        input: "?",
        decision: `Multiple of ${d}?`,
        passLabel: "let through",
        failLabel: "block",
      }),
    );
  }

  // Week 8 — Pattern Peaks Summit (AC9M6A01–A03): integrate growing
  // patterns, bracketed unknowns and algorithms in one investigation.
  if (week === 8) {
    const growth = rand(3, 6);
    // As in Week 1: a start equal to the growth would make "multiply the stage" right too.
    const start = pick([1, 2, 3].filter((value) => value !== growth));
    const counts = [start, start + growth, start + growth * 2, start + growth * 3];
    const tiles = growingVisual("Growing structure", counts, "tiles");

    if (lessonNumber === 1) {
      // Model the Growing Structure.
      const stage = rand(10, 16);
      const count = start + growth * (stage - 1);
      if (role === "apply_create") {
        return typed(
          `How many tiles at Stage ${stage}?`,
          count,
          `Rule: start ${start}, add ${growth} each stage.`,
          tiles,
        );
      }
      if (role === "reasoning") {
        return mcq(
          "Which rule models the structure?",
          `Start ${start}, add ${growth} each stage`,
          [`Multiply the stage by ${growth}`, `Add ${stage} each stage`],
          "Test it on two stages.",
          tiles,
        );
      }
      return mcq(
        `The structure adds ${growth} each stage. How much does the count grow over 3 stages?`,
        growth * 3,
        [growth, growth * 2],
        `Three stages means three lots of ${growth}.`,
        tiles,
      );
    }

    if (lessonNumber === 2) {
      // Build the Solving Algorithm (bracketed unknown).
      const mult = rand(3, 7);
      const add = rand(4, 12);
      const unknown = rand(5, 20);
      const total = (unknown + add) * mult;
      if (role === "apply_create") {
        return typed(
          "Solve for the unknown.",
          unknown,
          `Divide ${total} by ${mult}, then subtract ${add}.`,
          promptVisual("Solving algorithm", [{ tokens: ["(", "?", "+", `${add}`, ")", "×", `${mult}`, "=", `${total}`] }]),
        );
      }
      if (role === "reasoning") {
        // Half the brackets take away instead of adding, so the right order changes with the sign.
        const takesAway = rand(0, 1) === 1;
        // (? − add) × mult = unknown × mult has the whole-number solution unknown + add.
        const shownTotal = takesAway ? unknown * mult : total;
        return mcq(
          "What order should the algorithm undo the operations?",
          takesAway ? "Divide, then add" : "Divide, then subtract",
          [takesAway ? "Divide, then subtract" : "Divide, then add", "Multiply, then add"],
          "Undo the outer operation first.",
          promptVisual("Reverse the steps", [{ tokens: ["(", "?", takesAway ? "−" : "+", `${add}`, ")", "×", `${mult}`, "=", `${shownTotal}`] }]),
        );
      }
      return mcq(
        `First step: what is ${total} ÷ ${mult}?`,
        total / mult,
        [`${total - mult}`, `${total + mult}`],
        "Undo the × before the +.",
        promptVisual("First reverse step", [{ tokens: [`${total}`, "÷", `${mult}`, "=", "?"] }]),
      );
    }

    // L3 Defend a Generalisation (evaluate and correct a claim).
    const stage2 = rand(9, 15);
    const trueCount = start + growth * (stage2 - 1);
    if (role === "apply_create") {
      return typed(
        `How many tiles at Stage ${stage2}?`,
        trueCount,
        `Use ${stage2} − 1 steps of ${growth}, starting from ${start}.`,
        tiles,
      );
    }
    if (role === "reasoning") {
      // Claims are right, one growth too many or one too few, so the verdict changes.
      const claims = [
        { rule: `${start} + ${growth} × n`, verdict: `No — it adds one ${growth} too many` },
        { rule: `${start} + ${growth} × (n − 1)`, verdict: "Yes, it is correct" },
        { rule: `${start} + ${growth} × (n − 2)`, verdict: `No — it adds one ${growth} too few` },
      ];
      const claim = claims[rand(0, claims.length - 1)]!;
      return mcq(
        `A climber claims Stage n has ${claim.rule} tiles. Stage 1 should give ${start}. Is the claim right?`,
        claim.verdict,
        claims.map((option) => option.verdict).filter((verdict) => verdict !== claim.verdict),
        "Test the claim on Stage 1 before trusting it.",
        tiles,
      );
    }
    // The card labels Stages 1–4, so ask for the next stage rather than one it already shows.
    return mcq(
      "How many tiles will Stage 5 have?",
      start + growth * 4,
      [`${start + growth * 5}`, `${start + growth * 3}`],
      `Add ${growth} to Stage 4.`,
      tiles,
    );
  }

  return year6Question(lessonNumber === 1 ? 1 : lessonNumber === 2 ? 6 : 7, lessonNumber, role);
}

export function generatePatternPeaksQuestion(
  _level: SupportedMathLevel,
  lesson: Lesson,
  activity: LessonActivity,
): Year2QuestionData {
  const role = roleFor(activity);
  const lessonNumber = lesson.lesson;
  // The shared Number Nexus resolver intentionally caps Year 6 at its Level 5
  // arithmetic contract. Pattern Peaks owns a real Year 6 algebra generator,
  // so select this realm's level from its canonical lesson id instead.
  const patternLevel = Number(lesson.id.match(/^y(\d+)-/)?.[1] ?? _level);
  const question = patternLevel === 3
    ? year3Question(lesson.week, lessonNumber, role)
    : patternLevel === 4
      ? year4Question(lesson.week, lessonNumber, role, true)
      : patternLevel === 5
        ? year5Question(lesson.week, lessonNumber, role)
        : year6Question(lesson.week, lessonNumber, role);

  if (!isPatternPeaksQuestion(question)) {
    const visualType = (question as { visual?: { type?: string } }).visual?.type;
    throw new Error(`Pattern Peaks generated an incompatible ${visualType ?? "missing"} visual.`);
  }
  return question;
}
