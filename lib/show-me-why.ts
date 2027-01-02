import type { PracticeTask, StarpathShape, Year1PatternToken } from "@/data/activities/year1/practice-task";
import { getBuildObject } from "@/data/activities/starpath/ground/shape-builds";
import { pourAnswer, pourLevels, pourOutcome, pourSeen } from "@/data/activities/prepMeasurelands/pour";
import { RELATION_PHRASE, theObject, type PositionRelation } from "@/data/activities/starpath/ground/position-objects";
import { skipJumpPlan } from "@/lib/level1-hands-on";
import { answerInSentence } from "@/lib/incorrect-feedback";
import { dayFrom } from "@/data/activities/year1Measurelands/week7Days";
import { measureObjectWords } from "@/lib/practice-task-answer";

/**
 * "Show me why": after a wrong answer, a short replay of the method on the same
 * kind of scene the child just used. This file only plans the replay (pure data);
 * components/show-me-why draws each plan. Builders are keyed by task kind, so a
 * later level adds its kinds here and reuses the same replays.
 */

/** The right answer is lit green; the child's pick, when we know it, is marked orange. */
export type Tone = "right" | "picked";
/** A thing in a replay: its name, its measure, and how it is drawn (a picture, or a counting token). */
export type ReplayThing = { label: string; value: number; image?: string; token?: string; tone?: Tone };
export type ReplayCell = { r: number; c: number };
export type ReplayDirection = "up" | "down" | "left" | "right";
export type ReplayShape = StarpathShape;

export type ReplayPlan =
  /** Counters light up one by one, in rows of five. */
  | { kind: "count"; total: number; token: string; picked?: number }
  /** A ten-frame (or two) fills: the first part, then the part that joins it. */
  | { kind: "tenFrame"; start: number; add: number; made?: number }
  /** Each group counts up; two groups pair up so the leftovers show. */
  | { kind: "compareGroups"; groups: ReplayThing[] }
  /** Numbot hops along a number track. */
  | { kind: "hop"; from: number; to: number; step: number; land?: number; picked?: number }
  /** Objects arrive (add) or leave (take away). */
  | { kind: "actOut"; start: number; change: number; op: "add" | "take"; token: string }
  /** Deal one at a time into groups, or pack groups of a size. */
  | { kind: "share"; total: number; groups: number; mode: "deal" | "pack" | "groups"; token: string }
  /** The repeating part gets a box. */
  | { kind: "pattern"; sequence: string[]; unit: number; tokens: "ground" | "level1" }
  /** Tens rods and ones cubes slide into place. */
  | { kind: "blocks"; tens: number; ones: number }
  /** A part-part-whole bar. */
  | { kind: "bar"; parts: [number, number]; unknown: "a" | "b" | "whole" }
  /**
   * Coins and notes count on into the purse, biggest first ("decimal" shows $1.35, "cents" shows 135c).
   * With `answer: "change"` the answer is what was added on from the start (the change), not the total.
   */
  | { kind: "money"; start: number; steps: number[]; format?: "decimal" | "cents"; answer?: "total" | "change"; /** Label each note and coin with its own value (Level 1), not the running total. */ pieceValues?: boolean }
  /** The heavier side goes down; equal sides balance. */
  | { kind: "scale"; left: ReplayThing; right: ReplayThing }
  /** Things line up from one start line; units pop in one by one when there is a unit. */
  | { kind: "lineUp"; axis: "length" | "height" | "time"; things: ReplayThing[]; unit?: string }
  /** Water levels side by side (value 0 to 1). */
  | { kind: "water"; things: ReplayThing[] }
  /** Cars roll in, in order; a rider can hop into the right car. */
  | { kind: "train"; cars: ReplayThing[]; rider?: ReplayThing }
  /** Each shape is traced and its corners number themselves. */
  | { kind: "shapes"; shapes: { shape: ReplayShape; tone?: Tone }[] }
  /** One object slides into place beside another. */
  | { kind: "position"; subject: string; anchor: string; relation: PositionRelation }
  /** Picture-graph columns count up, or tally marks bundle in fives. */
  | { kind: "columns"; things: ReplayThing[]; tally?: boolean }
  /** The rover walks the route on the grid. */
  | { kind: "route"; rows: number; cols: number; start: ReplayCell; moves: ReplayDirection[]; goal: ReplayCell; blocked: ReplayCell[]; places?: Array<ReplayCell & { label: string }> }
  // ── Levels 2 and 3 Number (planned in lib/show-me-why-level2-3.ts) ──
  /**
   * An open number line: jumps from the start through each stop. The answer is where the last
   * jump lands (or the `land` stop, for a gap in the middle), or (`answer: "gap"`) what the jumps
   * add up to. `money` labels the line in dollars ("$3") or dollars and cents ("$3.00").
   */
  | { kind: "jumps"; start: number; stops: number[]; answer?: "land" | "gap"; land?: number; money?: "dollars" | "decimal"; unit?: string }
  /**
   * A place-value mat. Blocks fill each column (a second number's blocks arrive in yellow); a
   * `trade` opens 1 block of that column into 10 of the next; a `bundle` packs 10 of that column
   * into 1 of the one before. `focus` rings the column the question is about.
   */
  | { kind: "mat"; places: MatPlace[]; counts: number[]; second?: number[]; trade?: number; bundle?: number[]; focus?: number }
  /** The number rolls down the hill to the nearer ten (hundred, thousand); halfway rolls on. */
  | { kind: "roll"; value: number; unit: number }
  /** Counters pair up; one left over means odd. Tens come as rods, each 5 pairs. */
  | { kind: "pairs"; value: number }
  /** Each item drops into its group. */
  | { kind: "sort"; bins: { label: string; items: string[] }[] }
  /** A fact family: the whole over its two parts, then each sentence. */
  | { kind: "factFamily"; whole: number; parts: [number, number]; op: "+" | "×"; sentences: string[] }
  /**
   * Rows (or groups) of counters, touched one at a time. "total" counts on to the total, "each"
   * shows how many in one row, "groups" counts the rows. `total` (when less) leaves the last row short.
   */
  | { kind: "rows"; rows: number; perRow: number; label: "row" | "group"; count: "total" | "each" | "groups"; sentence?: boolean; total?: number; about?: number; rowLabels?: string[] }
  /** One part-part-whole bar per step: the answer of one step starts the next. */
  | { kind: "bars"; bars: { parts: [number, number]; unknown: "a" | "b" | "whole" }[] }
  /** The written column method: trades cross out digits and carries go up; answers fill right to left. */
  | { kind: "column"; operation: "+" | "-"; places: MatPlace[]; top: number[]; bottom: number[]; marks: { column: number; value: number; step: number }[]; carries: { column: number; step: number }[]; digits: { column: number; digit: number; step: number }[] }
  /** A machine tape: each output pops out in turn, the rule between them. The first `given` cells are already there. */
  | { kind: "tape"; cells: number[]; rule: string; rules?: string[]; given?: number }
  /** The number goes down the rules in order and stops at the first true one. */
  | { kind: "decision"; value: number; rules: { text: string; holds: boolean }[]; output: number }
  /**
   * Fraction strips in equal parts. Shaded parts fill one by one; `build` makes the whole by copying
   * the part; `partValue` counts on along the parts; `extra` parts are the ones still needed.
   */
  | { kind: "fraction"; strips: FractionStrip[] }
  /** A 0 to 1 number line in equal parts; each fraction lands on its point. */
  | { kind: "fractionLine"; denominator: number; points: { n: number; d: number; tone?: Tone }[] }
  /** A number line: the marker slides along to the number, between its two nearest markers; the child's pick is marked orange. */
  | { kind: "placeOnLine"; min: number; max: number; ticks: number[]; labels: number[]; value: number; picked?: number }
  // ── Levels 2 and 3 Measurelands, Starpath, Statistica, Chance Hollow, Pattern Peaks (lib/show-me-why-realms.ts) ──
  /** Clock faces: the hands sweep round to each time (the right one green, the child's pick orange). */
  | { kind: "clock"; clocks: { hour: number; minute: number; label: string; tone?: Tone }[] }
  /** A turn from a start direction, clockwise or anticlockwise, swept as an arc. */
  | { kind: "turn"; quarters: 1 | 2 | 3 | 4; clockwise: boolean; start: ReplayDirection }
  /** Objects laid along a centimetre ruler from the 0 mark (or from a wrong start, shown first). */
  | { kind: "ruler"; rulerCm: number; things: { label: string; icon?: string; lengthCm: number; tone?: Tone }[]; wrongStart?: number }
  /** Measuring jugs with their scale; the water rises to each reading. */
  /** `minor`: unnumbered marks between the numbered `step`s, as the task's own jug draws them. */
  | { kind: "jug"; jugs: { value: number; max: number; step: number; minor?: number; unit: string; label?: string; tone?: Tone }[] }
  /** Kitchen-scale dials drawn as the task's scale (full circle, 0 at the top, a mark every `minorStep`, five spaces between numbers unless set, and a long mark every `midStep` when set); the needle turns to each mass. */
  | { kind: "dial"; dials: { value: number; unit: "g" | "kg"; max: number; majorStep: number; minorStep?: number; midStep?: number; clearMinorTicks: boolean; label?: string; icon?: string; tone?: Tone }[] }
  /** Angles opened from one arm; a right-angle corner is laid on each (inside, on the edge, outside). */
  | { kind: "angle"; angles: { turn: number; label?: string; tone?: Tone }[]; tester: boolean }
  /** The thing asked about, and the choice that fits it (green), with the child's pick (orange). */
  | { kind: "pick"; subject: { label: string; icon?: string; image?: string }; choices: { label: string; icon?: string; image?: string; tone?: Tone }[] }
  /** Things side by side as big cards, each with its picture and measure ("1 g"); the answer ringed green, the child's pick orange. */
  | { kind: "cards"; cards: { label: string; icon?: string; value: string; tone?: Tone }[] }
  /**
   * A month calendar, Monday first as the calendar card draws it (startWeekday 0 is Monday): counting
   * day by day from one date to another; events marked on their dates. `dayNames` heads the columns
   * Mon to Sun and lights the right date's day ("What day of the week is the 26th?").
   */
  | { kind: "calendar"; days: number; startWeekday: number; from?: number; to?: number; events: { date: number; label: string; tone?: Tone }[]; title?: string; dayNames?: boolean }
  /** A star map: landmarks on the grid, the answer square ringed; an explorer facing a way, or a route walked. */
  | { kind: "map"; rows: number; cols: number; landmarks: { r: number; c: number; label: string; symbol?: string; tone?: Tone }[]; explorer?: { r: number; c: number; facing: "N" | "E" | "S" | "W"; turns?: ("left" | "right")[] }; moves?: ReplayDirection[] }
  /** Event cards dropped onto the chance line, from impossible to certain. */
  | { kind: "chanceLine"; cards: { label: string; stop: "impossible" | "unlikely" | "even" | "likely" | "certain"; tone?: Tone }[] };

