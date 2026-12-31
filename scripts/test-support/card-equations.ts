// Recomputes a typed answer from the equation printed on its card. The answer is put in place of
// the unknown and every complete equation on the card must then hold, so a quiz can never mark
// "56 ÷ 8 = 112 ÷ ?" with 14 (the right answer is 16).

type Card = { tokens?: string[]; result?: string };
type EquationVisual = {
  type?: string;
  left?: string;
  right?: string;
  equation?: string;
  cards?: Card[];
};

const UNKNOWNS = /\?|□|▢/g;
const HAS_UNKNOWN = /\?|□|▢/;

/** Evaluates + − × ÷ and brackets over whole numbers and decimals; null if the text is not pure arithmetic. */
export function evaluateArithmetic(text: string): number | null {
  const source = text.replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (!source || !/^[\d.+\-*/()]+$/.test(source)) return null;
  let index = 0;
  const peek = () => source[index];
  const number = (): number | null => {
    if (peek() === "(") {
      index += 1;
      const inner = sum();
      if (inner === null || peek() !== ")") return null;
      index += 1;
      return inner;
    }
    const match = /^\d+(\.\d+)?/.exec(source.slice(index));
    if (!match) return null;
    index += match[0].length;
    return Number(match[0]);
  };
  const product = (): number | null => {
    let value = number();
    while (value !== null && (peek() === "*" || peek() === "/")) {
      const op = source[index++];
      const next = number();
      if (next === null) return null;
      value = op === "*" ? value * next : value / next;
    }
    return value;
  };
  const sum = (): number | null => {
    let value = product();
    while (value !== null && (peek() === "+" || peek() === "-")) {
      const op = source[index++];
      const next = product();
      if (next === null) return null;
      value = op === "+" ? value + next : value - next;
    }
    return value;
  };
  const value = sum();
  return value !== null && index === source.length ? value : null;
}

/** The equations a card prints, each as its list of sides ("a = b = c" has three). */
export function cardEquations(visual: unknown): string[] {
  const card = (visual ?? {}) as EquationVisual;
  if (card.type === "balance_equation_card" || card.type === "bracket_equation_card" || card.type === "unknown_tile_equation") {
    return card.left !== undefined && card.right !== undefined ? [`${card.left} = ${card.right}`] : [];
  }
  if (card.type === "inverse_step_card") return card.equation ? [card.equation] : [];
  if (card.type === "expression_flow") {
    return (card.cards ?? []).flatMap((item) => {
      const tokens = [...(item.tokens ?? []), ...(item.result !== undefined ? ["=", item.result] : [])];
      // A token can hold a whole fact ("6 × 10 = 60"), and "so" joins two statements on one card.
      return tokens.join(" ").split(/\bso\b/).map((part) => part.trim()).filter((part) => part.includes("="));
    });
  }
  return [];
}

/**
 * The printed equations that do not hold once the answer replaces the unknown. Equations with words
 * or letters are left alone; every equation on the card that is pure arithmetic is checked.
 */
export function falseCardEquations(visual: unknown, answer: string): string[] {
  return cardEquations(visual).filter((equation) => {
    const filled = equation.replace(UNKNOWNS, `(${answer})`);
    const sides = filled.split("=").map(evaluateArithmetic);
    if (sides.length < 2 || sides.some((side) => side === null)) return false;
    return sides.some((side) => Math.abs(side! - sides[0]!) > 1e-9);
  });
}

/** Whether the card prints at least one equation that the answer can be checked against. */
export function hasCheckableEquation(visual: unknown, answer: string): boolean {
  return cardEquations(visual).some((equation) => {
    if (!HAS_UNKNOWN.test(equation)) return false;
    return equation.replace(UNKNOWNS, `(${answer})`).split("=").every((side) => evaluateArithmetic(side) !== null);
  });
}

