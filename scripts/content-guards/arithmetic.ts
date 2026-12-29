// Exact-enough arithmetic on what a child is shown: numbers as written ("2,184", "$4.50", "3/4",
// "2 1/2", "−7", "175 mL"), expressions with + − × ÷ / ( ) ² ³, and equations with one unknown
// ("?", "□" or "___"). Every comparison rounds first, so results are identical on ARM and x86.

const UNKNOWN_MARK = /\?|□|_{2,}/g;
const ROUND = 1e6;

/** Rounds to 6 decimal places, so float noise never decides a comparison. */
export const round = (value: number) => Math.round(value * ROUND) / ROUND;
export const same = (a: number, b: number) => round(a) === round(b) || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const normalise = (text: string) => text
  .replace(/[−–]/g, "-")
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `^${[...run].map((char) => SUPERSCRIPTS.indexOf(char)).join("")}`)
  .replace(/(\d),(?=\d{3}\b)/g, "$1")
  .replace(/\u00a0/g, " ")
  .trim();

/**
 * A written number: "42", "−3.5", "$4.50", "3/4", "2 1/2", "60 seconds", "175 mL", "50%".
 * Anything else (words, ranges, two numbers, an expression) is not a number.
 */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  // A unit or word after the number needs a space ("175 mL", "3 hours"); "4x" is an expression.
  const text = normalise(value).replace(/^\$\s*/, "").replace(/(\s*%|°|\s+[a-zA-Zµ][a-zA-Z^\d]*(\s[a-zA-Z^\d]+)?)$/, "").trim();
  let match = /^(-?\d+(?:\.\d+)?)$/.exec(text);
  if (match) return Number(match[1]);
  match = /^(-?\d+)\/(\d+)$/.exec(text);
  if (match) return Number(match[2]) === 0 ? null : Number(match[1]) / Number(match[2]);
  match = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(text);
  if (match && Number(match[4]) !== 0) return (match[1] ? -1 : 1) * (Number(match[2]) + Number(match[3]) / Number(match[4]));
  return null;
}

// ---------- Expressions ----------
type Token = { kind: "num"; value: number } | { kind: "op"; value: string } | { kind: "unknown" };

function tokenize(expression: string): Token[] | null {
  const tokens: Token[] = [];
  const text = normalise(expression).replace(/\$/g, "");
  let i = 0;
  while (i < text.length) {
    const char = text[i]!;
    if (char === " ") { i += 1; continue; }
    // A written fraction ("7/8") is one number, so "7/8 ÷ 2/3" divides two fractions.
    const fraction = /^(\d+)\/(\d+)(?![\d.])/.exec(text.slice(i));
    if (fraction && Number(fraction[2]) !== 0) { tokens.push({ kind: "num", value: Number(fraction[1]) / Number(fraction[2]) }); i += fraction[0].length; continue; }
    const number = /^\d+(?:\.\d+)?/.exec(text.slice(i));
    if (number) { tokens.push({ kind: "num", value: Number(number[0]) }); i += number[0].length; continue; }
    const unknown = /^(\?|□|_{2,})/.exec(text.slice(i));
    if (unknown) { tokens.push({ kind: "unknown" }); i += unknown[0].length; continue; }
    if ("+-×*÷/()^".includes(char)) { tokens.push({ kind: "op", value: char === "*" ? "×" : char === "/" ? "÷" : char }); i += 1; continue; }
    return null;
  }
  return tokens;
}

/** Evaluates an expression; `unknown` is substituted for the single unknown, if there is one. */
export function evaluate(expression: string, unknown?: number): number | null {
  const tokens = tokenize(expression);
  if (!tokens || tokens.length === 0) return null;
  let at = 0;
  const peek = () => tokens[at];
  const isOp = (value: string) => { const token = peek(); return token?.kind === "op" && token.value === value; };
  const fail = Symbol("fail");
  function primary(): number {
    const token = tokens![at];
    if (!token) throw fail;
    if (token.kind === "num") { at += 1; return power(token.value); }
    if (token.kind === "unknown") { if (unknown === undefined) throw fail; at += 1; return power(unknown); }
    if (token.value === "-") { at += 1; return -primary(); }
    if (token.value === "(") {
      at += 1;
      const value = sum();
      if (!isOp(")")) throw fail;
      at += 1;
      return power(value);
    }
    throw fail;
  }
  function power(base: number): number {
    if (!isOp("^")) return base;
    at += 1;
    return base ** primary();
  }
  function product(): number {
    let value = primary();
    while (isOp("×") || isOp("÷") || peek()?.kind === "op" && (peek() as { value: string }).value === "(") {
      if (isOp("(")) { value *= primary(); continue; }
      const op = (tokens![at++] as { value: string }).value;
      const right = primary();
      if (op === "÷" && right === 0) throw fail;
      value = op === "×" ? value * right : value / right;
    }
    return value;
  }
  function sum(): number {
    let value = product();
    while (isOp("+") || isOp("-")) {
      const op = (tokens![at++] as { value: string }).value;
      value = op === "+" ? value + product() : value - product();
    }
    return value;
  }
  try {
    const value = sum();
    return at === tokens.length && Number.isFinite(value) ? value : null;
  } catch (error) {
    if (error === fail) return null;
    throw error;
  }
}