export type MatPlace = "ten_thousands" | "thousands" | "hundreds" | "tens" | "ones";
/**
 * `round` draws the whole as a circle or a pizza (Level 2 Measurelands) instead of a strip;
 * `sizes` cuts it into parts that are not equal, in proportion.
 */
export type FractionStrip = { parts: number; shaded: number; label?: string; tone?: Tone; build?: boolean; partValue?: number; extra?: number; round?: "circle" | "pizza"; sizes?: number[] };

export type ReplayKind = ReplayPlan["kind"];
/** A replay and the line that explains it. */
export type ShowMeWhy = { plan: ReplayPlan | null; say: string | null };
export type ShowMeWhyContext = { picked?: string | number | null; correctAnswer?: string | null };

export type Fields = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Builder = (t: Fields, ctx: ShowMeWhyContext) => ShowMeWhy | null;

const norm = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export const numberIn = (value: unknown) => { const match = /-?\d+(\.\d+)?/.exec(String(value ?? "")); return match ? Number(match[0]) : undefined; };
const isPick = (ctx: ShowMeWhyContext, ...names: unknown[]) => ctx.picked != null && names.some((name) => name != null && norm(name) === norm(ctx.picked));
const toneFor = (right: boolean, picked: boolean): Tone | undefined => (right ? "right" : picked ? "picked" : undefined);
export const plural = (n: number, word: string) => `${n} ${n === 1 ? word.replace(/s$/, "") : word}`;
export const then = (items: unknown[]) => items.join(", then ");
export const listAnd = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const dollars = (n: number) => `$${n}`;
const PROPER = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|geospin|numbot)\b/i;
/** "Wake Up" reads as "wake up" mid-sentence; day and month names keep their capital. */
const lower = (label: string) => (PROPER.test(label) ? label : label.toLowerCase());
export const show = (plan: ReplayPlan | null, say: string | null = null): ShowMeWhy => ({ plan, say });

/** "31 is 3 tens and 1 one." */
export function tensOnesLine(n: number) {
  const tens = Math.floor(n / 10), ones = n % 10;
  const parts = [tens ? plural(tens, "tens") : null, ones || !tens ? plural(ones, "ones") : null].filter(Boolean);
  return `${n} is ${parts.join(" and ")}.`;
}

const SHAPE_LINE: Record<ReplayShape, string> = {
  circle: "A circle is round, with no corners.",
  oval: "An oval is round and stretched, with no corners.",
  triangle: "A triangle has 3 straight sides and 3 corners.",
  square: "A square has 4 equal sides and 4 corners.",
  rectangle: "A rectangle has 4 sides and 4 corners: 2 long and 2 short.",
};
const SHAPES: readonly ReplayShape[] = ["circle", "oval", "triangle", "square", "rectangle"];
const asShape = (value: unknown) => SHAPES.find((shape) => norm(value) === shape);
const shapesPlan = (right: unknown[], picked?: unknown): ShowMeWhy | null => {
  const shapes = [...new Set(right.map(asShape).filter((shape): shape is ReplayShape => Boolean(shape)))];
  if (!shapes.length) return null;
  const wrong = asShape(picked);
  const list = [...(wrong && !shapes.includes(wrong) ? [{ shape: wrong, tone: "picked" as const }] : []), ...shapes.map((shape) => ({ shape, tone: "right" as const }))];
  // One shape gets its rule; a picture made of many shapes lets the pictures speak.
  return show({ kind: "shapes", shapes: list }, shapes.length === 1 ? SHAPE_LINE[shapes[0]] : null);
};

// ── Ground Number ───────────────────────────────────────────────────────────
const groundCount: Builder = (t, ctx) => {
  const total = Number(t.targetNumber);
  if (!Number.isFinite(total) || total < 0 || total > 30) return null;
  return show({ kind: "count", total, token: t.objectType ?? "dots", picked: numberIn(ctx.picked) }, `There ${total === 1 ? "is" : "are"} ${total}.`);
};

/** What the child built: "3 and 7" from a two-part build, or a single count. */
const builtTotal = (picked: ShowMeWhyContext["picked"]) => {
  const parts = String(picked ?? "").match(/\d+/g)?.map(Number) ?? [];
  return parts.length ? parts.reduce((n, p) => n + p, 0) : undefined;
};
const groundBuild: Builder = (t, ctx) => {
  const target = Number(t.targetNumber);
  // "Build MORE than 7" has many right answers, so there is no single picture to replay.
  if (!Number.isFinite(target) || t.compareBase != null) return null;
  const made = builtTotal(ctx.picked);
  const given = t.referenceGroup?.quantity;
  const [start, add] =
    t.startingBuilt != null ? [t.startingBuilt, target - t.startingBuilt]
    : given != null && !t.buildMode && given !== target ? [given, target]
    : made != null && made > 0 && made < target ? [made, target - made]
    : t.exampleParts?.length === 2 ? [t.exampleParts[1], t.exampleParts[0]]
    : [0, target];
  const whole = start + add;
  if (add < 0 || whole > 20) return null;
  const say = start ? `${start} and ${add} make ${whole}.` : whole > 10 ? `Fill a full ten, then ${whole - 10} more: ${whole} in all.` : `Fill one box for each, up to ${whole}.`;
  return show({ kind: "tenFrame", start, add, made: made !== whole ? made : undefined }, made != null && made !== whole ? `You made ${made}. ${say}` : say);
};

const groundCompare: Builder = (t, ctx) => {
  const groups: { id: string; quantity: number; objectType?: string }[] = t.groups ?? [];
  if (!groups.length) return null;
  const ordered = t.comparisonType === "order" ? (t.correctOrderIds as string[]).map((id) => groups.find((g) => g.id === id)!).filter(Boolean) : groups;
  const picked = numberIn(ctx.picked);
  const things = ordered.map((g) => ({ label: String(g.quantity), value: g.quantity, token: g.objectType ?? "dots", tone: t.correctGroupId == null ? undefined : toneFor(g.id === t.correctGroupId, g.quantity === picked) }));
  const [a, b] = groups.map((g) => g.quantity);
  const say = groups.length === 2 && ["more", "less", "equal", "statement"].includes(t.comparisonType)
    ? a === b ? `Every one has a partner. ${a} and ${b} are the same.` : `${Math.abs(a - b)} ${Math.abs(a - b) === 1 ? "has" : "have"} no partner. ${Math.max(a, b)} is more than ${Math.min(a, b)}.`
    : t.comparisonType === "order" ? `Count each group: ${then(ordered.map((g) => g.quantity))}.` : `Count each group: ${listAnd(groups.map((g) => String(g.quantity)))}.`;
  return show({ kind: "compareGroups", groups: things }, say);
};

const groundTrack: Builder = (t, ctx) => {
  if (t.kind === "groundOrderTap") {
    const numbers: number[] = (t.pathNumerals?.length ? [...t.pathNumerals] : t.tiles.map((n: { numeral: number }) => n.numeral)).sort((x: number, y: number) => (t.direction === "DESC" ? y - x : x - y));
    return show({ kind: "hop", from: numbers[0], to: numbers.at(-1)!, step: t.direction === "DESC" ? -1 : 1 }, `Count ${t.direction === "DESC" ? "back" : "on"}, one hop at a time.`);
  }
  const sequence: (number | string)[] = t.sequence ?? [];
  const known = sequence.map((value, index) => ({ value: Number(value), index })).filter((x) => Number.isFinite(x.value));
  const option = (t.options ?? []).find((o: { id: string }) => o.id === t.correctOptionId);
  if (known.length < 2 || typeof option?.numeral !== "number") return null;
  const step = (known[1].value - known[0].value) / (known[1].index - known[0].index);
  if (!Number.isInteger(step) || step === 0) return null;
  const last = known.at(-1)!.value + step * (sequence.length - 1 - known.at(-1)!.index);
  const from = known[0].value - step * known[0].index;
  return show({ kind: "hop", from, to: last, step, land: option.numeral, picked: numberIn(ctx.picked) }, `Count ${step > 0 ? "on" : "back"} from ${from}. The missing number is ${option.numeral}.`);
};

const groundFoundation: Builder = (t) => {
  const token = String(t.object ?? "crystals");
  switch (t.mode) {
    case "add_to": return show({ kind: "actOut", start: t.start, change: t.change, op: "add", token }, `${t.start} and ${t.change} more make ${t.start + t.change}.`);
    case "take_away": return show({ kind: "actOut", start: t.total, change: t.change, op: "take", token }, `${t.total} take away ${t.change}. ${t.total - t.change} ${t.total - t.change === 1 ? "is" : "are"} left.`);
    case "which_change": {
      const more = t.after > t.before;
      const change = Math.abs(t.after - t.before);
      return show({ kind: "actOut", start: t.before, change, op: more ? "add" : "take", token }, `It was ${t.before}. Now it is ${t.after}. ${more ? `${change} more came` : `${change} went away`}.`);
    }
    case "equal_share": return show({ kind: "share", total: t.total, groups: t.groups, mode: "deal", token: "crystals" }, `Deal them out one at a time, round the teams. Each team gets ${t.total / t.groups}.`);
    case "equal_group": return show({ kind: "share", total: t.total, groups: t.total / t.groupSize, mode: "pack", token: "crystals" }, `Put ${t.groupSize} in each group. That makes ${plural(t.total / t.groupSize, "groups")}.`);
    case "continue_pattern": case "identify_pattern": case "create_pattern": {
      const unit: string[] = t.repeatUnit ?? (Array.isArray(t.answer) ? t.answer : unitOf(t.sequence ?? []));
      if (!unit.length) return null;
      const sequence = Array.from({ length: Math.max(2, Math.ceil(6 / unit.length)) * unit.length }, (_, i) => unit[i % unit.length]);
      return show({ kind: "pattern", sequence, unit: unit.length, tokens: "ground" }, `The part that repeats is ${unit.join(", ")}.`);
    }
    default: return null;
  }
};