/** One step of a rule as printed on a card: "× 3", "+ 8", "halve it", "add 1", "Multiply by 4". */
export function applyStep(value: number, step: string): number | null {
  const text = step.replace(/^(yes|no):\s*/i, "").trim().toLowerCase();
  if (/^halve/.test(text)) return value / 2;
  if (/^double/.test(text)) return value * 2;
  const worded = /^(add|subtract|take away|multiply by|divide by)\s+(\d+(?:\.\d+)?)$/.exec(text);
  if (worded) {
    const n = Number(worded[2]);
    return { add: value + n, subtract: value - n, "take away": value - n, "multiply by": value * n, "divide by": value / n }[worded[1] as "add"]!;
  }
  return /^[+\-−×÷]/.test(text) ? evaluateArithmetic(`(${value}) ${text}`) : null;
}

/** Applies a rule of one or more steps ("× 3, then + 8"); null if any step is not understood. */
export function applyRule(value: number, rule: string): number | null {
  return rule.split(/,?\s*then\s*/i).reduce<number | null>((current, step) => (current === null ? null : applyStep(current, step)), value);
}

type Term = { value: number; suffix: string };
const readTerm = (term: string): Term | null => {
  const match = /^(-?\d+(?:\.\d+)?)(\/\d+)?$/.exec(term.trim());
  return match ? { value: Number(match[1]), suffix: match[2] ?? "" } : null;
};

/** Fills the "?" in a strip of terms that grow by one step (a common difference, or a common ratio). */
function continueStrip(terms: string[]): number | null {
  const missing = terms.findIndex((term) => term.includes("?"));
  if (missing < 0) return null;
  const known = terms.map((term, index) => ({ index, term: readTerm(term) })).filter((item): item is { index: number; term: Term } => item.term !== null);
  if (known.length < 2) return null;
  const [first, second] = known;
  const gap = second!.index - first!.index;
  const difference = (second!.term.value - first!.term.value) / gap;
  const ratio = (second!.term.value / first!.term.value) ** (1 / gap);
  const fits = (rule: (index: number) => number) => known.every(({ index, term }) => Math.abs(rule(index) - term.value) < 1e-9);
  const arithmetic = (index: number) => first!.term.value + (index - first!.index) * difference;
  const geometric = (index: number) => first!.term.value * ratio ** (index - first!.index);
  if (fits(arithmetic)) return arithmetic(missing);
  if (fits(geometric)) return geometric(missing);
  return null;
}

type AnyCard = {
  type?: string;
  rows?: number;
  columns?: number;
  product?: number;
  pairs?: Array<{ left?: string; right?: string; input?: string; output?: string }>;
  input?: string;
  rule?: string;
  title?: string;
  terms?: string[];
  stages?: Array<{ count: number }>;
  passLabel?: string;
  failLabel?: string;
  decision?: string;
  activeBranch?: "pass" | "fail";
  cards?: Card[];
};

/**
 * Works out a typed answer from the card and prompt alone, without the answer key, or returns
 * null when the card does not decide it. The caller compares this with the marked answer.
 */
