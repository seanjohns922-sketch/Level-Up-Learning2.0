import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { level2Explanation, level2HandsOn, moneyInCountOrder, type Level2HandsOn } from "@/lib/level2-hands-on";
import {
  columnNeedsTrade,
  currentColumn,
  expectedDigit,
  level3Explanation,
  level3HandsOn,
  startColumn,
  stoppingRule,
  tradeColumn,
  writeDigit,
  type ColumnPlan,
  type Level3HandsOn,
} from "@/lib/level3-hands-on";
import { getQuestionCorrectAnswer, getQuestionExplanation, drawsModel } from "@/lib/lesson-answer";
import {
  bar,
  groupsOf,
  joinLines,
  listAnd,
  makeAmount,
  money,
  moneyText,
  numberIn,
  plural,
  show,
  then,
  type Fields,
  type FractionStrip,
  type MatPlace,
  type ReplayPlan,
  type ShowMeWhy,
  type ShowMeWhyContext,
} from "@/lib/show-me-why";

/**
 * "Show me why" for Level 2 and Level 3 Number: the same replays and sheet as Ground and Level 1
 * (lib/show-me-why.ts plans, components/show-me-why draws). A task worked by hand replays on its own
 * board (lib/level2-hands-on, lib/level3-hands-on) and keeps that board's approved method line; every
 * other task is planned from its question. Weekly quiz review cards use the same replays.
 * Pure: it only reads the question.
 */

type Level = 2 | 3;
type Q = Fields;
const fmt = (n: number) => n.toLocaleString("en-AU");
const sign = (n: number) => (n < 0 ? "−" : "+");

// ── Place value ─────────────────────────────────────────────────────────────
const PLACE_VALUE: Record<MatPlace, number> = { ten_thousands: 10000, thousands: 1000, hundreds: 100, tens: 10, ones: 1 };
const PLACE_WORD: Record<MatPlace, [string, string]> = { ten_thousands: ["ten thousand", "ten thousands"], thousands: ["thousand", "thousands"], hundreds: ["hundred", "hundreds"], tens: ["ten", "tens"], ones: ["one", "ones"] };
const ALL_PLACES: MatPlace[] = ["ten_thousands", "thousands", "hundreds", "tens", "ones"];
const placeCount = (place: MatPlace, count: number) => `${fmt(count)} ${PLACE_WORD[place][count === 1 ? 0 : 1]}`;
/** The places a number needs on the mat: at least hundreds, tens and ones (or tens and ones, with `least` 2). */
const placesFor = (n: number, least: 2 | 3 = 3): MatPlace[] => ALL_PLACES.slice(n >= 10000 ? 0 : n >= 1000 ? 1 : n >= 100 || least === 3 ? 2 : 3);
const countsFor = (n: number, places: MatPlace[]) => places.map((place, i) => (i === 0 ? Math.floor(n / PLACE_VALUE[place]) : Math.floor((n % PLACE_VALUE[places[i - 1]]) / PLACE_VALUE[place])));
const valueOf = (places: MatPlace[], counts: number[]) => counts.reduce((sum, count, i) => sum + count * PLACE_VALUE[places[i]], 0);
const expanded = (places: MatPlace[], counts: number[]) => counts.map((count, i) => fmt(count * PLACE_VALUE[places[i]])).join(" + ");
const partsSaid = (places: MatPlace[], counts: number[]) => listAnd(counts.map((count, i) => placeCount(places[i], count)));
/** "631 is 6 hundreds, 3 tens and 1 one: 600 + 30 + 1." */
const valueLine = (n: number, places = placesFor(n), counts = countsFor(n, places)) => `${fmt(n)} is ${partsSaid(places, counts)}: ${expanded(places, counts)}.`;
const matOf = (n: number, focus?: MatPlace): ReplayPlan => {
  const places = placesFor(n);
  return { kind: "mat", places, counts: countsFor(n, places), ...(focus && places.includes(focus) ? { focus: places.indexOf(focus) } : {}) };
};
const PLACE_BY_NAME: Record<string, MatPlace> = { "ten thousands": "ten_thousands", ten_thousands: "ten_thousands", thousands: "thousands", hundreds: "hundreds", tens: "tens", ones: "ones" };

/** The number trades 1 of `from` for 10 of the next place: "346 = 200 + 146". */
function tradeOne(n: number, places: MatPlace[], counts: number[], from: number): ShowMeWhy {
  const after = counts.map((count, i) => (i === from ? count - 1 : i === from + 1 ? count + 10 : count));
  return show(
    { kind: "mat", places, counts, trade: from },
    `Trade 1 ${PLACE_WORD[places[from]][0]} for 10 ${PLACE_WORD[places[from + 1]][1]}. ${fmt(n)} is still ${fmt(n)}: ${partsSaid(places, after)}.`,
  );
}

/** Join two numbers' blocks; 10 in a column bundle into 1 of the next place. */
function joinBlocks(a: number, b: number): ShowMeWhy {
  const places = placesFor(a + b, 2);
  const counts = countsFor(a, places), second = countsFor(b, places);
  const bundle: number[] = [];
  let carry = 0;
  for (let i = places.length - 1; i > 0; i--) { const sum = counts[i] + second[i] + carry; carry = sum >= 10 ? 1 : 0; if (carry) bundle.push(i); }
  return show({ kind: "mat", places, counts, second, ...(bundle.length ? { bundle } : {}) }, null);
}

// ── Number lines ────────────────────────────────────────────────────────────
/** One jump for each place of the change: 285 + 71 jumps +70, then +1. */
function placeJumps(start: number, change: number, direction: 1 | -1): number[] {
  const stops: number[] = [];
  let at = start;
  for (const place of [10000, 1000, 100, 10, 1]) {
    const part = Math.floor((change % (place * 10)) / place) * place;
    if (part) { at += direction * part; stops.push(at); }
  }
  return stops;
}
const jumps = (start: number, stops: number[], extra: Partial<Extract<ReplayPlan, { kind: "jumps" }>> = {}): ReplayPlan => ({ kind: "jumps", start, stops, ...extra });
/** "285 + 70 = 355, then 355 + 1 = 356" */
const jumpWorking = (start: number, stops: number[], money?: "dollars" | "decimal") => {
  const show = (n: number) => (money ? moneyText(n, money === "decimal" ? "decimal" : undefined) : fmt(n));
  return then(stops.map((stop, i) => { const from = i ? stops[i - 1] : start; return `${show(from)} ${sign(stop - from)} ${show(Math.abs(stop - from))} = ${show(stop)}`; }));
};
function splitSum(a: number, b: number, op: "+" | "-"): ShowMeWhy {
  const stops = placeJumps(a, b, op === "+" ? 1 : -1);
  return show(jumps(a, stops), `Start at ${fmt(a)}. Jump ${stops.length > 1 ? "one place at a time" : `${op === "+" ? "on" : "back"} ${fmt(b)}`}: ${jumpWorking(a, stops)}.`);
}
/** Jump to the next ten first, then the rest: 59 + 8 is 59 → 60 → 67. */
function friendlyJumps(a: number, b: number): ShowMeWhy {
  const fill = (10 - (a % 10)) % 10;
  const stops = fill && fill < b ? [a + fill, ...placeJumps(a + fill, b - fill, 1)] : placeJumps(a, b, 1);
  const how = fill && fill < b ? "Make a ten first" : stops.length > 1 ? "Jump the tens, then the ones" : `Jump on ${fmt(b)}`;
  return show(jumps(a, stops), `${how}: ${jumpWorking(a, stops)}.`);
}

