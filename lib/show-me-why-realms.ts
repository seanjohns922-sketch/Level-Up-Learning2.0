import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { clockReading } from "@/lib/measurelands-level2-hands-on";
import { ALL_ACTIVITIES, durationAmount, type DurUnit } from "@/data/activities/year3Measurelands/durationActivities";
import { ALL_CAP_OBJECTS } from "@/data/activities/year3Measurelands/capacityObjects";
import { Y3_MASS_OBJECTS } from "@/data/activities/year3Measurelands/massObjects";
import { Y3_LENGTH_UNIT_OBJECTS } from "@/data/activities/year3Measurelands/week2Lesson2";
import { benchResult, benchSentence, rampTestTask } from "@/lib/starpath-level3-hands-on";
import { patternLevel3HandsOn } from "@/lib/pattern-level3-hands-on";
import { getQuestionExplanation } from "@/lib/lesson-answer";
import { massScaleConfig, readsToMinorMarks } from "@/lib/measuring-scales";
import {
  authoredTip,
  joinLines,
  listAnd,
  numberIn,
  show,
  showMeWhy,
  then,
  wrongSheetText,
  type Fields,
  type ReplayDirection,
  type ReplayPlan,
  type ShowMeWhy,
  type ShowMeWhyContext,
  type Tone,
} from "@/lib/show-me-why";

/**
 * "Show me why" for the Level 2 and 3 realms: Measurelands, Starpath, Statistica, Chance Hollow and
 * Pattern Peaks. The same plans and sheet as the other levels (lib/show-me-why.ts plans,
 * components/show-me-why draws). A task the Ground and Level 1 builders already replay keeps that
 * replay (except the kinds in REALM_OWN_FIRST); every other task kind is planned here from its own data, with its real numbers. A task whose
 * answer is a judgement (a sensible unit, a sensible estimate) shows what fits beside a line naming
 * the method. Pure: it only reads the task.
 */

type T = Fields;
type Builder = (t: T, ctx: ShowMeWhyContext) => ShowMeWhy | null;

const norm = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const isPick = (ctx: ShowMeWhyContext, ...names: unknown[]) => ctx.picked != null && names.some((name) => name != null && norm(name) === norm(ctx.picked));
const tone = (right: boolean, picked: boolean): Tone | undefined => (right ? "right" : picked ? "picked" : undefined);
const fmt = (n: number) => n.toLocaleString("en-AU");
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const UNIT_WORD: Record<string, string> = { cm: "centimetres", m: "metres", g: "grams", kg: "kilograms", mL: "millilitres", L: "litres", s: "seconds", min: "minutes", hr: "hours" };
/** A value in the base unit, so 2 L and 250 mL (or 3 min and 1 s) compare. */
const BASE: Record<string, number> = { mL: 1, L: 1000, g: 1, kg: 1000, s: 1, min: 60, hr: 3600, cm: 1, m: 100 };
const base = (value: number, unit: string) => value * (BASE[unit] ?? 1);
const withUnit = (value: number, unit: string) => `${fmt(value)} ${unit}`;
/** Litres and kilograms written in the smaller unit: 8 L → "8,000 mL", 2 kg → "2,000 g"; mL and g stay as they are. */
const SMALL_UNIT: Record<string, string> = { L: "mL", kg: "g" };
/** Year 3 numbers go to 10,000 (AC9M3N01), so 150 L is not rewritten as 150,000 mL. */
const YEAR3_NUMBERS = 10000;
const smallAmount = (value: number, unit: string) => (SMALL_UNIT[unit] && value * 1000 <= YEAR3_NUMBERS ? `${fmt(value * 1000)} ${SMALL_UNIT[unit]}` : withUnit(value, unit));
/**
 * The conversion done on the line: "Change to the same unit: 8 L is 8,000 mL." An amount too big to rewrite is
 * compared with 10,000 instead: "1 L is 1,000 mL, so 150 L is more than 10,000 mL."
 */
const inSmallUnit = (items: { value: number; unit: string }[]) => {
  const big = items.filter((i) => SMALL_UNIT[i.unit]);
  const rewritten = big.filter((i) => i.value * 1000 <= YEAR3_NUMBERS), huge = big.filter((i) => i.value * 1000 > YEAR3_NUMBERS);
  return [
    rewritten.length ? `Change to the same unit: ${listAnd(rewritten.map((i) => `${withUnit(i.value, i.unit)} is ${smallAmount(i.value, i.unit)}`))}.` : "",
    ...huge.map((i, n) => `${n || rewritten.length ? "" : `1 ${i.unit} is 1,000 ${SMALL_UNIT[i.unit]}, so `}${withUnit(i.value, i.unit)} is more than ${fmt(YEAR3_NUMBERS)} ${SMALL_UNIT[i.unit]}.`.replace(/^\w/, (c) => c.toUpperCase())),
  ].filter(Boolean).join(" ");
};

/** The thing asked about and the choices, the right one green and the child's pick orange. */
function pick(subject: { label: string; icon?: string; emoji?: string; image?: string; imageSrc?: string } | null | undefined, choices: string[], right: string, ctx: ShowMeWhyContext, say: string | null): ShowMeWhy {
  return show(
    { kind: "pick", subject: { label: subject?.label ? subject.label.charAt(0).toUpperCase() + subject.label.slice(1) : "This", icon: subject?.icon ?? subject?.emoji, image: subject?.image ?? subject?.imageSrc }, choices: choices.map((label) => ({ label, tone: tone(norm(label) === norm(right), isPick(ctx, label)) })) },
    say,
  );
}

// ── Measurelands Level 2 ────────────────────────────────────────────────────
const clockLabel = (hour: number, minute: number) => (minute % 5 === 0 ? clockReading(hour, minute) : `${hour}:${String(minute).padStart(2, "0")}`);
const clockLine = (hour: number, minute: number) =>
  minute === 0 ? `The long minute hand points to 12, so it is o'clock. The short hand points to ${hour}: ${hour} o'clock.`
  : `The long minute hand shows ${minute} minutes past. The short hand has gone past ${hour}: ${clockLabel(hour, minute)}.`;
const analogClock: Builder = (t, ctx) => {
  if (t.scene === "intro") return null;
  const options: { id: string; label: string; hour: number; minute: number }[] = t.options ?? [];
  if (t.scene === "chooseClock") return show({ kind: "clock", clocks: options.map((o) => ({ hour: o.hour, minute: o.minute, label: o.label, tone: tone(o.id === t.correctOptionId, isPick(ctx, o.id, o.label)) })) }, clockLine(t.targetHour, t.targetMinute));
  const picked = options.find((o) => isPick(ctx, o.id, o.label) && o.id !== t.correctOptionId);
  return show({ kind: "clock", clocks: [...(picked ? [{ hour: picked.hour, minute: picked.minute, label: picked.label, tone: "picked" as const }] : []), { hour: t.targetHour, minute: t.targetMinute, label: clockLabel(t.targetHour, t.targetMinute), tone: "right" }] }, clockLine(t.targetHour, t.targetMinute));
};

const TURN: Record<string, 1 | 2 | 3 | 4> = { quarter: 1, half: 2, "three-quarter": 3, full: 4 };
const DIRECTION: Record<string, ReplayDirection> = { up: "up", right: "right", down: "down", left: "left", north: "up", east: "right", south: "down", west: "left" };
const fractionTurn: Builder = (t) => {
  if (t.scene === "turn") {
    const quarters = TURN[t.turnFraction];
    // Level 3 turns are drawn from a gold start to a purple finish, and its tip says so; the line keeps it.
    const span = /^Count the quarter turns from the gold start to the purple finish/.test(t.feedback?.wrong ?? "") ? " from the gold start to the purple finish" : "";
    return quarters ? show({ kind: "turn", quarters, clockwise: t.clockwise !== false, start: DIRECTION[t.startDirection] ?? "up" }, `Count the quarter turns${span}: ${quarters} ${quarters === 1 ? "quarter" : "quarters"} is a ${["", "quarter", "half", "three-quarter", "full"][quarters]} turn.`) : null;
  }
  // The whole is drawn as it was in the question, a circle or a pizza, not a strip (L2-ML-01).
  const round = t.picture === "pizza" ? "pizza" as const : "circle" as const;
  if (t.scene === "fraction" && t.parts) {
    // An unequal whole beside the same whole cut equally: the parts are plainly not the same size.
    if (/not equal/.test(norm(t.correctOption))) {
      return show(
        { kind: "fraction", strips: [
          { parts: t.parts, sizes: t.sizes, shaded: t.shadedParts ?? 1, round, label: "Not equal parts", tone: "right" },
          { parts: t.parts, shaded: 0, round, label: "Equal parts" },
        ] },
        `These ${t.parts} parts are not the same size, so they are not equal parts. Beside it, the same whole is cut into ${t.parts} equal parts.`,
      );
    }
    const slices = round === "pizza" ? "slices" : "parts";
    return show({ kind: "fraction", strips: [{ parts: t.parts, shaded: t.shadedParts ?? 1, round, label: t.correctOption, tone: "right" }] }, `${t.shadedParts ?? 1} of ${t.parts} equal ${slices} is ${t.correctOption}.`);
  }
  if (t.scene === "shade" && t.parts && t.shadeTarget) {
    return show({ kind: "fraction", strips: [{ parts: t.parts, shaded: t.shadeTarget, round, label: t.correctOption, tone: "right" }] }, t.feedback?.wrong ?? `Shade ${t.shadeTarget} of the ${t.parts} equal parts.`);
  }
  return null;
};

