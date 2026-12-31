import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { SEC_ACTIVITIES, MIN_ACTIVITIES, HR_ACTIVITIES, ALL_ACTIVITIES, UNIT_WORD, capitalise, durationAmount, toSeconds, type DurActivity, type DurUnit } from "@/data/activities/year3Measurelands/durationActivities";
import { drawWithoutRepeats } from "./quizDraw";

// ── Measurelands · L3 · Week 5 · Lesson 3 — "Compare Durations" (Compare) ──
// AC9M3M03: compare and reason about how long activities take, using the relationships between units.
// FOUR rotating activities: compareLonger · order · howMuchLonger (typed) · convert (typed).

type DurTask = Extract<PracticeTask, { kind: "duration" }>;
type Item = { label: string; event: string; emoji: string; value: number; unit: DurUnit };

type Mem = { introShown: boolean; cursor: number; conversions: number };
const mem = new Map<string, Mem>();
const ROTATION: Array<"compareLonger" | "order" | "howMuchLonger" | "convert"> = ["compareLonger", "convert", "order", "howMuchLonger", "convert", "compareLonger", "howMuchLonger", "convert", "order"];

function get(id: string): Mem { const e = mem.get(id); if (e) return e; const c: Mem = { introShown: false, cursor: 0, conversions: Math.floor(Math.random() * CONVERSIONS.length) }; mem.set(id, c); return c; }
function randInt(n: number) { return Math.floor(Math.random() * n); }
function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; }

/** n distinct activities at their REAL durations; comparable values all distinct. */
function pickItems(n: number, forceUnit?: DurUnit): Item[] {
  const pool = forceUnit === "s" ? SEC_ACTIVITIES : forceUnit === "min" ? MIN_ACTIVITIES : forceUnit === "hr" ? HR_ACTIVITIES : ALL_ACTIVITIES;
  for (let attempt = 0; attempt < 60; attempt++) {
    const objs = shuffle(pool).slice(0, n);
    const items = objs.map((a: DurActivity) => ({ label: a.label, event: a.event, emoji: a.emoji, unit: a.unit, value: a.value }));
    const comps = items.map((i) => toSeconds(i.value, i.unit));
    if (new Set(comps).size === n && new Set(items.map((i) => i.label)).size === n) return items;
  }
  return pool.slice(0, n).map((a: DurActivity) => ({ label: a.label, event: a.event, emoji: a.emoji, unit: a.unit, value: a.value }));
}

function buildIntro(): DurTask {
  return { kind: "duration", scene: "intro", prompt: "Compare how long activities take!", speakText: "Professor Gauge says: some activities take longer than others. Let's compare them.", badgeLabel: "Meazurex Mission", feedback: { correct: "Let's compare!", wrong: "Let's compare!" } };
}

function buildCompareLonger(_m: Mem): DurTask {
  const items = pickItems(2);
  const longer = toSeconds(items[0]!.value, items[0]!.unit) > toSeconds(items[1]!.value, items[1]!.unit) ? items[0]! : items[1]!;
  return { kind: "duration", scene: "compareLonger", prompt: "Which takes longer?", speakText: `Which takes longer, ${items[0]!.event} or ${items[1]!.event}?`, badgeLabel: "Which Takes Longer?", compareItems: items, correctLabel: longer.label, options: shuffle(items.map((i) => i.label)), correctOption: longer.label, feedback: { correct: `Yes — ${longer.event} takes longer.`, wrong: `Compare both — ${longer.event} takes longer.` } };
}

function buildOrder(_m: Mem): DurTask {
  const items = pickItems(4);
  const ordered = [...items].sort((a, b) => toSeconds(a.value, a.unit) - toSeconds(b.value, b.unit));
  return { kind: "duration", scene: "order", prompt: "Order the activities from shortest to longest.", speakText: "Tap the activities in order, from the shortest time to the longest.", badgeLabel: "Order by Duration", compareItems: shuffle(items), orderedLabels: ordered.map((i) => i.label), feedback: { correct: "Good ordering — shortest to longest!", wrong: "Start with the shortest — tap the quickest first." } };
}