/** Markers from min to max: the task's own markers when there are few enough, and at most 11 numbers under them. */
function lineMarks(min: number, max: number, step: number) {
  const every = (n: number) => { const list: number[] = []; for (let at = min; at <= max + 1e-9; at += n) list.push(Math.round(at)); return list; };
  const ticks = (max - min) / step <= 20 ? every(step) : every((max - min) / 10);
  const labels = ticks.length <= 11 ? ticks : ticks.filter((_, i) => i % Math.ceil((ticks.length - 1) / 10) === 0);
  return { ticks, labels };
}
function placeOnLine(value: number, min: number, max: number, step: number, ctx: ShowMeWhyContext): ShowMeWhy | null {
  if (!(max > min) || value < min || value > max) return null;
  const lo = Math.floor((value - min) / step) * step + min, hi = Math.min(max, lo + step);
  const between = value === lo ? `${fmt(value)} is on a marker.` : `${fmt(value)} is between the ${fmt(lo)} and ${fmt(hi)} markers, ${value - lo === hi - value ? "halfway" : value - lo < hi - value ? `closer to ${fmt(lo)}` : `closer to ${fmt(hi)}`}.`;
  // A line with very many markers zooms in on the ten markers around the number, so the markers in the line are the ones drawn.
  const span = step * 10;
  const [from, to] = (max - min) / step > 20 ? [Math.max(min, Math.floor((value - min) / span) * span + min), 0] : [min, max];
  const end = to || Math.min(max, from + span);
  const picked = numberIn(ctx.picked);
  return show({ kind: "placeOnLine", min: from, max: end, ...lineMarks(from, end, step), value, ...(picked != null && picked >= from && picked <= end ? { picked } : {}) }, between);
}

function roll(value: number, unit: number): ShowMeWhy {
  const low = Math.floor(value / unit) * unit, high = low + unit, half = low + unit / 2;
  const word = { 10: "ten", 100: "hundred", 1000: "thousand" }[unit] ?? String(unit);
  if (value === low) return show(null, `${fmt(value)} is already a ${word}, so it stays ${fmt(value)}.`);
  const to = value >= half ? high : low;
  return show({ kind: "roll", value, unit }, `${fmt(value)} is between ${fmt(low)} and ${fmt(high)}. Halfway is ${fmt(half)}, so it rounds to ${fmt(to)}.`);
}

/** Count up from the price to what was paid; the coins added are the change. */
const change = (cost: number, steps: number[], format?: "decimal"): ReplayPlan => ({ kind: "money", start: cost, steps, answer: "change", ...(format ? { format } : {}) });

// ── Groups and rows ─────────────────────────────────────────────────────────
type RowsPlan = Extract<ReplayPlan, { kind: "rows" }>;
const counts = (rows: number, per: number) => Array.from({ length: rows }, (_, i) => fmt((i + 1) * per)).join(", ");
function rowsOf(rows: number, perRow: number, count: RowsPlan["count"], label: RowsPlan["label"] = "row", extra: Partial<RowsPlan> = {}): ShowMeWhy | null {
  if (!Number.isInteger(rows) || !Number.isInteger(perRow) || rows < 1 || perRow < 1 || rows > 12 || perRow > 12) return null;
  const total = rows * perRow, word = label === "row" ? "rows" : "groups";
  const say =
    count === "each" ? `${fmt(total)} shared into ${plural(rows, word)} is ${perRow} in each ${label}: ${rows} × ${perRow} = ${fmt(total)}.`
    : count === "groups" ? `${fmt(total)} in ${word} of ${perRow} makes ${plural(rows, word)}. Count by ${perRow}s: ${counts(rows, perRow)}.`
    : extra.sentence ? `${plural(rows, word)} of ${perRow}: ${Array(rows).fill(perRow).join(" + ")} = ${fmt(total)}.`
    : `${plural(rows, word)} of ${perRow}. Count by ${perRow}s: ${counts(rows, perRow)}. That makes ${fmt(total)}.`;
  return show({ kind: "rows", rows, perRow, label, count, ...extra }, say);
}
/** Sharing deals into boxes (rows when bigger); grouping makes numbered rows, so the number of groups is what you count. */
function divide(total: number, groups: number, per: number, how: "share" | "group"): ShowMeWhy | null {
  if (groups * per !== total) return null;
  if (how === "share" && total <= 40 && groups <= 10) return groupsOf(groups, per, "deal");
  return rowsOf(groups, per, how === "share" ? "each" : "groups", "group");
}

// ── Fractions ───────────────────────────────────────────────────────────────
const fraction = (text: unknown) => { const m = /^(\d+)\/(\d+)$/.exec(String(text ?? "").trim()); return m ? { n: Number(m[1]), d: Number(m[2]) } : null; };
const FRACTION_WORD: Record<number, [string, string]> = { 2: ["half", "halves"], 3: ["third", "thirds"], 4: ["quarter", "quarters"], 5: ["fifth", "fifths"], 6: ["sixth", "sixths"], 8: ["eighth", "eighths"], 10: ["tenth", "tenths"] };
const partsWord = (d: number, n = 2) => FRACTION_WORD[d]?.[n === 1 ? 0 : 1] ?? `parts`;
const strips = (...list: FractionStrip[]): ReplayPlan => ({ kind: "fraction", strips: list });
const shaded = (n: number, d: number): ShowMeWhy => show(strips({ parts: d, shaded: n, label: `${n}/${d}`, tone: "right" }), `${n}/${d} means ${plural(d, "equal parts")} with ${n} shaded.`);
function halving(target: number): ShowMeWhy | null {
  const list: FractionStrip[] = [];
  for (let parts = 1; parts <= target && parts <= 16; parts *= 2) list.push({ parts, shaded: 0, label: parts === 1 ? "1 whole" : `${parts} ${partsWord(parts)}` });
  return list.length > 1 ? show(strips(...list), `Halve every part each time: ${then(list.map((s) => s.parts))} equal parts.`) : null;
}
function compareFractions(fractions: string[], right: string[]): ShowMeWhy | null {
  const list = fractions.map(fraction);
  if (list.some((f) => !f)) return null;
  return show(strips(...list.map((f, i) => ({ parts: f!.d, shaded: f!.n, label: fractions[i], tone: right.includes(fractions[i]) ? ("right" as const) : undefined }))), "Line the strips up from the same start. The longer shaded part is the bigger fraction.");
}
const fractionLine = (target: { n: number; d: number }[], right?: string): ReplayPlan => ({
  kind: "fractionLine",
  denominator: target.length === 1 ? target[0].d : 1,
  points: target.map((f) => ({ ...f, tone: right == null || right === `${f.n}/${f.d}` ? ("right" as const) : undefined })),
});

// ── Column method ───────────────────────────────────────────────────────────
/** Works the column on the mat, as the child must, and records each crossing-out, carry and digit in order. */
function columnPlan(plan: ColumnPlan): Extract<ReplayPlan, { kind: "column" }> | null {
  let state = startColumn(plan);
  let step = 0;
  const marks: { column: number; value: number; step: number }[] = [], carries: { column: number; step: number }[] = [], digits: { column: number; digit: number; step: number }[] = [];
  for (let column = currentColumn(state), guard = 0; column >= 0 && guard < 20; column = currentColumn(state), guard++) {
    while (columnNeedsTrade(plan, state)) {
      const froms = plan.operation === "-" ? [column - 1, column - 2, column - 3] : [column];
      const traded = froms.filter((from) => from >= 0).map((from) => tradeColumn(plan, state, from)).find((result) => result.ok);
      if (!traded?.ok) return null;
      step += 1;
      if (plan.operation === "-") traded.state.history.forEach((values, i) => { if (values.length > state.history[i].length) marks.push({ column: i, value: values.at(-1)!, step }); });
      else carries.push({ column: traded.from - 1, step });
      state = traded.state;
    }
    const digit = expectedDigit(plan, state, column);
    const written = writeDigit(plan, state, digit);
    if (!written.right) return null;
    step += 1;
    digits.push({ column, digit, step });
    state = written.state;
  }
  return { kind: "column", operation: plan.operation, places: plan.places as MatPlace[], top: plan.top, bottom: plan.bottom, marks, carries, digits };
}
const digitsOf = (n: number, length: number) => String(n).padStart(length, "0").split("").map(Number);
function columnSum(a: number, b: number, op: "+" | "-"): ShowMeWhy | null {
  const answer = op === "+" ? a + b : a - b;
  const length = Math.max(3, String(Math.max(a, b, answer)).length);
  if (length > 4 || answer < 0) return null;
  const places = ALL_PLACES.slice(5 - length);
  const plan = columnPlan({ kind: "column", operation: op, places: places as ColumnPlan["places"], top: digitsOf(a, length), bottom: digitsOf(b, length), answer, check: false });
  if (!plan) return null;
  const traded = plan.marks.length || plan.carries.length;
  return show(plan, `${fmt(a)} ${op === "+" ? "+" : "−"} ${fmt(b)} = ${fmt(answer)}. Start with the ones.${traded ? op === "+" ? " When a column makes 10 or more, trade 10 for 1 of the next column." : " When a column does not have enough, trade 1 from the next column for 10." : ""}`);
}