/** "A tape measure is" / "Footsteps are": a tool's name, lower case, with the verb that fits it. */
const toolIs = (label: string) => (label.endsWith("s") ? `${label} are` : `A ${label.toLowerCase()} is`);
/** "a ruler", "an eraser". */
const withA = (word: string) => `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
const toolChoice: Builder = (t, ctx) => {
  const object = t.object;
  if (t.scene === "best") { const right = t.tools?.find((x: { id: string }) => x.id === t.correctToolId); return right ? show({ kind: "pick", subject: { label: object.label, image: object.imageSrc }, choices: t.tools.map((x: { id: string; label: string; imageSrc?: string }) => ({ label: x.label, image: x.imageSrc, tone: tone(x.id === t.correctToolId, isPick(ctx, x.id, x.label)) })) }, `Match the tool to the size: ${withA(right.label.toLowerCase())} suits something the size of ${withA(object.label.toLowerCase())}.`) : null; }
  if (t.scene === "whyBad") return pick(object, t.reasonOptions, t.correctReason, ctx, `${toolIs(t.wrongTool?.label ?? "Tool")} ${lower(t.correctReason)} for the ${object.label.toLowerCase()}. Choose a tool that matches the size.`);
  if (t.scene === "whyBest") return pick(object, t.reasonOptions, t.correctReason, ctx, `The best tool is ${lower(t.correctReason)}: not too big and not too small for the ${lower(object.label)}.`);
  if (t.scene === "measureIt" && t.correctCount) return show({ kind: "lineUp", axis: "length", unit: t.completeMeasurement?.unitLabel?.toLowerCase() ?? "units", things: [{ label: object.label, value: t.correctCount, image: object.imageSrc, tone: "right" }] }, `Place the units end to end with no gaps: the ${lower(object.label)} is ${t.correctCount} ${lower(t.completeMeasurement?.unitLabel ?? "units")} long.`);
  if (t.scene === "estimateReveal" && t.measurementRows?.length) return show({ kind: "lineUp", axis: "length", unit: "units", things: t.measurementRows.map((r: { unitLabel: string; count: number; unitImageSrc?: string }) => ({ label: `${r.count} ${lower(r.unitLabel)}`, value: r.count, image: r.unitImageSrc })) }, `Bigger units make a smaller number: ${listAnd(t.measurementRows.map((r: { unitLabel: string; count: number }) => `${r.count} ${lower(r.unitLabel)}`))}.`);
  return null;
};

const calendarDate = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const calendarNavigate: Builder = (t, ctx) => {
  const base = { kind: "calendar" as const, days: t.days ?? 30, startWeekday: t.startWeekday ?? 0, title: t.monthName ?? t.monthLabel };
  const events: { date: number; label: string }[] = t.events ?? [];
  if (t.scene === "months") return show({ ...base, events: [] }, `Count the days in ${t.monthName}: the last date is the ${calendarDate(t.days)}, so it has ${t.days} days.`);
  if (t.scene === "eventCompare" || t.scene === "eventPlan") {
    const right = events.find((e) => e.label === t.correctTextOption);
    if (!right) return null;
    const marked = events.map((e) => ({ ...e, tone: tone(e.label === right.label, isPick(ctx, e.label)) }));
    if (typeof t.fromDate === "number") {
      const far = t.scene === "eventPlan" && /furthest/.test(norm(t.prompt));
      return show({ ...base, from: t.fromDate, to: right.date, events: marked }, `Today is the ${calendarDate(t.fromDate)}. ${right.label} is on the ${calendarDate(right.date)}, ${right.date - t.fromDate} days away: the ${far ? "furthest" : "soonest"}.`);
    }
    // No "today": "Which event happens first / last?" or "exactly N days after X?".
    const after = /exactly (\d+) days after (.+?)\?$/.exec(String(t.prompt ?? ""));
    const start = after ? events.find((e) => e.label === after[2]) : null;
    if (after && start) return show({ ...base, from: start.date, to: right.date, events: marked }, `Start at ${start.label} on the ${calendarDate(start.date)} and count on ${after[1]} days: the ${calendarDate(right.date)} is ${right.label}.`);
    const dates = listAnd([...events].sort((a, b) => a.date - b.date).map((e) => `${e.label} the ${calendarDate(e.date)}`));
    return show({ ...base, events: marked }, `Read the dates in order: ${dates}.`);
  }
  if (t.scene === "weekday" && typeof t.targetDate === "number") return show({ ...base, dayNames: true, events: [{ date: t.targetDate, label: t.correctTextOption, tone: "right" }] }, `Find the ${calendarDate(t.targetDate)}, then look at the top of its column: it is a ${t.correctTextOption}.`);
  if (t.scene === "dateLabel" && typeof t.correctAnswer === "number") return show({ ...base, events: [{ date: t.correctAnswer, label: "Answer", tone: "right" }] }, `Find the date on the calendar: the ${calendarDate(t.correctAnswer)}.`);
  return null;
};

const capacityMeasureL2: Builder = (t, ctx) => {
  const fair = t.fairComparison ?? { label: /measure the (.+)\?$/.exec(t.prompt)?.[1] ?? "container", containerImageSrc: t.target?.imageSrc ?? t.container?.imageSrc, left: null, right: null };
  if (t.scene === "betterUnit") { const right = t.sensibleUnits?.find((u: { id: string }) => u.id === t.correctOptionId); return pick({ label: fair.label, image: fair.containerImageSrc }, (t.sensibleUnits ?? []).map((u: { label: string }) => u.label), right?.label ?? "", ctx, fair.left && fair.right ? `${fmt(fair.left.count)} ${fair.left.unit}s or ${fmt(fair.right.count)} ${fair.right.unit}s: a bigger unit takes fewer measurements, so it is more sensible.` : `Match the unit to the size of the ${lower(fair.label)}: ${right?.label ?? ""} makes measuring quick and clear.`); }
  if (t.scene === "fairJudge") return pick({ label: fair.label, image: fair.containerImageSrc }, t.problemOptions ?? [], t.correctProblem, ctx, `A unit should be smaller than what you measure. ${t.correctProblem}.`);
  return null;
};

const measurePathL2: Builder = (t, ctx) => {
  const label = t.objectLabel ?? "object";
  if (t.scene === "compareAccuracy") return show({ kind: "lineUp", axis: "length", unit: "blocks", things: [{ label: `${t.pathLength} big blocks`, value: t.pathLength * 2 }, { label: `${t.pathLength * 2} small blocks`, value: t.pathLength * 2, tone: "right" }] }, `The ${lower(label)} does not change length. Small blocks are half the size, so it takes twice as many: still ${lower(t.correctTextOption)}.`);
  if (t.scene === "reMeasure" || t.scene === "measureYourWay" || t.scene === "estimateGuess" || t.scene === "estimateSlider") {
    const n = t.correctAnswer;
    return typeof n === "number" ? show({ kind: "lineUp", axis: "length", unit: "blocks", things: [{ label, value: n, image: t.objectImageSrc, tone: "right" }] }, `Line the small blocks up end to end, with no gaps: the ${lower(label)} is ${n} small blocks long.`) : null;
  }
  if (t.scene === "estimateLonger" && t.estimatePair) return show({ kind: "lineUp", axis: "length", unit: "blocks", things: t.estimatePair.map((p: { id: string; label: string; imageSrc?: string; blocks: number }) => ({ label: p.label, value: p.blocks, image: p.imageSrc, tone: tone(p.id === t.correctItemId, isPick(ctx, p.id, p.label)) })) }, `Line them up from the same start: ${listAnd(t.estimatePair.map((p: { label: string; blocks: number }) => `the ${lower(p.label)} is ${p.blocks} blocks`))}.`);
  return null;
};

// ── Measurelands Level 3 ────────────────────────────────────────────────────
const objectOf = (t: T) => t.object ?? t.activity;
const sensible = (t: T, ctx: ShowMeWhyContext, why: string): ShowMeWhy | null => (t.options?.length ? pick(objectOf(t), t.options, t.correctOption, ctx, why) : null);
const sortBins = (items: { label: string; unit: string }[], units: string[]): ShowMeWhy =>
  show({ kind: "sort", bins: units.map((unit) => ({ label: UNIT_WORD[unit] ?? unit, items: items.filter((i) => i.unit === unit).map((i) => i.label) })) }, `Think how big each one is: small things in ${UNIT_WORD[units[0]]}, big things in ${UNIT_WORD[units.at(-1)!]}.`);

const rulerMeasure: Builder = (t, ctx) => {
  if (t.scene === "measure" && t.object) {
    const o = t.object, thing = { label: o.label, icon: o.icon, lengthCm: o.lengthCm, tone: "right" as const };
    // "What's wrong?": Professor Gauge started on a later mark, or wrote the wrong number.
    const claimed = !t.precision && typeof t.displayedMeasurement === "number" ? t.displayedMeasurement : null;
    if (claimed != null && o.startCm) return show({ kind: "ruler", rulerCm: t.rulerCm, things: [thing], wrongStart: o.startCm }, `Professor Gauge started at the wrong mark: the ${o.label} starts at ${o.startCm}, not 0, so it is ${o.lengthCm} cm long, not ${claimed} cm.`);
    if (claimed != null && claimed !== o.lengthCm) return show({ kind: "ruler", rulerCm: t.rulerCm, things: [thing] }, `Line the end up with the 0 mark and read where it stops: the ${o.label} is ${o.lengthCm} cm, not ${claimed} cm.`);
    return show({ kind: "ruler", rulerCm: t.rulerCm, things: [thing] }, `Line the end up with the 0 mark and read where it stops: ${o.lengthCm} cm.`);
  }
  if (t.scene === "startZero" && t.object) return show({ kind: "ruler", rulerCm: t.rulerCm, things: [{ label: t.object.label, icon: t.object.icon, lengthCm: t.object.lengthCm, tone: "right" }], ...(typeof numberIn(ctx.picked) === "number" && numberIn(ctx.picked)! > 0 ? { wrongStart: numberIn(ctx.picked)! } : {}) }, `Start at the 0 mark, not the edge of the ruler: the ${t.object.label} is ${t.object.lengthCm} cm.`);
  if (t.scene === "compare" && t.compareObjects) {
    const objects: { label: string; icon?: string; lengthCm: number }[] = t.compareObjects;
    const lengths = `Both start at 0: ${listAnd(objects.map((o) => `the ${o.label} is ${o.lengthCm} cm`))}`;
    const other = objects.find((o) => o.label !== t.correctLabel);
    // "How many centimetres longer?" names the difference, not only which is longer.
    const line = typeof t.correctDifference === "number" && other
      ? `${lengths}, so the ${t.correctLabel} is ${t.correctDifference} cm longer than the ${other.label}.`
      : `${lengths}. The ${t.correctLabel} is ${t.compareMode === "shorter" ? "shorter" : "longer"}.`;
    return show({ kind: "ruler", rulerCm: t.rulerCm, things: objects.map((o) => ({ label: o.label, icon: o.icon, lengthCm: o.lengthCm, tone: tone(o.label === t.correctLabel, isPick(ctx, o.label)) })) }, line);
  }
  return null;
};
const estimateMeasure: Builder = (t) => (t.scene === "estimate" && t.object?.length ? show({ kind: "ruler", rulerCm: Math.max(10, Math.ceil(t.object.length * 1.3)), things: [{ label: t.object.label, icon: t.object.icon, lengthCm: t.object.length, tone: "right" }] }, `Picture it beside a ruler from 0: the ${t.object.label} is about ${t.object.length} ${t.unit ?? "cm"}.`) : null);

/** "Is Professor Gauge's measurement sensible?": how long the object really is, then the claim judged, in one sentence. */
function lengthClaimLine(t: T): string {
  const real = Y3_LENGTH_UNIT_OBJECTS.find((o) => o.label === t.object?.label);
  const claimed = /is (\d+ (?:centimetres?|metres?)) (?:long|tall)\.$/.exec(t.statement ?? "")?.[1];
  if (!real || !claimed) return `${t.statement ?? ""} Think about how big ${withA(t.object?.label ?? "thing")} really is.`.trim();
  const [lo, hi] = real.size;
  const unit = real.unit === "cm" ? "centimetre" : "metre";
  const really = `${upper(withA(real.label))} is about ${lo === hi ? lo : `${lo} to ${hi}`} ${hi === 1 ? unit : `${unit}s`} ${real.verb}`;
  return /^yes/i.test(t.correctOption ?? "") ? `${really}, so ${claimed} makes sense.` : `${really}, so ${claimed} is not sensible: use ${unit}s.`;
}

const unitChoice: Builder = (t, ctx) => {
  if (t.scene === "sort" && t.items) return sortBins(t.items, ["cm", "m"]);
  if (t.scene === "intro") return null;
  const word = t.object?.label ?? "it";
  const why: Record<string, string> = {
    aboutMetre: `A metre is about one big step. Picture a metre stick beside the ${word}: it is ${/^yes/i.test(t.correctOption ?? "") ? "" : "not "}about 1 metre long.`,
    // The card's own tip names the object and its size ("An umbrella is longer than a ruler — the metre stick is better.").
    whichTool: authoredTip(t) ?? `Short things fit a ruler in centimetres; long things need a metre stick.`,
    compareMetre: `Picture a metre stick beside the ${word}: it is ${lower(t.correctOption)}.`,
    whichUnit: authoredTip(t) ?? `Something you can hold is measured in centimetres; a room or a tree in metres.`,
    spotMistake: lengthClaimLine(t),
    bestEstimate: `Picture the ${word} beside a metre stick or a ruler: ${t.correctOption} makes sense.`,
  };
  return sensible(t, ctx, why[t.scene] ?? `Think about how big the ${word} is: ${t.correctOption}.`);
};

const massUnit: Builder = (t, ctx) => {
  if (t.scene === "sort" && t.items) return sortBins(t.items, ["g", "kg"]);
  if (t.scene === "intro") return null;
  return sensible(t, ctx, massUnitLine(t));
};

/** A grams-or-kilograms card's one sentence: how heavy this object really is, then the unit or the claim judged. */
function massUnitLine(t: T): string {
  const label: string = t.object?.label ?? "object";
  const real = Y3_MASS_OBJECTS.find((o) => o.label === label);
  const unitWord = UNIT_WORD[real?.unit ?? t.object?.unit] ?? "grams";
  const weighs = real ? `${upper(withA(label))} weighs about ${real.sensibleMass}` : null;
  if (t.scene !== "mistakeCheck") return `Light things are measured in grams and heavy things in kilograms: ${weighs ? lower(weighs) : `${withA(label)} is measured in ${unitWord}`}, so use ${unitWord}.`;
  const claimed = /weighs (.+?)\.?$/.exec(t.statement ?? "")?.[1];
  if (!real || !weighs || !claimed) return `${t.statement ?? ""} Light things are measured in grams and heavy things in kilograms.`.trim();
  if (/^yes/i.test(t.correctOption ?? "")) return `${weighs}, so ${claimed} makes sense.`;
  return `${weighs}, so ${claimed} is far too ${real.unit === "kg" ? "light" : "heavy"}: use ${unitWord}.`;
}

type MassItem = { label?: string; emoji?: string; mass: number; unit: "g" | "kg" };
/** A Level 3 mass dial: whole numbers every `majorStep`, a mark every `minorStep` (five spaces between numbers unless set), and a long mark every `midStep` when set. */
type MassDial = { max: number; majorStep: number; minorStep?: number; midStep?: number };
const onStep = (value: number, step: number) => Math.abs(value / step - Math.round(value / step)) < 1e-6;
/** The masses on one dial, the needles all drawn alike: minor marks stand out when a reading sits on one. */
const dialsOf = <I extends MassItem>(items: I[], dial: MassDial, toneFor: (item: I) => Tone | undefined) => {
  const clearMinorTicks = readsToMinorMarks(items[0]!.unit, dial.max) || items.some((i) => !onStep(i.mass, dial.majorStep));
  return items.map((i) => ({ value: i.mass, unit: i.unit, max: dial.max, majorStep: dial.majorStep, minorStep: dial.minorStep, midStep: dial.midStep, clearMinorTicks, label: i.label, icon: i.emoji, tone: toneFor(i) }));
};
/** "Which is heavier?" weighs both on one dial, so the heavier needle turns further: the task's dials, and smaller gram dials for light things (five numbers or fewer, so three-digit numbers have room; 0-500 g counts its 10 g marks in fifties). */
const COMPARE_DIALS: Record<MassItem["unit"], MassDial[]> = {
  g: [{ max: 10, majorStep: 1 }, { max: 50, majorStep: 10 }, { max: 200, majorStep: 50 }, { max: 500, majorStep: 100, minorStep: 10, midStep: 50 }, massScaleConfig("g", 0)],
  kg: [massScaleConfig("kg", 0), massScaleConfig("kg", 20)],
};
/** Every needle stops on a mark, at least 10° round from 0 and short of the top (which sits on 0). */
const readableOn = (dial: MassDial, masses: number[]) => masses.every((m) => onStep(m, dial.minorStep ?? dial.majorStep / 5) && m * 36 >= dial.max && m < dial.max);
const massScale: Builder = (t, ctx) => {
  const o: MassItem | undefined = t.object;
  if (t.scene === "read" && o) return show({ kind: "dial", dials: dialsOf([o], massScaleConfig(o.unit, t.dialMass ?? o.mass), () => "right") }, `Follow the needle from 0 and read the mark it stops at: ${withUnit(o.mass, o.unit)}.`);
  // Every scale on the object's dial, named by letter, as the task draws them.
  if (t.scene === "match" && o && t.scales) {
    const scales: (MassItem & { id: string })[] = t.scales.map((s: { id: string; mass: number; unit: MassItem["unit"] }, i: number) => ({ ...s, label: `Scale ${String.fromCharCode(65 + i)}` }));
    return show({ kind: "dial", dials: dialsOf(scales, massScaleConfig(o.unit, t.dialMass ?? o.mass), (s) => tone(s.id === t.correctOptionId, isPick(ctx, s.id))) }, `Read each needle. Only one stops at ${withUnit(o.mass, o.unit)}.`);
  }
  if (t.scene === "realistic" && o) return sensible(t, ctx, `Think how heavy ${withA(o.label ?? "thing")} feels in your hands: about ${withUnit(o.mass, o.unit)}.`);
  const items: (MassItem & { label: string })[] = t.items ?? [];
  if (!items.length) return null;
  if (t.scene === "compare") {
    const heavy = [...items].sort((a, b) => base(b.mass, b.unit) - base(a.mass, a.unit))[0]!;
    const unit = items[0]!.unit;
    const sameUnit = items.every((i) => i.unit === unit);
    const readings = listAnd(items.map((i) => `the ${i.label} is ${withUnit(i.mass, i.unit)}`));
    const toneFor = (i: MassItem) => tone(i.label === t.correctOption, isPick(ctx, i.label));
    const dial = sameUnit ? COMPARE_DIALS[unit].find((d) => readableOn(d, items.map((i) => i.mass))) : undefined;
    if (dial) return show({ kind: "dial", dials: dialsOf(items, dial, toneFor) }, `Both scales are the same, so the needle that turns further is heavier: ${readings}. The ${heavy.label} is heavier.`);
    // One is too light to show beside the other on one dial (a paper clip and a book), so compare the numbers.
    return show({ kind: "cards", cards: items.map((i) => ({ label: i.label, icon: i.emoji, value: withUnit(i.mass, i.unit), tone: toneFor(i) })) }, sameUnit ? `Both are in ${UNIT_WORD[unit]}, so compare the numbers: ${readings}. The ${heavy.label} is heavier.` : `${inSmallUnit(items.map((i) => ({ value: i.mass, unit: i.unit })))} ${upper(listAnd(items.map((i) => `the ${i.label} is ${smallAmount(i.mass, i.unit)}`)))}. The ${heavy.label} is heavier.`);
  }
  if (t.scene === "order") { const ordered: string[] = t.orderedLabels ?? []; return show({ kind: "train", cars: ordered.map((label) => { const i = items.find((x) => x.label === label)!; return { label: `${i.emoji ?? ""} ${label}: ${withUnit(i.mass, i.unit)}`.trim(), value: base(i.mass, i.unit) }; }) }, `${items.some((i) => i.unit === "kg") && items.some((i) => i.unit === "g") ? `${inSmallUnit(items.map((i) => ({ value: i.mass, unit: i.unit })))} Then order` : "Compare the masses"}: ${then(ordered)}.`); }
  if (t.scene === "difference" && items.length === 2) { const [a, b] = items; return show({ kind: "jumps", start: b.mass, stops: [a.mass], answer: "gap", unit: a.unit }, `Count up from ${withUnit(b.mass, b.unit)} to ${withUnit(a.mass, a.unit)}: ${a.mass} − ${b.mass} = ${withUnit(a.mass - b.mass, a.unit)}.`); }
  return null;
};

/** The one line for a "which unit" or "does that make sense" capacity card, about this container. */
function capacitySenseLine(t: T): string {
  const label: string = t.object?.label ?? "container";
  const real = ALL_CAP_OBJECTS.find((o) => o.label === label);
  const realAmount = real ? withUnit(real.capacity, real.unit) : null;
  if (t.scene === "chooseUnit") {
    const litres = /^litres/i.test(t.correctOption ?? "");
    // Each container names its own amount, so a 1 L water bottle is not said to hold "a lot".
    return `${upper(withA(label))} holds ${realAmount ? `about ${realAmount}` : litres ? "a lot" : "a little"}, so ${litres ? "litres are" : "millilitres are"} the sensible unit.`;
  }
  if (t.scene === "whichJug") return `Picture ${withA(label)}: it holds about ${lower(t.correctOption ?? "")}.`;
  const claim = /holds (?:about )?([\d,.]+) (mL|L)\b/.exec(t.statement ?? "");
  // A sensible claim is one sentence, like the length and mass cards: the real amount, so the claim makes sense.
  if (/^yes/i.test(t.correctOption ?? "")) {
    if (claim && realAmount) return `${upper(withA(label))} holds about ${realAmount}, so ${withUnit(Number(claim[1]!.replace(/,/g, "")), claim[2]!)} makes sense.`;
    return `${(t.statement ?? "").trim().replace(/\.*$/, "")}, so that makes sense.`;
  }
  if (!claim || !real || !realAmount) return `${t.statement ?? ""} That is not sensible for ${withA(label)}.`.trim();
  const claimed = Number(claim[1]!.replace(/,/g, ""));
  const tooLittle = base(claimed, claim[2]!) < base(real.capacity, real.unit);
  return `${claim[1]} ${claim[2]} is far too ${tooLittle ? "little" : "much"} for ${withA(label)}. It holds about ${realAmount}.`;
}

const JUG_STEP = (max: number) => (max <= 10 ? 1 : max <= 1000 ? 100 : 500);
const capacityL3: Builder = (t, ctx) => {
  if (t.scene === "sort" && t.items) return sortBins(t.items, ["mL", "L"]);
  if (t.scene === "readJug" && t.jug) return show({ kind: "jug", jugs: [{ ...t.jug, step: t.jug.majorStep, minor: t.jug.minorStep, tone: "right" }] }, `Read the scale where the top of the water reaches: ${withUnit(t.jug.value, t.jug.unit)}.`);
  if (t.scene === "matchJug" && t.jugs) { const right = t.jugs.find((j: { id: string }) => j.id === t.correctJugId); return show({ kind: "jug", jugs: t.jugs.map((j: { id: string; value: number; unit: string; max: number; majorStep: number; minorStep?: number }) => ({ value: j.value, unit: j.unit, max: j.max, step: j.majorStep, minor: j.minorStep, tone: tone(j.id === t.correctJugId, isPick(ctx, j.id)) })) }, `Read each scale. Only one jug reaches ${withUnit(right?.value ?? 0, right?.unit ?? "")}.`); }
  // A container with a picture (a watering can) has no fitting emoji, so its name is written alone.
  const items: { label: string; emoji?: string; image?: string; value: number; unit: string }[] = t.compareItems ?? [];
  const icon = (i: { emoji?: string; image?: string }) => (i.image ? "" : i.emoji ?? "");
  if (t.scene === "compareMore" && items.length) { const more = [...items].sort((a, b) => base(b.value, b.unit) - base(a.value, a.unit))[0]; return pick({ label: "Which holds more?" }, items.map((i) => `${icon(i)} ${i.label}: ${withUnit(i.value, i.unit)}`.trim()), `${icon(more)} ${more.label}: ${withUnit(more.value, more.unit)}`.trim(), ctx, items.every((i) => i.unit === items[0]!.unit) ? `Both are in ${UNIT_WORD[items[0]!.unit] ?? items[0]!.unit}, so compare the numbers. ${upper(listAnd(items.map((i) => `the ${i.label} holds ${withUnit(i.value, i.unit)}`)))}, so the ${t.correctLabel} holds more.` : `${inSmallUnit(items)} ${upper(listAnd(items.map((i) => `the ${i.label} holds ${smallAmount(i.value, i.unit)}`)))}, so the ${t.correctLabel} holds more.`); }
  if (t.scene === "order" && items.length) { const ordered: string[] = t.orderedLabels ?? []; return show({ kind: "train", cars: ordered.map((label) => { const i = items.find((x) => x.label === label)!; return { label: `${icon(i)} ${label}: ${withUnit(i.value, i.unit)}`.trim(), value: base(i.value, i.unit) }; }) }, `${items.some((i) => i.unit === "L") && items.some((i) => i.unit === "mL") ? inSmallUnit(items) : "Compare the amounts."} Then order: ${then(ordered)}.`); }
  if (t.scene === "howMuchMore" && items.length === 2) { const [a, b] = items; return show({ kind: "jumps", start: b.value, stops: [a.value], answer: "gap", unit: a.unit }, `Count up from ${withUnit(b.value, b.unit)} to ${withUnit(a.value, a.unit)}: ${a.value} − ${b.value} = ${withUnit(t.answerValue, t.answerUnit)}.`); }
  if (["chooseUnit", "whichJug", "spotMistake"].includes(t.scene)) return sensible(t, ctx, capacitySenseLine(t));
  void JUG_STEP;
  return null;
};

/** "Does that make sense?" about a time: one sentence with how long the activity really takes, then the claim judged. */
function durationClaimLine(t: T): string {
  const statement: string = t.statement.trim();
  const real = ALL_ACTIVITIES.find((a) => a.label === t.activity?.label);
  const claimed = /takes (?:about )?(.+?)\.?$/.exec(statement)?.[1];
  if (!real || !claimed) return `${statement} Picture how long it really takes: ${lower(t.correctOption)}.`;
  const really = `Picture how long it really takes: ${real.event} takes about ${durationAmount(real.value, real.unit)}`;
  return /^yes/i.test(t.correctOption ?? "") ? `${really}, so that makes sense.` : `${really}, so ${claimed} is not sensible.`;
}

// Durations read "1 minute", never "1 minutes".
const timeAmount = (value: number, unit: string) => durationAmount(value, unit as DurUnit);
const durationL3: Builder = (t, ctx) => {
  if (t.scene === "sort" && t.items) return show({ kind: "sort", bins: ["s", "min", "hr"].map((u) => ({ label: UNIT_WORD[u], items: t.items.filter((i: { unit: string }) => i.unit === u).map((i: { label: string }) => i.label) })) }, "Think how long each one takes: a blink is seconds, a lesson is minutes, a night's sleep is hours.");
  const items: { label: string; event?: string; emoji?: string; value: number; unit: string }[] = t.compareItems ?? [];
  if (t.scene === "compareLonger" && items.length) {
    // Each activity named as it is said ("brushing your teeth"), with its own time, so the line reads as one sentence.
    const right = items.find((i) => i.label === t.correctLabel)!;
    const named = (i: (typeof items)[number]) => i.event ?? i.label;
    return pick({ label: "Which takes longer?" }, items.map((i) => `${i.emoji ?? ""} ${i.label}: about ${timeAmount(i.value, i.unit)}`.trim()), `${right.emoji ?? ""} ${right.label}: about ${timeAmount(right.value, right.unit)}`.trim(), ctx, `Compare in the same unit (1 minute is 60 seconds, 1 hour is 60 minutes): ${listAnd(items.map((i) => `${named(i)} takes about ${timeAmount(i.value, i.unit)}`))}, so ${named(right)} takes longer.`);
  }
  if (t.scene === "order" && items.length) { const ordered = [...items].sort((a, b) => base(a.value, a.unit) - base(b.value, b.unit)); return show({ kind: "train", cars: ordered.map((i) => ({ label: `${i.emoji ?? ""} ${i.label}: ${withUnit(i.value, i.unit)}`.trim(), value: base(i.value, i.unit) })) }, `Compare the times in the same unit: ${then(ordered.map((i) => i.label))}.`); }
  if (t.scene === "howMuchLonger" && items.length === 2) { const [a, b] = items; return show({ kind: "jumps", start: b.value, stops: [a.value], answer: "gap", unit: a.unit }, `Count up from ${timeAmount(b.value, b.unit)} to ${timeAmount(a.value, a.unit)}: ${a.value} − ${b.value} = ${timeAmount(t.answerValue, t.answerUnit)}.`); }
  // "How many seconds are in one minute?": the one fact this card asks ("60 seconds make 1 minute"), not all three.
  if (t.scene === "unitFact") return sensible(t, ctx, authoredTip(t) ?? "1 minute is 60 seconds. 1 hour is 60 minutes. 1 day is 24 hours.");
  if (t.scene === "convert" && t.convert) {
    const { count, from, per } = t.convert;
    return show({ kind: "jumps", start: 0, stops: Array.from({ length: count }, (_, i) => per * (i + 1)), unit: t.answerUnit }, `1 ${from} is ${timeAmount(per, t.answerUnit)}. Jump ${per} for each ${from}: ${Array.from({ length: count }, (_, i) => per * (i + 1)).join(", ")}. ${count} ${from}s is ${timeAmount(t.answerValue, t.answerUnit)}.`);
  }
  if (t.scene === "estimate" && t.activity && t.estimateValue) return pick(t.activity, (t.estimateOptions ?? []).map((n: number) => timeAmount(n, t.estimateUnit)), timeAmount(t.estimateValue, t.estimateUnit), ctx, `Picture doing it and count: about ${timeAmount(t.estimateValue, t.estimateUnit)}.`);
  // A gap sentence is said whole, with the right time in the gap; a claim is said, then judged.
  if (t.scene === "contextEstimate" && !t.statement && t.sentence) return sensible(t, ctx, `Picture how long it really takes: ${lower(t.sentence.replace("___", t.correctOption).trim().replace(/\.*$/, ""))}.`);
  if (t.scene === "spotMistake" && t.statement) return sensible(t, ctx, durationClaimLine(t));
  if (["contextEstimate", "spotMistake"].includes(t.scene)) return sensible(t, ctx, `${t.statement ?? ""} Picture how long it really takes: ${lower(t.correctOption)}.`.trim());
  return null;
};

const clockMinute: Builder = (t, ctx) => {
  const right = { hour: t.targetHour, minute: t.targetMinute, label: `${t.targetHour}:${String(t.targetMinute).padStart(2, "0")}`, tone: "right" as const };
  // At o'clock the minute hand is on the 12 and the hour hand points straight at the hour, not past it.
  const line = t.targetMinute === 0
    ? `Read the minute hand first: it points to 12, so it is o'clock. The hour hand points at ${t.targetHour}, so it is ${right.label}.`
    : `Read the minute hand first: it points to ${durationAmount(t.targetMinute, "min")}. The hour hand has passed ${t.targetHour}, so it is ${right.label}.`;
  if (t.scene === "matchClock" && t.clockOptions) return show({ kind: "clock", clocks: t.clockOptions.map((c: { id: string; hour: number; minute: number }) => ({ hour: c.hour, minute: c.minute, label: `${c.hour}:${String(c.minute).padStart(2, "0")}`, tone: tone(c.id === t.correctClockId, isPick(ctx, c.id)) })) }, line);
  if (t.scene === "spotTime") return show({ kind: "clock", clocks: [right] }, `${line} So "${t.claimedTime}" is ${norm(t.correctOption).startsWith("yes") ? "right" : "wrong"}.`);
  if (t.scene === "read" || t.scene === "build") return show({ kind: "clock", clocks: [right] }, line);
  if (t.scene === "timeWords") {
    const where = t.targetMinute === 15 ? "a quarter of the way round, to the 3" : t.targetMinute === 30 ? "half way round, to the 6" : "three quarters of the way round, to the 9";
    return show({ kind: "clock", clocks: [right] }, `The minute hand has gone ${where}. ${right.label} is ${t.correctOption}.`);
  }
  return null;
};

