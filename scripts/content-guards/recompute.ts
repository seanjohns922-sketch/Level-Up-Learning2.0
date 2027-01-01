// CHECK 2 — re-computes every answer that can be worked out from what the child is shown (the prompt,
// the card or the picture's data) and compares it with the answer the item marks correct.
// A rule only fires when it can read the item completely; anything it cannot read is skipped, so a
// failure is always a real disagreement between the shown maths and the marked answer.
import { askedExpression, asEquation, equationsIn, evaluate, parseNumber, round, same, satisfies, solve, statementHolds, type Equation } from "@/scripts/content-guards/arithmetic";
import { unwrap } from "@/scripts/content-guards/features";
import type { Draw, Item } from "@/scripts/content-guards/types";

export type Recomputed = { rule: string; ok: boolean; shown: string; marked: string; expected: string };

const isItem = (value: unknown): value is Item => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const nums = (value: unknown) => (Array.isArray(value) && value.every((v) => typeof v === "number") ? (value as number[]) : null);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const show = (value: number) => String(round(value));

/** Wording that marks a deliberate mistake, a claim to test or a true/false judgement. */
const JUDGEMENT = /mistake|error|wrong|broke|break|true|false|correct\b|check|fix|repair|spot|claim|does .* make sense|is .* right|reasonable|which .* (is|are) not|odd one|impossible|equal to|same (value|as)|^(is|are|does|do|can|could|would)\b/i;
/** Prompts asking for one part of the result (a numerator, a digit), not its value. */
const PART_OF_RESULT = /numerator|denominator|remainder|digit|cents|in (mm|cm|m|km|g|kg|mL|L)\b|percent|%/i;
/** Wording that asks for an estimate or a rounded value, where the exact value is not the answer. */
const APPROXIMATE = /estimat|round|nearest|approximately|about how|decimal place|closest|significant/i;

// ---------- The answer the item marks correct ----------
function optionLabel(option: unknown) {
  return isItem(option) ? text(option.label ?? option.text ?? option.value ?? option.id) : text(option);
}

/** Every value the item accepts as correct (the marked option's label, the typed value...). */
export function markedAnswers(item: Item, task: Item): string[] {
  const answers: string[] = [];
  const push = (value: unknown) => { const shown = text(value).trim(); if (shown) answers.push(shown); };
  for (const source of [item, task]) {
    push(source.correctValue);
    if (typeof source.correctIndex === "number" && Array.isArray(source.options)) push(optionLabel(source.options[source.correctIndex]));
    if (Array.isArray(source.acceptedValues)) source.acceptedValues.forEach(push);
  }
  for (const key of ["answer", "correctOption", "correctNumber", "answerValue", "answerNumber", "expectedValue", "expected", "correctAnswer", "answerCount"]) push(task[key]);
  for (const key of ["correctOptionId", "correctOptionIds"]) {
    const ids = ([] as unknown[]).concat(task[key] ?? []);
    for (const list of [task.options, task.textOptions]) {
      if (Array.isArray(list)) list.filter((option) => isItem(option) && ids.includes(option.id)).forEach((option) => push(optionLabel(option)));
    }
  }
  return [...new Set(answers)];
}

const markedNumbers = (answers: string[]) => answers.map(parseNumber).filter((value): value is number => value !== null);

function compare(rule: string, shown: string, expected: number, answers: string[]): Recomputed | null {
  const values = markedNumbers(answers);
  if (values.length === 0) return null;
  return { rule, shown, expected: show(expected), marked: answers.join(" | "), ok: values.some((value) => same(value, expected)) };
}

// ---------- Rules ----------
type Rule = (task: Item, item: Item, draw: Draw) => Recomputed[];

const promptOf = (task: Item, item: Item) => [task.prompt, task.story, task.question, item.prompt].map(text).find((value) => value.trim()) ?? "";