const hasOperator = (expression: string) => /[+×÷*/²³^]|[\d)]\s*[-−]\s*[\d(?□]/.test(normalise(expression));
const unknownCount = (text: string) => (text.match(UNKNOWN_MARK) ?? []).length;

export type Equation = { left: string; right: string; text: string };

/** "a = b" with exactly one unknown between the two sides, each side an expression. */
export function asEquation(text: string): Equation | null {
  const sides = normalise(text).split("=");
  if (sides.length !== 2 || unknownCount(text) !== 1) return null;
  const [left, right] = sides.map((side) => side.trim()) as [string, string];
  if (!left || !right || !tokenize(left) || !tokenize(right)) return null;
  if (!/\d/.test(left + right) || !hasOperator(`${left} ${right}`)) return null;
  return { left, right, text: normalise(text) };
}

/** Whether `value` makes the equation true. */
export function satisfies(equation: Equation, value: number) {
  const left = evaluate(equation.left, value);
  const right = evaluate(equation.right, value);
  return left !== null && right !== null && same(left, right);
}

/** The value that makes the equation true, by the secant method from a starting guess. */
export function solve(equation: Equation, guess: number): number | null {
  const f = (x: number) => {
    const left = evaluate(equation.left, x);
    const right = evaluate(equation.right, x);
    return left === null || right === null ? null : left - right;
  };
  let [x0, x1] = [guess + 1, guess === 0 ? 2 : guess * 1.5];
  for (let step = 0; step < 60; step += 1) {
    const [f0, f1] = [f(x0), f(x1)];
    if (f0 === null || f1 === null) return null;
    if (Math.abs(f1) < 1e-12) break;
    if (f1 === f0) return null;
    [x0, x1] = [x1, x1 - (f1 * (x1 - x0)) / (f1 - f0)];
  }
  return satisfies(equation, x1) ? round(x1) : null;
}

/** Equations with one unknown written inside a sentence, e.g. "Find ?: 56 ÷ 8 = 112 ÷ ?". */
export function equationsIn(sentence: string): Equation[] {
  // A run glued to a word or a decimal point is part of something larger, not a whole equation.
  const runs = normalise(sentence).match(/(?<![\w%.])[-\d(?□_][\d\s.+\-×÷*/()^?□_=$]*=[\d\s.+\-×÷*/()^?□_$]*[\d)?□_](?![\w%])/g) ?? [];
  return runs.map((run) => asEquation(run)).filter((equation): equation is Equation => equation !== null);
}

/** A complete statement such as "7 × 12 = 84" (no unknown): whether it is true, or null if unreadable. */
export function statementHolds(text: string): boolean | null {
  const sides = normalise(text).split("=");
  if (sides.length !== 2 || unknownCount(text) > 0 || !hasOperator(text)) return null;
  const [left, right] = sides.map((side) => evaluate(side));
  return left == null || right == null ? null : same(left, right);
}

/** "What is 12²?" / "Calculate (50 − 2) ÷ 7." — the arithmetic expression asked for, if any. */
export function askedExpression(prompt: string): string | null {
  const match = /\b(?:what is|calculate|work out|evaluate|find the value of|find)\s+([-−\d(][\d\s.,+\-−×÷*/()²³^⁰¹⁴-⁹]*[\d)²³⁰¹⁴-⁹])\s*(?:\?|\.(?!\d)|$)/i.exec(prompt);
  if (!match) return null;
  const expression = match[1]!;
  return hasOperator(expression) && !/\d \d+\/\d/.test(expression) && evaluate(expression) !== null ? expression : null;
}