const angleQuest: Builder = (t, ctx) => {
  if (t.scene === "compareRight" && t.angle) return show({ kind: "angle", angles: [{ turn: t.angle.turn > 180 ? 360 - t.angle.turn : t.angle.turn, tone: "right" }], tester: true }, `Lay a right-angle corner on it. The arm is ${t.correctCompare === "smaller" ? "inside the corner, so it is smaller" : t.correctCompare === "equal" ? "on the edge, so it is a right angle" : "outside the corner, so it is larger"}.`);
  const figures: { id: string; kind: string; turn?: number; label?: string }[] = t.figures ?? [];
  if (t.scene === "order" && figures.length) { const ordered = [...figures].sort((a, b) => (a.turn ?? 0) - (b.turn ?? 0)); return show({ kind: "angle", angles: ordered.map((f, i) => ({ turn: Math.min(f.turn ?? 0, 359), label: f.label ?? `${i + 1}`, })), tester: false }, ordered.every((f) => f.label) ? `Look at how far each arm turns from the other, smallest turn first: ${then(ordered.map((f) => f.label!))}.` : "Look at how far each arm turns from the other: smallest turn first."); }
  if (t.scene === "pickAngle" && figures.length) { const right = figures.find((f) => f.id === t.correctId); return right?.turn != null ? show({ kind: "angle", angles: [{ turn: right.turn > 180 ? 360 - right.turn : right.turn, tone: "right", label: "an angle" }], tester: false }, "An angle is two arms joined at a point, with a turn between them. A straight line or a single ray has no turn."  ) : null; }
  void ctx;
  return null;
};