// ── Hands-on boards ─────────────────────────────────────────────────────────
type PlanBuilder<P> = (plan: P, q: Q, ctx: ShowMeWhyContext) => ShowMeWhy | null;
type ByKind<T extends { kind: string }> = { [K in T["kind"]]: PlanBuilder<Extract<T, { kind: K }>> };

const skipSequence = (q: Q) => { const seq: number[] = q.sequence ?? []; return seq.includes(-1) ? seq.map((v) => (v === -1 ? Number(q.answer) : v)) : [...seq, Number(q.answer)]; };

/** Level 2 boards: one replay per hands-on kind (a new kind will not compile until it has one). */
const LEVEL2: ByKind<Level2HandsOn> = {
  money: (p) => show(money(0, moneyInCountOrder(p.values), p.values.reduce((n, v) => n + v, 0), "").plan),
  jumps: (p) => show(jumps(p.start, [...Array.from({ length: p.tens }, (_, i) => p.start + p.direction * 10 * (i + 1)), ...(p.ones ? [p.start + p.direction * (p.tens * 10 + p.ones)] : [])])),
  join: (p) => joinBlocks(p.a, p.b),
  takeAway: (p) => show(jumps(p.total, placeJumps(p.total, p.remove, -1))),
  missingPart: (p) => { const places: MatPlace[] = ["hundreds", "tens", "ones"]; return show({ kind: "mat", places, counts: countsFor(p.target, places), focus: places.indexOf(p.missing) }); },
  build: (p) => show(matOf(p.target)),
  trade: (p) => { const places: MatPlace[] = ["hundreds", "tens", "ones"]; return show({ kind: "mat", places, counts: [p.standard.hundreds, p.standard.tens, p.standard.ones], trade: p.standard.hundreds ? 0 : 1 }); },
  regroup: (p) => { const places: MatPlace[] = ["hundreds", "tens", "ones"]; return show({ kind: "mat", places, counts: countsFor(p.number, places), trade: 0, focus: 1 }); },
  roll: (p) => show(roll(p.value, 10).plan),
  pairs: (p) => show({ kind: "pairs", value: p.value }),
  rows: (p) => show(rowsOf(p.rows, p.perRow, "total", p.label === "Row" ? "row" : "group")?.plan ?? null),
  factFamily: (p, q) => show({ kind: "factFamily", whole: p.family[2], parts: [p.family[0], p.family[1]], op: "+", sentences: q.answers ?? [] }),
  order: (p) => show({ kind: "train", cars: [...p.numbers].sort((a, b) => (p.descending ? b - a : a - b)).map((n) => ({ label: fmt(n), value: n })) }),
  flag: (_p, q, ctx) => placeOnLine(Number(q.expected), q.min, q.max, q.step, ctx),
  skipJump: (_p, q) => { const seq = skipSequence(q); return show(jumps(seq[0], seq.slice(1), q.sequence?.includes(-1) ? { land: Number(q.answer) } : {})); },
  patternTiles: (p) => show({ kind: "tape", cells: [p.start, ...p.expected], rule: `${sign(p.expected[0] - p.start)}${Math.abs(p.expected[0] - p.start)}`, given: 1 }),
  friendlyTen: (p) => show(jumps(p.a, [p.a + p.fill, ...(p.b > p.fill ? [p.a + p.b] : [])])),
  purse: (p) => show(jumps(0, p.prices.map((_, i) => p.prices.slice(0, i + 1).reduce((n, entry) => n + entry.price, 0)), { money: "dollars" })),
  hoops: (_p, q) => oddEvenSort(q),
  // W4 L3 facts (L2-NN-03): a double is two equal rows; a near double is a double and 1 more; any
  // other fact bridges ten on the number line.
  addFact: (p) => {
    const big = Math.max(p.a, p.b);
    // Each row is named by what it holds ("5 + 1" and "5"), not a running total; the total shows once.
    if (p.strategy === "double") return show({ kind: "rows", rows: 2, perRow: p.a, label: "row", count: "total", rowLabels: [String(p.a), String(p.a)] });
    if (p.strategy === "nearDouble") return show({ kind: "rows", rows: 2, perRow: big, label: "row", count: "total", total: p.a + p.b, rowLabels: [`${big - 1} + 1`, String(big - 1)] });
    return show(jumps(p.a, [10, p.a + p.b]));
  },
  // Count on from the part to the whole, the tens then the ones: the answer is the distance jumped.
  missingNumber: (p) => { const tens = Math.floor((p.total - p.a) / 10); return show(jumps(p.a, [...Array.from({ length: tens }, (_, i) => p.a + 10 * (i + 1)), ...((p.total - p.a) % 10 ? [p.total] : [])], { answer: "gap" })); },
};

/** Level 3 boards. */
const LEVEL3: ByKind<Level3HandsOn> = {
  column: (p) => { const plan = columnPlan(p); return plan ? show(plan) : null; },
  regroup: (p) => { const places: MatPlace[] = ["hundreds", "tens", "ones"]; return show({ kind: "mat", places, counts: countsFor(p.number % 1000, places), trade: 0, focus: 1 }); },
  jumps: (p) => {
    if (p.mode === "add") return show(friendlyJumps(p.total, p.part).plan);
    if (p.mode === "back") {
      const down = p.total % 10;
      const stops = down && down < p.part ? [p.total - down, ...placeJumps(p.total - down, p.part - down, -1)] : placeJumps(p.total, p.part, -1);
      return show(jumps(p.total, stops));
    }
    const up = (10 - (p.part % 10)) % 10;
    const stops = up && p.part + up < p.total ? [p.part + up, ...placeJumps(p.part + up, p.total - p.part - up, 1)] : placeJumps(p.part, p.total - p.part, 1);
    return show(jumps(p.part, stops, { answer: "gap" }));
  },
  bar: (p) => show({ kind: "bars", bars: p.steps.map((step) => (step.sign === "-" ? { parts: [step.change, step.result], unknown: "b" as const } : { parts: [step.from, step.change], unknown: "whole" as const })) }),
  rows: (p) => show(rowsOf(p.rows, p.perRow, "total", p.label === "Row" ? "row" : "group", p.sentence ? { sentence: true } : {})?.plan ?? null),
  flag: (_p, q, ctx) => (q.kind === "number_line_place" ? fractionPoint(q) : placeOnLine(Number(q.expected), q.min, q.max, q.step, ctx)),
  join: (p) => joinBlocks(p.a, p.b),
  roll: (p) => show(roll(p.value, p.unit).plan),
  factFamily: (p) => show({ kind: "factFamily", whole: p.family[2], parts: [p.family[0], p.family[1]], op: p.frames.includes("×") ? "×" : "+", sentences: p.answers }),
  partition: (p) => {
    const from = p.places.findIndex((_, i) => i < p.places.length - 1 && p.standard[i] > 0 && p.standard[i + 1] + 10 <= 19);
    return from < 0 ? show({ kind: "mat", places: p.places as MatPlace[], counts: p.standard }) : show({ kind: "mat", places: p.places as MatPlace[], counts: p.standard, trade: from });
  },
  order: (p) => show({ kind: "train", cars: [...p.numbers].sort((a, b) => (p.ascending ? a - b : b - a)).map((n) => ({ label: fmt(n), value: n })) }),
  money: (p) => show(money(0, [...p.pieces].sort((a, b) => b - a), 0, "", "", "cents").plan),
  change: (p) => show(change(p.cost, makeAmount(p.paid - p.cost), "decimal")),
  priceLine: (p) => show(jumps(0, Array.from({ length: p.quantity }, (_, i) => Math.round(p.price * (i + 1) * 100) / 100), { money: "decimal" })),
  // The shop card's own replay (start at one price, add the other) is the question's.
  shopTotal: () => null,
  machine: (p) => show({ kind: "tape", cells: p.outputs, rule: `+${p.step}`, given: 1 }),
  decision: (p) => { const stop = stoppingRule(p.rules, p.value); return show({ kind: "decision", value: p.value, rules: p.rules.slice(0, stop + 1).map((rule, i) => ({ text: rule.text, holds: i === stop })), output: Number(p.answer) }); },
};