export function recomputeTypedAnswer(prompt: string, visual: unknown, answer: string): number | null {
  const card = (visual ?? {}) as AnyCard;
  const promptNumber = (pattern: RegExp) => {
    const match = pattern.exec(prompt);
    return match ? Number(match[1]) : null;
  };
  const holds = falseCardEquations(visual, answer).length === 0;
  if (card.type === "inverse_step_card") {
    // The inverse operation printed under the equation is the calculation that finds the unknown.
    const inverse = evaluateArithmetic((visual as { inverseOperation?: string }).inverseOperation ?? "");
    if (inverse !== null) return holds ? inverse : Number.NaN;
  }
  if (hasCheckableEquation(visual, answer)) {
    // The answer is right only if every equation holds with it; report it back unchanged when it does.
    return holds ? Number(answer) : Number.NaN;
  }
  // "What is the smallest multiple of 4 greater than 13?" is worked out from the prompt, whatever the
  // card (a strip of multiples, or the two clue cards).
  const multipleAbove = /smallest multiple of (\d+) greater than (\d+)/.exec(prompt);
  if (multipleAbove) {
    const base = Number(multipleAbove[1]);
    return (Math.floor(Number(multipleAbove[2]) / base) + 1) * base;
  }
  switch (card.type) {
    case "array": {
      const split = (visual as { splitAfterColumns?: number }).splitAfterColumns;
      // The parts were named by colour, then (Level 5, PP5-16) by where they sit: "first part", "second part".
      if (split && /teal section|first part/i.test(prompt)) return card.rows! * split;
      if (split && /violet section|second part/i.test(prompt)) return card.rows! * (card.columns! - split);
      return /product|total number of dots|dots are in the whole array/i.test(prompt) ? card.rows! * card.columns! : null;
    }
    case "factor_pair_tree": {
      const open = card.pairs?.find((pair) => pair.left === "?" || pair.right === "?");
      if (!open || !card.product) return null;
      return card.product / Number(open.left === "?" ? open.right : open.left);
    }
    case "function_machine_card":
      return applyRule(Number(card.input), card.rule ?? "");
    case "decision_path_card": {
      // A quiz card may leave the path unlit (deciding is the skill): the audit decides "even?" and
      // "Multiple of n?" itself.
      const multipleOf = /^Multiple of (\d+)\?$/i.exec(card.decision ?? "");
      const branch = card.activeBranch
        ?? (/\beven\?$/i.test(card.decision ?? "") ? (Number(card.input) % 2 === 0 ? "pass" : "fail")
        : multipleOf ? (Number(card.input) % Number(multipleOf[1]) === 0 ? "pass" : "fail") : null);
      if (!branch) return null;
      return applyStep(Number(card.input), (branch === "pass" ? card.passLabel : card.failLabel) ?? "");
    }
    case "input_output_table": {
      const input = promptNumber(/input (\d+)/i);
      if (input === null || !card.title) return null;
      const ruleHolds = (card.pairs ?? []).every((pair) => applyRule(Number(pair.input), card.title!) === Number(pair.output));
      return ruleHolds ? applyRule(input, card.title) : Number.NaN;
    }
    case "growing_pattern": {
      const stage = promptNumber(/Stage (\d+)/);
      const counts = (card.stages ?? []).map((item) => item.count);
      if (stage === null || counts.length < 2) return null;
      const step = counts[1]! - counts[0]!;
      return counts.every((count, index) => count === counts[0]! + index * step) ? counts[0]! + (stage - 1) * step : Number.NaN;
    }
    case "pattern_sequence_strip":
      return continueStrip(card.terms ?? []);
    case "expression_flow": {
      const lines = (card.cards ?? []).map((item) => (item.tokens ?? []).join(" "));
      // A two-step algorithm card: "Input 12 | add 2 | double".
      const [input, ...steps] = lines;
      if (steps.length && evaluateArithmetic(input ?? "") !== null && steps.every((step) => applyStep(1, step) !== null)) {
        return steps.reduce<number | null>((value, step) => (value === null ? null : applyStep(value, step)), Number(input));
      }
      const compare = /^(.+) and (.+)$/.exec(lines[0] ?? "");
      if (compare && /how much larger/i.test(prompt)) {
        const [a, b] = [evaluateArithmetic(compare[1]!), evaluateArithmetic(compare[2]!)];
        return a === null || b === null ? null : Math.abs(a - b);
      }
      const given = /([A-Z]) is (\d+)\. What is ([A-Z])\?/.exec(prompt);
      if (given && lines.length === 1) {
        const [, known, value, unknown] = given;
        const filled = lines[0]!.replace(new RegExp(`\\b${known}\\b`, "g"), `(${value})`).replace(new RegExp(`\\b${unknown}\\b`, "g"), `(${answer})`);
        const sides = filled.split("=").map(evaluateArithmetic);
        return sides.length === 2 && sides[0] !== null && sides[0] === sides[1] ? Number(answer) : Number.NaN;
      }
      return null;
    }
    default:
      return null;
  }
}