function buildHowMuchLonger(_m: Mem): DurTask {
  const unit: DurUnit = (["s", "min", "hr"] as DurUnit[])[randInt(3)]!;
  const items = pickItems(2, unit);
  const hi = items[0]!.value > items[1]!.value ? items[0]! : items[1]!;
  const lo = hi === items[0]! ? items[1]! : items[0]!;
  const diff = hi.value - lo.value;
  const step = unit === "s" ? 5 : unit === "min" ? 5 : 1;
  const opts = [diff, diff > step ? diff - step : diff + 2 * step, diff + step];
  const answer = durationAmount(diff, unit);
  return { kind: "duration", scene: "howMuchLonger", prompt: `How much longer does ${hi.event} take than ${lo.event}?`, speakText: `How much longer does ${hi.event} take than ${lo.event}? Type your answer in ${UNIT_WORD[unit]}.`, badgeLabel: "How Much Longer?", compareItems: [hi, lo], answerValue: diff, answerUnit: unit, options: shuffle(opts).map((n) => durationAmount(n, unit)), correctOption: answer, feedback: { correct: `Yes — ${hi.value} − ${lo.value} = ${answer}.`, wrong: `Take away: ${hi.value} − ${lo.value} = ${answer}.` } };
}

// AC9M3M03 "use the relationship between units": 1 minute = 60 seconds, 1 hour = 60 minutes, 1 day = 24 hours.
const CONVERSIONS = [
  { from: "minute", to: "s", per: 60, counts: [2, 3, 4, 5] },
  { from: "hour", to: "min", per: 60, counts: [2, 3, 4, 5] },
  { from: "day", to: "hr", per: 24, counts: [2, 3] },
] as const;

/** "How many minutes are in 2 hours?": typed, so the child uses the unit fact (60, 60 or 24) each time. */
function buildConvert(m: Mem): DurTask {
  const conversion = CONVERSIONS[m.conversions % CONVERSIONS.length]!;
  m.conversions += 1;
  const count = conversion.counts[randInt(conversion.counts.length)]!;
  const answer = count * conversion.per;
  const fact = `1 ${conversion.from} is ${durationAmount(conversion.per, conversion.to)}`;
  return {
    kind: "duration", scene: "convert",
    prompt: `How many ${UNIT_WORD[conversion.to]} are in ${count} ${conversion.from}s?`,
    speakText: `How many ${UNIT_WORD[conversion.to]} are in ${count} ${conversion.from}s? Type your answer in ${UNIT_WORD[conversion.to]}.`,
    badgeLabel: "Change the Unit",
    convert: { count, from: conversion.from, per: conversion.per },
    answerValue: answer, answerUnit: conversion.to,
    correctOption: durationAmount(answer, conversion.to),
    feedback: {
      correct: `Yes — ${fact}, so ${count} ${conversion.from}s is ${durationAmount(answer, conversion.to)}.`,
      wrong: `${capitalise(fact)}. Add ${conversion.per} for each ${conversion.from}: ${Array(count).fill(conversion.per).join(" + ")} = ${answer}.`,
    },
  };
}

export function generateY3MeasurelandsWeek5Lesson3Task(lessonId: string, _d: Difficulty): PracticeTask {
  const m = get(lessonId);
  if (!m.introShown) { m.introShown = true; return buildIntro(); }
  const a = ROTATION[m.cursor % ROTATION.length]!; m.cursor += 1;
  if (a === "order") return buildOrder(m);
  if (a === "howMuchLonger") return buildHowMuchLonger(m);
  if (a === "convert") return buildConvert(m);
  return buildCompareLonger(m);
}
export function resetY3MeasurelandsWeek5Lesson3TaskSessionState() { mem.clear(); }
export function buildY3MeasurelandsWeek5Lesson3QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    const s: Mem = { introShown: true, cursor: 0, conversions: Math.floor(Math.random() * CONVERSIONS.length) };
    return [buildCompareLonger(s), buildConvert(s), buildHowMuchLonger(s), buildCompareLonger(s), buildConvert(s)];
  });
}