// ── Starpath Levels 2 and 3 ─────────────────────────────────────────────────
type Landmark = { id: string; label: string; r: number; c: number };
const mapBase = (t: T, toneOf: (l: Landmark) => Tone | undefined, symbols?: Record<string, string>) => ({ kind: "map" as const, rows: t.rows, cols: t.cols, landmarks: (t.landmarks ?? []).map((l: Landmark) => ({ r: l.r, c: l.c, label: l.label, symbol: symbols?.[l.id], tone: toneOf(l) })) });
const optionLabel = (t: T, id: string) => (t.options ?? []).find((o: { id: string }) => o.id === id)?.label ?? id;
const starpathMapLocate: Builder = (t, ctx) => {
  const rightId = t.correctLandmarkId ?? t.correctOptionId;
  const toneOf = (l: Landmark) => tone(l.id === rightId, isPick(ctx, l.id, l.label));
  const right: Landmark | undefined = (t.landmarks ?? []).find((l: Landmark) => l.id === rightId);
  if (t.mode === "viewpoint" && t.explorer) return show({ ...mapBase(t, () => undefined), explorer: { ...t.explorer, facing: t.correctOptionId } }, `Stand where the explorer stands and look straight ahead to the landmark: they are facing ${optionLabel(t, t.correctOptionId)}.`);
  if (!right) return null;
  const symbols = t.legend ? Object.fromEntries(t.legend.map((k: { landmarkId: string; symbol: string }) => [k.landmarkId, k.symbol])) : undefined;
  const say: Record<string, string> = {
    find: `Read the labels across each row until you reach ${right.label}.`,
    whatIsHere: `Look at the marked square and read its label: ${right.label}.`,
    relative: `${t.prompt.replace(/^Which place is /, "").replace(/\?$/, "")}: ${right.label}. Left and right mean along the row; above and below mean up and down the column.`.replace(/^./, (c: string) => c.toUpperCase()),
    clues: `Use one clue at a time: ${(t.clues ?? []).join(" ")} Only ${right.label} fits both.`,
    symbol: `Find the symbol in the key, then read its place: ${right.label}.`,
  };
  return show(mapBase(t, toneOf, symbols), say[t.mode] ?? `It is ${right.label}.`);
};

