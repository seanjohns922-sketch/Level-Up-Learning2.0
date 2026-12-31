import { quizAttemptRound } from "@/lib/weekly-quiz-contract";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { MultipleChoiceQuestion, TypedResponseQuestion } from "@/data/activities/year2/lessonEngine";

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

// One equation on the lessons' expression card, with nothing beside it: no inverse, no step.
function equationCard(title: string, equation: string): TypedResponseQuestion["visual"] {
  return { type: "expression_flow", title, cards: [{ tokens: equation.split(" ") }] };
}

function trueFalse(prompt: string, holds: boolean, visual: MultipleChoiceQuestion["visual"]): MultipleChoiceQuestion {
  return { kind: "multiple_choice", prompt, answer: holds ? "True" : "False", options: ["True", "False"], visual };
}

/** [shift] (Level 4): a later attempt's own numbers and order (L4-ALL-J01); 0 is the fixed quiz. */
function sequenceQuestion(level: PatternQuizLevel, week: number, lesson: number, variant: number, shift = 0): PatternQuestion {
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
    // Each lesson's five questions test that lesson's own form, and no card names the method.
    const slot = (lesson - 1) * 5 + variant;
    const spread = (size: number, stride: number, offset: number) => ((slot + shift) * stride + offset + week) % size;
    // A later attempt also takes each lesson's listed facts in another order (the same five, so no fact repeats another lesson's).
    const listed = (variant + shift) % 5;
    // The "?" is the answer box, and it names the side the child is solving as the mystery side.
    const sides = (title: string, left: string, right: string) => ({ type: "unknown_tile_equation" as const, title, left, right, unknownSymbol: "?" });
    // The quiz card hides the inverse calculation; it is kept so the marked answer can be checked.
    const inverse = (title: string, equation: string, inverseOperation: string) => ({ type: "inverse_step_card" as const, title, equation, inverseOperation });
    if (week <= 3) {
      const a = 45 + spread(90, 37, 11);
      const unknown = 18 + spread(55, 23, 5);
      const total = a + unknown;
      if (week === 1) {
        if (lesson === 1) {
          // The unknown moves around one equation: ? + K = T, T = K + ?, K + ? = T.
          const [left, right] = ([[`? + ${a}`, String(total)], [String(total), `${a} + ?`], [`${a} + ?`, String(total)]] as const)[variant % 3]!;
          return typed("What number makes both sides equal?", unknown, sides("Balance the equation", left, right));
        }
        if (lesson === 2) {
          // The complete side never shares a number with the unknown side, so nothing can be copied across.
          let c = 20 + spread(30, 13, 7);
          while (c === unknown || c === a || total - c === unknown || total - c === a) c += 1;
          return typed("What number makes both sides equal?", total - c, sides("Both sides must have the same value", `${a} + ${unknown}`, `${c} + ?`));
        }
        // True, False or Repair: judge two equations (one true, one false), then repair three false ones.
        const subtraction = variant === 0 || variant === 3;
        if (variant <= 1) {
          const equation = subtraction
            ? { left: `${total} − ${unknown}`, right: `${total - 10} − ${unknown - 10}`, holds: true }
            : { left: `${a} + ${unknown}`, right: `${a + 5} + ${unknown + 5}`, holds: false };
          return trueFalse("Is this equation true or false?", equation.holds, { type: "balance_equation_card", title: "True or false?", left: equation.left, right: equation.right });
        }
        // Repair: the student's last number is ten too big.
        const c = 20 + spread(30, 13, 7);
        const [left, whole, answer] = subtraction ? [`${total} − ${a}`, c + unknown, c] : [`${a} + ${unknown}`, c, total - c];
        const sign = subtraction ? "−" : "+";
        return typed(`A student wrote ${left} = ${whole} ${sign} ${answer + 10}. That is false. What should the last number be?`, answer, sides("Repair the equation", left, `${whole} ${sign} ?`));
      }
      if (week === 2) {
        if (lesson === 1) {
          const b = 12 + spread(30, 7, 2);
          return typed("Find the missing addend.", unknown, sides("Three addends", `${a} + ${b} + ?`, String(total + b)));
        }
        if (lesson === 2) {
          // The unknown changes position each time, as it does in the lesson.
          const c = 20 + spread(30, 13, 7);
          const forms: Array<[string, string, number]> = [
            [String(total), `? + ${a}`, unknown],
            [`${a} + ?`, String(total), unknown],
            ["?", `${a} + ${unknown}`, total],
            [`${c} + ${total - c}`, `${a} + ?`, unknown],
            [`? + ${a}`, String(total), unknown],
          ];
          const [left, right, answer] = forms[variant]!;
          return typed("Find the unknown.", answer, sides("Find the unknown", left, right));
        }
        const known = 100 + spread(90, 31, 4);
        return typed("Find the unknown. Check that it makes both sides equal.", unknown, inverse("Prove the missing value", `${known} + ? = ${known + unknown}`, `${known + unknown} − ${known}`));
      }
      if (lesson === 1) {
        // Missing Parts: an unknown whole or an unknown part.
        return variant % 2 === 0
          ? typed("Find the missing whole.", total, sides("Subtraction unknown", `? − ${a}`, String(unknown)))
          : typed("Find the missing part.", unknown, sides("Subtraction unknown", `${total} − ?`, String(a)));
      }
      if (lesson === 2) return typed("Find the missing part.", unknown, inverse("Subtraction unknown", `${total} − ? = ${a}`, `${total} − ${a}`));
      // Diagnose the Difference: the student added instead of subtracting, or slipped by ten.
      const studentValue = variant % 2 === 0 ? total + a : unknown + 10;
      return typed(`A student says the ? in ${total} − ? = ${a} is ${studentValue}. What is the correct value?`, unknown, sides("Check the student's answer", `${total} − ?`, String(a)));
    }
    if (week === 4) {
      const values = [12 + spread(19, 7, 0), 21 + spread(19, 11, 3), 13 + spread(19, 5, 9)] as const;
      const [x, y, z] = values;
      if (lesson === 1) {
        // Reordering is the skill, so the moved addend is meant to be read from the other side.
        const forms: Array<[string, string, number]> = [
          [`${x} + ${y}`, `${y} + ?`, x],
          [`${x} + ${y}`, `? + ${x}`, y],
          [`? + ${z}`, `${z} + ${x}`, x],
          [`${x} + ${y} + ${z}`, `${z} + ? + ${y}`, x],
          [`${y} + ${z} + ${x}`, `${x} + ${y} + ?`, z],
        ];
        const [left, right, answer] = forms[variant]!;
        return typed("What number makes both sides equal?", answer, sides("Equivalent additions", left, right));
      }
      if (lesson === 2) {
        // The bracket moves either way, as in the lesson.
        return variant % 2 === 0
          ? typed("What number makes both sides equal?", y + z, sides("Equivalent additions", `(${x} + ${y}) + ${z}`, `${x} + ?`))
          : typed("What number makes both sides equal?", x + y, sides("Equivalent additions", `${x} + (${y} + ${z})`, `? + ${z}`));
      }
      const missing = 8 + spread(27, 10, 4);
      return typed("What number makes both sides equal?", missing, sides("Equivalent expressions", `${x} + ${y}`, `${x + y + missing} − ?`));
    }
    const groups = 3 + spread(7, 3, 0);
    const factCard = (title: string, known: Array<[number, number]>, target: [number, number]) => ({
      type: "expression_flow" as const,
      title,
      cards: [...known.map(([p, q]) => ({ tokens: [String(p), "×", String(q)], result: String(p * q) })), { tokens: [String(target[0]), "×", String(target[1])], result: "?" }],
    });
    if (week === 5) {
      if (lesson === 1) {
        // Read the Array: the turned fact of an array, or one more column than a known fact.
        // The facts are listed so that no Week 5 item repeats another's fact or answer.
        const [rows, columns] = ([[4, 7], [6, 4], [8, 6], [7, 8], [9, 5]] as const)[listed]!;
        if (variant % 2 === 0) return typed(`The array shows ${rows} rows of ${columns}. What is the product of ${columns} × ${rows}?`, rows * columns, { type: "array", rows, columns });
        return typed(`${rows} × ${columns} = ${rows * columns}. The array has one more column. What is the product of ${rows} × ${columns + 1}?`, rows * (columns + 1), { type: "array", rows, columns: columns + 1, splitAfterColumns: columns });
      }
      if (lesson === 2) {
        // Connect Related Facts: no route is named. None of these facts (either way round) is a
        // Week 5 Lesson 1 or Week 7 Lesson 1 fact.
        const [rows, columns] = ([[6, 9], [7, 6], [9, 7], [9, 4], [7, 3]] as const)[listed]!;
        return typed(`Use a fact you know to work out the product of ${rows} × ${columns}.`, rows * columns, { type: "array", rows, columns });
      }
      // Reveal the Division Facts: the known product is the skill, so it stays on the card.
      const knownFactor = [4, 6, 7, 9][Math.floor((slot + shift) / 4) % 4]!;
      const product = knownFactor * groups;
      return typed(`Use the related fact to work out ${product} ÷ ${knownFactor}.`, groups, { type: "inverse_step_card", title: "Related facts", equation: `${knownFactor} × ${groups} = ${product}`, inverseOperation: `${product} ÷ ${knownFactor}` });
    }
    // Week 6 derives sixes from threes, sevens from fives and twos, and nines from tens: the known
    // fact is the skill, so its card stays, but no title or note names the step to take.
    if (week === 6) {
      const known: Array<[number, number]> = lesson === 1 ? [[3, groups]] : lesson === 2 ? [[5, groups], [2, groups]] : [[10, groups]];
      const target = [6, 7, 9][lesson - 1]!;
      return typed("Use the known fact to work out the product.", target * groups, factCard(known.length > 1 ? "Known facts" : "Known fact", known, [target, groups]));
    }
    if (lesson === 1) {
      // Choose the Best Known Fact: facts Week 6 never asks. Typed items leave the route to the child;
      // the two choice items offer three routes that all work and ask which is most efficient.
      const routes: Array<{ fact: [number, number]; best?: string; others?: [string, string] }> = [
        { fact: [8, 6] },
        { fact: [8, 7], best: "Double 4 × 7", others: ["5 × 7 + 3 × 7", "Add 7 eight times"] },
        { fact: [7, 7] },
        { fact: [9, 8], best: "10 × 8 − 8", others: ["5 × 8 + 4 × 8", "Add 8 nine times"] },
        { fact: [6, 6] },
      ];
      const route = routes[listed]!;
      const card = { type: "expression_flow" as const, title: "Multiplication fact", cards: [{ tokens: [String(route.fact[0]), "×", String(route.fact[1])] }] };
      if (route.best && route.others) return choice(`All three ways work. Which is the most efficient way to work out ${route.fact[0]} × ${route.fact[1]}?`, route.best, route.others, card, variant);
      return typed("Work out the product.", route.fact[0] * route.fact[1], factCard("Multiplication fact", [], route.fact));
    }
    const factor = [3, 4, 6, 7, 8][listed]!;
    if (lesson === 2) return typed("Use the known fact to work out the product.", factor * groups * 10, factCard("Known fact", [[factor, groups]], [factor, groups * 10]));
    // Split the larger factor: the split is what the child has to find, so no parts are shown.
    const twoDigit = 21 + spread(9, 2, 0);
    return typed("Work it out in your head.", factor * twoDigit, factCard("Mental multiplication", [], [factor, twoDigit]));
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
        return typed(unknownProduct ? "Find the missing product." : "Find the unknown factor.", unknownProduct ? product : factor, equationCard(unknownProduct ? "Unknown product" : "Unknown factor", unknownProduct ? `${factor} × ${other} = ?` : `? × ${other} = ${product}`));
      }
      if (lesson === 2) {
        const unknownDividend = variant % 2 === 1;
        return typed(unknownDividend ? "Find the unknown dividend." : "Find the unknown divisor.", unknownDividend ? product : factor, equationCard(unknownDividend ? "Unknown dividend" : "Unknown divisor", unknownDividend ? `? ÷ ${other} = ${factor}` : `${product} ÷ ? = ${other}`));
      }
      // Large-number inverses, in the lesson's form: a small fact scaled by ten (6 × 6 = 36 → 60 × 6 = 360).
      const [equation, answer] = ([
        ["240 ÷ ? = 20", 12],
        ["70 × ? = 560", 8],
        ["450 ÷ 50 = ?", 9],
        ["60 × 7 = ?", 420],
        ["90 × ? = 630", 7],
      ] as const)[variant]!;
      return typed("Use the inverse operation. Find the unknown.", answer, equationCard("Large-number inverse", equation));
    }
    if (week === 4) {
      // L1 reorders factors, L2 judges and completes "a × b = a × (b − 1) + a", L3 doubles and halves.
      const factor = 2 * (2 + ((variant * 3 + lesson) % 5));
      const other = [5, 9, 7, 11, 13][(variant + lesson) % 5]!;
      const product = factor * other;
      if (lesson === 1) return typed("Complete the equivalent equation.", other, equationCard("Same value, different order", `${factor} × ${other} = ? × ${factor}`));
      if (lesson === 2) {
        // As in the lesson: complete the relationship, or judge which statement is true or false.
        if (variant === 1) return choice(`Which statement about ${factor} × ${other} is true?`, `${factor} × ${other} = ${factor} × ${other - 1} + ${factor}`, [`${factor} × ${other} = ${factor} × ${other - 1}`, `${factor} × ${other} = ${factor} × ${other - 1} − ${factor}`], { type: "expression_flow", title: "True or false?", cards: [{ tokens: [String(factor), "×", String(other)] }] }, 2);
        if (variant === 3) return choice("Which statement is FALSE?", `${factor} × ${other} = ${factor} + ${other}`, [`${factor} × ${other} = ${other} × ${factor}`, `${factor} × ${other} = ${product}`], { type: "expression_flow", title: "Test the relationship", cards: [{ tokens: [String(factor), "×", String(other), "=", String(product)] }] }, 0);
        return typed("Make both sides equal.", factor, equationCard("Make it true", `${factor} × ${other} = ${factor} × ${other - 1} + ?`));
      }
      return typed("Complete the equivalent multiplicative equation.", product / 2, equationCard("Same product, different form", `${factor} × ${other} = 2 × ?`));
    }
    if (week === 5) {
      const a = 2 + (seed % 5);
      const b = 3 + (seed % 6);
      const c = 2 + ((seed + 2) % 5);
      // Rows never equal columns (a square looks the same turned), and answers do not climb in order.
      if (lesson === 1) {
        const rows = [3, 4, 6, 2, 5][variant]!;
        const columns = [7, 9, 4, 8, 6][variant]!;
        // No-help quiz: no "3 rows of 7" count under the array (PP5-04); the child counts it.
        return typed("Turn the array. What product stays unchanged?", rows * columns, { type: "array", rows, columns, rotatable: true, noHelp: true });
      }
      if (lesson === 3) {
        const quotient = [5, 2, 6, 3, 4][variant]!;
        const first = [2, 3, 2, 4, 3][variant]!;
        const second = [3, 5, 4, 2, 5][variant]!; // the quotient is never a number on the card
        const dividend = quotient * first * second;
        return typed("Work inside the brackets first. What is the value?", quotient, equationCard("Division order matters", `(${dividend} ÷ ${first}) ÷ ${second} = ?`));
      }
      return typed("Regroup the factors and calculate the product.", a * b * c, { type: "expression_flow", title: "Properties of multiplication", cards: [{ tokens: [String(a), "×", String(b), "×", String(c)] }, { tokens: [String(a), "×", `(${b} × ${c})`], result: "?" }] });
    }
    if (week === 6) {
      // L1 splits it themselves; L2 builds from the ten fact; L3 finds the hidden part.
      const factor = ([[6, 8, 7, 9, 5], [12, 7, 9, 6, 8], [8, 6, 9, 7, 12]] as const)[lesson - 1]![variant]!;
      const extra = ([[3, 2, 5, 4, 3], [4, 6, 2, 5, 3], [5, 3, 4, 2, 6]] as const)[lesson - 1]![variant]!;
      const total = factor * (10 + extra);
      if (lesson === 1) {
        // The lesson's split array. No-help quiz: it arrives whole, with no part products or equation,
        // and the child cuts it after ten columns, as the lesson taught. Most items ask for the whole;
        // the parts are named by where they sit, not by colour (PP5-16).
        const splitArray = { type: "array" as const, rows: factor, columns: 10 + extra, splitAfterColumns: 10, noHelp: true };
        const part = (["total", "second", "total", "first", "total"] as const)[variant]!;
        if (part === "second") return typed("Cut the array after 10 columns. How many dots are in the second part?", factor * extra, splitArray);
        if (part === "first") return typed("Cut the array after 10 columns. How many dots are in the first part?", factor * 10, splitArray);
        return typed("Cut the array after 10 columns. How many dots are in the whole array?", total, splitArray);
      }
      if (lesson === 2) return typed("Use the ten fact to finish.", total, { type: "expression_flow", title: "Build from friendly numbers", cards: [{ tokens: [`${factor} × 10 = ${factor * 10}`, "so", `${factor} × ${10 + extra}`], result: "?" }] });
      return typed("Find the hidden part.", extra, { type: "expression_flow", title: "Find the hidden factor", cards: [{ tokens: [`${factor} × 10`, "+", `${factor} × ?`, "=", String(total)] }] });
    }
    const product = [24, 30, 36, 40, 48, 60][seed % 6]!;
    const pairs: Array<[number, number]> = [];
    for (let n = 1; n <= Math.sqrt(product); n += 1) if (product % n === 0) pairs.push([n, product / n]);
    if (lesson === 2) {
      // The lesson's two clue cards. The bound is not a multiple, and no multiples are listed.
      const base = [4, 5, 6][variant % 3]!;
      const multiple = base * (4 + variant);
      const bound = multiple - base + 1 + (variant % (base - 1));
      return typed(`What is the smallest multiple of ${base} greater than ${bound}?`, multiple, { type: "expression_flow", title: "Use both clues", cards: [{ label: "Clue 1", tokens: ["multiple", "of", String(base)] }, { label: "Clue 2", tokens: ["value", ">", String(bound)] }] });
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
  // Week 7 — The Number Gatekeeper: every question is a real yes/no gate, as in the lessons. The gate
  // shows its question and both exits but never which exit a number takes.
  const d = [3, 4, 6, 9, 4][variant]!;
  const gate = (input: string | number, extra: Partial<Extract<NonNullable<TypedResponseQuestion["visual"]>, { type: "decision_path_card" }>> = {}) =>
    ({ type: "decision_path_card" as const, title: "The Gatekeeper", input: String(input), decision: `Multiple of ${d}?`, passLabel: `÷ ${d}`, failLabel: "− 1", compact: true, ...extra });
  if (lesson === 1) {
    // Follow the Gate: multiples and non-multiples in turn, so the exit has to be decided each time.
    const input = variant % 2 === 0 ? d * (5 + variant) : d * (4 + variant) + 1 + (variant % 3);
    const output = input % d === 0 ? input / d : input - 1;
    if (variant === 4) return choice(`Which exit does ${input} take at the gate?`, input % d === 0 ? `Yes exit: ÷ ${d}` : "No exit: − 1", [input % d === 0 ? "No exit: − 1" : `Yes exit: ÷ ${d}`, "It stays at the gate"], gate(input), variant);
    return typed(`Trace ${input} through the gate. What number comes out?`, output, gate(input));
  }
  if (lesson === 2) {
    // Debug the Gate: a multiple of d went down the No exit; the right output is typed.
    const multiple = d * (6 + variant);
    if (variant === 3) return choice(`The gate output ${multiple - 1} for ${multiple}. What went wrong?`, "It took the No exit by mistake", ["It took the Yes exit by mistake", "Nothing went wrong at all"], gate(multiple, { title: "Gate malfunction", failOutput: String(multiple - 1), activeBranch: "fail" }), variant);
    // The wrong output shows on the No exit; the child decides which exit was right.
    return typed(`The gate sent ${multiple} down the wrong exit. What number should come out?`, multiple / d, gate(multiple, { title: "Gate malfunction", failOutput: String(multiple - 1) }));
  }
  // Program the Gate: pick the rule that lets only the right numbers through, then use it. A blocked
  // number comes out as nothing ("—"), not "?".
  if (variant % 2 === 1) return choice(`The gate must let through only numbers in the ${d} times table. Which question should it ask?`, `Multiple of ${d}?`, [`Factor of ${d}?`, `Bigger than ${d}?`], gate("?", { title: "Program the gate", decision: "? ? ?", passLabel: "let through", failLabel: "block", failOutput: "—" }), variant);
  const sample = d * (7 + variant);
  return typed(`The gate lets multiples of ${d} through and divides them by ${d}. ${sample} arrives. What comes out?`, sample / d, gate(sample, { title: "Your gate", failLabel: "block", failOutput: "—" }));
}