/** The shortest block that repeats through a pattern ("?" marks the gap). */
function unitOf(sequence: readonly string[]): string[] {
  const known = sequence.filter((token) => token !== "?");
  for (let size = 1; size < known.length; size++) if (known.every((token, i) => token === known[i % size])) return known.slice(0, size);
  return [];
}

// ── Measurelands (Ground and Level 1) ───────────────────────────────────────
type MeasureObject = { id: string; label: string; compareValue: number; axis?: string; imageSrc?: string; icon?: string; waterLevel?: number };
const thing = (o: { label: string; imageSrc?: string }, value: number, tone?: Tone): ReplayThing => ({ label: o.label, value, image: o.imageSrc, tone });
const fillWord = (level: number) => (level === 0 ? "empty" : level < 0.3 ? "nearly empty" : level < 0.7 ? "half full" : level < 1 ? "nearly full" : "full");

const measurementCompare: Builder = (t, ctx) => {
  if (t.scene === "intro") return null;
  if (t.scene === "pour") {
    const [from, into] = t.objects as MeasureObject[];
    if (!from || !into) return null;
    const levels = pourLevels(from.compareValue, into.compareValue);
    const outcome = pourOutcome(from.compareValue, into.compareValue);
    const tone = (o: MeasureObject) => toneFor(o.id === t.correctOptionId, isPick(ctx, o.label, o.id));
    return show({ kind: "water", things: [thing(from, levels.from, tone(from)), thing(into, levels.into, tone(into))] }, `${pourSeen(from.label, into.label, outcome)} ${pourAnswer(from.label, into.label, outcome)}`);
  }
  const objects: MeasureObject[] = t.scene === "sequence" ? [...(t.sequencePrefix ?? []), ...(t.objects ?? [])] : t.objects ?? [];
  const axis = objects[0]?.axis;
  const rightIds = new Set<string>(t.scene === "order" ? [] : [t.correctOptionId]);
  // The card reports a pick by its label, or by label and size when the same object comes in sizes.
  const tone = (o: MeasureObject) => toneFor(rightIds.has(o.id), isPick(ctx, measureObjectWords(objects, o.id), o.label, o.id));
  if (t.scene === "sort") {
    const bins: { id: string; label: string }[] = t.bins ?? [];
    const object = objects[0];
    if (!object) return null;
    if (axis === "mass") {
      const heavy = t.correctOptionId === "heavy";
      const reference = heavy ? { label: "Feather", value: 1 } : { label: "Rock", value: 10 };
      return show({ kind: "scale", left: thing(object, heavy ? 10 : 1, "right"), right: reference }, heavy ? `The ${lower(object.label)} pulls its side down. It is heavy.` : `The ${lower(object.label)} goes up. It is light.`);
    }
    if (axis === "capacity") {
      const level = object.waterLevel ?? object.compareValue / 10;
      return show({ kind: "water", things: [thing(object, level, "right")] }, `Look at the water line. It is ${fillWord(level)}.`);
    }
    const right = bins.find((b) => b.id === t.correctOptionId);
    return show({ kind: "train", cars: bins.map((b) => ({ label: b.label, value: 0, tone: toneFor(b.id === t.correctOptionId, isPick(ctx, b.label, b.id)) })), rider: thing(object, 0) }, right ? `${object.label} goes with ${right.label}.` : null);
  }
  if (!objects.length) return null;
  if (t.scene === "order") {
    const ordered = (t.orderedIds as string[]).map((id) => objects.find((o) => o.id === id)!).filter(Boolean);
    // The same object in three sizes is told apart by size: "short vine, then medium vine, then long vine".
    return measurePicture(axis, ordered.map((o) => thing(o, t.fillState && typeof o.waterLevel === "number" ? o.waterLevel : o.compareValue)), `The order is ${then(ordered.map((o) => lower(measureObjectWords(objects, o.id) ?? o.label)))}.`, t.fillState);
  }
  const things = objects.map((o) => thing(o, t.fillState && typeof o.waterLevel === "number" ? o.waterLevel : o.compareValue, tone(o)));
  const right = objects.find((o) => rightIds.has(o.id));
  return measurePicture(axis, things, right ? measureSay(axis, t.targetMode ?? t.prompt, measureObjectWords(objects, right.id) ?? right.label) : null, t.fillState);
};

function measureSay(axis: string | undefined, ask: string, label: string) {
  const word = norm(ask).match(/\b(taller|tallest|shorter|shortest|longer|longest|heavier|heaviest|lighter|lightest|more|most|less|least|greatest|smallest)\b/)?.[0];
  if (axis === "length" || axis === "height") return `Start them at the same line. The ${lower(label)} is ${word ?? "the answer"}.`;
  if (axis === "mass") return `The heavier side goes down. The ${lower(label)} is ${word ?? "the answer"}.`;
  if (axis === "capacity") return `Look at how much each one holds. The ${lower(label)} holds ${word === "less" || word === "least" || word === "smallest" ? "less" : "more"}.`;
  return null;
}

/** Picks the measuring picture for an attribute: start line, scale, water, or the day train. */
function measurePicture(axis: string | undefined, things: ReplayThing[], say: string | null, fillState?: boolean): ShowMeWhy {
  if (axis === "length" || axis === "height") return show({ kind: "lineUp", axis, things }, say);
  if (axis === "duration") return show({ kind: "lineUp", axis: "time", things }, say ?? "Start them together. The one that keeps going takes longer.");
  if (axis === "mass" && things.length === 2) return show({ kind: "scale", left: things[0], right: things[1] }, say);
  if (axis === "mass") return show({ kind: "lineUp", axis: "height", things }, say);
  if (axis === "capacity") {
    const max = Math.max(...things.map((x) => x.value), 1);
    return show({ kind: "water", things: fillState ? things : things.map((x) => ({ ...x, value: x.value / max })) }, say);
  }
  return show({ kind: "train", cars: [...things].sort((a, b) => a.value - b.value) }, say);
}

const balanceScale: Builder = (t) => {
  if (t.demo) return null;
  type Item = { label: string; weight: number; imageSrc?: string };
  const side = (items: Item[]): ReplayThing => ({ label: items.map((i) => i.label).join(" and "), value: items.reduce((n, i) => n + i.weight, 0), image: items[0]?.imageSrc });
  if (t.scales) {
    const right = t.scales.find((s: { id: string }) => s.id === t.correctScaleId);
    return right ? show({ kind: "scale", left: side(right.left), right: side(right.right) }, "Both sides are the same, so the scale balances.") : null;
  }
  const left = side(t.leftItems ?? []), right = side(t.rightItems ?? []);
  if (t.judge) return show({ kind: "scale", left, right }, left.value === right.value ? "Both sides are the same, so it balances." : "One side is heavier, so it goes down.");
  if (t.fixActions || !t.supply?.items?.length) return null;
  // Add what the empty side needs, and the scale balances.
  const need = (t.target === "right" ? left.value - right.value : right.value - left.value);
  const item: Item | undefined = t.supply.mode === "pile" ? t.supply.items[0] : t.supply.items.find((i: Item) => i.weight === need);
  if (!item || need <= 0) return null;
  const count = t.supply.mode === "pile" ? need / item.weight : 1;
  const added: ReplayThing = { label: count > 1 ? `${count} × ${item.label}` : item.label, value: need, image: item.imageSrc, tone: "right" };
  const full = (base: ReplayThing) => (base.label ? { ...added, label: `${base.label} and ${added.label}`, value: base.value + need } : added);
  return show({ kind: "scale", left: t.target === "right" ? left : full(left), right: t.target === "right" ? full(right) : right }, `Add ${count > 1 ? `${count} of the ${lower(item.label)}` : `the ${lower(item.label)}`}. Both sides are the same, so it balances.`);
};

const unitThing = (p: { objectLabel?: string; objectImageSrc?: string; length: number; unitLabel?: string }, tone?: Tone): ReplayThing => ({ label: p.objectLabel ?? plural(p.length, p.unitLabel ?? "blocks"), value: p.length, image: p.objectImageSrc, tone });
const measurePath: Builder = (t, ctx) => {
  const unit = t.unitLabel ?? t.paths?.[0]?.unitLabel ?? "blocks";
  if (t.scene === "count" || t.scene === "build") {
    const n = t.scene === "count" ? t.correctAnswer : t.targetLength;
    return show({ kind: "lineUp", axis: "length", unit, things: [{ label: t.objectLabel ?? plural(n, unit), value: n, image: t.objectImageSrc, tone: "right" }] }, `Count each one: ${plural(n, unit)} long.`);
  }
  const paths: { id: string; length: number; objectLabel?: string; objectImageSrc?: string; unitLabel?: string }[] = t.paths ?? [];
  if (!paths.length) return null;
  if (t.scene === "strip") {
    // The paper strip is as long as the first object; the second goes past its mark or stops short. No units.
    const [first, second] = paths.map((p) => lower(p.objectLabel ?? ""));
    const longer = lower(paths.find((p) => p.id === t.correctPathId)?.objectLabel ?? "");
    return show(null, `The strip is as long as the ${first}. The ${second} ${longer === second ? "goes past the mark" : "stops before the mark"}, so the ${longer} is longer.`);
  }
  if (t.scene === "order" && t.correctOrderIds) {
    const ordered = (t.correctOrderIds as string[]).map((id) => paths.find((p) => p.id === id)!).filter(Boolean);
    return show({ kind: "lineUp", axis: "length", unit, things: ordered.map((p) => unitThing(p)) }, `Count the ${unit}: ${then(ordered.map((p) => p.length))}.`);
  }
  const rightId = t.correctPathId ?? paths.find((p) => p.length === t.pathLength)?.id;
  const things = paths.map((p) => unitThing(p, toneFor(p.id === rightId, isPick(ctx, p.objectLabel, p.id, p.length))));
  if (t.scene === "same") things.unshift({ label: t.objectLabel ?? "", value: t.pathLength, image: t.objectImageSrc });
  return show({ kind: "lineUp", axis: "length", unit, things }, `Count the ${unit} in each one: ${listAnd(paths.map((p) => String(p.length)))}.`);
};