function oddEvenSort(q: Q): ShowMeWhy | null {
  const numbers: number[] = q.numbers ?? [], labels: string[] = q.labels ?? numbers.map(String);
  if (!numbers.length) return null;
  const item = (n: number, i: number) => (labels[i] === String(n) ? String(n) : `${labels[i]} = ${n}`);
  // The hoops board's own line says how to sort; the replay sorts them.
  return show({ kind: "sort", bins: [{ label: "Odd", items: numbers.flatMap((n, i) => (n % 2 ? [item(n, i)] : [])) }, { label: "Even", items: numbers.flatMap((n, i) => (n % 2 ? [] : [item(n, i)])) }] });
}

function fractionPoint(q: Q): ShowMeWhy | null {
  const target = fraction(q.targetFraction ?? q.answer);
  if (!target) return null;
  return show(fractionLine([target]), `Split 0 to 1 into ${plural(target.d, "equal parts")}. Count ${target.n} ${partsWord(target.d, target.n)} from 0: ${target.n}/${target.d}.`);
}

// ── Tasks planned from their question ───────────────────────────────────────
const PROMPTS: [RegExp, (m: RegExpExecArray, q: Q) => ShowMeWhy | null][] = [
  [/^Which expanded form matches (\d+)\?$/, (m) => { const n = Number(m[1]); return show(matOf(n), valueLine(n)); }],
  [/^What digit is in the (hundreds|tens|ones) column in ([\d,]+)\?$/, (m) => { const n = Number(m[2].replace(/,/g, "")), place = m[1] as MatPlace; return show(matOf(n, place), `${valueLine(n)} The ${PLACE_WORD[place][1]} digit is ${countsFor(n, placesFor(n))[placesFor(n).indexOf(place)]}.`); }],
  [/^(?:Which number belongs|What number is halfway) between ([\d,]+) and ([\d,]+)\?$/, (m) => halfway(Number(m[1].replace(/,/g, "")), Number(m[2].replace(/,/g, "")))],
  [/^(\d+) .+? (?:are|is) shared into (\d+) equal groups\. How many .+ in each group\?$/, (m) => { const total = Number(m[1]), groups = Number(m[2]); return Number.isInteger(total / groups) ? withSay(divide(total, groups, total / groups, "share"), `Deal ${total} out into ${groups} equal groups: ${total / groups} in each, because ${groups} × ${total / groups} = ${total}.`) : null; }],
  [/^(?:If (\d+) \+ \? = (\d+), what is the missing number\?|Complete the fact family: (\d+) \+ \? = (\d+)\.)$/, (m) => { const [a, whole] = m[1] ? [Number(m[1]), Number(m[2])] : [Number(m[3]), Number(m[4])]; return whole > a ? show(bar(a, whole - a, "b").plan, `Think ${whole} − ${a}: the missing part is ${whole - a}, because ${a} + ${whole - a} = ${whole}.`) : null; }],
  [/^Solve (\d+) \+ (\d+)\.$/, (m) => friendlyJumps(Number(m[1]), Number(m[2]))],
  [/^Type the numbers from smallest to largest: ([\d,; ]+)\.$/, (m) => { const numbers = m[1].split(";").map((x) => Number(x.trim().replace(/,/g, ""))).sort((a, b) => a - b); return show({ kind: "train", cars: numbers.map((n) => ({ label: fmt(n), value: n })) }, `Compare the biggest place first, then the next: ${numbers.map(fmt).join(", ")}.`); }],
  [/^(\d+) .+? shared into (\d+) groups\. Then (\d+) more .+? added to each group\./, (m) => { const total = Number(m[1]), groups = Number(m[2]), more = Number(m[3]), per = total / groups; return Number.isInteger(per) ? withSay(rowsOf(groups, per + more, "total", "group"), `${total} shared into ${groups} groups is ${per} in each. ${more} more in each makes ${per + more}: ${groups} × ${per + more} = ${groups * (per + more)}.`) : null; }],
  [/^(\d+) ÷ (\d+) = \?$/, (m) => { const total = Number(m[1]), groups = Number(m[2]); return Number.isInteger(total / groups) ? withSay(divide(total, groups, total / groups, "share"), `${total} ÷ ${groups} = ${total / groups}, because ${groups} × ${total / groups} = ${total}.`) : null; }],
  [/^(\d+) × \? = (\d+)$/, (m) => { const rows = Number(m[1]), total = Number(m[2]); return Number.isInteger(total / rows) ? withSay(rowsOf(rows, total / rows, "each"), `${rows} rows of ${total / rows} make ${total}, so ${rows} × ${total / rows} = ${total}.`) : null; }],
  [/^(\d+) shared into groups of (\d+) makes how many groups\?$/, (m) => { const total = Number(m[1]), per = Number(m[2]); return Number.isInteger(total / per) ? rowsOf(total / per, per, "groups", "group") : null; }],
  [/^There are (\d+) bags with (\d+) .+? in each bag\.(?: Then (\d+) more bags are added.*)? How many .+ altogether\?$/, (m) => { const bags = Number(m[1]) + Number(m[3] ?? 0), per = Number(m[2]); return withSay(rowsOf(bags, per, "total", "group"), m[3] ? `${m[1]} bags and ${m[3]} more make ${bags} bags of ${per}: ${bags} × ${per} = ${bags * per}.` : `${bags} bags of ${per}: ${bags} × ${per} = ${bags * per}.`); }],
  [/rounded to the nearest (10|100|1,000)\b|to the nearest (10|100|1,000)\?$/, (m, q) => { const unit = Number((m[1] ?? m[2]).replace(/,/g, "")); const value = Number(/(\d[\d,]*)/.exec(q.prompt)?.[1]?.replace(/,/g, "")); return Number.isFinite(value) ? roll(value, unit) : null; }],
  [/^About how many counters are in this collection\? Choose the nearest 10\.$/, (_m, q) => { const v = q.visual; return v?.type === "array" ? withSay(rowsOf(v.rows, v.columns, "total", "row", { about: Number(q.answer) }), `Count by the rows: ${counts(v.rows, v.columns)}. ${v.rows * v.columns === Number(q.answer) ? `That is ${q.answer}.` : `${v.rows * v.columns} is about ${q.answer}.`}`) : null; }],
];
const withSay = (why: ShowMeWhy | null, say: string | null) => (why ? show(why.plan, say) : null);
function halfway(a: number, b: number): ShowMeWhy {
  const mid = (a + b) / 2;
  return show(jumps(a, [mid, b], { land: mid }), `${fmt(a)} and ${fmt(b)} are ${fmt(b - a)} apart. Halfway is ${fmt((b - a) / 2)} on from ${fmt(a)}: ${fmt(mid)}.`);
}
const fromPrompt = (q: Q) => {
  for (const [pattern, build] of PROMPTS) { const m = pattern.exec(String(q.prompt ?? "")); if (m) return build(m, q); }
  return null;
};

const mabCounts = (q: Q) => {
  const v = q.kind === "typed_response" ? q.visual : q;
  const order: [MatPlace, string][] = [["ten_thousands", "tenThousands"], ["thousands", "thousands"], ["hundreds", "hundreds"], ["tens", "tens"], ["ones", "ones"]];
  const names: string[] = v?.placeValues ?? ["hundreds", "tens", "ones"];
  const places = order.filter(([place]) => names.includes(place)).map(([place]) => place);
  return { places, counts: places.map((place) => Number(v?.[order.find(([p]) => p === place)![1]] ?? 0)) };
};