const FACINGS = ["N", "E", "S", "W"] as const;
const DIR_OF: Record<(typeof FACINGS)[number], ReplayDirection> = { N: "up", E: "right", S: "down", W: "left" };
const FACE_WORD: Record<string, string> = { N: "north", E: "east", S: "south", W: "west" };
const starpathSteer: Builder = (t) => {
  const start = t.start;
  if (!start) return null;
  const landmarks = mapBase(t, (l) => (t.goal && l.r === t.goal.r && l.c === t.goal.c ? "right" : undefined));
  if (t.mode === "heading") return show({ ...landmarks, explorer: { r: start.r, c: start.c, facing: start.facing, turns: t.turns } }, `Turn one step at a time from ${FACE_WORD[start.facing]}: ${then((t.turns as ("left" | "right")[]).reduce<string[]>((acc, turn) => { const at = FACINGS.indexOf((acc.at(-1) ?? start.facing).toUpperCase().slice(0, 1) as "N"); return [...acc, FACE_WORD[FACINGS[(at + (turn === "right" ? 1 : 3)) % 4]]]; }, []))}. Now it faces ${FACE_WORD[t.correctOptionId] ?? optionLabel(t, t.correctOptionId).toLowerCase()}.`);
  if ((t.mode === "firstMove" || t.mode === "drive") && t.goal) {
    // The route: along the row, then the column (the rover turns to face each leg).
    const moves: ReplayDirection[] = [];
    for (let c = start.c; c !== t.goal.c; c += Math.sign(t.goal.c - start.c)) moves.push(t.goal.c > start.c ? "right" : "left");
    for (let r = start.r; r !== t.goal.r; r += Math.sign(t.goal.r - start.r)) moves.push(t.goal.r > start.r ? "down" : "up");
    const first = moves[0];
    const facingDir = DIR_OF[start.facing as "N"];
    const turn = first === facingDir ? "go forward" : (["up", "right", "down", "left"].indexOf(first) - ["up", "right", "down", "left"].indexOf(facingDir) + 4) % 4 === 1 ? "turn right" : "turn left";
    return show({ ...landmarks, explorer: { r: start.r, c: start.c, facing: start.facing }, moves }, t.mode === "firstMove" ? `The rover faces ${FACE_WORD[start.facing]} and ${t.goal.label} is ${first === "up" ? "north" : first === "down" ? "south" : first === "right" ? "east" : "west"} of it, so first ${turn}.` : `Face the way you need to go, then go forward: ${then(moves)}.`);
  }
  return null;
};

const starpathObject: Builder = (t, ctx) => {
  const scene: { id: string; label: string; spaceName?: string }[] = t.scene ?? [];
  if (t.mode === "classify" && t.groups && t.assignments) return show({ kind: "sort", bins: t.groups.map((g: { id: string; label: string }) => ({ label: g.label, items: scene.filter((s) => t.assignments[s.id] === g.id).map((s) => s.label) })) }, t.groups.some((g: { id: string }) => g.id === "curved") ? "Look for a curved surface: if it can roll, it has one." : "Check each object against the group rule, one at a time.");
  if (t.mode === "find" && t.correctObjectId) {
    const right = scene.find((s) => s.id === t.correctObjectId);
    const test = /stack/i.test(t.prompt) ? "stack" : "roll";
    const say = rampTestTask(t as never) && right ? benchSentence(right.label, test, benchResult(right.id, test)) : right ? `A ${(right.spaceName ?? right.label).toLowerCase()} is shaped like a ${right.label}.` : null;
    return pick({ label: t.prompt.replace(/^Find the (object|solid)?\s*/i, "").replace(/\.$/, "") }, scene.map((s) => s.label), right?.label ?? "", ctx, say);
  }
  if ((t.mode === "name" || t.mode === "compare" || t.mode === "features" || t.mode === "count") && t.options?.length) { const right = optionLabel(t, t.correctOptionId); return pick({ label: scene.map((s) => s.label).join(" and ") || "Object" }, t.options.map((o: { label: string }) => o.label), right, ctx, t.mode === "name" && scene.some((s) => s.label === right) ? `Look at its faces and edges: it is a ${right}.` : `Check each object's faces, edges and corners: ${right}.`); }
  return null;
};

const starpathShapeFeature: Builder = (t, ctx) => {
  if (!t.options?.length || !t.correctOptionId) return null;
  const right = optionLabel(t, t.correctOptionId);
  // "Does this circle have parallel sides?": say what parallel sides are, not "check the corners: no" (a circle has neither).
  if (t.mode === "parallel" && t.shapes?.length === 1 && (t.correctOptionId === "yes" || t.correctOptionId === "no")) {
    const shape = t.shapes[0].id === "trapezoid" ? "trapezium" : String(t.shapes[0].id);
    const why = t.correctOptionId === "yes" ? `This ${shape} has parallel sides: two of its sides run alongside each other, like train tracks.` : "Parallel sides are two straight sides that run alongside each other and never meet.";
    return pick({ label: shape }, t.options.map((o: { label: string }) => o.label), right, ctx, why);
  }
  return pick({ label: (t.shapes ?? []).map((s: { id: string }) => s.id).join(" and ") || "Shapes" }, t.options.map((o: { label: string }) => o.label), right, ctx, `Check each shape's sides and corners: ${lower(right)}.`);
};