const unitsCompare = (unit: "cubes" | "cups", key: "cubes" | "cups"): Builder => (t, ctx) => {
  const single = t.object ?? t.container;
  if (t.scene === "count" && single) return show({ kind: "lineUp", axis: "height", unit, things: [{ label: single.label, value: single[key], image: single.imageSrc, tone: "right" }] }, `Count the ${unit}: ${single[key]}.`);
  const items: { id: string; label: string; imageSrc?: string; cubes?: number; cups?: number }[] = t.items ?? [];
  if (!items.length) return null;
  const ordered = t.scene === "order" ? (t.orderedIds as string[]).map((id) => items.find((i) => i.id === id)!).filter(Boolean) : items;
  const things = ordered.map((i) => ({ label: i.label, value: i[key] ?? 0, image: i.imageSrc, tone: t.scene === "order" ? undefined : toneFor(i.id === t.correctOptionId, isPick(ctx, i.label, i.id)) }));
  if (t.target && t.scene === "equal") things.unshift({ label: t.target.label, value: t.target[key], image: t.target.imageSrc, tone: undefined });
  return show({ kind: "lineUp", axis: "height", unit, things }, `Count the ${unit}: ${listAnd(things.map((x) => `${lower(x.label)} ${x.value}`))}.`);
};

const UNIT_RANK: Record<string, number> = { hour: 1, day: 2, week: 3, month: 4 };
const durationUnit: Builder = (t, ctx) => {
  if (t.scene === "classify" || !t.items?.length) return null;
  const items: { id: string; label: string; imageSrc?: string; unit: string }[] = t.items;
  const ordered = t.scene === "order" ? (t.orderedIds as string[]).map((id) => items.find((i) => i.id === id)!).filter(Boolean) : items;
  const things = ordered.map((i) => ({ label: `${i.label}: about ${i.unit === "hour" ? "an" : "a"} ${i.unit}`, value: UNIT_RANK[i.unit] ?? 1, image: i.imageSrc, tone: t.scene === "compare" ? toneFor(i.id === t.correctOptionId, isPick(ctx, i.label, i.id)) : undefined }));
  return show({ kind: "lineUp", axis: "time", things }, `${listAnd(ordered.map((i) => `${lower(i.label)} takes about ${i.unit === "hour" ? "an" : "a"} ${i.unit}`))}.`.replace(/^./, (c) => c.toUpperCase()));
};

const dayCars = (labels: { label: string; id?: string; imageSrc?: string }[], rightId: string | undefined, ctx: ShowMeWhyContext) =>
  labels.map((x) => ({ label: x.label, value: 0, image: x.imageSrc, tone: toneFor(x.id === rightId, isPick(ctx, x.label, x.id)) }));
const weekCycle: Builder = (t, ctx) => {
  if (t.scene === "build") {
    const labels = (t.orderedIds as string[]).map((id) => t.items.find((o: { id: string }) => o.id === id)?.label ?? id[0].toUpperCase() + id.slice(1));
    return show({ kind: "train", cars: labels.map((label) => ({ label, value: 0 })) }, labels[0] === "Monday" ? "Monday comes first. After Sunday, a new week starts." : `The order is ${then(labels)}.`);
  }
  if (t.scene === "next" && t.sequence) {
    const right = t.choices.find((c: { id: string }) => c.id === t.correctOptionId);
    return right ? show({ kind: "train", cars: [...dayCars(t.sequence, undefined, ctx), { label: right.label, value: 0, image: right.imageSrc, tone: "right" }] }, `After ${t.sequence.at(-1).label} comes ${right.label}.`) : null;
  }
  if (t.scene === "missing" && t.strip) {
    const right = t.choices.find((c: { id: string }) => c.id === t.correctOptionId);
    return right ? show({ kind: "train", cars: t.strip.map((x: { label: string; imageSrc?: string } | null) => (x ? { label: x.label, value: 0, image: x.imageSrc } : { label: right.label, value: 0, image: right.imageSrc, tone: "right" as const })) }, `${right.label} fills the gap.`) : null;
  }
  return null;
};

const sequenceTrain: Builder = (t, ctx) => {
  if (t.kind === "routineSequence") {
    const items: { id: string; label: string; imageSrc?: string; order: number }[] = (t.scene === "fix" ? t.brokenItems : t.scene === "build" ? t.buildItems : t.items) ?? [];
    if (!items.length || !["first", "build", "fix", "next"].includes(t.scene)) return null;
    const pool = t.scene === "next" ? [...items, ...(t.buildItems ?? []).filter((b: { id: string }) => b.id === t.correctTextOption)] : items;
    const ordered = [...pool].sort((a, b) => a.order - b.order);
    const rightId = t.scene === "first" ? (t.ask === "last" ? ordered.at(-1) : ordered[0])?.id : t.scene === "next" ? t.correctTextOption : undefined;
    return show({ kind: "train", cars: dayCars(ordered, rightId, ctx) }, `The order is ${then(ordered.map((i) => lower(i.label)))}.`);
  }
  return null;
};

/** Level 1 Week 7: the three days around today, then where the answer sits. */
const timeSequence: Builder = (t) => {
  if (!t.today) return null;
  const days = { yesterday: dayFrom(t.today, -1), today: t.today, tomorrow: dayFrom(t.today, 1) };
  // Two sentences, so a task tip that opens "Today is Saturday." is not said twice on the sheet.
  const around = `Today is ${t.today}. Yesterday was ${days.yesterday} and tomorrow is ${days.tomorrow}.`;
  const order = ["yesterday", "today", "tomorrow"];
  if (t.scene === "build" && t.buildItems) {
    const ordered = [...t.buildItems].sort((a: { when: string }, b: { when: string }) => order.indexOf(a.when) - order.indexOf(b.when));
    return show({ kind: "train", cars: ordered.map((i: { label: string; day: string }) => ({ label: `${i.day}: ${i.label}`, value: 0 })) }, around);
  }
  if (t.scene === "which" || t.scene === "before") {
    const cars = [...(t.slots ?? [])].sort((a: { offset: number }, b: { offset: number }) => a.offset - b.offset);
    return show({ kind: "train", cars: cars.map((c: { day: string; label: string }) => ({ label: `${c.day}: ${c.label}`, value: 0, tone: c.label === t.correctTextOption ? ("right" as const) : undefined })) }, t.scene === "before" ? `${cars[0]?.day} comes before ${cars[1]?.day}.` : around);
  }
  if (t.scene === "next") return show(null, `${around} ${t.correctTextOption} is tomorrow.`);
  return show(null, around);
};

const calendarHop: Builder = (t, ctx) => {
  if (t.kind !== "calendarNavigate" || typeof t.fromDate !== "number") return null;
  // "How many days from the 14th to the 16th?": the answer is a count, so hop to the end date and count the jumps.
  if (typeof t.toDate === "number" && t.toDate > t.fromDate) {
    const days = t.toDate - t.fromDate;
    return show({ kind: "hop", from: t.fromDate, to: t.toDate, step: 1 }, `Start on the ${t.fromDate}${ordinalSuffix(t.fromDate)} and count the jumps to the ${t.toDate}${ordinalSuffix(t.toDate)}: ${plural(days, "days")}.`);
  }
  const to = t.correctAnswer ?? t.targetDate;
  if (typeof to !== "number") return null;
  const step = to >= t.fromDate ? 1 : -1;
  // Whole weeks hop a week at a time: "One week" or "2 weeks" (Level 2's "2 weeks after the 10th").
  const gap = Math.abs(to - t.fromDate);
  const weeks = gap > 0 && gap % 7 === 0 ? gap / 7 : 0;
  return show({ kind: "hop", from: t.fromDate, to, step: step * (weeks ? 7 : 1), picked: numberIn(ctx.picked) }, `Start on the ${t.fromDate}${ordinalSuffix(t.fromDate)}. ${weeks === 1 ? "One week" : weeks ? `${weeks} weeks` : plural(gap, "days")} ${step > 0 ? "later" : "before"} is the ${to}${ordinalSuffix(to)}.`);
};
const ordinalSuffix = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