/** Tasks without a board: one builder per question kind. */
const BY_QUESTION: Partial<Record<Year2QuestionData["kind"], (q: Q, ctx: ShowMeWhyContext) => ShowMeWhy | null>> = {
  place_value_builder: (q) => {
    const { places, counts } = mabCounts(q);
    const n = valueOf(places, counts);
    const focus = q.mode === "identify_place" ? PLACE_BY_NAME[q.place] : undefined;
    // "What number is shown?" keeps the task's own working (each place's value, then the total).
    return show({ kind: "mat", places, counts, ...(focus ? { focus: places.indexOf(focus) } : {}) }, focus ? `${valueLine(n, places, counts)} There ${counts[places.indexOf(focus)] === 1 ? "is" : "are"} ${placeCount(focus, counts[places.indexOf(focus)])}.` : null);
  },
  typed_response: (q) => {
    if (q.visual?.type === "mab") { const { places, counts } = mabCounts(q); return show({ kind: "mat", places, counts }); }
    return fromPrompt(q);
  },
  multiple_choice: (q) => fromPrompt(q),
  partition_expand: (q) => {
    const n = Number(q.target), places = placesFor(n), counts = countsFor(n, places);
    if (q.mode === "flexible_partition") { const from = counts.findIndex((c, i) => c > 0 && i < counts.length - 1); return from < 0 ? null : tradeOne(n, places, counts, from); }
    return show({ kind: "mat", places, counts }, valueLine(n, places, counts));
  },
  addition_strategy: (q) => friendlyJumps(Number(q.a), Number(q.b)),
  subtraction_strategy: (q) => { const m = /(\d+) - (\d+)/.exec(q.prompt); return m ? splitSum(Number(m[1]), Number(m[2]), "-") : null; },
  fact_family: (q) => {
    const [a, b, whole] = (q.family ?? []).map(Number);
    if (q.familyType === "mult_div") {
      if (q.mode === "derive_twos") return withSay(divide(whole, 2, whole / 2, "share"), `Double ${whole / 2} is ${whole}, so ${whole} halved into 2 equal groups is ${whole / 2}: ${whole} ÷ 2 = ${whole / 2}.`);
      const [x, y] = [a, b];
      if (q.mode === "word_problems") { const per = Number(/groups of (\d+)/.exec(q.prompt)?.[1] ?? /with (\d+) counters in each/.exec(q.prompt)?.[1]); const rows = whole / per; return Number.isInteger(rows) ? withSay(rowsOf(rows, per, /groups of/.test(q.prompt) ? "groups" : "total", /rows/.test(q.prompt) ? "row" : "group"), `${rows} × ${per} = ${whole}, so ${whole} ÷ ${per} = ${rows}.`) : null; }
      return show({ kind: "factFamily", whole, parts: [x, y], op: "×", sentences: q.answers ?? [] }, `${x}, ${y} and ${whole} are one family: ${x} × ${y} = ${whole}, ${y} × ${x} = ${whole}, ${whole} ÷ ${x} = ${y} and ${whole} ÷ ${y} = ${x}.`);
    }
    if (q.mode === "word_problems") {
      const sentence = String(q.answers?.[0] ?? "");
      const take = /(\d+) - (\d+) = (\d+)/.exec(sentence), join = /(\d+) \+ (\d+) = (\d+)/.exec(sentence);
      if (take) return show(bar(Number(take[2]), Number(take[3]), "b").plan, `The whole is ${take[1]}. ${take[1]} − ${take[2]} = ${take[3]}.`);
      return join ? show(bar(Number(join[1]), Number(join[2]), "whole").plan, `Put the parts together: ${join[1]} + ${join[2]} = ${join[3]}.`) : null;
    }
    const parts = [a, b, whole].sort((x, y) => x - y);
    return show({ kind: "factFamily", whole: parts[2], parts: [parts[0], parts[1]], op: "+", sentences: q.answers ?? [] }, `${parts[0]}, ${parts[1]} and ${parts[2]} are one family: the two parts add to ${parts[2]}, and ${parts[2]} take away one part leaves the other.`);
  },
  arrays: (q) => rowsOf(q.rows, q.columns, "total", "row", q.mode === "repeated_addition" ? { sentence: true } : {}),
  equal_groups: (q) => rowsOf(q.groups, q.itemsPerGroup, "total", "group"),
  // The task's own explanation says the fact; the replay adds how the counters move.
  division_groups: (q) => withSay(divide(q.total, q.groups, q.groupSize, q.mode === "sharing" ? "share" : "group"), q.mode === "sharing" ? `Deal them out one at a time, round the ${q.groups} groups.` : `Make groups of ${q.groupSize} until none are left.`),
  odd_even_sort: (q) => oddEvenSort(q),
  mixed_word_problem: (q) => {
    // The task's own line counts up in dollars ($6, $7, $8 ...), so the replay adds $1 coins.
    if (q.countUp) { const { cost, payment } = q.countUp; return show(change(cost, payment - cost <= 10 ? Array(payment - cost).fill(1) : makeAmount(payment - cost)), null); }
    if (q.visual?.type === "shopping_list" && q.visual.items?.length === 2) {
      const [x, y] = q.visual.items.map((item: { price: number }) => item.price);
      return show(jumps(x, [Math.round((x + y) * 100) / 100], { money: "decimal" }), `Start at ${moneyText(x, "decimal")} and add ${moneyText(y, "decimal")}: ${moneyText(x + y, "decimal")}.`);
    }
    return fromPrompt(q);
  },
  number_line: (q, ctx) => (q.mode === "rounding" ? roll(Number(/(\d[\d,]*)/.exec(q.prompt)?.[1]?.replace(/,/g, "")), Number(/nearest (\d[\d,]*)/.exec(q.prompt)?.[1]?.replace(/,/g, "") ?? 10)) : placeOnLine(Number(q.expected), q.min, q.max, q.step, ctx)),
  area_model_select: (q) => (q.mode === "repeated_halving" ? halving(q.halvingTarget ?? q.denominator) : shaded(q.numerator, q.denominator)),
  set_model_select: (q) => withSay(divide(q.totalObjects, q.groupCount, q.groupSize, "share"), `Share ${q.totalObjects} into ${q.groupCount} equal groups: ${q.groupSize} in each. One group is 1/${q.groupCount}.`),
  build_the_whole: (q) => {
    const d = Number(q.denominator);
    if (q.mode === "fill_total") return show(strips({ parts: d, shaded: d, build: true, partValue: q.unitValue, label: `1/${d} = ${q.unitValue}`, tone: "right" }), `${d} parts of ${q.unitValue} make the whole: ${counts(d, q.unitValue)}. The whole is ${d * q.unitValue}.`);
    return show(strips({ parts: d, shaded: d, build: true, label: `${d} × 1/${d}`, tone: "right" }), `Copy the part along the whole: ${plural(d, partsWord(d))} make 1 whole.`);
  },
  fraction_compare: (q) => {
    // The bigger fraction of the two shown, whatever the task asked (a symbol, true or false, or the fraction itself).
    const [left, rightSide] = [fraction(q.leftFraction), fraction(q.rightFraction)];
    const gap = left && rightSide ? left.n / left.d - rightSide.n / rightSide.d : 0;
    const right = gap > 0 ? q.leftFraction : gap < 0 ? q.rightFraction : null;
    const why = compareFractions([q.leftFraction, q.rightFraction], right ? [right] : []);
    return why && right ? show(why.plan, `${why.say} ${right} is bigger.`) : why;
  },
  number_line_place: (q) => {
    if (q.mode === "order_fractions") {
      const list = String(q.answer).split(",").map(fraction);
      return list.every(Boolean) ? show(fractionLine(list as { n: number; d: number }[]), `On a 0 to 1 line, the further from 0 the bigger: ${then(String(q.answer).split(","))}.`) : null;
    }
    return fractionPoint(q);
  },
  skip_count: (q) => (q.sequence?.length ? show({ kind: "tape", cells: q.algorithmPattern ?? q.sequence, rule: `+${q.step}`, given: 1 }, `Start at ${q.algorithmStart ?? q.sequence[0]}, then add ${q.step} each time: ${then(q.algorithmPattern ?? q.sequence)}.`) : null),
};

/** The replay and its line for a Level 2 or 3 Number lesson task (no line when the board's own line says it). */
export function showMeWhyLevel23(level: Level, lessonId: string, question: Year2QuestionData, ctx: ShowMeWhyContext = {}): ShowMeWhy {
  try {
    const q = question as Q;
    if (level === 2) {
      const plan = level2HandsOn(lessonId, question);
      const why = plan ? (LEVEL2[plan.kind] as PlanBuilder<Level2HandsOn>)(plan, q, ctx) : null;
      if (why?.plan) return why;
    } else {
      const plan = level3HandsOn(lessonId, question);
      const why = plan ? (LEVEL3[plan.kind] as PlanBuilder<Level3HandsOn>)(plan, q, ctx) : null;
      if (why?.plan) return why;
    }
    return BY_QUESTION[question.kind]?.(q, ctx) ?? show(null);
  } catch {
    // A replay is extra help: a question shape we did not plan for must never block the answer sheet.
    return show(null);
  }
}