// Level 4 weeks are about equations and facts, not rules, so each week gets its own next step (PP4-24).
const LEVEL4_WRONG_FEEDBACK = [
  "Work out the complete side first, then find what the other side still needs.",
  "Add the numbers you know, then find how much more reaches the total.",
  "Use addition to undo the subtraction, then check that both sides match.",
  "Changing the order or grouping of the addends keeps the total the same.",
  "Use a multiplication fact you know, then check it with the related fact.",
  "Start from the known fact, then double it, add the parts or take away one group.",
  "Start from a fact you know well, then adjust it one step at a time.",
] as const;

function buildTask(level: PatternQuizLevel, week: number, lesson: number, variant: number, shift = 0): PracticeTask {
  const question = sequenceQuestion(level, week, lesson, variant, shift);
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
      correct: "Correct!",
      wrong: (level === 4 ? LEVEL4_WRONG_FEEDBACK[week - 1] : undefined) ?? "Check the complete relationship, then test the rule one step at a time.",
    },
    difficulty,
  };
}

/**
 * A week's quiz. [attempt] (Level 4, L4-ALL-J01): each later attempt has its own numbers, the same on every
 * build of that attempt; attempt 0 is the fixed quiz that tests, teacher review and the other levels use.
 */
export function getPatternPeaksWeeklyQuizTasks(level: number, week: number, attempt = 0): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 3 || level > 6 || !Number.isInteger(week) || week < 1 || week > 7) return null;
  const shift = level === 4 ? quizAttemptRound(attempt) : 0;
  return [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => buildTask(level as PatternQuizLevel, week, lesson, variant, shift)),
  );
}

export const PATTERN_PEAKS_WEEKLY_QUIZ_FORMS = ([3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5, 6, 7].map((week) => ({ level, week, tasks: getPatternPeaksWeeklyQuizTasks(level, week)! })),
);
