import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { MultipleChoiceQuestion, TypedResponseQuestion } from "@/data/activities/year2/lessonEngine";
import { PATTERN_PEAKS_PROGRAMS, type PatternPeaksYearLabel } from "@/data/programs/patternPeaks";

export type PatternQuizLevel = 3 | 4 | 5 | 6;
type PatternQuestion = TypedResponseQuestion | MultipleChoiceQuestion;

function typed(prompt: string, answer: number | string, visual: TypedResponseQuestion["visual"], helper?: string): TypedResponseQuestion {
  return { kind: "typed_response", prompt, answer: String(answer), helper, placeholder: "Type the missing value", visual };
}

function choice(prompt: string, answer: string, distractors: string[], visual: MultipleChoiceQuestion["visual"], position: number): MultipleChoiceQuestion {
  const options = [...distractors.slice(0, 2)];
  options.splice(position % 3, 0, answer);
  return { kind: "multiple_choice", prompt, answer, options, visual };
}

function sequenceQuestion(level: PatternQuizLevel, week: number, lesson: number, variant: number): PatternQuestion {
  const seed = level * 100 + week * 20 + lesson * 5 + variant;

  if (level === 3) {
    // Each slot (0-14) steps through its range by a stride coprime with the range size, so the
    // answers in a lesson's five questions do not climb by one each time.
    const slot = (lesson - 1) * 5 + variant;
    const spread = (size: number, stride: number, offset: number) => (slot * stride + offset + week) % size;
    // Quiz visuals never name the rule or method being tested.
    if (week === 2) {
      if (lesson === 1) {
        const base = [2, 3, 5, 10][variant % 4]!;
        const start = 2 + spread(7, 3, 1);
        const values = Array.from({ length: 6 }, (_, index) => base * (start + index));
        return typed("Type the missing multiple.", values[5]!, { type: "pattern_sequence_strip", title: "Find the missing multiple", terms: values.slice(0, 5).map(String).concat("?") });
      }
      if (lesson === 2) {
        // Deciding odd or even is the skill, so neither path is highlighted.
        const input = [23, 36, 41, 18, 29][variant]!;
        const even = input % 2 === 0;
        return typed(
          "Follow the odd-or-even path. What is the output?",
          even ? input / 2 : input + 1,
          { type: "decision_path_card", title: "Odd or even algorithm", input: String(input), decision: "Is the number even?", passLabel: "Yes: halve it", failLabel: "No: add 1" },
        );
      }
      const input = 3 + spread(10, 3, 2);
      const add = [2, 3, 5, 10][variant % 4]!;
      return typed("Follow both algorithm steps.", (input + add) * 2, { type: "expression_flow", title: "Two-step algorithm", cards: [{ label: "Input", tokens: [String(input)] }, { label: "Step 1", tokens: ["add", String(add)] }, { label: "Step 2", tokens: ["double"], result: "?" }] });
    }
    if (week <= 2) {
      const doubling = (lesson + variant) % 2 === 0;
      const start = doubling ? 2 + spread(5, 2, 1) : (3 + spread(5, 2, 3)) * 8;
      const terms = doubling
        ? [start, start * 2, start * 4, start * 8]
        : [start, start / 2, start / 4, start / 8];
      const title = lesson === 3 ? "Find the broken step" : "Find the missing term";
      if (lesson === 3) {
        // "Find the Broken Step": one of terms 2-4 is off by 1 or 2, as in the lesson. The first
        // term is always a choice, so the answer's size does not give it away.
        const broken = 1 + ((variant + (doubling ? 0 : 1)) % 3);
        const error = [1, -1, 2, -2, 1][variant]!;
        // The broken value never repeats another term.
        const brokenValue = terms.includes(terms[broken]! + error) || terms[broken]! + error <= 0 ? terms[broken]! - error : terms[broken]! + error;
        const shown = terms.map((value, index) => index === broken ? brokenValue : value);
        const other = shown.filter((_, index) => index !== broken && index !== 0)[variant % 2]!;
        return choice("Which term breaks the rule?", String(shown[broken]), [String(shown[0]), String(other)], { type: "pattern_sequence_strip", title, terms: shown.map(String) }, variant);
      }
      const missing = lesson === 2 ? 2 : 3;
      const shown = terms.map((value, index) => index === missing ? "?" : String(value));
      return typed("What number replaces the question mark?", terms[missing]!, { type: "pattern_sequence_strip", title, terms: shown });
    }
    if (week === 3) {
      const operations = [{ label: "+ 4", run: (n: number) => n + 4 }, { label: "× 2", run: (n: number) => n * 2 }, { label: "− 3", run: (n: number) => n - 3 }];
      const op = operations[(lesson + variant) % operations.length]!;
      const input = 3 + spread(12, 5, 4);
      if (lesson === 2) {
        const pairs = [input, input + 2, input + 5].map((n) => ({ input: String(n), output: String(op.run(n)) }));
        return choice("Which rule matches every input and output?", op.label, operations.filter((item) => item.label !== op.label).map((item) => item.label), { type: "input_output_table", title: "Rule decoder", pairs }, variant);
      }
      return typed("Run the input through the rule. What is the output?", op.run(input), { type: "function_machine_card", title: "Function machine", input: String(input), rule: op.label, output: "?" });
    }
    if (week === 4) {
      if (lesson === 1) {
        const whole = 35 + spread(40, 13, 7); const part = 12 + spread(5, 3, 1) * 6;
        return typed("Use subtraction to undo the addition. Find the missing addend.", whole - part, { type: "inverse_step_card", title: "Addition and subtraction undo", equation: `${part} + ? = ${whole}`, inverseOperation: `${whole} − ${part}` });
      }
      const factor = [3, 4, 5, 10][(variant + lesson) % 4]!;
      const groups = 2 + spread(9, 4, 3);
      const product = factor * groups;
      return typed("Use the inverse relationship. What number makes the equation true?", groups, { type: "inverse_step_card", title: "Related multiplication and division", equation: `${factor} × ? = ${product}`, inverseOperation: `${product} ÷ ${factor}` });
    }
    if (week === 5) {
      const a = 12 + spread(18, 7, 5);
      const b = 7 + spread(11, 4, 2);
      // c must differ from b, or the answer is simply the first number turned around (23 + 7 = 7 + 23).
      const c = 5 + spread(9, 2, 6) === b ? b - 2 : 5 + spread(9, 2, 6);
      const target = a + b;
      return typed("Keep both sides equal. What number replaces the question mark?", target - c, { type: "balance_equation_card", title: "Equivalent number sentences", left: `${a} + ${b}`, right: `${c} + ?` });
    }
    if (week === 6) {
      const multiplication = lesson === 2;
      const known = multiplication ? [3, 4, 5, 10][variant % 4]! : 14 + spread(25, 7, 3);
      const missing = multiplication ? 2 + spread(9, 4, 1) : 6 + spread(20, 7, 9);
      const total = multiplication ? known * missing : known + missing;
      return typed("Find the unknown value.", missing, { type: "unknown_tile_equation", title: "Hidden value", left: multiplication ? `${known} × ?` : `${known} + ?`, right: String(total) });
    }
    if (lesson === 1) {
      const a = 6 + spread(5, 2, 0); const b = 5 + spread(7, 3, 2);
      return typed("Use the smaller known fact to calculate the larger related fact.", (a + b) * 10, { type: "expression_flow", title: "Addition fact pattern", cards: [{ tokens: [String(a), "+", String(b)], result: String(a + b) }, { tokens: [String(a * 10), "+", String(b * 10)], result: "?" }] });
    }
    const factor = [3, 4, 5, 10][(variant + lesson) % 4]!;
    const knownGroups = 3 + spread(7, 3, 1);
    return typed("Use the known fact to find the next product.", factor * (knownGroups + 1), { type: "expression_flow", title: "Use the next fact", cards: [{ tokens: [String(knownGroups), "×", String(factor)], result: String(knownGroups * factor) }, { tokens: [String(knownGroups + 1), "×", String(factor)], result: "?" }] });
  }

  if (level === 4) {
    // Each slot (0-14) steps through its range by a stride coprime with the range size, so the
    // fifteen questions are all different and their answers do not climb by one each time.
    const slot = (lesson - 1) * 5 + variant;
    const spread = (size: number, stride: number, offset: number) => (slot * stride + offset + week) % size;
    if (week <= 3) {
      const a = 45 + spread(90, 37, 11);
      const unknown = 18 + spread(55, 23, 5);
      if (week === 1) {
        const c = 20 + spread(30, 13, 7);
        return typed("Restore equality. What number belongs in the box?", a + unknown - c, { type: "balance_equation_card", title: "Both sides must have the same value", left: `${a} + ${unknown}`, right: `${c} + ?` });
      }
      if (week === 2) return typed("Find the missing addend.", unknown, { type: "unknown_tile_equation", title: "Addition unknown", left: lesson === 2 ? `? + ${a}` : `${a} + ?`, right: String(a + unknown) });
      return typed("Find the missing part.", unknown, { type: "inverse_step_card", title: "Subtraction unknown", equation: `${a + unknown} − ? = ${a}`, inverseOperation: `${a + unknown} − ${a}` });
    }
    if (week === 4) {
      const values = [12 + spread(19, 7, 0), 21 + spread(19, 11, 3), 13 + spread(19, 5, 9)];
      const answer = values.reduce((sum, value) => sum + value, 0);
      return typed("Reorder or regroup the addends, then find the total.", answer, { type: "expression_flow", title: "Equivalent additive equations", cards: [{ tokens: values.map(String).flatMap((value, index) => index ? ["+", value] : [value]) }, { tokens: [String(values[0]), "+", `(${values[1]} + ${values[2]})`], result: "?" }] });
    }
    const groups = 3 + spread(8, 3, 0);
    if (week === 5) {
      const knownFactor = [4, 6, 7, 9][Math.floor(slot / 4) % 4]!;
      const product = knownFactor * groups;
      return typed(`Use the related fact to work out ${product} ÷ ${knownFactor}.`, groups, { type: "inverse_step_card", title: "Related facts", equation: `${knownFactor} × ${groups} = ${product}`, inverseOperation: `${product} ÷ ${knownFactor}` });
    }
    // Week 6 lessons derive sixes by doubling threes, sevens by splitting into fives and twos, and
    // nines from tens; Week 7 chooses among those, scales a fact by ten, and splits a two-digit factor.
    const strategy = week === 6 ? lesson : [1, 2, 3][slot % 3]!;
    const derived = (title: string, known: Array<[number, number]>, target: [number, number], note: string): PatternQuestion =>
      typed("Use a known fact strategy to calculate the product.", target[0] * target[1], { type: "expression_flow", title, cards: [...known.map(([x, y]) => ({ tokens: [String(x), "×", String(y)], result: String(x * y) })), { tokens: [String(target[0]), "×", String(target[1])], result: "?", note }] });
    if (week === 7 && lesson === 2) {
      const factor = [3, 4, 6, 7, 8][variant]!;
      return derived("Scale a known fact", [[factor, groups]], [factor, groups * 10], `Ten times as many groups of ${factor}`);
    }
    if (week === 7 && lesson === 3) {
      const factor = [3, 4, 6, 7, 8][variant]!;
      const ones = 1 + spread(9, 2, 0);
      return derived("Split the larger factor", [[factor, 20], [factor, ones]], [factor, 20 + ones], "Add the two parts");
    }
    if (strategy === 1) return derived("Double to build sixes", [[3, groups]], [6, groups], "Double the threes fact");
    if (strategy === 2) return derived("Split to build sevens", [[5, groups], [2, groups]], [7, groups], "Add the fives and twos facts");
    return derived("Ten times minus one", [[10, groups]], [9, groups], `Subtract one group of ${groups}`);
  }

  if (level === 5) {
    // Weeks 1–2 teach multiplication and division fact families: complete a related division,
    // complete the checking multiplication, then solve equal groups. Week 1 (related facts) shows
    // the known fact beside the related fact to complete: reading one fact family is the skill.
    // Week 2 (extend the family) shows the known fact and asks a ten-times related fact that is
    // never printed.
    if (week === 1 || week === 2) {
      const pick = (lesson * 5 + variant * 3) % 16;
      const a = [6, 7, 8, 9][pick % 4]!;
      const b = [11, 12, 13, 14][Math.floor(pick / 4)]!;
      const product = a * b;
      const known = { tokens: [String(a), "×", String(b), "=", String(product)] };
      const family = (title: string, cards: Array<{ tokens: string[]; result?: string }>) => ({ type: "expression_flow" as const, title, cards });
      if (week === 1) {
        if (lesson === 1) return typed("Use the known fact to complete the related division.", b, family("Fact family", [known, { tokens: [String(product), "÷", String(a)], result: "?" }]));
        if (lesson === 2) return typed("Complete the multiplication that checks the division.", product, family("Check with the inverse", [{ tokens: [String(product), "÷", String(b), "=", String(a)] }, { tokens: [String(a), "×", String(b)], result: "?" }]));
        return typed(`There are ${product} counters, with ${b} in each group. How many groups?`, a, family("Use a fact family", [known, { tokens: ["?", "×", String(b), "=", String(product)] }]));
      }
      if (lesson === 1) return typed("Use the known fact to complete the scaled division.", b * 10, family("Scale a known fact", [known, { tokens: [String(product * 10), "÷", String(a)], result: "?" }]));
      if (lesson === 2) return typed("Use the known fact to complete the scaled multiplication.", product * 10, family("Scale a known fact", [known, { tokens: [String(a * 10), "×", String(b)], result: "?" }]));
      return typed(`There are ${product * 10} counters, with ${b} in each group. How many groups?`, a * 10, family("Use a fact family", [known, { tokens: ["?", "×", String(b), "=", String(product * 10)] }]));
    }
    if (week === 3) {
      // Numbers jump around rather than climb by one, and each lesson asks its own kind of unknown.
      const factor = [7, 12, 9, 6, 11][variant]!;
      const other = [8, 5, 13, 9, 4][(variant + lesson) % 5]!;
      const product = factor * other;
      if (lesson === 1) {
        const unknownProduct = variant % 2 === 0;
        return typed(unknownProduct ? "Find the missing product." : "Find the unknown factor.", unknownProduct ? product : factor, { type: "inverse_step_card", title: unknownProduct ? "Unknown product" : "Unknown factor", equation: unknownProduct ? `${factor} × ${other} = ?` : `? × ${other} = ${product}`, inverseOperation: unknownProduct ? `${factor} × ${other}` : `${product} ÷ ${other}` });
      }
      if (lesson === 2) {
        const unknownDividend = variant % 2 === 1;
        return typed(unknownDividend ? "Find the unknown dividend." : "Find the unknown divisor.", unknownDividend ? product : factor, { type: "inverse_step_card", title: unknownDividend ? "Unknown dividend" : "Unknown divisor", equation: unknownDividend ? `? ÷ ${other} = ${factor}` : `${product} ÷ ? = ${other}`, inverseOperation: unknownDividend ? `${factor} × ${other}` : `${product} ÷ ${other}` });
      }
      // Large-number inverses, in the lesson's form: a small fact scaled by ten (6 × 6 = 36 → 60 × 6 = 360).
      const [equation, inverse, answer] = ([
        ["240 ÷ ? = 20", "240 ÷ 20", 12],
        ["70 × ? = 560", "560 ÷ 70", 8],
        ["450 ÷ 50 = ?", "450 ÷ 50", 9],
        ["60 × 7 = ?", "60 × 7", 420],
        ["90 × ? = 630", "630 ÷ 90", 7],
      ] as const)[variant]!;
      return typed("Use the inverse operation. Find the unknown.", answer, { type: "inverse_step_card", title: "Large-number inverse", equation, inverseOperation: inverse });
    }
    if (week === 4) {
      // L1 reorders factors, L2 judges and completes "a × b = a × (b − 1) + a", L3 doubles and halves.
      const factor = 2 * (2 + ((variant * 3 + lesson) % 5));
      const other = [5, 9, 7, 11, 13][(variant + lesson) % 5]!;
      const product = factor * other;
      if (lesson === 1) return typed("Complete the equivalent equation.", other, { type: "balance_equation_card", title: "Same value, different order", left: `${factor} × ${other}`, right: `? × ${factor}` });
      if (lesson === 2) {
        // As in the lesson: complete the relationship, or judge which statement is true or false.
        if (variant === 1) return choice(`Which statement about ${factor} × ${other} is true?`, `${factor} × ${other} = ${factor} × ${other - 1} + ${factor}`, [`${factor} × ${other} = ${factor} × ${other - 1}`, `${factor} × ${other} = ${factor} × ${other - 1} − ${factor}`], { type: "expression_flow", title: "True or false?", cards: [{ tokens: [String(factor), "×", String(other)] }] }, 2);
        if (variant === 3) return choice("Which statement is FALSE?", `${factor} × ${other} = ${factor} + ${other}`, [`${factor} × ${other} = ${other} × ${factor}`, `${factor} × ${other} = ${product}`], { type: "expression_flow", title: "Test the relationship", cards: [{ tokens: [String(factor), "×", String(other), "=", String(product)] }] }, 0);
        return typed("Make both sides equal.", factor, { type: "balance_equation_card", title: "Make it true", left: `${factor} × ${other}`, right: `${factor} × ${other - 1} + ?` });
      }
      return typed("Complete the equivalent multiplicative equation.", product / 2, { type: "balance_equation_card", title: "Same product, different form", left: `${factor} × ${other}`, right: `2 × ?` });
    }
    if (week === 5) {
      const a = 2 + (seed % 5);
      const b = 3 + (seed % 6);
      const c = 2 + ((seed + 2) % 5);
      // Rows never equal columns (a square looks the same turned), and answers do not climb in order.
      if (lesson === 1) {
        const rows = [3, 4, 6, 2, 5][variant]!;
        const columns = [7, 9, 4, 8, 6][variant]!;
        return typed("Turn the array. What product stays unchanged?", rows * columns, { type: "array", rows, columns, rotatable: true });
      }
      if (lesson === 3) {
        const quotient = [5, 2, 6, 3, 4][variant]!;
        const first = [2, 3, 2, 4, 3][variant]!;
        const second = [3, 2, 4, 2, 5][variant]!;
        const dividend = quotient * first * second;
        return typed("Work inside the brackets first. What is the value?", quotient, { type: "bracket_equation_card", title: "Division order matters", left: `(${dividend} ÷ ${first}) ÷ ${second}`, right: "?", bracketGroup: `${dividend} ÷ ${first}`, outsideFactor: `÷ ${second}` });
      }
      return typed("Regroup the factors and calculate the product.", a * b * c, { type: "expression_flow", title: "Properties of multiplication", cards: [{ tokens: [String(a), "×", String(b), "×", String(c)] }, { tokens: [String(a), "×", `(${b} × ${c})`], result: "?" }] });
    }
    if (week === 6) {
      // L1 splits it themselves; L2 builds from the ten fact; L3 finds the hidden part.
      const factor = ([[6, 8, 7, 9, 5], [12, 7, 9, 6, 8], [8, 6, 9, 7, 12]] as const)[lesson - 1]![variant]!;
      const extra = ([[3, 2, 5, 4, 3], [4, 6, 2, 5, 3], [5, 3, 4, 2, 6]] as const)[lesson - 1]![variant]!;
      const total = factor * (10 + extra);
      if (lesson === 1) {
        // The lesson's split array: ten columns in teal, the rest in violet. Most items ask for the whole.
        const splitArray = { type: "array" as const, rows: factor, columns: 10 + extra, splitAfterColumns: 10 };
        const part = (["total", "violet", "total", "teal", "total"] as const)[variant]!;
        if (part === "violet") return typed("How many dots are in the violet section?", factor * extra, splitArray);
        if (part === "teal") return typed("How many dots are in the teal section?", factor * 10, splitArray);
        return typed("Find the total number of dots in the split array.", total, splitArray);
      }
      if (lesson === 2) return typed("Use the ten fact to finish.", total, { type: "expression_flow", title: "Build from friendly numbers", cards: [{ tokens: [`${factor} × 10 = ${factor * 10}`, "so", `${factor} × ${10 + extra}`], result: "?" }] });
      return typed("Find the hidden part.", extra, { type: "expression_flow", title: "Find the hidden factor", cards: [{ tokens: [`${factor} × 10`, "+", `${factor} × ?`, "=", String(total)] }] });
    }
    const product = [24, 30, 36, 40, 48, 60][seed % 6]!;
    const pairs: Array<[number, number]> = [];
    for (let n = 1; n <= Math.sqrt(product); n += 1) if (product % n === 0) pairs.push([n, product / n]);
    if (lesson === 2) {
      // The bound is not a multiple, and the strip stops before it, so the answer is never shown.
      const base = [4, 5, 6][variant % 3]!;
      const multiple = base * (4 + variant);
      const bound = multiple - base + 1 + (variant % (base - 1));
      return typed(`What is the smallest multiple of ${base} greater than ${bound}?`, multiple, { type: "pattern_sequence_strip", title: `Multiples of ${base}`, terms: Array.from({ length: 4 }, (_, index) => String(base * (index + variant))).filter((term) => Number(term) > 0).concat("…") });
    }
    const missing = (variant + lesson) % pairs.length;
    const [left, right] = pairs[missing]!;
    // Lesson 3 (Find All Solutions) completes the whole tree, so it never repeats a Lesson 1 single pair.
    if (lesson === 3) {
      return typed("Complete the missing factor partner.", right, { type: "factor_pair_tree", title: `Every factor pair of ${product}`, product, pairs: pairs.map(([a, b], index) => ({ left: String(a), right: index === missing ? "?" : String(b) })) });
    }
    return typed(`What factor pairs with ${left} to make ${product}?`, right, { type: "factor_pair_tree", title: `Complete a factor pair of ${product}`, product, pairs: [{ left: String(left), right: "?" }] });
  }

  // Level 6 deliberately requires multi-step structure, changing representations
  // and generalisation; it is not a Level 5 bank with larger numbers.
  if (week === 1) {
    const start = 2 + (seed % 5);
    const step = 3 + ((lesson + variant) % 5);
    const stages = [1, 2, 3, 4].map((stage) => ({ label: `Stage ${stage}`, count: start + (stage - 1) * step, style: "tiles" as const }));
    return typed("Use the growth rule. How many tiles will Stage 7 contain?", start + 6 * step, { type: "growing_pattern", title: "Growing structure", stages });
  }
  if (week === 2) {
    if (lesson === 2) {
      const start = 0.4 + variant * 0.1; const step = 0.25;
      const values = [0, 1, 2, 3, 4].map((position) => Number((start + position * step).toFixed(2)));
      return typed("Continue the decimal pattern.", values[4]!, { type: "pattern_sequence_strip", title: `Add ${step} each time`, terms: values.map((value, index) => index === 4 ? "?" : String(value)) });
    }
    const start = 1 + (seed % 4);
    const numeratorStep = 1 + ((lesson + variant) % 3);
    const denominator = 4 + (variant % 3);
    return typed("Continue the rational-number pattern. Give the missing numerator.", start + 4 * numeratorStep, { type: "pattern_sequence_strip", title: `Denominator stays ${denominator}`, terms: [0, 1, 2, 3, 4].map((index) => index === 4 ? `?/${denominator}` : `${start + index * numeratorStep}/${denominator}`) });
  }
  if (week === 3) {
    const multiplier = 2 + ((lesson + variant) % 3);
    const add = 1 + (variant % 5);
    const inputs = [1, 2, 4];
    return typed("Transfer the rule to a new input. What is the output for input 7?", 7 * multiplier + add, { type: "input_output_table", title: `Multiply by ${multiplier}, then add ${add}`, pairs: inputs.map((input) => ({ input: String(input), output: String(input * multiplier + add) })) });
  }
  if (week === 4) {
    const input = 3 + (seed % 8);
    const multiply = 2 + (lesson % 3);
    const add = 4 + variant;
    return typed("Follow both steps of the algorithm. What is the output?", input * multiply + add, { type: "function_machine_card", title: "Multi-step machine", input: String(input), rule: `× ${multiply}, then + ${add}`, output: "?" });
  }
  if (week === 5 || week === 6) {
    const v = variant, a = 6 + v, b = 3 + v, c = 3;
    const expression = (text: string): Extract<NonNullable<TypedResponseQuestion["visual"]>, {type: "expression_flow"}> => ({type: "expression_flow", title: "Check the whole relationship", cards: [{tokens: [text]}]});
    const four = (prompt: string, answer: string, distractors: string[], evidence: string): MultipleChoiceQuestion => {
      const options = [...distractors]; options.splice(v % 4, 0, answer);
      return {kind: "multiple_choice", prompt, answer, options, visual: expression(evidence)};
    };
    if (week === 5) {
      if (lesson === 1) {
        if (v === 0) return typed("Work out the value.", (a+b)*c, expression(`(${a} + ${b}) × ${c} = ?`));
        if (v === 1) return typed("Work out the value without adding brackets.", a+b*c, expression(`${a} + ${b} × ${c} = ?`));
        if (v === 2) return typed("How much larger is the bracketed value?", (a+b)*c-(a+b*c), expression(`(${a} + ${b}) × ${c} and ${a} + ${b} × ${c}`));
        if (v === 3) return typed("Work out the value. Multiplication and division have equal priority.", a*4, expression(`${a*3} ÷ 3 × (2 + 2) = ?`));
        return four("Why do these expressions have different values?", "The brackets make the addition happen before multiplication.", ["Addition always happens before multiplication.", "The brackets mean multiply each number by itself.", "Multiplication is ignored when brackets appear."], `(${a} + ${b}) × ${c} and ${a} + ${b} × ${c}`);
      }
      if (lesson === 2) return four("Which placement of brackets makes the target?", `(${a} + ${b}) × ${c} − 2`, [`${a} + (${b} × ${c}) − 2`, `(${a} + ${b}) × (${c} − 2)`, `${a} + ${b} × (${c} − 2)`], `${a} + ${b} × ${c} − 2; target ${(a+b)*c-2}`);
      if (v === 4) return typed("Complete the equivalent expression.", b*c, expression(`(${a} + ${b}) × ${c} = ${a} × ${c} + ?`));
      return four("Which expression has the same value?", `${a} × ${c} + ${b} × ${c}`, [`${a} × ${c} + ${b}`, `${a} + ${b} × ${c}`, `(${a} + ${b}) + ${c}`], `(${a} + ${b}) × ${c}`);
    }
    const x=8+v, add=4+v, total=(x+add)*3;
    if (lesson === 1) {
      if (v === 4) return four("Which first step helps find the unknown?", "Divide both sides by 3.", ["Subtract the number inside the brackets first.", "Multiply both sides by 3.", "Subtract 3 from both sides."], `(? + ${add}) × 3 = ${total}`);
      return typed("Find the unknown inside the brackets.", x, expression(v%2 ? `(? − ${add}) × 4 = ${(x-add)*4}` : `(? + ${add}) × 3 = ${total}`));
    }
    if (lesson === 2) return typed("Find the unknown. Both sides must have the same value.", x, expression(v%2 ? `${total-7} + 7 = 3 × (? + ${add})` : `3 × (? + ${add}) = ${total-9} + 9`));
    const target=30+v*3, av=6+v, bv=target-3*av;
    if (v%2) return typed(`A is ${av}. What is B?`, bv, expression(`3 × A + B = ${target}`));
    return four("Which pair makes the equation true?", `A = ${av}, B = ${bv}`, [`A = ${av+1}, B = ${bv}`, `A = ${av}, B = ${bv+3}`, `A = ${av-1}, B = ${bv-3}`], `3 × A + B = ${target}`);
  }
  const input = 2 + (seed % 8);
  const gate = 3 + (lesson % 4);
  return typed("Follow the gate algorithm and record the final output.", (input + gate) * 2 - 1, { type: "expression_flow", title: "Number gatekeeper", cards: [{ label: "Start", tokens: [String(input)] }, { label: "Gate 1", tokens: [String(input), "+", String(gate)], result: String(input + gate) }, { label: "Gate 2", tokens: [String(input + gate), "×", "2", "−", "1"], result: "?" }] });
}