/**
 * The line on a Level 2 or 3 Number "Not quite" sheet: the board's method line (or the task's own
 * explanation), then the replay's line, saying nothing twice. The bare "The correct answer is …"
 * fallback gives way to the replay's line when there is one.
 */
export function lessonWrongLine(level: Level, lessonId: string, question: Year2QuestionData, correctAnswer: string, why = showMeWhyLevel23(level, lessonId, question)): string {
  const board = level === 2 ? (() => { const plan = level2HandsOn(lessonId, question); return plan ? level2Explanation(plan, question) : null; })() : (() => { const plan = level3HandsOn(lessonId, question); return plan ? level3Explanation(plan) : null; })();
  const own = board ?? getQuestionExplanation(question, correctAnswer, level !== 2 || drawsModel(question));
  const generic = !board && /^The correct answer is .+\.( Check the model and the value of each part\.)?$/.test(own);
  return joinLines(generic && why.say ? [why.say] : [own, why.say]) || own;
}

/** The answer a lesson task marks as correct (for the sheet and the audit). */
export const lessonCorrectAnswer = (question: Year2QuestionData) => getQuestionCorrectAnswer(question) ?? "See the worked correction";

// ── Weekly quiz review ──────────────────────────────────────────────────────
export type NumberQuizQuestion = { id: string; prompt: string; visual?: Fields; options?: string[]; correctIndex?: number; correctValue?: string };

/** A number as a quiz writes it: "35,562" -> 35562. */
const num = (text: string) => Number(text.replace(/,/g, ""));
/** A quiz list: numbers with thousands commas are separated by semicolons, smaller ones by commas. */
const listItems = (text: string) => (text.includes(";") ? text.split(";") : text.split(",")).map((x) => x.trim());
const opOf = (symbol: string) => (symbol === "+" ? "+" : "-");