// ── Starpath ───────────────────────────────────────────────────────────────
const starpathShapes: Builder = (t, ctx) => {
  const option = (t.options ?? []).find((o: { id: string }) => o.id === (t.correctOptionId ?? t.oddOptionId));
  const pickedShape = (t.options ?? []).find((o: { id: string; shape?: string; name?: string }) => isPick(ctx, o.id, o.shape, o.name));
  const picked = pickedShape?.shape ?? pickedShape?.name ?? ctx.picked;
  switch (t.kind) {
    case "starpathShapeMatch": case "starpathObjectShape": case "starpathShapeScene": case "starpathShapeTapAll": case "starpathShapeSprint":
      return shapesPlan([t.targetShape], picked);
    case "starpathShapeName": case "starpathShapeSort": return shapesPlan([t.shape], picked);
    case "starpathOddOneOut": {
      const others = (t.options ?? []).find((o: { id: string }) => o.id !== t.oddOptionId)?.shape;
      return shapesPlan([option?.shape, others]);
    }
    case "starpathShapeCompare": return shapesPlan([t.left?.shape, t.right?.shape]);
    case "starpathWhatChanged": return t.answer === "shape" ? shapesPlan([t.before?.shape, t.after?.shape]) : null;
    case "starpathFinishPicture": return shapesPlan([option?.shape], picked);
    case "starpathCollectMission": return shapesPlan((t.requests ?? []).map((r: { shape: string }) => r.shape));
    case "starpathFamilySort": return shapesPlan(t.bins ?? []);
    case "starpathBuildShapeIdentify": return shapesPlan(t.targetShapes ?? []);
    case "starpathShapeBuilder": case "starpathBuildMatch": case "starpathSpaceMuseum": {
      const id = t.kind === "starpathShapeBuilder" ? t.objectId : option?.objectId;
      return id ? shapesPlan(getBuildObject(id).pieces.map((p) => p.shape)) : null;
    }
    case "starpathHoopSort": {
      // Level 2 (L2-SP-01): each shape drops into its own hoop; the task's tip says how, once.
      if (t.art === "level2") {
        const rule = t.rules[t.rules.length - 1];
        const name = (shape: string) => { const label = shape === "trapezoid" ? "trapezium" : shape; return label.charAt(0).toUpperCase() + label.slice(1); };
        return show({ kind: "sort", bins: rule.hoops.map((hoop: { id: string; label: string }) => ({ label: hoop.label, items: t.shapes.filter((shape: { id: string }) => rule.groupOf[shape.id] === hoop.id).map((shape: { shape: string }) => name(shape.shape)) })) }, null);
      }
      return show(null, "A rule must fit every shape. Count each shape's straight sides, or look for corners, then put it in the hoop that matches.");
    }
    case "starpathOppositeSide": return show(null, `Opposite sides are straight across from each other. The ${t.sideNames[t.oppositeSide]} side faces the orange ${t.sideNames[t.markedSide]} side.`);
    case "starpathShapeHunt": case "starpathObjectSpotter": return shapesPlan((t.hunts ?? []).map((h: { shape: string }) => h.shape));
    // Label repair: the right card is the picture with the wrong label, so the replay draws its real shape.
    case "starpathMysteryShape":
      if (t.mode === "label-repair" && option?.shape) {
        const plan = shapesPlan([option.shape], picked);
        return plan && show(plan.plan, `This shape is a ${option.shape}, but its label said ${option.label}. The label was wrong.`);
      }
      return shapesPlan([option?.label ?? option?.shape ?? t.correctShape], picked);
    case "starpathShapeClassify": case "starpathShapeFeature": case "starpathObjectCompare": case "starpathShapeDisguise": case "starpathShapeFaceOff": case "starpathShapeWorkshop": {
      const label = option?.label ?? option?.shape ?? t.correctShape ?? t.shapeLabel ?? t.targetShape;
      return shapesPlan([label], picked);
    }
    default: return null;
  }
};

const starpathPosition: Builder = (t, ctx) => {
  const place = (subject: string, relation: string, anchor: string) => {
    const r = relation as PositionRelation;
    return show({ kind: "position", subject, anchor, relation: r }, `${theObject(subject, { capital: true })} is ${RELATION_PHRASE[r]} ${theObject(anchor)}.`);
  };
  switch (t.kind) {
    case "starpathPositionFind": { const p = t.placements.find((x: { id: string }) => x.id === t.correctId); return p ? place(p.object, p.relation, t.anchorObject) : null; }
    case "starpathPositionPlace": return place(t.moverObject, t.relation, t.anchorObject);
    case "starpathPositionPicture": { const p = t.options.find((x: { id: string }) => x.id === t.correctOptionId); return p ? place(p.subjectObject, p.relation, p.anchorObject) : null; }
    case "starpathPositionWord": return place(t.subjectObject, t.relation, t.anchorObject);
    case "starpathPositionSequence": {
      // The card names the clue that was missed as the correct answer; replay that clue.
      const step = t.steps.find((x: { instruction: string }) => x.instruction === ctx.correctAnswer) ?? t.steps[0];
      const p = t.placements.find((x: { id: string }) => x.id === step?.targetId);
      return p ? place(p.object, p.relation, t.anchorObject) : null;
    }
    default: return null;
  }
};

const STEP: Record<ReplayDirection, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
/** Shortest moves between two squares, staying off blocked squares. */
function routeBetween(from: ReplayCell, to: ReplayCell, rows: number, cols: number, blocked: ReplayCell[]): ReplayDirection[] {
  const seen = new Set([`${from.r},${from.c}`]);
  const queue: { cell: ReplayCell; path: ReplayDirection[] }[] = [{ cell: from, path: [] }];
  for (let i = 0; i < queue.length; i++) {
    const { cell, path } = queue[i];
    if (cell.r === to.r && cell.c === to.c) return path;
    for (const word of Object.keys(STEP) as ReplayDirection[]) {
      const next = { r: cell.r + STEP[word][0], c: cell.c + STEP[word][1] };
      const key = `${next.r},${next.c}`;
      if (next.r < 0 || next.c < 0 || next.r >= rows || next.c >= cols || seen.has(key) || blocked.some((b) => b.r === next.r && b.c === next.c)) continue;
      seen.add(key);
      queue.push({ cell: next, path: [...path, word] });
    }
  }
  return [];
}
const starpathRoute: Builder = (t) => {
  if (typeof t.rows !== "number" || typeof t.cols !== "number") return null;
  const blocked: ReplayCell[] = t.blocked ?? [];
  const from: ReplayCell = t.start ?? t.from;
  if (!from) return null;
  let moves: ReplayDirection[] = [];
  let goal: ReplayCell = t.goal ?? t.to;
  // A star map's named places are drawn on the replay grid, so the route reads as it did on screen.
  const places: Array<ReplayCell & { label: string }> | undefined = Array.isArray(t.landmarks) && t.landmarks.every((l: { r?: number }) => typeof l.r === "number")
    ? t.landmarks.map((l: { r: number; c: number; label: string }) => ({ r: l.r, c: l.c, label: l.label })) : undefined;
  const route = (path: ReplayDirection[]) => ({ kind: "route" as const, rows: t.rows, cols: t.cols, start: from, moves: path, goal, blocked, ...(places ? { places } : {}) });
  if (t.kind === "starpathDirectionChoice") moves = [t.options.find((o: { id: string }) => o.id === t.correctOptionId)?.direction].filter(Boolean);
  else if (t.kind === "starpathDirectionPath" || (t.kind === "starpathMapRoute" && t.mode === "follow")) moves = t.steps.map((s: { direction: ReplayDirection }) => s.direction);
  else if (t.kind === "starpathRouteCompare") {
    moves = t.routes[t.shorter];
    const counts = t.routes.map((route: string[]) => route.length);
    return show({ kind: "route", rows: t.rows, cols: t.cols, start: from, moves, goal, blocked }, `Route A has ${counts[0]} moves and Route B has ${counts[1]}. Route ${t.shorter ? "B" : "A"} is shorter.`);
  }
  else if (t.kind === "starpathRouteDebug" || (t.kind === "starpathMapRoute" && t.mode === "debug")) {
    // Replay the child's own route with the broken step put right, and name that step. A star-map
    // "Test and Fix" route keeps its steps in debugSteps.
    goal = t.goal;
    const steps: Array<{ id: string; direction: ReplayDirection }> = t.steps ?? t.debugSteps ?? [];
    const broken = steps.findIndex((step) => step.id === t.wrongStepId);
    const reaches = (route: ReplayDirection[]) => { const end = route.reduce((at, word) => ({ r: at.r + STEP[word][0], c: at.c + STEP[word][1] }), from); return end.r === goal.r && end.c === goal.c; };
    const fix = (["up", "down", "left", "right"] as ReplayDirection[]).find((word) => reaches(steps.map((step, i) => (i === broken ? word : step.direction))));
    if (broken >= 0 && fix) {
      moves = steps.map((step, i) => (i === broken ? fix : step.direction));
      // A star-map route's own tip already names the step and its fix; the sheet says it once.
      const tip = t.kind === "starpathMapRoute" && typeof t.feedback?.wrong === "string" ? t.feedback.wrong : null;
      return show(route(moves), tip ?? `Step ${broken + 1} went ${steps[broken]!.direction}. Change it to ${fix} and the ${t.object ?? "rover"} reaches the goal.`);
    }
    moves = routeBetween(from, goal, t.rows, t.cols, blocked);
  } else if (t.kind === "starpathRouteBuild" || t.kind === "starpathMapRoute") {
    let at = from;
    moves = [...(t.preset ?? [])];
    for (const word of moves) at = { r: at.r + STEP[word][0], c: at.c + STEP[word][1] };
    for (const stop of [...(t.checkpoints ?? []), t.goal]) { moves.push(...routeBetween(at, stop, t.rows, t.cols, blocked)); at = stop; }
  }
  if (!moves.length || !goal) return null;
  const object = t.object ?? "rover";
  return show(route(moves), `The ${object} goes ${moves.join(", ")}.`);
};

// ── Statistica ─────────────────────────────────────────────────────────────
type Category = { id: string; label: string; count?: number };
const columns = (cats: Category[], rightIds: string[], ctx: ShowMeWhyContext) =>
  cats.map((c) => ({ label: c.label, value: c.count ?? 0, tone: toneFor(rightIds.includes(c.id), isPick(ctx, c.label, c.id)) }));