/** Cards, balances and tiles that write an equation, as "a = b" strings. */
function visualEquations(task: Item): string[] {
  const written: string[] = [];
  for (const [key, visual] of Object.entries(task)) {
    if (!/^(visual|[a-z0-9]+Visual)$/.test(key) || !isItem(visual)) continue;
    if (Array.isArray(visual.cards)) {
      for (const card of visual.cards.filter(isItem)) {
        const tokens = Array.isArray(card.tokens) ? card.tokens.map(text).join(" ") : "";
        if (!tokens) continue;
        written.push(card.result !== undefined ? `${tokens} = ${text(card.result)}` : tokens);
      }
    }
    if (typeof visual.left === "string" && typeof visual.right === "string") written.push(`${visual.left} = ${visual.right}`);
    if (typeof visual.equation === "string") written.push(visual.equation);
  }
  return written;
}

/** A shown equation with one unknown: the marked answer must make it true. */
const equationRule: Rule = (task, item) => {
  const prompt = promptOf(task, item);
  const answers = markedAnswers(item, task);
  const values = markedNumbers(answers);
  if (values.length === 0 || APPROXIMATE.test(prompt)) return [];
  const written = visualEquations(task);
  // Two different unknowns ("use □ to find ?") is a multi-step question this rule does not solve.
  if (new Set(written.join(" ").match(/\?|□|_{2,}/g) ?? []).size > 1) return [];
  const fromVisual = written.map(asEquation).filter((e): e is Equation => e !== null);
  // One unknown on the card (or, with no card, in the prompt) is the question asked.
  const equations = fromVisual.length ? fromVisual : equationsIn(prompt);
  if (equations.length !== 1) return [];
  const equation = equations[0]!;
  const ok = values.some((value) => satisfies(equation, value));
  if (ok) return [{ rule: "equation-unknown", ok, shown: equation.text, marked: answers.join(" | "), expected: "" }];
  const expected = solve(equation, values[0]!);
  // An unknown the marker cannot solve (several solutions, no number) is not judged.
  if (expected === null) return [];
  return [{ rule: "equation-unknown", ok: false, shown: equation.text, marked: answers.join(" | "), expected: show(expected) }];
};

/** "What is 12²?" — the marked answer must equal the expression's value. */
const expressionRule: Rule = (task, item) => {
  const prompt = promptOf(task, item);
  if (APPROXIMATE.test(prompt) || PART_OF_RESULT.test(prompt)) return [];
  const expression = askedExpression(prompt);
  if (!expression) return [];
  const value = evaluate(expression);
  const result = value === null ? null : compare("expression-value", expression, value, markedAnswers(item, task));
  return result ? [result] : [];
};

/** A complete fact shown as known ("7 × 12 = 84") must be true, unless the item asks the child to judge it. */
const shownFactRule: Rule = (task, item) => {
  if (JUDGEMENT.test(promptOf(task, item))) return [];
  return visualEquations(task).flatMap((written) => {
    const holds = statementHolds(written);
    return holds === null ? [] : [{ rule: "shown-fact", ok: holds, shown: written, marked: "(shown as true)", expected: holds ? "" : "a true fact" }];
  });
};

/** A marked answer that is itself an equation ("30 − 12 = 18") must be true. */
const answerStatementRule: Rule = (task, item) => {
  if (/false|wrong|incorrect|not true|mistake|error|impossible|not possible/i.test(promptOf(task, item))) return [];
  return markedAnswers(item, task).flatMap((answer) => {
    const holds = statementHolds(answer);
    return holds === null ? [] : [{ rule: "answer-statement", ok: holds, shown: answer, marked: answer, expected: holds ? "" : "a true statement" }];
  });
};