const starpathMapCreate: Builder = (t) => show(null, (t.constraints ?? []).map((c: { text: string; relation: string }) => `${c.text} ${c.relation === "above" || c.relation === "below" ? "Put them in the same column, one row apart." : c.relation === "left" || c.relation === "right" ? "Put them in the same row, side by side." : ""}`.trim()).join(" ") || "Read each condition, then place the landmarks to match it.");

// ── Statistica Levels 2 and 3 ───────────────────────────────────────────────
const statisticaTable: Builder = (t) => {
  const rows: { id: string; label: string; count: number }[] = t.rows ?? [];
  if (!rows.length) return null;
  // "Complete the table": the counts that are shown, added, then up to the total.
  if (t.missingRowId && typeof t.total === "number") {
    const missing = rows.find((r) => r.id === t.missingRowId);
    const shown = rows.filter((r) => r.id !== t.missingRowId);
    const known = shown.reduce((sum, r) => sum + r.count, 0);
    return missing ? show({ kind: "columns", things: rows.map((r) => ({ label: r.label, value: r.count, tone: r.id === missing.id ? ("right" as const) : undefined })) }, `Add the counts you can see: ${shown.map((r) => r.count).join(" + ")} = ${known}. The total is ${t.total}, so ${missing.label} is ${t.total} − ${known} = ${missing.count}.`) : null;
  }
  const rightId = t.correctRowId ?? rows.find((r) => r.count === t.answerCount && new RegExp(r.label, "i").test(t.prompt))?.id;
  const right = rows.find((r) => r.id === rightId);
  // A table question is answered from the table, so the help is words only, never a replayed graph (L2-ST-J03).
  const numbers = listAnd(rows.map((r) => `${r.label} ${r.count}`));
  return show(null, right ? (t.mode === "count" ? `The ${right.label} row says ${right.count}.` : `The table says ${numbers}. ${right.label} has the ${/LEAST|FEWEST/.test(t.prompt) ? "fewest" : "most"}.`) : `The table says ${numbers}.`);
};
/**
 * Why a Statistica classification is right, in the card's own terms: a data variable ("Favourite music")
 * is categorical or numerical by its values; a question ("How many pets does each family have?") is
 * answered with numbers or with words; "Can we answer this by collecting data?" turns on whether
 * people's answers vary (the examples then name who we ask, not values).
 */
function classifyLine(t: Fields, rightId: string): string {
  const question = typeof t.variable === "string" && t.variable.trim().endsWith("?");
  const asked = question ? `"${t.variable}"` : t.variable;
  if (rightId === "data") return `People give different answers to ${asked}, so we collect data to answer it.`;
  if (rightId === "fact") return `${asked} has only one right answer, so collecting data from people cannot change it.`;
  // A display or a question to choose (Weeks 4 and 6): the card's own reason, without its "Yes —".
  if (rightId !== "numerical" && rightId !== "categorical") return String(t.feedback?.correct ?? "").replace(/^Yes — /, "").replace(/^./, (c: string) => c.toUpperCase());
  if (question) return rightId === "numerical" ? `The answers to ${asked} are numbers, so we need numerical data.` : `The answers to ${asked} are words that sort into groups, so we need categorical data.`;
  return rightId === "numerical" ? `${t.variable} is counted with numbers (${t.examples}), so it is numerical.` : `${t.variable} sorts into named groups (${t.examples}), so it is categorical.`;
}
const statisticaClassify: Builder = (t, ctx) => {
  const right = (t.options ?? []).find((o: { id: string }) => (t.correctOptionIds ?? []).includes(o.id));
  return right ? pick({ label: t.variable ?? "Data" }, t.options.map((o: { label: string }) => o.label), right.label, ctx, classifyLine(t, right.id)) : null;
};
const statisticaInference: Builder = (t, ctx) => {
  const cats: { id: string; label: string; count: number }[] = t.categories ?? [];
  // Two displays: the asked category read in each, side by side.
  if (t.secondDisplay && t.comparedCategoryId) {
    const label = cats.find((c) => c.id === t.comparedCategoryId)?.label ?? "";
    const a = cats.find((c) => c.id === t.comparedCategoryId)?.count ?? 0;
    const b = t.secondDisplay.categories.find((c: { id: string }) => c.id === t.comparedCategoryId)?.count ?? 0;
    return show({ kind: "columns", things: [{ label: `Class A ${label}`, value: a, tone: a > b ? ("right" as const) : undefined }, { label: `Class B ${label}`, value: b, tone: b > a ? ("right" as const) : undefined }] }, `Count ${label} in Class A's picture graph: ${a}. Read ${label} on Class B's column graph: ${b}. Class ${a > b ? "A" : "B"} had more.`);
  }
  const right = (t.options ?? []).find((o: { id: string }) => o.id === t.correctOptionId || (t.correctOptionIds ?? []).includes(o.id));
  return cats.length ? show({ kind: "columns", things: cats.map((c) => ({ label: c.label, value: c.count })) }, `Read each column: ${listAnd(cats.map((c) => `${c.label} ${c.count}`))}. ${right ? `The data supports: ${right.label}` : "Choose the sentence the numbers support."}`) : null;
  void ctx;
};

// ── Chance Hollow Level 3 ───────────────────────────────────────────────────
const STOP_OF: Record<string, "impossible" | "unlikely" | "even" | "likely" | "certain"> = { impossible: "impossible", unlikely: "unlikely", "even chance": "even", even: "even", likely: "likely", certain: "certain" };
const STOP_LINE: Record<string, string> = {
  impossible: "It can never happen, so it is impossible.",
  unlikely: "It could happen, but not often, so it is unlikely.",
  even: "It is as likely to happen as not, so it is an even chance.",
  likely: "It will happen more often than not, so it is likely.",
  certain: "It will always happen, so it is certain.",
};
/** The event a quiz question names after its colon ("…describes this event: The sun rises tomorrow?"). */
const namedEvent = (prompt: string) => /(?:this event|be sorted|valid reason):\s*(.+?)\??$/i.exec(prompt)?.[1] ?? null;
const eventText = (prompt: string) => {
  const named = namedEvent(prompt);
  return named ?? prompt.replace(/\s*(Certain or impossible|Likely or unlikely|Is it [^?]+|[A-Z][a-z]+ or [a-z]+)\?$/, "").replace(/^At the [^,]+, /, "");
};
/** "Likely — most parts are red" or "Certain, because it must happen": the chance word and its reason. */
const wordAndReason = (answer: unknown) => {
  const m = /^(impossible|unlikely|even chance|likely|certain)\s*(?:—|-|,)\s*(?:because\s+)?(.+)$/i.exec(String(answer ?? "").trim());
  return m ? { stop: STOP_OF[norm(m[1])], reason: m[2].charAt(0).toUpperCase() + m[2].slice(1) } : null;
};
// The chance tool's outcomes, read from its picture: coin faces, die faces, or each colour and its parts.
const COLOUR_NAME: Record<string, string> = { "#e5484d": "red", "#3b82f6": "blue", "#22c55e": "green", "#eab308": "yellow", "#a855f7": "purple" };
function toolOutcomes(visual: { type?: string; wedges?: string[]; counters?: string[] } | undefined): { tool: string; parts: { name: string; count: number }[] } | null {
  if (visual?.type === "coin") return { tool: "The coin", parts: [{ name: "heads", count: 1 }, { name: "tails", count: 1 }] };
  if (visual?.type === "die") return { tool: "The die", parts: [1, 2, 3, 4, 5, 6].map((n) => ({ name: String(n), count: 1 })) };
  const pieces = visual?.type === "spinner" ? visual.wedges : visual?.type === "bag" ? visual.counters : null;
  if (!pieces?.length || pieces.some((c) => !COLOUR_NAME[c.toLowerCase()])) return null;
  const parts: { name: string; count: number }[] = [];
  for (const c of pieces) { const name = COLOUR_NAME[c.toLowerCase()]; const part = parts.find((x) => x.name === name); if (part) part.count += 1; else parts.push({ name, count: 1 }); }
  return { tool: visual?.type === "spinner" ? "The spinner" : "The bag", parts };
}
/** Questions about which outcomes a coin, die, spinner or bag can give, and which is the best prediction. */
function chanceOutcomes(t: Fields, ctx: ShowMeWhyContext): ShowMeWhy | null {
  const tool = toolOutcomes(t.visual);
  if (!tool || !t.answer) return null;
  const names = tool.parts.map((x) => x.name);
  const prompt = String(t.prompt ?? "");
  if (/most|best prediction/i.test(prompt) && tool.parts.length > 1 && names.includes(norm(t.answer))) {
    const most = Math.max(...tool.parts.map((x) => x.count));
    const winner = tool.parts.find((x) => x.name === norm(t.answer));
    if (!winner || winner.count !== most || tool.parts.filter((x) => x.count === most).length > 1) return null;
    const unit = tool.tool === "The bag" ? "counters" : "parts";
    return show({ kind: "columns", things: tool.parts.map((x) => ({ label: x.name, value: x.count, tone: tone(x === winner, isPick(ctx, x.name)) })) }, `Count the ${unit} of each colour: ${listAnd(tool.parts.map((x) => `${x.name} ${x.count}`))}.`);
  }
  const listing = /what could|every (possible )?([a-z]+ )?outcome|lists? all|names every|could happen/i.test(prompt);
  const notPossible = /not possible/i.test(prompt);
  if (!listing && !notPossible) return null;
  // The replay lays out every outcome; the question's own tip already names the method.
  const choices = tool.parts.map((x) => ({ label: x.name.charAt(0).toUpperCase() + x.name.slice(1), tone: "right" as const }));
  return show({ kind: "pick", subject: { label: tool.tool }, choices }, t.feedback?.wrong ? null : `${tool.tool} can only give ${listAnd(names)}.`);
}
const chanceEvent: Builder = (t, ctx) => {
  const outcomes = chanceOutcomes(t, ctx);
  if (outcomes) return outcomes;
  const reasoned = wordAndReason(t.answer);
  const stop = reasoned?.stop ?? STOP_OF[norm(t.answer).replace(/ group$/, "")];
  if (stop) {
    const picked = wordAndReason(ctx.picked)?.stop ?? STOP_OF[norm(ctx.picked).replace(/ group$/, "")];
    return show({ kind: "chanceLine", cards: [{ label: namedEvent(t.prompt) ?? reasoned?.reason ?? eventText(t.prompt), stop, tone: "right" }, ...(picked && picked !== stop ? [{ label: "Your choice", stop: picked, tone: "picked" as const }] : [])] }, reasoned && !namedEvent(t.prompt) ? null : STOP_LINE[stop]);
  }
  // "Which event is most likely?": only chance questions get the chance wording.
  const chancy = (t.options ?? []).some((o: string) => STOP_OF[norm(o)]) || /Which event is (most|least) likely|\bpile\b/i.test(t.prompt ?? "");
  return chancy && t.options?.length && t.answer ? pick({ label: "Which fits?" }, t.options, t.answer, ctx, "Think about how often each one would happen.") : null;
};
const chanceTally: Builder = (t, ctx) => show(null, ({
  most: "Read the tally: the longest row of marks is the result that happened most.",
  // When these two trials did match, the line says so instead of telling the child the screen is wrong (LATER-116).
  compareTrials: /^Yes\b/.test(ctx.correctAnswer ?? "")
    ? "Compare the two tallies row by row: every row matches, so these two trials came out exactly the same. That is rare: chance results usually change from trial to trial."
    : "Chance results change from trial to trial, even with the same chance tool and the same number of tries.",
  predictMatch: "Two trials of the same experiment usually give different tallies: chance changes each result.",
} as Record<string, string>)[t.mode] ?? "Record one tally mark for each result, then count the marks.");