const QUIZ: [RegExp, (m: RegExpExecArray, q: NumberQuizQuestion, answer: string) => ShowMeWhy | null][] = [
  // Level 2 Week 10: the picture is the whole set, so the replay deals it into rows or groups.
  [/^Share these (\d+) counters equally into (\d+) rows\./, (m) => { const [total, rows] = [Number(m[1]), Number(m[2])]; return rowsOf(rows, total / rows, "each", "row"); }],
  [/^Put these (\d+) counters into groups of (\d+)\./, (m) => { const [total, size] = [Number(m[1]), Number(m[2])]; return rowsOf(total / size, size, "groups", "group"); }],
  [/^Listen\. Which numeral did you hear\?$/, (_m, _q, answer) => { const n = Number(answer); return show(matOf(n), valueLine(n)); }],
  [/^What number do (\d+) hundreds?, (\d+) tens? and (\d+) ones? make\?$/, (m) => { const n = Number(m[1]) * 100 + Number(m[2]) * 10 + Number(m[3]); return show(matOf(n), valueLine(n)); }],
  [/^Write the numeral: (.+)\.$/, (_m, _q, answer) => { const n = Number(answer); return show(matOf(n), valueLine(n)); }],
  [/^(?:How is (\d+) partitioned into place-value parts\?|Which expanded form has the same value as (\d+)\?)$/, (m) => { const n = Number(m[1] ?? m[2]); return show(matOf(n), valueLine(n)); }],
  [/^(\d+) is renamed as (\d+) \+ __\./, (m) => { const n = Number(m[1]), places: MatPlace[] = ["hundreds", "tens", "ones"], c = countsFor(n, places); return c[0] - Number(m[2]) / 100 === 1 ? show(tradeOne(n, places, c, 0).plan, `Trade 1 hundred for 10 tens: ${n} is ${m[2]} + ${n - Number(m[2])}.`) : null; }],
  [/^([\d,]+) = ([\d,]+) \+ ___ \+ (\d+)\./, (m, _q, answer) => { const n = num(m[1]); return show(matOf(n, "thousands"), `${valueLine(n)} The thousands part is ${fmt(Number(answer))}.`); }],
  [/^Which list is ordered from least to greatest\?$/, (_m, _q, answer) => { const list = listItems(answer); return show({ kind: "train", cars: list.map((label) => ({ label: /\//.test(label) ? label : fmt(num(label)), value: 0 })) }, `Compare the biggest place first, then the next: ${list.map((x) => (/\//.test(x) ? x : fmt(num(x)))).join(answer.includes(";") ? "; " : ", ")}.`); }],
  [/^Which multiple of 10 is the marker closest to\?$/, (_m, q) => (q.visual?.type === "number_line" ? roll(q.visual.marker, 10) : null)],
  [/^(?:Which number is marked on the number line|What is the best estimate for the marker)\?$/, (_m, q) => { const v = q.visual; return v?.type === "number_line" ? placeOnLine(v.marker, v.min, v.max, v.ticks[1] - v.ticks[0], {}) : null; }],
  [/^Is (\d+) odd or even\?$/, (m) => { const n = Number(m[1]); return show({ kind: "pairs", value: n }, `${n} makes ${Math.floor(n / 2)} pairs with ${n % 2 ? "1 left over, so it is odd" : "none left over, so it is even"}.`); }],
  [/^(\d+) \+ (\d+) = (\d+)\. Is the sum odd or even\?$/, (m) => { const n = Number(m[3]); return show({ kind: "pairs", value: n }, `${n} makes ${Math.floor(n / 2)} pairs with ${n % 2 ? "1 left over, so the sum is odd" : "none left over, so the sum is even"}.`); }],
  [/^Every number in this pattern is (odd|even): ([\d, ]+), __\./, (m, _q, answer) => { const seq = m[2].split(",").map(Number); return show(jumps(seq[0], [...seq.slice(1), Number(answer)]), `The next ${m[1]} number is 2 more: ${then([...seq, answer])}.`); }],
  [/^Where does the open number-line path finish\?$/, (_m, q) => { const v = q.visual; if (v?.type !== "jump_line") return null; const stops = (v.jumps as number[]).map((_, i) => v.start + (v.jumps as number[]).slice(0, i + 1).reduce((n: number, j: number) => n + j, 0)); return show(jumps(v.start, stops), `Start at ${v.start}: ${jumpWorking(v.start, stops)}.`); }],
  [/^Add: (\d+) \+ (\d+)\.$/, (m) => { const [a, b] = [Number(m[1]), Number(m[2])]; return show(joinBlocks(a, b).plan, `Join the tens: ${Math.floor(a / 10) * 10} + ${Math.floor(b / 10) * 10} = ${(Math.floor(a / 10) + Math.floor(b / 10)) * 10}. Join the ones: ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}. Altogether ${a + b}.`); }],
  [/^Use a friendly number to solve (\d+) \+ (\d+)\.$/, (m) => friendlyJumps(Number(m[1]), Number(m[2]))],
  [/^Subtract by splitting tens and ones: (\d+) - (\d+)\.$/, (m) => splitSum(Number(m[1]), Number(m[2]), "-")],
  [/^Use a known fact to solve (\d+) - (\d+)\.$/, (m) => {
    const [a, b] = [Number(m[1]), Number(m[2])], round = Math.ceil(b / 10) * 10, back = round - b;
    return back ? show(jumps(a, [a - round, a - b]), `${b} is ${back} less than ${round}. ${a} − ${round} = ${a - round}, then add ${back} back: ${a - b}.`) : splitSum(a, b, "-");
  }],
  [/^Which subtraction fact belongs to (\d+) \+ (\d+) = (\d+)\?$/, (m) => show({ kind: "factFamily", whole: Number(m[3]), parts: [Number(m[1]), Number(m[2])], op: "+", sentences: [`${m[1]} + ${m[2]} = ${m[3]}`, `${m[3]} - ${m[1]} = ${m[2]}`, `${m[3]} - ${m[2]} = ${m[1]}`] }, `Start with the whole, ${m[3]}, and take away one part: the other part is left.`)],
  [/^(\d+) ([+-]) (\d+) = (\d+) is in a fact family\. Enter the missing number:/, (m) => {
    const [x, y, z] = [Number(m[1]), Number(m[3]), Number(m[4])];
    const [whole, a, b] = m[2] === "+" ? [z, x, y] : [x, z, y];
    return show({ kind: "factFamily", whole, parts: [a, b], op: "+", sentences: [`${a} + ${b} = ${whole}`, `${b} + ${a} = ${whole}`, `${whole} - ${a} = ${b}`, `${whole} - ${b} = ${a}`] }, `${a}, ${b} and ${whole} are one family: the two parts add to ${whole}, and ${whole} take away one part leaves the other.`);
  }],
  [/^(\d+) game pieces include (\d+) blue pieces(?: and (\d+) of another colour)?\./, (m) => { const whole = Number(m[1]), blue = Number(m[2]); return show(bar(blue, whole - blue, "b").plan, `The whole is ${whole}. ${whole} − ${blue} = ${whole - blue}, and ${blue} + ${whole - blue} = ${whole} checks it.`); }],
  [/^Count (forward|back) (\d+) steps by (\d+) from (\d+)\.$/, (m) => { const dir = m[1] === "forward" ? 1 : -1, steps = Number(m[2]), by = Number(m[3]), from = Number(m[4]); const stops = Array.from({ length: steps }, (_, i) => from + dir * by * (i + 1)); return show(jumps(from, stops), `Start at ${from} and jump ${m[1] === "forward" ? "on" : "back"} ${by} each time: ${then(stops)}.`); }],
  [/^Enter the missing number: ([\d, _]+)\.$/, (m, _q, answer) => { const seq = m[1].split(",").map((x) => (x.trim() === "__" ? Number(answer) : Number(x))); return show(jumps(seq[0], seq.slice(1), { land: Number(answer) }), `It changes by ${Math.abs(seq[1] - seq[0])} each time: ${then(seq)}.`); }],
  [/^Create the next term: ([\d, ]+), __\.$/, (m, _q, answer) => { const seq = [...m[1].split(",").map(Number), Number(answer)]; return show({ kind: "tape", cells: seq, rule: `${sign(seq[1] - seq[0])}${Math.abs(seq[1] - seq[0])}`, given: seq.length - 1 }, `${seq[1] > seq[0] ? "Add" : "Take away"} ${Math.abs(seq[1] - seq[0])} each time: ${then(seq)}.`); }],
  [/pattern (?:has|shown)/, (_m, q, answer) => { const terms: number[] = q.visual?.terms ?? []; if (terms.length < 2) return null; const next = Number(answer); const seq = Number.isFinite(next) ? [...terms, next] : terms; return show({ kind: "tape", cells: seq, rule: `${sign(terms[1] - terms[0])}${Math.abs(terms[1] - terms[0])}`, given: terms.length }, `${terms[1] > terms[0] ? "Add" : "Take away"} ${Math.abs(terms[1] - terms[0])} each time: ${then(seq)}.`); }],
  [/^How much money is shown\?/, (_m, q) => { const values: number[] = (q.visual?.items ?? []).map((i: { value: number }) => i.value).sort((a: number, b: number) => b - a); const total = values.reduce((n, v) => n + v, 0); return values.length ? money(0, values, total, "Start with the biggest.") : null; }],
  [/^How many cents has the same value as the money shown\?$/, (_m, q) => { const values: number[] = (q.visual?.items ?? []).map((i: { value: number }) => i.value).sort((a: number, b: number) => b - a); const total = values.reduce((n, v) => n + v, 0); return values.length ? money(0, values, total, "Start with the biggest. 100 cents make 1 dollar.", `That makes ${Math.round(total * 100)} cents.`, "cents") : null; }],
  [/^One item costs \$(\d+) and another costs \$(\d+)\./, (m) => { const [a, b] = [Number(m[1]), Number(m[2])]; return show(jumps(a, [a + b], { money: "dollars" }), `Start at $${a} and add $${b}: $${a + b}.`); }],
  [/^One item costs \$(\d+)\. You buy (\d+)\./, (m) => { const [price, n] = [Number(m[1]), Number(m[2])]; return show(jumps(0, Array.from({ length: n }, (_, i) => price * (i + 1)), { money: "dollars" }), `Jump $${price} once for each one: ${then(Array.from({ length: n }, (_, i) => `$${price * (i + 1)}`))}. ${n} × $${price} = $${n * price}.`); }],
  [/^You pay \$(\d+) for an item costing \$(\d+)\./, (m) => { const [paid, cost] = [Number(m[1]), Number(m[2])]; return show(change(cost, makeAmount(paid - cost)), `Count up from $${cost} to $${paid}: ${then(makeAmount(paid - cost).map((_, i, all) => `$${cost + all.slice(0, i + 1).reduce((n, v) => n + v, 0)}`))}. Your change is $${paid - cost}.`); }],
  [/^A notebook costs \$(\d+\.\d\d) and a pen costs \$(\d+\.\d\d)\./, (m) => { const [a, b] = [Number(m[1]), Number(m[2])]; return show(jumps(a, [Math.round((a + b) * 100) / 100], { money: "decimal" }), `Start at $${m[1]} and add $${m[2]}: ${moneyText(a + b, "decimal")}, which is ${Math.round((a + b) * 100)} cents.`); }],
  [/^(\d+) identical items cost \$(\d+\.\d\d) each\./, (m) => { const [n, price] = [Number(m[1]), Number(m[2])]; const stops = Array.from({ length: n }, (_, i) => Math.round(price * (i + 1) * 100) / 100); return show(jumps(0, stops, { money: "decimal" }), `Jump ${moneyText(price, "decimal")} once for each item: ${then(stops.map((s) => moneyText(s, "decimal")))}. That is ${Math.round(n * price * 100)} cents.`); }],
  [/^About how many counters are shown\? Choose the nearest 10\.$/, (_m, q, answer) => { const v = q.visual; if (v?.type !== "dots") return null; const rows = Math.ceil(v.count / v.cols); return withSay(rowsOf(rows, v.cols, "total", "row", { total: v.count, about: Number(answer) }), `Count the full rows of ${v.cols}, then the rest: there are ${v.count}. ${v.count} is closer to ${answer} than to ${Number(answer) + (v.count < Number(answer) ? -10 : 10)}.`); }],
  [/^(?:Estimate|Round) ([\d,]+) to the nearest hundred\.$/, (m) => roll(num(m[1]), 100)],
  [/^([\d,]+) \+ ([\d,]+) was reported as ([\d,]+)\. Which estimate best checks that result\?$/, (m, _q, answer) => { const r = (n: number) => Math.round(n / 100) * 100; return show(null, `Round each number to the nearest hundred: ${fmt(r(num(m[1])))} + ${fmt(r(num(m[2])))} = ${fmt(num(answer))}. ${fmt(num(m[3]))} is far from that, so it needs checking.`); }],
  [/^Calculate (\d+) ([+−-]) (\d+)\.$/, (m) => splitSum(Number(m[1]), Number(m[3]), opOf(m[2]))],
  [/^Use regrouping to calculate (\d+) ([+−-]) (\d+)\.$/, (m) => columnSum(Number(m[1]), Number(m[3]), opOf(m[2]))],
  // Level 3 Week 4: a difference, and a subtraction from a known addition fact.
  [/^(?:How much more is (\d+) than (\d+)\?|What is the difference between (\d+) and (\d+)\?)$/, (m) => { const [a, b] = [Number(m[1] ?? m[3]), Number(m[2] ?? m[4])]; const stops = placeJumps(b, a - b, 1); return show(jumps(b, stops, { answer: "gap" }), `Count up from ${fmt(b)} to ${fmt(a)}: ${jumpWorking(b, stops)}. The difference is ${fmt(a - b)}.`); }],
  [/^If (\d+) \+ (\d+) = (\d+), what is \3 − (\d+)\?$/, (m) => { const [a, b, whole, take] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]; return show({ kind: "factFamily", whole, parts: [a, b], op: "+", sentences: [`${a} + ${b} = ${whole}`, `${whole} − ${a} = ${b}`, `${whole} − ${b} = ${a}`] }, `${a} and ${b} make ${whole}. Take one part, ${take}, from the whole and the other part is left: ${whole} − ${take} = ${whole - take}.`); }],
  // Level 3 Week 6 Lesson 2: two changes, in the order the story tells them.
  [/^A hall had (\d+) chairs\. (\d+) more were brought in, then (\d+) were packed away\./, (m) => { const [start, add, take] = [Number(m[1]), Number(m[2]), Number(m[3])]; return show(jumps(start, [start + add, start + add - take]), `Step 1: ${start} + ${add} = ${start + add}. Step 2: ${start + add} − ${take} = ${start + add - take}.`); }],
  [/^A library had (\d+) books\. It lent out (\d+) books, then received (\d+) new ones\./, (m) => { const [start, take, add] = [Number(m[1]), Number(m[2]), Number(m[3])]; return show(jumps(start, [start - take, start - take + add]), `Step 1: ${start} − ${take} = ${start - take}. Step 2: ${start - take} + ${add} = ${start - take + add}.`); }],
  // Level 3 Weeks 7, 8 and 11: the replay makes the groups the child had to find.
  [/^The array has (\d+) equal rows\. What is (\d+) ÷ \1\?$/, (m) => rowsOf(Number(m[1]), Number(m[2]) / Number(m[1]), "each", "row")],
  [/^(\d+) counters are shared equally into (\d+) groups\./, (m) => rowsOf(Number(m[2]), Number(m[1]) / Number(m[2]), "each", "group")],
  [/^(\d+) counters are arranged in groups of (\d+)\./, (m) => rowsOf(Number(m[1]) / Number(m[2]), Number(m[2]), "groups", "group")],
  [/^A library had (\d+) books and received (\d+) more\./, (m) => show(bar(Number(m[1]), Number(m[2]), "whole").plan, `${m[1]} and ${m[2]} more make the whole: ${m[1]} + ${m[2]} = ${Number(m[1]) + Number(m[2])}.`)],
  [/^A hall had (\d+) chairs\. (\d+) were moved\./, (m) => show(bar(Number(m[2]), Number(m[1]) - Number(m[2]), "b").plan, `The whole is ${m[1]}. Take away the ${m[2]} moved: ${m[1]} − ${m[2]} = ${Number(m[1]) - Number(m[2])}.`)],
  [/^A calculation for (\d+) \+ (\d+) gives (\d+)\. Is that result reasonable\?$/, (m) => { const r = (n: number) => Math.round(n / 100) * 100; return show(null, `Estimate: ${m[1]} is about ${r(Number(m[1]))} and ${m[2]} is about ${r(Number(m[2]))}, so the answer is about ${r(Number(m[1])) + r(Number(m[2]))}. ${m[3]} is ${Math.abs(Number(m[3]) - r(Number(m[1])) - r(Number(m[2]))) <= 100 ? "close to that, so it is reasonable" : Number(m[3]) > r(Number(m[1])) + r(Number(m[2])) ? "far too large" : "far too small"}.`); }],
  [/^Which multiplication fact checks (\d+) ÷ (\d+) = (\d+)\?$/, (m) => show({ kind: "factFamily", whole: Number(m[1]), parts: [Number(m[2]), Number(m[3])], op: "×", sentences: [`${m[1]} ÷ ${m[2]} = ${m[3]}`, `${m[2]} × ${m[3]} = ${m[1]}`] }, `${m[2]} groups of ${m[3]} make ${m[1]}, so ${m[2]} × ${m[3]} = ${m[1]} checks ${m[1]} ÷ ${m[2]} = ${m[3]}.`)],
  [/^Start at (\d+)\. Add (\d+), then add \2 again\./, (m) => { const [a, b] = [Number(m[1]), Number(m[2])]; return show({ kind: "tape", cells: [a, a + b, a + 2 * b], rule: `+${b}`, given: 1 }, `Start at ${a}: ${a} + ${b} = ${a + b}, then ${a + b} + ${b} = ${a + 2 * b}.`); }],
  [/^If the input is even, halve it\. Otherwise add 1\. What is the output for (\d+)\?$/, (m) => { const n = Number(m[1]), even = n % 2 === 0; return show({ kind: "decision", value: n, rules: [{ text: "If the input is even, halve it.", holds: even }, ...(even ? [] : [{ text: "Otherwise add 1.", holds: true }])], output: even ? n / 2 : n + 1 }, even ? `${n} is even, so halve it: ${n / 2}.` : `${n} is odd, so add 1: ${n + 1}.`); }],
  [/^Which instructions create ([\d, ]+)\?$/, (m) => { const seq = m[1].split(",").map(Number); return show({ kind: "tape", cells: seq, rule: `+${seq[1] - seq[0]}`, given: 1 }, `Start at ${seq[0]}, record it, then add ${seq[1] - seq[0]} each time: ${then(seq)}.`); }],
  [/^(?:Which fraction (?:names the shaded part of the whole|of the whole is shaded|matches the shaded picture))\?$/, (_m, q) => (q.visual?.type === "fraction" ? shaded(q.visual.selected, q.visual.parts) : null)],
  [/^(?:Halve this whole once|Halve both halves|Halve all 4 quarters|A whole is halved 3 times)\./, (_m, _q, answer) => halving(Number(answer))],
  [/^This whole is split into quarters\. Which statement is true after every quarter is halved\?$/, () => withSay(halving(8), "Halve every quarter and there are 8 equal parts: one eighth is half of one quarter.")],
  [/^(\d)\/(\d+) of a whole is shaded\. How many more \w+ are needed to make one whole\?$/, (m) => { const [n, d] = [Number(m[1]), Number(m[2])]; return show(strips({ parts: d, shaded: n, extra: d - n, label: `${n}/${d} + ${d - n}/${d} = 1 whole`, tone: "right" }), `${d} ${partsWord(d)} make 1 whole. ${n} ${n === 1 ? "is" : "are"} shaded, so ${d - n} more ${d - n === 1 ? "is" : "are"} needed.`); }],
  [/^1\/(\d+) of a collection is (\d+) counters\./, (m) => { const [d, part] = [Number(m[1]), Number(m[2])]; return show(strips({ parts: d, shaded: d, build: true, partValue: part, label: `1/${d} = ${part}`, tone: "right" }), `The whole is ${d} parts of ${part}: ${counts(d, part)}. That is ${d * part}.`); }],
  [/^Think of a 0 to 1 number line\. Which list of fractions is ordered from smallest to largest\?$/, (_m, _q, answer) => { const list = answer.split(",").map((x) => fraction(x)); return list.every(Boolean) ? show(fractionLine(list as { n: number; d: number }[]), `The further from 0, the bigger: ${answer}.`) : null; }],
  [/^Which fraction is the (largest|smallest)\?$/, (m, q, answer) => { const why = compareFractions(q.options ?? [], [answer]); return why ? show(why.plan, `${why.say} The ${m[1]} is ${answer}.`) : null; }],
];

/** Rows of counters in a quiz picture: count them all, one row, or the rows. */
function quizRows(q: NumberQuizQuestion, answer: string): ShowMeWhy | null {
  const rows: number[] = q.visual?.rows ?? [];
  if (!rows.length || rows.some((r) => r !== rows[0])) return null;
  const each = /in each (row|group)|in 1\/\d+ of|reverses the double|division fact checks/.test(q.prompt);
  const groups = /How many groups|: __ ×/.test(q.prompt);
  const why = rowsOf(rows.length, rows[0], each ? "each" : groups ? "groups" : "total", /row|array/.test(q.prompt) ? "row" : "group", /matches \d+( \+ \d+)+\?$/.test(q.prompt) ? { sentence: true } : {});
  return why && /× \d+ = \d+|÷ \d+ = \d+/.test(answer) ? show(why.plan, `${why.say} ${answer}.`) : why;
}

/** The replay and line for a Level 2 or 3 Number weekly quiz question, read from its prompt and picture. */
export function showMeWhyNumberQuiz(q: NumberQuizQuestion): ShowMeWhy {
  try {
    const answer = q.correctValue ?? (q.options && q.correctIndex != null ? q.options[q.correctIndex] : "") ?? "";
    for (const [pattern, build] of QUIZ) { const m = pattern.exec(q.prompt); if (m) { const why = build(m, q, answer); if (why) return why; } }
    if (q.visual?.type === "rows") return quizRows(q, answer) ?? show(null);
    return show(null);
  } catch {
    return show(null);
  }
}

