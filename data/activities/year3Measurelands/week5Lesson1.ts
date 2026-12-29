import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { SEC_ACTIVITIES, MIN_ACTIVITIES, HR_ACTIVITIES, ALL_ACTIVITIES, capitalise, durationAmount, type DurActivity, type DurUnit } from "@/data/activities/year3Measurelands/durationActivities";
import { drawWithoutRepeats } from "./quizDraw";

// ── Measurelands · L3 · Week 5 · Lesson 1 — "Minutes and Seconds" (Understand) ──
// AC9M3M03: recognise which unit (seconds/minutes/hours) describes an activity.
// THREE rotating activities: chooseUnit · sort · spotMistake.

type DurTask = Extract<PracticeTask, { kind: "duration" }>;

type Mem = { introShown: boolean; cursor: number; recent: string[]; factQueue: number[] };
const mem = new Map<string, Mem>();
const ROTATION: Array<"unitFact" | "sort" | "spotMistake"> = ["unitFact", "sort", "spotMistake", "unitFact", "spotMistake", "sort"];

// AC9M3M03 "use the relationship between units": recall the time facts.
const FACTS = [
  { q: "How many seconds are in one minute?", correct: "60 seconds", distractors: ["100 seconds", "30 seconds", "20 seconds"], fact: "60 seconds make 1 minute" },
  { q: "How many minutes are in one hour?", correct: "60 minutes", distractors: ["100 minutes", "30 minutes", "24 minutes"], fact: "60 minutes make 1 hour" },
  { q: "How many hours are in one day?", correct: "24 hours", distractors: ["12 hours", "10 hours", "60 hours"], fact: "24 hours make 1 day" },
];

function get(id: string): Mem { const e = mem.get(id); if (e) return e; const c: Mem = { introShown: false, cursor: 0, recent: [], factQueue: [] }; mem.set(id, c); return c; }
function randInt(n: number) { return Math.floor(Math.random() * n); }
function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; }
function pick(m: Mem): DurActivity { for (let k = 0; k < 30; k++) { const o = ALL_ACTIVITIES[randInt(ALL_ACTIVITIES.length)]!; if (!m.recent.includes(o.label)) { m.recent.push(o.label); if (m.recent.length > 6) m.recent.shift(); return o; } } return ALL_ACTIVITIES[randInt(ALL_ACTIVITIES.length)]!; }

function buildIntro(): DurTask {
  return { kind: "duration", scene: "intro", prompt: "Not every activity takes the same time!", speakText: "Professor Gauge says: not every activity takes the same amount of time. A blink takes seconds, brushing your teeth takes minutes, and a school day takes hours.", badgeLabel: "Meazurex Mission", feedback: { correct: "Let's go!", wrong: "Let's go!" } };
}

/** The next time fact in a shuffled cycle, so the same fact never comes up twice in a row. */
function nextFact(m: Mem): (typeof FACTS)[number] {
  if (m.factQueue.length === 0) m.factQueue = shuffle(FACTS.map((_, index) => index));
  return FACTS[m.factQueue.shift()!]!;
}

function buildUnitFact(f: (typeof FACTS)[number]): DurTask {
  return {
    kind: "duration", scene: "unitFact",
    prompt: f.q,
    speakText: f.q,
    badgeLabel: "Time Facts",
    options: shuffle([f.correct, ...f.distractors]),
    correctOption: f.correct,
    feedback: { correct: `Yes — ${f.fact}.`, wrong: `Remember: ${f.fact}.` },
  };
}

function buildSort(m: Mem): DurTask {
  const items = shuffle([...shuffle(SEC_ACTIVITIES).slice(0, 2), ...shuffle(MIN_ACTIVITIES).slice(0, 2), ...shuffle(HR_ACTIVITIES).slice(0, 2)]).map((a) => ({ label: a.label, emoji: a.emoji, unit: a.unit }));
  m.recent = items.map((i) => i.label).slice(-6);
  return { kind: "duration", scene: "sort", prompt: "Sort each activity into seconds, minutes or hours.", speakText: "Sort each activity. Tap an activity, then tap the seconds, minutes or hours bin.", badgeLabel: "Sort the Activities", items, feedback: { correct: "All sorted — great time sense!", wrong: "Not that bin — think how long it takes." } };
}

function buildSpotMistake(m: Mem): DurTask {
  const a = pick(m);
  const correctClaim = randInt(2) === 0;
  if (correctClaim) {
    const amount = durationAmount(a.value, a.unit);
    return { kind: "duration", scene: "spotMistake", prompt: "Does that make sense?", speakText: `Professor Gauge says ${a.event} takes about ${amount}. Does that make sense?`, badgeLabel: "Does That Make Sense?", activity: { label: a.label, emoji: a.emoji }, statement: capitalise(`${a.event} takes about ${amount}.`), options: ["Yes, that makes sense", "No, that's not sensible"], correctOption: "Yes, that makes sense", feedback: { correct: `Right — ${a.event} takes about ${amount}.`, wrong: `That one is fine — ${a.event} really takes about ${amount}.` } };
  }
  const others: DurUnit[] = (["s", "min", "hr"] as DurUnit[]).filter((u) => u !== a.unit);
  const sillyUnit = others[randInt(others.length)]!;
  const sillyVal = 2 + randInt(28);
  const amount = durationAmount(a.value, a.unit);
  const silly = durationAmount(sillyVal, sillyUnit);
  return { kind: "duration", scene: "spotMistake", prompt: "Does that make sense?", speakText: `Professor Gauge says ${a.event} takes ${silly}. Does that make sense?`, badgeLabel: "Does That Make Sense?", activity: { label: a.label, emoji: a.emoji }, statement: capitalise(`${a.event} takes ${silly}.`), options: ["No, that's not sensible", "Yes, that makes sense"], correctOption: "No, that's not sensible", feedback: { correct: `Yes — ${a.event} takes about ${amount}, not ${silly}.`, wrong: `Think how long it really takes — ${silly} is silly. ${capitalise(a.event)} takes about ${amount}.` } };
}

export function generateY3MeasurelandsWeek5Lesson1Task(lessonId: string, _d: Difficulty): PracticeTask {
  const m = get(lessonId);
  if (!m.introShown) { m.introShown = true; return buildIntro(); }
  const a = ROTATION[m.cursor % ROTATION.length]!; m.cursor += 1;
  if (a === "sort") return buildSort(m);
  if (a === "spotMistake") return buildSpotMistake(m);
  return buildUnitFact(nextFact(m));
}
export function resetY3MeasurelandsWeek5Lesson1TaskSessionState() { mem.clear(); }
export function buildY3MeasurelandsWeek5Lesson1QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    const s: Mem = { introShown: true, cursor: 0, recent: [], factQueue: [] };
    return [buildUnitFact(nextFact(s)), buildSpotMistake(s), buildUnitFact(nextFact(s)), buildSpotMistake(s), buildUnitFact(nextFact(s))];
  });
}