const statistica: Builder = (t, ctx) => {
  const cats: Category[] = t.categories ?? [];
  const counts = (list: Category[]) => listAnd(list.map((c) => `${c.label} ${c.count}`));
  switch (t.kind) {
    case "statisticaTally":
      if (t.mode === "list") return show(null, `Point to each answer in the list and count only ${t.label}: there are ${t.count}.`);
      return show({ kind: "columns", tally: true, things: [{ label: t.label ?? "Tally", value: t.count, tone: "right" }] }, `Count the bundles by 5s${t.count % 5 ? ", then count on the extra marks" : ""}: ${t.count}.`);
    case "statisticaGraph": case "statisticaTapGraph": case "statisticaRank": case "statisticaGap": {
      if (!cats.length) return null;
      const right = t.correctCategoryId ? [t.correctCategoryId] : t.largerCategoryId ? [t.largerCategoryId] : [];
      const ordered = t.kind === "statisticaRank" ? (t.correctOrderIds as string[]).map((id) => cats.find((c) => c.id === id)!).filter(Boolean) : cats;
      const ask = t.kind === "statisticaGap" ? ` The difference is ${t.difference}.` : t.ask === "most" || /MOST/.test(t.prompt ?? "") ? " The tallest column has the most." : t.ask === "least" || /FEWEST|LEAST/.test(t.prompt ?? "") ? " The shortest column has the fewest." : "";
      return show({ kind: "columns", things: columns(ordered, right, ctx) }, `Count each column: ${counts(ordered)}.${ask}`);
    }
    case "statisticaCollect": {
      // The column the question asks about (tallest or shortest) is the one marked right.
      const items: { category: string }[] = t.items ?? [];
      const withCounts = cats.map((c) => ({ ...c, count: items.filter((i) => i.category === c.id).length }));
      return withCounts.length ? show({ kind: "columns", things: columns(withCounts, t.correctOptionIds ?? [], ctx) }, `Count each column: ${counts(withCounts)}.`) : null;
    }
    case "statisticaSort": {
      // Which card goes where (STAT1-22), not only how many in each group.
      const items: { label: string; category: string }[] = t.items ?? [];
      const groups = cats.map((c) => ({ ...c, count: items.filter((i) => i.category === c.id).length, names: items.filter((i) => i.category === c.id).map((i) => i.label) }));
      return groups.length ? show({ kind: "columns", things: columns(groups, [], ctx) }, `Each card goes in its own group. ${groups.map((g) => `${g.label}: ${g.names.join(", ")}`).join(". ")}.`) : null;
    }
    default: return null;
  }
};

// ── Level 1 Number ─────────────────────────────────────────────────────────
const blocksFor = (n: number | undefined): ShowMeWhy | null => (n == null || !Number.isInteger(n) || n < 10 || n > 120 ? null : show({ kind: "blocks", tens: Math.floor(n / 10), ones: n % 10 }, `${tensOnesLine(n)} The first digit counts the tens.`));
/** The number in "3 tens and 1 one", "20 + 4" or "24". */
const numberFrom = (text: string | null | undefined) => {
  const m = /(\d+)\s*tens?\b.*?(\d+)\s*ones?\b/i.exec(text ?? "");
  if (m) return Number(m[1]) * 10 + Number(m[2]);
  const parts = /\+/.test(text ?? "") ? (text ?? "").match(/\d+/g)?.map(Number) : undefined;
  return parts ? parts.reduce((n, p) => n + p, 0) : numberIn(text);
};
const PLACE_VALUE_LINE = "The first digit counts the tens. The second digit counts the ones.";
const countOrBlocks = (n: number, say: string): ShowMeWhy | null => (n >= 0 && n <= 20 ? show({ kind: "count", total: n, token: "dots" }, say) : blocksFor(n));
const actOut = (start: number, change: number, op: "add" | "take"): ShowMeWhy => {
  const result = op === "add" ? start + change : start - change;
  return show({ kind: "actOut", start, change, op, token: "dots" }, op === "add" ? `${start} and ${change} more make ${result}.` : `Start with ${start}. Take away ${change}. ${result} ${result === 1 ? "is" : "are"} left.`);
};
export const bar = (a: number, b: number, unknown: "a" | "b" | "whole"): ShowMeWhy =>
  show({ kind: "bar", parts: [a, b], unknown }, unknown === "whole" ? `${a} and ${b} make the whole: ${a + b}.` : `The whole is ${a + b}. ${unknown === "a" ? b : a} and ${unknown === "a" ? a : b} make ${a + b}.`);
export const groupsOf = (groups: number, per: number, mode: "deal" | "pack" | "groups"): ShowMeWhy | null => {
  if (!Number.isInteger(groups) || !Number.isInteger(per) || groups < 1 || per < 1 || groups * per > 40) return null;
  const total = groups * per;
  const counting = per > 1 && groups > 1 ? ` Count by ${per}s: ${Array.from({ length: groups }, (_, i) => (i + 1) * per).join(", ")}.` : "";
  const say = mode === "deal" ? `Deal them out one at a time, round the groups. ${total} shared into ${groups} groups is ${per} in each.` : mode === "pack" ? `${total} in groups of ${per} makes ${plural(groups, "groups")}.` : `${groups} groups of ${per} make ${total}.${counting}`;
  return show({ kind: "share", total, groups, mode, token: "dots" }, say);
};
/** Australian money counted on into the purse, biggest first (in dollars; cents as 0.05 to 0.5). */
const MONEY = [20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05];
export const makeAmount = (amount: number, allowTen = true) => MONEY.filter((v) => allowTen || v < 10).reduce<number[]>((parts, value) => {
  // Work in cents so 0.1 + 0.2 never drifts.
  let left = Math.round(amount * 100) - parts.reduce((n, v) => n + Math.round(v * 100), 0);
  while (left >= Math.round(value * 100)) { parts.push(value); left -= Math.round(value * 100); }
  return parts;
}, []);
/** "$5", "$1.35" ("decimal"), or "135c" ("cents"). */
export const moneyText = (dollars: number, format?: "decimal" | "cents") =>
  format === "cents" ? `${Math.round(dollars * 100)}c` : format === "decimal" ? `$${dollars.toFixed(2)}` : `$${dollars}`;
export const money = (start: number, steps: number[], end: number, lead: string, close = `That makes ${dollars(end)}.`, format?: "decimal" | "cents", pieceValues = false): ShowMeWhy => {
  const counts = steps.map((_, i) => moneyText(steps.slice(0, i + 1).reduce((n, v) => n + v, start), format));
  return show({ kind: "money", start, steps, ...(format ? { format } : {}), ...(pieceValues ? { pieceValues } : {}) }, `${lead} ${start ? `Start at ${moneyText(start, format)}. ` : ""}Count on: ${counts.join(", ")}. ${close}`.trim());
};
/** Level 1 money: a $2 coin after a $5 note reads "$2", never the running "$7"; the total shows at the end. */
const purse = (start: number, steps: number[], end: number, lead: string, close?: string) => money(start, steps, end, lead, close, undefined, true);