// ── Pattern Peaks Level 3 (lesson questions and quiz questions) ─────────────
type Q = Fields;
const termsOf = (q: Q): string[] | null => (q.visual?.type === "pattern_sequence_strip" ? q.visual.terms : null);
function patternQuestion(lessonId: string, q: Q, ctx: ShowMeWhyContext): ShowMeWhy | null {
  const plan = patternLevel3HandsOn(lessonId, q as never);
  if (plan?.kind === "balance") {
    const left = `${plan.left[0]} + ${plan.left[1]}`;
    return show({ kind: "scale", left: { label: left, value: plan.left[0] + plan.left[1] }, right: { label: `${plan.known} + ${plan.answer}`, value: plan.known + plan.answer, tone: "right" } }, `Both sides must balance: ${left} = ${plan.left[0] + plan.left[1]}, and ${plan.known} + ${plan.answer} = ${plan.known + plan.answer}. The missing number is ${plan.answer}.`);
  }
  if (plan?.kind === "bar") {
    const step = plan.steps[0];
    return show({ kind: "bars", bars: plan.steps.map((s) => (s.sign === "-" ? { parts: [s.change, s.result] as [number, number], unknown: "b" as const } : { parts: [s.from, s.change] as [number, number], unknown: "whole" as const })) }, `Use the inverse: ${step.from} − ${step.change} = ${step.result}, because ${step.change} + ${step.result} = ${step.from}.`);
  }
  const terms = termsOf(q);
  // "Is Mia right?" / "Which jump breaks her rule?": the strip with its real rule on every jump.
  if (terms && q.visual?.title === "Check Mia's claim") {
    const cells = terms.map(Number);
    return show({ kind: "tape", cells, rule: "×2", given: cells.length }, `Test the claim on every jump: ${cells[0]} + ${cells[0]} = ${cells[1]}, but ${cells[1]} + ${cells[0]} is not ${cells[2]}. Every jump doubles: ${then(cells)}.`);
  }
  if (terms) {
    const numbers = terms.map((x) => (x === "?" ? null : Number(x)));
    const answer = Number(q.answer);
    const known = numbers.filter((n): n is number => n != null && Number.isFinite(n));
    if (known.length >= 2 && Number.isFinite(answer)) {
      const filled = numbers.map((n) => n ?? answer);
      const [a, b] = known;
      const rule = b === a * 2 ? "×2" : a === b * 2 ? "÷2" : b - a > 0 ? `+${b - a}` : `−${a - b}`;
      return show({ kind: "tape", cells: filled, rule, given: filled.length - 1 }, `Test the rule on every pair (${rule}): ${then(filled)}.`);
    }
    if (q.kind === "multiple_choice" && known.length >= 2) return show({ kind: "tape", cells: known, rule: q.answer.replace(/ each term| each time/i, ""), given: known.length }, `Compare one term with the next, then test the rule on every pair: ${lower(q.answer)}.`);
  }
  const byVisual = patternVisual(q);
  if (byVisual) return byVisual;
  const m = /^Complete the equivalent sentence: (\d+) \+ (\d+) = (\d+) \+ \?$/.exec(q.prompt);
  if (m) { const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])]; return show({ kind: "scale", left: { label: `${a} + ${b}`, value: a + b }, right: { label: `${c} + ${a + b - c}`, value: a + b, tone: "right" } }, `Both sides must balance: ${a} + ${b} = ${a + b}, so ${c} + ${a + b - c} = ${a + b}.`); }
  void ctx;
  return null;
}
/** "21 + 16" -> 37; "5 × 7" -> 35; null for anything else. */
const evaluate = (text: string): number | null => {
  const m = /^\s*(\d+)\s*([+×x−-])\s*(\d+)\s*$/.exec(String(text));
  if (!m) return /^\s*\d+\s*$/.test(String(text)) ? Number(text) : null;
  const [a, b] = [Number(m[1]), Number(m[3])];
  return m[2] === "+" ? a + b : m[2] === "×" || m[2] === "x" ? a * b : a - b;
};
const STEP_OP: Record<string, (n: number, k: number) => number> = { add: (n, k) => n + k, subtract: (n, k) => n - k, double: (n) => n * 2, halve: (n) => n / 2, multiply: (n, k) => n * k };
const stepLabel = (tokens: string[]) => (tokens[0] === "add" ? `+${tokens[1]}` : tokens[0] === "subtract" ? `−${tokens[1]}` : tokens[0] === "double" ? "×2" : tokens[0] === "halve" ? "÷2" : tokens.join(" "));
const applyRule = (rule: string, n: number): number | null => {
  const m = /^\s*([+×÷−-])\s*(\d+)\s*$/.exec(rule);
  if (!m) return null;
  const k = Number(m[2]);
  return m[1] === "+" ? n + k : m[1] === "×" ? n * k : m[1] === "÷" ? n / k : n - k;
};
/** The one-step rule (×k, +k or −k) every complete pair of a table follows, from the first pair; null when none does. */
function tableRule(pairs: { input: string; output: string }[]): string | null {
  const full = pairs.filter((p) => p.output !== "?" && p.input !== "?").map((p) => [Number(p.input), Number(p.output)] as const);
  const [first] = full;
  if (!first) return null;
  const [i0, o0] = first;
  const candidates = [o0 > i0 ? `+${o0 - i0}` : `−${i0 - o0}`, ...(i0 > 0 && o0 % i0 === 0 ? [`×${o0 / i0}`] : [])];
  return candidates.find((rule) => full.every(([i, o]) => applyRule(rule, i) === o)) ?? null;
}