/** Function machines: input, rule ("+5", "× 3") and the output asked for. */
const functionMachineRule: Rule = (task, item) => {
  const visual = isItem(task.visual) ? task.visual : null;
  if (!visual || visual.type !== "function_machine_card" || !/\?/.test(text(visual.output))) return [];
  const value = evaluate(`(${text(visual.input)}) ${text(visual.rule)}`);
  const result = value === null ? null : compare("function-machine", `${text(visual.input)} → ${text(visual.rule)}`, value, markedAnswers(item, task));
  return result ? [result] : [];
};

/** A number sequence with one gap and at least three shown terms in one constant step or ratio. */
const sequenceRule: Rule = (task, item) => {
  const visual = isItem(task.visual) ? task.visual : null;
  const terms = visual && Array.isArray(visual.terms) ? visual.terms.map(text)
    : visual && Array.isArray(visual.values) ? visual.values.map((v) => (v === null ? "?" : text(v))) : null;
  if (!terms || JUDGEMENT.test(promptOf(task, item))) return [];
  const gaps = terms.flatMap((term, index) => (/^\?$|^_+$/.test(term.trim()) ? [index] : []));
  if (gaps.length !== 1) return [];
  const known = terms.map((term, index) => [index, parseNumber(term)] as const).filter((pair): pair is readonly [number, number] => pair[1] !== null);
  if (known.length < 3 || known.length !== terms.length - 1) return [];
  const gap = gaps[0]!;
  const [first, second] = known as [readonly [number, number], readonly [number, number]];
  const step = (second[1] - first[1]) / (second[0] - first[0]);
  const arithmetic = known.every(([index, value]) => same(value, first[1] + step * (index - first[0])));
  const ratio = first[1] !== 0 ? (second[1] / first[1]) ** (1 / (second[0] - first[0])) : NaN;
  const geometric = Number.isFinite(ratio) && known.every(([index, value]) => same(value, first[1] * ratio ** (index - first[0])));
  if (arithmetic === geometric) return []; // no single rule (or both, for a constant sequence)
  const expected = arithmetic ? first[1] + step * (gap - first[0]) : first[1] * ratio ** (gap - first[0]);
  const result = compare("sequence-gap", terms.join(", "), expected, markedAnswers(item, task));
  return result ? [result] : [];
};

// Ground and Level 1 lesson tasks carry their numbers in fields.
const product = (a: unknown, b: unknown) => (num(a) !== null && num(b) !== null ? num(a)! * num(b)! : null);
const quotient = (a: unknown, b: unknown) => (num(a) !== null && num(b) ? num(a)! / num(b)! : null);
const difference = (a: unknown, b: unknown) => (num(a) !== null && num(b) !== null ? num(a)! - num(b)! : null);
const total = (a: unknown, b: unknown) => (num(a) !== null && num(b) !== null ? num(a)! + num(b)! : null);
const LEGACY_FIELDS: Record<string, (task: Item) => number | null> = {
  storySolve: (t) => (t.op === "subtract" ? difference(t.a, t.b) : t.op === "add" ? total(t.a, t.b) : null),
  mentalAdd: (t) => total(t.a, t.b),
  mentalSubtract: (t) => difference(t.total, t.remove),
  strategyChoice: (t) => difference(t.total, t.remove),
  moneyAddPrices: (t) => total(t.priceA, t.priceB),
  moneyChangeUp: (t) => difference(t.paid, t.cost),
  moneyHowMuchMore: (t) => difference(t.cost, t.have),
  groupStory: (t) => product(t.groups, t.perGroup),
  chooseSkipCount: (t) => product(t.groups, t.perGroup),
  tapGroupsSkipCount: (t) => product(t.groups, t.perGroup),
  groupCountVisual: (t) => product(t.groups, t.perGroup),
  barGroupModel: (t) => product(t.groups, t.perGroup),
  arrayBuilder: (t) => product(t.rows, t.cols),
  howManyGroupsStory: (t) => quotient(t.total, t.perGroup),
  missingGroupCount: (t) => quotient(t.total, t.perGroup),
  missingGroupSize: (t) => quotient(t.total, t.groups),
  barModel: (t) => difference(t.total, t.part),
};