const level1Number: Builder = (t, ctx) => {
  switch (t.kind) {
    case "mabBuild": case "splitStepper": return blocksFor(t.target);
    case "mabTrade": return blocksFor(t.tens * 10 + t.ones);
    case "groupingEstimate": return blocksFor(t.tensGroups * 10 + t.ones);
    case "tensOnesMcq": case "placeValueDice": case "partitionTwoWays": return blocksFor(numberFrom(ctx.correctAnswer)) ?? show(null, PLACE_VALUE_LINE);
    case "typeNumber": return countOrBlocks(t.answer, `${t.answer} looks like this.`);
    case "numberLineTap": { const from = t.target - (t.target % 10 || Math.min(10, t.target)); return show({ kind: "hop", from, to: t.target, step: 1, picked: numberIn(ctx.picked) }, `Start on ${from}. Count on to ${t.target}.`); }
    case "numberLineJump": { const step = Math.sign(t.target - t.start) * Math.abs(t.steps?.[0] ?? 1); return step ? show({ kind: "hop", from: t.start, to: t.target, step, picked: numberIn(ctx.picked) }, `Start on ${t.start}. Jump ${Math.abs(step)}${step < 0 ? " back" : ""} each time to ${t.target}.`) : null; }
    case "numberLadder": return show({ kind: "hop", from: t.start, to: t.target, step: t.target >= t.start ? 1 : -1 }, `Start on ${t.start}. Count ${t.target >= t.start ? "on" : "back"} to ${t.target}.`);
    case "mcq": return level1Mcq(t, ctx);
    case "skipCountNext": { const last = t.sequence[t.sequence.length - 1]; return show({ kind: "hop", from: last, to: t.answer, step: t.step, land: t.answer, picked: numberIn(ctx.picked) }, `Count by ${t.step}s: ${[...t.sequence, t.answer].join(", ")}. After ${last} comes ${t.answer}.`); }
    case "audioPick": case "numberHunt": return countOrBlocks(t.targetNumber, `${t.targetNumber} looks like this.`);
    case "funGames": case "mixedReviewSprint": case "targetedRevision": return show(null, "Say the numbers out loud and work it through one step at a time.");
    case "countObjects": { const n = numberIn(ctx.correctAnswer); return n != null && n <= 30 ? show({ kind: "count", total: n, token: "dots", picked: numberIn(ctx.picked) }, `Count each one once. There are ${n}.`) : show(null, "Count each one once, then say the last number."); }
    case "order3": { const sorted = [...t.numbers].sort((x: number, y: number) => (t.direction === "DESC" ? y - x : x - y)); return show({ kind: "train", cars: sorted.map((n: number) => ({ label: String(n), value: n })) }, `Compare the tens first, then the ones: ${sorted.join(", ")}.`); }
    case "equalGroupsMcq": { const groups: number[] = t.options?.[t.correctIndex]?.groups ?? []; return groups.length ? groupsOf(groups.length, groups[0], "deal") : null; }
    case "storyOpChoice": return show(null, t.answer === "add" ? "More are joining, so the amount gets bigger: we add." : "Some are taken away, so the amount gets smaller: we subtract.");
    case "chartFill": return show(null, "Each number is one more than the number before it. Count on along the row.");
    case "matchPairs": return show(null, "Say each number out loud, then find the word that says the same thing.");
    case "fillTheJar": return show(null, "Add on each amount and keep a running total until you reach the target.");
    case "countCircle": return show(null, "Touch and count each counter once. Stop when you reach the number.");
    case "addDots": case "mentalAdd": return actOut(t.a, t.b, "add");
    case "subtractTakeAway": case "subtractMoveToTaken": case "strategyChoice": return actOut(t.total, t.remove, "take");
    // Week 6 Lesson 3 teaches thinking addition and counting up (6 + ? = 14); only "make 10" takes away.
    case "mentalSubtract": return t.strategy === "make10" ? actOut(t.total, t.remove, "take") : show({ kind: "hop", from: t.remove, to: t.total, step: 1, picked: numberIn(ctx.picked) }, `Count up from ${t.remove} to ${t.total}: that is ${t.total - t.remove} jumps. ${t.remove} + ${t.total - t.remove} = ${t.total}, so ${t.total} − ${t.remove} = ${t.total - t.remove}.`);
    case "twoMats": return actOut(t.a, t.b, t.mode === "add" ? "add" : "take");
    case "buildStory": return actOut(t.start, t.change, t.mode === "add" ? "add" : "take");
    case "missingOperation": return actOut(t.a, t.b, t.answer === "+" ? "add" : "take");
    case "whatHappened": return actOut(t.before, Math.abs(t.after - t.before), t.after >= t.before ? "add" : "take");
    case "storySolve": return t.op === "add" || t.op === "subtract" ? (t.moneyItems ? purse(0, [t.a, t.b], t.answer, "Add the prices.") : actOut(t.a, t.b, t.op === "add" ? "add" : "take")) : null;
    case "ppw": return bar(t.a, t.b, t.mode === "missingWhole" || t.mode === "build" ? "whole" : t.missing === "a" ? "a" : "b");
    case "barModel": return bar(t.part, t.total - t.part, "b");
    case "subtractBar": return bar(t.remove, t.total - t.remove, "b");
    case "subtractMissingPart": return bar(t.part, t.total - t.part, "b");
    case "compareBars": return show({ kind: "lineUp", axis: "length", unit: "blocks", things: [{ label: String(t.a), value: t.a }, { label: String(t.b), value: t.b }] }, `Line them up. ${Math.abs(t.a - t.b)} ${Math.abs(t.a - t.b) === 1 ? "block has" : "blocks have"} no partner, so the difference is ${Math.abs(t.a - t.b)}.`);
    case "equalGroups": case "groupBoxes": return groupsOf(t.groups, t.perGroup, "deal");
    case "shareFair": return t.isFair ? groupsOf(t.groups, t.total / t.groups, "deal") : show(null, "A fair share has the same number in every group. These groups are not the same.");
    case "shareDrag": case "shareDeal": case "groupBoxesTap": case "groupBoxesInput": case "missingGroupSize": {
      const per = Math.floor(t.total / t.groups), left = t.total % t.groups;
      return left ? show(null, `Share them out one at a time. Each group gets ${per}, and ${left} ${left === 1 ? "is" : "are"} left over.`) : groupsOf(t.groups, per, "deal");
    }
    case "packBoxes": return groupsOf(t.total / t.perBox, t.perBox, "pack");
    case "groupGrabBags": case "howManyGroups": return groupsOf(t.total / t.size, t.size, "pack");
    case "missingGroupCount": case "howManyGroupsStory": return groupsOf(t.total / t.perGroup, t.perGroup, "pack");
    case "arrayBuilder": return groupsOf(t.rows, t.cols, "groups");
    case "barGroupModel": case "groupStory": case "groupCountVisual": case "tapGroupsSkipCount": case "chooseSkipCount": return groupsOf(t.groups, t.perGroup, "groups");
    case "buildGroupsSkipCount": return groupsOf(t.total / t.perGroup, t.perGroup, "groups");
    case "twoStepGrouping": return actOut(t.groups * t.perGroup, t.broken, "take");
    case "moneyMakeAmount": return purse(0, makeAmount(t.target, t.allowTen), t.target, "Add the value of each coin and note.");
    case "moneyAddPrices": return purse(0, [t.priceA, t.priceB], t.priceA + t.priceB, "Add the two prices.");
    case "moneyHowMuchMore": return purse(t.have, makeAmount(t.cost - t.have), t.cost, "Count on from what you have to the price.", `You need ${dollars(t.cost - t.have)} more.`);
    case "moneyChangeUp": return purse(t.cost, makeAmount(t.paid - t.cost), t.paid, "Count on from the price to what you paid.", `Your change is ${dollars(t.paid - t.cost)}.`);
    case "moneyEnough": return show({ kind: "lineUp", axis: "length", unit: "dollars", things: [{ label: "You have", value: t.have }, { label: "It costs", value: t.cost }] }, `You have ${dollars(t.have)}. It costs ${dollars(t.cost)}. ${t.have >= t.cost ? "That is enough." : `That is ${dollars(t.cost - t.have)} short.`}`);
    case "repeatingPattern": {
      const unit: string[] = t.mode === "identify_unit" ? t.answerUnit : t.mode === "create" ? t.repeatUnit : unitOf(t.sequence ?? []);
      if (!unit?.length) return null;
      const names = unit.map((token) => (token === "cyan-gem" ? "blue gem" : token.replace("-", " ")));
      // A "build 2 repeats" task replays the repeats it asked for; the others show three.
      const repeats = t.mode === "create" ? t.repeats : 3;
      return show({ kind: "pattern", sequence: Array.from({ length: unit.length * repeats }, (_, i) => unit[i % unit.length]) as Year1PatternToken[], unit: unit.length, tokens: "level1" }, `The part that repeats is ${names.join(", ")}.`);
    }
    default: return null;
  }
};

/** Level 1 multiple choice: skip counting, before and after, tens and ones, largest, groups of. */
function level1Mcq(t: Fields, ctx: ShowMeWhyContext): ShowMeWhy | null {
  const jump = skipJumpPlan(t as PracticeTask);
  if (jump) return show({ kind: "hop", from: jump.start, to: jump.answer, step: jump.step, land: jump.answer, picked: numberIn(ctx.picked) }, `Start on ${jump.start}. Jump ${jump.step}s to ${jump.answer}.`);
  const prompt = String(t.prompt ?? "");
  const answer = Number(t.answer);
  const near = /comes (before|after) (\d+)/.exec(prompt);
  if (near) { const from = Number(near[2]); return show({ kind: "hop", from, to: answer, step: answer >= from ? 1 : -1, land: answer, picked: numberIn(ctx.picked) }, `${near[1] === "after" ? "One more" : "One less"} than ${from} is ${answer}.`); }
  if (/tens? and \d+ ones? is/.test(prompt)) return blocksFor(answer);
  if (/largest|smallest/.test(prompt)) {
    const sorted = (t.options as string[]).map(Number).sort((a, b) => a - b);
    return show({ kind: "train", cars: sorted.map((n) => ({ label: String(n), value: n, tone: toneFor(n === answer, isPick(ctx, n)) })) }, `Compare the tens first, then the ones: ${sorted.join(", ")}. The ${/largest/.test(prompt) ? "largest" : "smallest"} is ${answer}.`);
  }
  const groups = /^(\d+) groups of __ make (\d+)/.exec(prompt);
  if (groups) return groupsOf(Number(groups[1]), answer, "groups");
  return null;
}

/** Builders by task kind. Levels 2 and 3 plug in by adding their kinds here. */
const BUILDERS: Partial<Record<PracticeTask["kind"], Builder>> = {
  groundMatch: groundCount, groundCollect: groundCount, groundFlash: groundCount, groundGrowingCount: groundCount, groundTapCount: groundCount,
  groundMoveCount: groundCount, groundFeed: groundCount, groundSoundCount: groundCount,
  groundBuild, groundCompare, groundOrderTap: groundTrack, groundSequence: groundTrack, groundFoundation,
  measurementCompare, balanceScale, measurePath,
  massMeasure: unitsCompare("cubes", "cubes"), capacityMeasure: unitsCompare("cups", "cups"), durationUnit, weekCycle,
  routineSequence: sequenceTrain, timeSequence, calendarNavigate: calendarHop,
  starpathPositionFind: starpathPosition, starpathPositionPlace: starpathPosition, starpathPositionPicture: starpathPosition, starpathPositionWord: starpathPosition, starpathPositionSequence: starpathPosition,
  starpathRouteBuild: starpathRoute, starpathRouteDebug: starpathRoute, starpathRouteCompare: starpathRoute, starpathDirectionPath: starpathRoute, starpathDirectionChoice: starpathRoute, starpathMapRoute: starpathRoute,
  statisticaTally: statistica, statisticaGraph: statistica, statisticaTapGraph: statistica, statisticaRank: statistica, statisticaGap: statistica, statisticaCollect: statistica, statisticaSort: statistica,
};
for (const kind of ["starpathShapeMatch", "starpathObjectShape", "starpathShapeScene", "starpathShapeTapAll", "starpathShapeSprint", "starpathShapeName", "starpathShapeSort", "starpathOddOneOut", "starpathShapeCompare", "starpathWhatChanged", "starpathFinishPicture", "starpathCollectMission", "starpathFamilySort", "starpathBuildShapeIdentify", "starpathShapeBuilder", "starpathBuildMatch", "starpathSpaceMuseum", "starpathShapeHunt", "starpathObjectSpotter", "starpathShapeClassify", "starpathShapeFeature", "starpathObjectCompare", "starpathShapeDisguise", "starpathShapeFaceOff", "starpathMysteryShape", "starpathShapeWorkshop", "starpathHoopSort", "starpathOppositeSide"] as const) BUILDERS[kind] = starpathShapes;
for (const kind of ["mabBuild", "splitStepper", "mabTrade", "groupingEstimate", "skipCountNext", "tensOnesMcq", "placeValueDice", "partitionTwoWays", "typeNumber", "numberLineTap", "numberLineJump", "numberLadder", "mcq", "addDots", "mentalAdd", "subtractTakeAway", "subtractMoveToTaken", "mentalSubtract", "strategyChoice", "twoMats", "buildStory", "missingOperation", "whatHappened", "storySolve", "ppw", "barModel", "subtractBar", "subtractMissingPart", "compareBars", "equalGroups", "groupBoxes", "shareDrag", "shareDeal", "groupBoxesTap", "groupBoxesInput", "missingGroupSize", "shareFair", "packBoxes", "groupGrabBags", "howManyGroups", "missingGroupCount", "howManyGroupsStory", "arrayBuilder", "barGroupModel", "groupStory", "groupCountVisual", "tapGroupsSkipCount", "chooseSkipCount", "buildGroupsSkipCount", "twoStepGrouping", "moneyMakeAmount", "moneyAddPrices", "moneyHowMuchMore", "moneyChangeUp", "moneyEnough", "repeatingPattern", "audioPick", "numberHunt", "countObjects", "order3", "equalGroupsMcq", "storyOpChoice", "chartFill", "matchPairs", "fillTheJar", "countCircle", "funGames", "mixedReviewSprint", "targetedRevision"] as const) BUILDERS[kind] = level1Number;