function buildTask(level: PatternQuizLevel, week: number, lesson: number, variant: number): PracticeTask {
  const question = sequenceQuestion(level, week, lesson, variant);
  const options = question.kind === "multiple_choice" ? question.options.map((label, index) => ({ id: String(index), label })) : undefined;
  const correctIndex = question.kind === "multiple_choice" ? question.options.indexOf(question.answer) : -1;
  const position = (lesson - 1) * 5 + variant;
  const accessible = level === 3 ? 5 : level === 4 ? 4 : level === 5 ? 3 : 2;
  const moderate = level === 3 ? 7 : 7;
  const difficulty = position < accessible ? "easy" : position < accessible + moderate ? "medium" : "hard";
  return {
    kind: "patternPeaksQuestion",
    prompt: question.prompt,
    speakText: `${question.prompt}${/[.!?]$/.test(question.prompt) ? "" : "."} ${question.kind === "multiple_choice" ? `Options: ${question.options.join(", ")}.` : "Type the missing value in the question mark."}`,
    target: Number(question.answer) || 1,
    question,
    answerCount: question.kind === "typed_response" ? Number(question.answer) : undefined,
    options,
    correctOptionIds: correctIndex >= 0 ? [String(correctIndex)] : undefined,
    feedback: {
      // Lesson titles are verbs ("Use factor clues"), so a sentence built from one read "You used use ..." (PP5-17).
      // Level 4 keeps its line until its own audit: two of its Week 6 and Week 7 questions are the same
      // question and differ only in this line (reported for the Level 4 audit).
      correct: level === 4 ? `Correct. You used ${PATTERN_PEAKS_PROGRAMS[`Year ${level}` as PatternPeaksYearLabel][week - 1]!.lessons[lesson - 1]!.title.toLowerCase()} accurately.` : "Correct!",
      wrong: "Check the complete relationship, then test the rule one step at a time.",
    },
    difficulty,
  };
}

export function getPatternPeaksWeeklyQuizTasks(level: number, week: number): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 3 || level > 6 || !Number.isInteger(week) || week < 1 || week > 7) return null;
  return [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => buildTask(level as PatternQuizLevel, week, lesson, variant)),
  );
}

export const PATTERN_PEAKS_WEEKLY_QUIZ_FORMS = ([3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5, 6, 7].map((week) => ({ level, week, tasks: getPatternPeaksWeeklyQuizTasks(level, week)! })),
);