/** Pattern Peaks question pictures: decision paths, two-step flows, machines, rule tables, balances, unknown tiles, arrays. */
function patternVisual(q: Q): ShowMeWhy | null {
  const v = q.visual ?? {};
  const answer = Number(q.answer);
  switch (v.type) {
    case "decision_path_card": {
      const input = Number(v.input), even = input % 2 === 0;
      const output = even ? input / 2 : input + 1;
      return show({ kind: "decision", value: input, rules: [{ text: `${v.decision} ${v.passLabel}`, holds: even }, ...(even ? [] : [{ text: v.failLabel, holds: true }])], output }, `${input} is ${even ? "even" : "odd"}, so follow the ${even ? "even" : "odd"} path: ${even ? `halve it, ${output}` : `add 1, ${output}`}.`);
    }
    case "function_machine_card": {
      // A machine whose rule (or input) is the question: the answer fills the gap.
      const rule = (v.rule === "?" ? String(q.answer) : v.rule).replace(/\s+/g, "");
      const input = v.input === "?" ? answer : Number(v.input), out = applyRule(rule, input);
      if (out == null) return null;
      const line = v.input === "?" ? `Undo ${rule} from ${v.output}: the input is ${input}, because ${input} ${rule} = ${out}.` : `Put ${input} in and apply the rule ${rule}: ${out}.`;
      return show({ kind: "tape", cells: [input, out], rule, given: 1 }, line);
    }
    case "input_output_table": {
      const pairs: { input: string; output: string }[] = v.pairs ?? [];
      const outputs = pairs.map((p) => Number(p.output));
      if (/product|increases|doubles/.test(norm(q.prompt)) && outputs.length >= 2) return show({ kind: "tape", cells: outputs, rule: `+${outputs[1] - outputs[0]}`, given: 1 }, `Each time the multiplier goes up by 1, add one more group: ${then(outputs)}.`);
      // The rule is the answer, or (a row to check, an output to find) the one every complete pair follows.
      const asRule = String(q.answer).replace(/\s+/g, "");
      const named = /\(rule ([^)]+)\)/.exec(String(v.title ?? ""))?.[1]?.replace(/\s+/g, "");
      const rule = applyRule(asRule, 1) != null ? asRule : named ?? tableRule(pairs);
      if (!rule) return null;
      const outOf = (p: { input: string }) => applyRule(rule, Number(p.input));
      return show({ kind: "train", cars: pairs.map((p) => ({ label: `${p.input} → ${p.output === "?" ? outOf(p) : p.output}`, value: Number(p.input), tone: p.output === "?" || outOf(p) === Number(p.output) ? ("right" as const) : undefined })) }, `Test the rule ${rule} on every pair: ${pairs.map((p) => (p.output === "?" || outOf(p) === Number(p.output) ? `${p.input} ${rule} = ${outOf(p)}` : `${p.input} ${rule} = ${outOf(p)}, not ${p.output}`)).join(", ")}.`);
    }
    case "expression_flow": {
      const cards: { label?: string; tokens: string[]; result?: string }[] = v.cards ?? [];
      // "Which number sentence is false?": the false one on the balance, both sides worked out.
      if (v.title === "Test each sentence") {
        const sides = String(q.answer).split(" = ");
        const [l, r] = sides.map(evaluate);
        return l != null && r != null ? show({ kind: "scale", left: { label: sides[0]!, value: l }, right: { label: sides[1]!, value: r, tone: "right" } }, `Work out both sides: ${sides[0]} = ${l} and ${sides[1]} = ${r}. ${l} is not ${r}, so this sentence is false; the others balance.`) : null;
      }
      if (cards[0]?.label === "Input") {
        let n = Number(cards[0].tokens[0]); const cells = [n], rules: string[] = [];
        for (const card of cards.slice(1)) { const [op, k] = card.tokens; const f = STEP_OP[op]; if (!f) return null; n = f(n, Number(k)); cells.push(n); rules.push(stepLabel(card.tokens)); }
        return show({ kind: "tape", cells, rule: rules[0], rules, given: 1 }, `Do the steps in order: ${cells[0]}, ${rules.map((r, i) => `${r} = ${cells[i + 1]}`).join(", then ")}.`);
      }
      if (cards.length === 2 && /^Rule A/.test(cards[0].label ?? "")) {
        const results = cards.map((c) => (c.result && c.result !== "?" ? Number(c.result) : c.tokens.reduce((acc, tok, i, all) => (tok === "+" ? acc + Number(all[i + 1]) : acc), Number(c.tokens[0]))));
        return show({ kind: "columns", things: cards.map((c, i) => ({ label: (c.label ?? "").split(":")[0], value: results[i], tone: Number.isFinite(answer) && results[i] === answer ? ("right" as const) : undefined })) }, `Do each rule four times from the start: ${cards.map((c, i) => `${c.label} makes ${results[i]}`).join("; ")}.`);
      }
      if (cards.length === 2 && cards[1].result === "?" && cards[0].result) {
        // A known fact and a related one: ten times the parts, or one more group.
        const known = Number(cards[0].result), [a0, b0] = [Number(cards[0].tokens[0]), Number(cards[0].tokens[2])], [a1, b1] = [Number(cards[1].tokens[0]), Number(cards[1].tokens[2])];
        if (a1 === a0 * 10 && b1 === b0 * 10) return show({ kind: "tape", cells: [known, known * 10], rule: "×10", given: 1 }, `${a1} and ${b1} are ten times ${a0} and ${b0}, so the answer is ten times ${known}: ${known * 10}.`);
        if (cards[0].tokens[1] === "×" && a1 === a0 + 1 && b1 === b0) return show({ kind: "tape", cells: [known, known + b0], rule: `+${b0}`, given: 1 }, `One more group of ${b0}: ${known} + ${b0} = ${known + b0}.`);
        return null;
      }
      if (/Known fact/.test(cards[0]?.label ?? "")) {
        const known = Number(cards[0].tokens.at(-1)), groupSize = Number(cards[0].tokens[2]);
        return show({ kind: "tape", cells: [known, known + groupSize], rule: `+${groupSize}`, given: 1 }, `One more group of ${groupSize}: ${known} + ${groupSize} = ${known + groupSize}.`);
      }
      return null;
    }
    case "balance_equation_card": {
      const left = evaluate(v.left);
      if (left == null) return null;
      const right = String(v.right).includes("?") ? null : evaluate(v.right);
      const missing = right == null ? left - (evaluate(String(v.right).replace(/\s*\+\s*\?/, "")) ?? 0) : null;
      const rightLabel = missing != null ? String(v.right).replace("?", String(missing)) : v.right;
      return show({ kind: "scale", left: { label: v.left, value: left }, right: { label: rightLabel, value: right ?? left, tone: "right" } }, `Work out each side: ${v.left} = ${left} and ${rightLabel} = ${right ?? left}. ${left === (right ?? left) ? "Both sides are equal, so it balances." : "The sides are not equal."}`);
    }
    case "unknown_tile_equation": case "inverse_step_card": {
      const text = v.type === "inverse_step_card" ? v.equation : `${v.left} = ${v.right}`;
      const add = /^(\d+) \+ [□?] = (\d+)$/.exec(text) ?? /^(\d+) \+ (\d+) = (\d+)$/.exec(text);
      const times = /^(\d+) × [□?] = (\d+)$/.exec(text);
      if (add && add.length === 3) { const [a, w] = [Number(add[1]), Number(add[2])]; return show({ kind: "bar", parts: [a, w - a], unknown: "b" }, `Use the inverse: ${w} − ${a} = ${w - a}, because ${a} + ${w - a} = ${w}.`); }
      if (add && add.length === 4) { const [a, b, w] = [Number(add[1]), Number(add[2]), Number(add[3])]; return show({ kind: "bar", parts: [a, b], unknown: "whole" }, `Subtraction undoes addition: ${w} − ${b} = ${a}.`); }
      if (times) { const [rows, w] = [Number(times[1]), Number(times[2])]; return w % rows === 0 && rows <= 12 && w / rows <= 12 ? show({ kind: "rows", rows, perRow: w / rows, label: "row", count: "each" }, `Use the inverse: ${w} ÷ ${rows} = ${w / rows}, because ${rows} × ${w / rows} = ${w}.`) : null; }
      return null;
    }
    case "array": {
      const rows = Number(v.rows), cols = Number(v.columns);
      return rows <= 12 && cols <= 12 ? show({ kind: "rows", rows, perRow: cols, label: "row", count: /÷|divid/.test(q.prompt + String(q.answer)) ? "each" : "total" }, `${rows} rows of ${cols} make ${rows * cols}: ${rows} × ${cols} = ${rows * cols}, so ${rows * cols} ÷ ${rows} = ${cols} and ${rows * cols} ÷ ${cols} = ${rows}.`) : null;
    }
    default: return null;
  }
}
const patternPeaksQuestion: Builder = (t, ctx) => (t.question ? patternQuestion(t.lessonId ?? "", t.question, ctx) : null);

/** Builders for the Level 2 and 3 realm task kinds the Ground and Level 1 builders do not replay. */
const REALM_BUILDERS: Record<string, Builder> = {
  analogClock, fractionTurn, toolChoice, calendarNavigate, capacityMeasure: capacityMeasureL2, measurePath: measurePathL2,
  rulerMeasure, estimateMeasure, unitChoice, massUnit, massScale, capacity: capacityL3, duration: durationL3, clockMinute, angleQuest,
  starpathMapLocate, starpathSteer, starpathObject, starpathShapeFeature, starpathMapCreate,
  statisticaTable, statisticaClassify, statisticaInference,
  mcq: chanceEvent, chanceQuizQuestion: chanceEvent, chanceSpinTally: chanceTally, chanceAutoTally: chanceTally,
  patternPeaksQuestion,
};

/** The realm kinds this file plans (for the guard). */
export const REALM_SHOW_ME_WHY_KINDS = Object.keys(REALM_BUILDERS);

/** Level 2 sorting: each card drops into its own group, so the child sees where every card goes, not only how many. */
const statisticaSortGroups: Builder = (t) => {
  const items: { label: string; category: string }[] = t.items ?? [];
  const groups = (t.categories ?? []).map((c: { id: string; label: string }) => ({ label: c.label, items: items.filter((i) => i.category === c.id).map((i) => i.label) }));
  return groups.length ? show({ kind: "sort", bins: groups }, `Each card goes in its own group. ${groups.map((g: { label: string; items: string[] }) => `${g.label}: ${g.items.join(", ") || "none"}`).join(". ")}.`) : null;
};
/** Realm replays that take the place of the Ground and Level 1 one for the same kind. */
const REALM_OWN_FIRST: Record<string, Builder> = { statisticaSort: statisticaSortGroups };

/**
 * The replay and line for a Level 2 or 3 realm task: the Ground and Level 1 replay when it has one,
 * else this realm's own. Never throws: a task shape we did not plan for just shows its line.
 */
export function showMeWhyRealmTask(task: PracticeTask, ctx: ShowMeWhyContext = {}, lessonId?: string): ShowMeWhy {
  try {
    const first = REALM_OWN_FIRST[task.kind]?.({ ...(task as Fields), lessonId }, ctx);
    if (first) return first;
  } catch {
    // Fall through to the shared replay.
  }
  const shared = showMeWhy(task, ctx);
  if (shared.plan) return shared;
  try {
    const own = REALM_BUILDERS[task.kind]?.({ ...(task as Fields), lessonId }, ctx);
    return own ? { plan: own.plan, say: joinLines([own.say, shared.say]) || null } : shared;
  } catch {
    return shared;
  }
}

/** The sheet's line for a realm task: the replay's line, then the task's own tip, saying nothing twice. */
export const realmWrongSheetText = (task: PracticeTask, why: ShowMeWhy) => wrongSheetText("level1", task, why);

/** A review card's replay and line for a realm quiz question; with `sayOnce`, the replay's own line alone when it has one. */
export function showMeWhyRealmReview(task: PracticeTask, ctx: ShowMeWhyContext = {}, sayOnce = false): { plan: ReplayPlan | null; line: string | null } {
  const why = showMeWhyRealmTask(task, ctx);
  const full = realmWrongSheetText(task, why);
  // When the task's own tip already says all the replay says (and more), the sheet's line is that one tip.
  const once = full && full === authoredTip(task) ? full : why.say?.trim();
  return { plan: why.plan, line: (sayOnce ? once : null) || full };
}

/** Pattern Peaks Level 3 lesson questions (they run in the Year 2 lesson engine). */
export function showMeWhyPattern(lessonId: string, question: Year2QuestionData, ctx: ShowMeWhyContext = {}): ShowMeWhy {
  try { return patternQuestion(lessonId, question as Q, ctx) ?? show(null); } catch { return show(null); }
}
export function patternWrongLine(lessonId: string, question: Year2QuestionData, correctAnswer: string, why = showMeWhyPattern(lessonId, question)): string {
  const own = getQuestionExplanation(question, correctAnswer);
  // The question's hint stays on screen while answering, so after a wrong answer the sheet says the
  // method once, in the replay's words; the hint is used only when there is no replay line.
  return why.say?.trim() ? why.say.trim() : own;
}