/** The replay and line for a lesson or quiz task, or nothing when there is no picture to show. */
export function showMeWhy(task: PracticeTask, ctx: ShowMeWhyContext = {}): ShowMeWhy {
  try {
    return BUILDERS[task.kind]?.(task as Fields, ctx) ?? show(null);
  } catch {
    // A replay is extra help: a task shape we did not plan for must never block the answer sheet.
    return show(null);
  }
}

/** Task kinds with a replay builder (for audits). */
export const SHOW_ME_WHY_KINDS = Object.keys(BUILDERS) as PracticeTask["kind"][];

// ── Number weekly quizzes (question visuals, not lesson tasks) ──────────────
export type QuizVisual = { type: string } & Fields;
export function showMeWhyForQuizVisual(visual: QuizVisual | null | undefined, correctAnswer: string | null | undefined): ShowMeWhy {
  if (!visual) return show(null);
  const answer = numberIn(correctAnswer);
  switch (visual.type) {
    case "ground_quiz_collection": case "dots": {
      const groups: number[] = visual.groups ?? [visual.count];
      // "Ten and how many more make 17?": a full ten-frame, then the ones after it.
      if (groups.length === 2 && visual.labels?.[0] === "Ten" && groups[0] === 10) return show({ kind: "tenFrame", start: 10, add: groups[1] }, `Fill a full ten, then ${groups[1]} more. 10 and ${groups[1]} make ${10 + groups[1]}.`);
      if (groups.length === 2 && visual.labels) return show({ kind: "compareGroups", groups: groups.map((n, i) => ({ label: visual.labels[i], value: n, token: "gems" })) }, groups[0] === groups[1] ? "Every one has a partner. They are the same." : `${Math.abs(groups[0] - groups[1])} ${Math.abs(groups[0] - groups[1]) === 1 ? "has" : "have"} no partner. ${visual.labels[groups[0] > groups[1] ? 0 : 1]} has more.`);
      const total = groups.reduce((n, g) => n + g, 0);
      // Past 30, the counters sit in rows of ten: count the full tens, then the ones.
      return total <= 30 ? show({ kind: "count", total, token: "gems" }, `Count each one once. There ${total === 1 ? "is" : "are"} ${total}.`) : blocksFor(total) ?? show(null);
    }
    case "ground_quiz_sequence": {
      const values: (number | null)[] = visual.values;
      const known = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => typeof x.v === "number");
      // "Start at 5. Move forward one step.": one number and the way to go.
      if (known.length === 1 && answer != null && Math.abs(answer - known[0].v) === 1) {
        const step = answer - known[0].v;
        return show({ kind: "hop", from: known[0].v, to: answer, step }, `Start at ${known[0].v}. One step ${step > 0 ? "forward" : "back"} is ${answer}.`);
      }
      if (known.length < 2 || answer == null) return show(null);
      const step = (known[1].v - known[0].v) / (known[1].i - known[0].i);
      const from = known[0].v - step * known[0].i;
      return show({ kind: "hop", from, to: from + step * (values.length - 1), step, land: answer }, `Count ${step > 0 ? "on" : "back"} from ${from}. The missing number is ${answer}.`);
    }
    case "ground_quiz_part_whole": case "part_whole": {
      const whole = visual.whole;
      const part = visual.parts?.find((p: number | null) => typeof p === "number") ?? visual.knownPart;
      return typeof part === "number" ? bar(part, whole - part, "b") : answer != null ? bar(answer, whole - answer, "b") : show(null);
    }
    case "ground_quiz_change": case "collection_change": return actOut(visual.start, visual.change, visual.action === "add" ? "add" : "take");
    case "ground_quiz_share": return visual.groups ? groupsOf(visual.groups, visual.total / visual.groups, "deal") ?? show(null) : visual.groupSize ? groupsOf(visual.total / visual.groupSize, visual.groupSize, "pack") ?? show(null) : show(null);
    case "ground_quiz_pattern": {
      // The sequence is either a repeating run or the unit itself ("star, crystal").
      const sequence: string[] = visual.sequence ?? [];
      const unit = unitOf(sequence).length ? unitOf(sequence) : sequence.length >= 2 && sequence.length <= 4 && !sequence.includes("?") ? sequence : [];
      return unit.length ? show({ kind: "pattern", sequence: Array.from({ length: unit.length * 3 }, (_, i) => unit[i % unit.length]), unit: unit.length, tokens: "ground" }, `The part that repeats is ${unit.join(", ")}.`) : show(null);
    }
    case "place_value": return blocksFor(visual.tens * 10 + visual.ones) ?? show(null);
    case "rows": {
      const rows: number[] = visual.rows ?? [];
      if (!rows.length || !rows.every((r) => r === rows[0])) return show(null);
      // Rows of ten count by 10s.
      if (rows[0] === 10) return show({ kind: "hop", from: 0, to: rows.length * 10, step: 10 }, `Count by 10s: ${rows.map((_, i) => (i + 1) * 10).join(", ")}.`);
      return groupsOf(rows.length, rows[0], "groups") ?? show(null);
    }
    case "number_chart": {
      // The empty cell sits between its row neighbours: one before and one after.
      const values: (number | null)[] = visual.values ?? [];
      const gap = values.indexOf(null);
      const before = values[gap - 1], after = values[gap + 1];
      return gap > 0 && typeof before === "number" && typeof after === "number" && after - before === 2 && answer === before + 1
        ? show({ kind: "hop", from: before, to: after, step: 1, land: answer }, `Read along the row: ${before}, then ${answer}, then ${after}. The missing number is ${answer}.`)
        : show(null);
    }
    case "money": { const values: number[] = (visual.items ?? []).map((i: { value: number }) => i.value); const total = values.reduce((n, v) => n + v, 0); return values.length ? money(0, values, total, "Add the value of each coin and note.") : show(null); }
    case "number_line": return answer != null ? show({ kind: "hop", from: Math.floor(answer / 10) * 10, to: answer, step: 1 }, `Start on ${Math.floor(answer / 10) * 10}. Count on to ${answer}.`) : show(null);
    case "jump_line": { const jumps: number[] = visual.jumps ?? []; const end = jumps.reduce((n, j) => n + j, visual.start); return jumps.length && jumps.every((j) => j === jumps[0]) ? show({ kind: "hop", from: visual.start, to: end, step: jumps[0] }, `Start on ${visual.start}. Jump ${Math.abs(jumps[0])} each time to ${end}.`) : show(null); }
    case "repeating_pattern": {
      const unit = unitOf(visual.sequence ?? []);
      return unit.length ? show({ kind: "pattern", sequence: Array.from({ length: unit.length * 3 }, (_, i) => unit[i % unit.length]), unit: unit.length, tokens: "level1" }, `The part that repeats is ${unit.map((token) => (token === "cyan-gem" ? "blue gem" : token.replace("-", " "))).join(", ")}.`) : show(null);
    }
    default: return show(null);
  }
}

// ── The words on the sheet ─────────────────────────────────────────────────
const STOP = new Set("the a an is are this that it of to and in on with answer correct was one look".split(" "));
const keyWords = (text: string) => norm(text).split(" ").filter((word) => word && !STOP.has(word));
/** True when every key word of `short` is already in `long` (so saying both would repeat it). */
export const alreadySays = (long: string, short: string) => { const have = new Set(keyWords(long)); const need = keyWords(short); return need.length > 0 && need.every((word) => have.has(word)); };
const sentencesOf = (text: string) => text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
/**
 * A line without what is already said: a sentence said word for word is dropped, and a sentence that
 * opens with one ("43 is 4 tens and 3 ones: put 4 ten rods...") keeps only the new part.
 */
function withoutRepeats(line: string, said: string[]) {
  const heard = new Set(said.flatMap(sentencesOf).map(norm));
  return sentencesOf(line).flatMap((sentence) => {
    if (heard.has(norm(sentence))) return [];
    const cut = /[:,]/.exec(sentence);
    if (cut && heard.has(norm(sentence.slice(0, cut.index)))) {
      const rest = sentence.slice(cut.index + 1).trim();
      return rest ? [rest[0].toUpperCase() + rest.slice(1)] : [];
    }
    return [sentence];
  }).join(" ");
}
/** Joins lines, leaving out any line (or sentence, or opening clause) the others already say. */
export function joinLines(lines: (string | null | undefined)[]): string {
  const kept: string[] = [];
  for (const raw of lines) {
    const whole = raw?.trim();
    if (!whole || kept.some((k) => alreadySays(k, whole))) continue;
    for (let i = kept.length - 1; i >= 0; i--) if (alreadySays(whole, kept[i])) kept.splice(i, 1);
    const line = withoutRepeats(whole, kept);
    if (line) kept.push(line);
  }
  return kept.join(" ");
}

/** What the "Not quite" sheet reads aloud: the answer, then the whole line, without a sentence said twice. */
export function wrongSheetSpeech(answer: string | null | undefined, text: string | null | undefined) {
  const answerLine = answer ? `The answer is ${answerInSentence(answer)}.` : null;
  return ["Not quite.", answerLine, text?.trim() ? withoutRepeats(text.trim(), answerLine ? [answerLine] : []) : null].filter(Boolean).join(" ");
}

/** The task's own written tip for a wrong answer (feedback.wrong), if it has one. */
export function authoredTip(task: PracticeTask | Fields): string | null {
  const tip = (task as Fields).feedback?.wrong;
  return typeof tip === "string" && tip.trim() ? tip.trim() : null;
}

/**
 * The line on the wrong-answer sheet: (Ground only) what the answer is, then what the replay
 * shows, then the task's own tip on how, leaving out anything already said.
 */
export function wrongSheetText(level: "ground" | "level1", task: PracticeTask, why: ShowMeWhy | null, answerSay?: string | null): string | null {
  return joinLines([level === "ground" ? answerSay : null, why?.say, authoredTip(task)]) || null;
}

/** A review card's replay and line: the replay's line, then the task's own tip, without repeats. */
export function showMeWhyReview(task: PracticeTask, ctx: ShowMeWhyContext = {}): { plan: ReplayPlan | null; line: string | null } {
  const why = showMeWhy(task, ctx);
  return { plan: why.plan, line: wrongSheetText("level1", task, why) };
}