const legacyFieldRule: Rule = (task, _item, draw) => {
  if (draw.level > 1) return [];
  const kind = text(task.kind);
  const results: Recomputed[] = [];
  const expected = LEGACY_FIELDS[kind]?.(task) ?? null;
  if (expected !== null) {
    const shown = Object.entries(task).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k} ${v}`).join(", ");
    const result = compare(`fields:${kind}`, shown, expected, [text(task.answer)]);
    if (result) results.push(result);
  }
  if (kind === "moneyEnough" && num(task.have) !== null && num(task.cost) !== null) {
    const expectedWord = num(task.have)! >= num(task.cost)! ? "YES" : "NO";
    results.push({ rule: "fields:moneyEnough", ok: text(task.answer).toUpperCase() === expectedWord, shown: `have $${num(task.have)}, costs $${num(task.cost)}`, marked: text(task.answer), expected: expectedWord });
  }
  if (kind === "missingOperation" && [task.a, task.b, task.result].every((v) => typeof v === "number")) {
    const [a, b, result] = [task.a, task.b, task.result] as [number, number, number];
    const expectedOp = a + b === result ? "+" : a - b === result ? "−" : "";
    const marked = text(task.answer).replace("-", "−");
    if (expectedOp) results.push({ rule: "fields:missingOperation", ok: marked === expectedOp, shown: `${a} ? ${b} = ${result}`, marked, expected: expectedOp });
  }
  return results;
};

/** The quiz pictures for Ground and Level 1 (app/session/page.tsx) hold the numbers they draw. */
function quizPictureValue(visual: Item, prompt: string): number | null {
  const groups = nums(visual.groups);
  const rows = nums(visual.rows);
  switch (visual.type) {
    case "ground_quiz_change":
    case "collection_change":
      if (!/how many|total|remain|left|now/i.test(prompt)) return null;
      return visual.action === "remove" ? difference(visual.start, visual.change) : total(visual.start, visual.change);
    case "ground_quiz_share":
      return quotient(visual.total, visual.groups) ?? quotient(visual.total, visual.groupSize);
    case "ground_quiz_part_whole": {
      const parts = Array.isArray(visual.parts) ? visual.parts : [];
      const known = parts.filter((p): p is number => typeof p === "number");
      return parts.length === 2 && known.length === 1 ? difference(visual.whole, known[0]) : null;
    }
    case "part_whole":
      return difference(visual.whole, visual.knownPart);
    case "ground_quiz_collection":
      // One collection (or ten and some more) asked as "how many" / "which numeral".
      if (groups && !Array.isArray(visual.labels) && /how many|count|write the number|which numeral|number shown/i.test(prompt)) return sum(groups);
      if (groups && Array.isArray(visual.labels) && visual.labels[0] === "Ten" && /how many more/i.test(prompt)) return groups[1] ?? null;
      return null;
    case "dots": {
      // "Share 12 counters equally onto 3 plates. How many go on each plate?" pictures the pile to share.
      const share = /^share \d+ .*?(?:onto|between|into) (\d+) /i.exec(prompt);
      if (share) return quotient(visual.count, Number(share[1]));
      return /how many/i.test(prompt) ? num(visual.count) : null;
    }
    case "rows":
      if (!rows) return null;
      if (/how many (equal )?(groups|boxes|rows|bags)/i.test(prompt)) return rows.length;
      if (/how many .*in each/i.test(prompt)) return rows.every((r) => r === rows[0]) ? rows[0] ?? null : null;
      if (/altogether|in all|how many counters (are )?(shown|in the)/i.test(prompt)) return sum(rows);
      return null;
    case "place_value":
      return /which number|what number/i.test(prompt) && num(visual.tens) !== null && num(visual.ones) !== null ? num(visual.tens)! * 10 + num(visual.ones)! : null;
    case "number_line":
      return /marked|shown|which number/i.test(prompt) ? num(visual.marker) : null;
    case "money":
      return Array.isArray(visual.items) && /how much money|value of the (coins|money)/i.test(prompt) ? sum(visual.items.filter(isItem).map((coin) => num(coin.value) ?? 0)) : null;
    default:
      return null;
  }
}

const quizPictureRule: Rule = (task, item, draw) => {
  if (draw.level > 1 || draw.src !== "quiz" || !isItem(task.visual)) return [];
  const prompt = promptOf(task, item);
  const expected = quizPictureValue(task.visual, prompt);
  const result = expected === null ? null : compare(`quiz-picture:${text(task.visual.type)}`, `${prompt} ${JSON.stringify(task.visual).slice(0, 120)}`, expected, markedAnswers(item, task));
  return result ? [result] : [];
};

/** Money in words: "A costs $4 and B costs $2 — total?", "You have $12 and spend $5 — left?", "pay $5 for $3 — change?" */
const moneyStoryRule: Rule = (task, item) => {
  const prompt = promptOf(task, item);
  if (/each|per\b|%|percent|fee|budget|discount|round|estimat/i.test(prompt)) return [];
  const amounts = [...prompt.matchAll(/\$(\d+(?:\.\d{1,2})?)/g)].map((m) => Number(m[1]));
  if (amounts.length !== 2) return [];
  const [first, second] = amounts as [number, number];
  let expected: number | null = null;
  if (/costs? \$[\d.]+ and (?:a |an |the )?[\w ]*costs? \$[\d.]+/i.test(prompt) && /total|altogether|both|how much/i.test(prompt)) expected = first + second;
  else if (/have \$[\d.]+.*spend \$[\d.]+/i.test(prompt) && /left|remain/i.test(prompt)) expected = first - second;
  else if (/pay \$[\d.]+ for .*cost(s|ing)? \$[\d.]+/i.test(prompt) && /change/i.test(prompt)) expected = first - second;
  if (expected === null) return [];
  const result = compare("money-story", prompt, /in cents/i.test(prompt) ? expected * 100 : expected, markedAnswers(item, task));
  return result ? [result] : [];
};

/** Measurelands tasks keep their measurements in fields. */
const measurementFieldRule: Rule = (task, _item, draw) => {
  if (draw.realm !== "measurement" || draw.level > 6) return [];
  const scene = text(task.scene);
  const results: Recomputed[] = [];
  const add = (rule: string, shown: string, expected: number | null, answers: unknown[]) => {
    const result = expected === null ? null : compare(rule, shown, expected, answers.map(text).filter(Boolean));
    if (result) results.push(result);
  };
  const exact = (rule: string, shown: string, expected: string, marked: unknown) => {
    if (text(marked)) results.push({ rule, ok: text(marked) === expected, shown, marked: text(marked), expected });
  };
  const sides = nums(task.sideLabels);
  if (task.kind === "perimeterCalc" && sides && num(task.perimeter) !== null) {
    add("perimeter-sides", `sides ${sides.join(" + ")}`, sum(sides), [task.perimeter]);
    if (/^(calc|choose|problem|measureOnce)$/.test(scene)) {
      // Level 5 problems (L5-7): the sides drawn as "?" share what the perimeter leaves after the shown
      // sides, and fencing that leaves a gate is the perimeter less the gate.
      const hidden = Array.isArray(task.hiddenSides) ? (task.hiddenSides as number[]) : [];
      // Level 5 Week 8 park missions (ML5-13) take a second step, carried in parkStep and drawn on the
      // picture: a gap left for the gate, the fencing left on a roll, or two pens the same size.
      const park = task.parkStep && typeof task.parkStep === "object" ? (task.parkStep as Record<string, unknown>) : null;
      const gate = park?.step === "gate" ? text(park.gate) : /leaving a (\d+) \w+ gate/.exec(text(task.prompt))?.[1];
      const roll = park?.step === "roll" ? text(park.roll) : undefined;
      const twoPens = park?.step === "twoPens";
      const shown = sides.filter((_, index) => !hidden.includes(index));
      if (hidden.length) add("perimeter-answer", `perimeter ${text(task.perimeter)} less ${shown.join(" + ")}, shared by ${hidden.length} sides`, (num(task.perimeter)! - sum(shown)) / hidden.length, [task.answerValue, task.correctNumber]);
      else if (gate) add("perimeter-answer", `sides ${sides.join(" + ")} less a ${gate} gate`, sum(sides) - Number(gate), [task.answerValue, task.correctNumber]);
      else if (roll) add("perimeter-answer", `a ${roll} roll less sides ${sides.join(" + ")}`, Number(roll) - sum(sides), [task.answerValue, task.correctNumber]);
      else if (twoPens) add("perimeter-answer", `two pens of sides ${sides.join(" + ")}`, 2 * sum(sides), [task.answerValue, task.correctNumber]);
      else add("perimeter-answer", `sides ${sides.join(" + ")}`, sum(sides), [task.answerValue, task.correctNumber]);
    }
  }
  if (task.kind === "area" && /^(arrayArea|calcArea|calcDims|chooseArea|predictArray|spotMistake)$/.test(scene)) {
    add("area-grid", `${text(task.gridW)} × ${text(task.gridH)}`, product(task.gridW, task.gridH), [task.answerValue, task.correctNumber]);
  }
  if (task.kind === "area" && scene === "countSquares" && Array.isArray(task.cells)) {
    // Half squares (Level 4 part units) count as one half each.
    const halves = Array.isArray(task.halfCells) ? task.halfCells.length : 0;
    add("area-cells", halves ? `${task.cells.length} drawn squares and ${halves} half squares` : `${task.cells.length} drawn squares`, task.cells.length + halves / 2, [task.correctNumber, task.answerValue]);
  }
  const compareItems = Array.isArray(task.compareItems) ? task.compareItems.filter(isItem) : [];
  if (/^(howMuchMore|howMuchLonger|difference)$/.test(scene) && compareItems.length === 2 && compareItems[0]!.unit === compareItems[1]!.unit) {
    const [a, b] = compareItems.map((entry) => num(entry.value));
    if (a != null && b != null) add("measure-difference", `${a} and ${b} ${text(compareItems[0]!.unit)}`, Math.abs(a - b), [task.answerValue, task.correctOption]);
  }
  if (task.kind === "timeQuest") {
    if (scene === "howLong") add("time-difference", `${text(task.startMin)} to ${text(task.finishMin)} min`, difference(task.finishMin, task.startMin), [task.durationMin]);
    if (/^(finishTime|timeline)$/.test(scene)) add("time-finish", `${text(task.startMin)} + ${text(task.durationMin)} min`, total(task.startMin, task.durationMin), [task.answerMin]);
  }
  if (task.kind === "clockMinute" && scene === "read" && num(task.targetHour) !== null && num(task.targetMinute) !== null) {
    const expected = `${task.targetHour}:${String(task.targetMinute).padStart(2, "0")}`;
    exact("clock-read", `hands at ${expected}`, expected, task.correctOption);
  }
  if (task.kind === "time24" && num(task.minutes) !== null && /^(convert|type24|midnight|match)$/.test(scene) && task.direction !== "to12") {
    const minutes = num(task.minutes)!;
    exact("time-24-hour", `${minutes} minutes after midnight`, `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`, task.correctOption);
  }
  return results;
};

// Level 7 and Level 8 measurement panels: the labelled values and the formula for the panel's task,
// only for the plain question about that one shape (not "3 identical panels", not a missing side).
const PANEL_FORMULAS: Record<string, { asks: RegExp; value: (v: number[]) => number | null }> = {
  triangle: { asks: /what is its area/i, value: ([b, h]) => (h != null ? (b! * h) / 2 : null) },
  parallelogram: { asks: /what is its area/i, value: ([b, h]) => (h != null ? b! * h : null) },
  pairTriangles: { asks: /what is their total area/i, value: ([b1, h1, b2, h2]) => (h2 != null ? (b1! * h1! + b2! * h2) / 2 : null) },
  rectPrism: { asks: /what is its volume/i, value: ([l, w, h]) => (h != null ? l! * w! * h : null) },
  triPrism: { asks: /what is its volume/i, value: ([b, h, l]) => (l != null ? (b! * h! * l) / 2 : null) },
  triangleAngles: { asks: /find the third interior angle/i, value: ([a, b]) => (b != null ? 180 - a! - b : null) },
  quadAngles: { asks: /find the remaining interior angle/i, value: ([a, b, c]) => (c != null ? 360 - a! - b! - c : null) },
  // Level 7 quadrilaterals drawn as true polygons carry their three given angles as values.
  polygonAngles: { asks: /find the remaining interior angle/i, value: (v) => (v.length === 3 ? 360 - v[0]! - v[1]! - v[2]! : null) },
  polygonSplit: { asks: /what is its interior angle sum/i, value: ([n]) => (n != null ? (n - 2) * 180 : null) },
  packing: { asks: /how many .*cubes fit/i, value: ([a, b, c, d, e, f]) => (f ? Math.floor(a! / d!) * Math.floor(b! / e!) * Math.floor(c! / f) : null) },
};
const SEVERAL_SHAPES = /identical|such|same (area|volume)|each|exterior|several|\d+ (panels|boxes|prisms|sails)/i;

const measurementPanelRule: Rule = (task, item, draw) => {
  if (draw.level < 7) return [];
  const panel = [task.measurementVisual, task.measurement8Visual].find(isItem);
  const values = panel ? nums(panel.values) : null;
  const formula = panel && !panel.variant ? PANEL_FORMULAS[text(panel.task)] : undefined;
  const prompt = promptOf(task, item);
  if (!panel || !values || !formula || !formula.asks.test(prompt) || SEVERAL_SHAPES.test(prompt) || JUDGEMENT.test(prompt) || APPROXIMATE.test(prompt)) return [];
  const expected = formula.value(values);
  const result = expected === null ? null : compare(`panel:${text(panel.task)}`, `${text(panel.task)} ${values.join(", ")}`, expected, markedAnswers(item, task));
  return result ? [result] : [];
};

/** Chance bags: how many outcomes, from the counters drawn in the bag. */
const chanceBagRule: Rule = (task, item) => {
  const visual = isItem(task.visual) ? task.visual : null;
  const counters = visual && visual.type === "bag" && Array.isArray(visual.counters) ? visual.counters.map(text) : null;
  const prompt = promptOf(task, item);
  if (!counters || !/how many (possible )?outcomes/i.test(prompt)) return [];
  const each = /each counter|recorded separately|every counter/i.test(prompt);
  const colour = /colour|color/i.test(prompt) && !each;
  if (!each && !colour) return [];
  const result = compare("chance-bag-outcomes", `${counters.length} counters, ${new Set(counters).size} colours`, each ? counters.length : new Set(counters).size, markedAnswers(item, task));
  return result ? [result] : [];
};

const RULES: Rule[] = [
  equationRule, expressionRule, shownFactRule, answerStatementRule, functionMachineRule, sequenceRule,
  legacyFieldRule, quizPictureRule, moneyStoryRule, measurementFieldRule, measurementPanelRule, chanceBagRule,
];

/** Every answer this item lets the check re-compute, with the verdict. */
export function recompute(draw: Draw): Recomputed[] {
  const task = unwrap(draw.item);
  return RULES.flatMap((rule) => rule(task, draw.item, draw));
}
