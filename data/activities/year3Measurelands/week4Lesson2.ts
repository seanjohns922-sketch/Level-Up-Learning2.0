import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { ALL_CAP_OBJECTS, type CapObject } from "@/data/activities/year3Measurelands/capacityObjects";
import { withArticle } from "./wording";
import { drawWithoutRepeats } from "./quizDraw";

// ── Measurelands · L3 · Week 4 · Lesson 2 — "Read the Jug" (Read) ──
// AC9M3M02: read a measuring jug (an instrument with labelled markings).
// THREE rotating activities: readJug · matchJug · whichJug.

type CapTask = Extract<PracticeTask, { kind: "capacity" }>;
/**
 * `between`: water levels on an unnumbered mark, so the child counts on from the number below (AC9M3M02:
 * reading the marks is the skill); `onNumber`: the lesson's one warm-up reading, on a numbered mark.
 * `apart`: how far apart the three jugs of a match task are, so each reads clearly differently.
 */
type JugSpec = { unit: "mL" | "L"; max: number; majorStep: number; minorStep: number; between: number[]; onNumber: number[]; apart: number };

const JUGS: JugSpec[] = [
  { unit: "mL", max: 1000, majorStep: 250, minorStep: 50, between: [100, 150, 200, 300, 350, 400, 450, 550, 600, 650, 700, 800, 850, 900], onNumber: [250, 500, 750], apart: 150 },
  { unit: "mL", max: 500, majorStep: 100, minorStep: 50, between: [150, 250, 350, 450], onNumber: [100, 200, 300, 400], apart: 100 },
  { unit: "L", max: 6, majorStep: 2, minorStep: 1, between: [1, 3, 5], onNumber: [2, 4], apart: 2 },
];

const jugOf = (spec: JugSpec) => ({ unit: spec.unit, max: spec.max, majorStep: spec.majorStep, minorStep: spec.minorStep });

type LessonMemory = { introShown: boolean; cursor: number; recent: string[]; warmedUp: boolean };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"readJug" | "matchJug" | "whichJug"> = ["readJug", "matchJug", "whichJug", "readJug", "whichJug", "matchJug"];

function getMemory(id: string): LessonMemory {
  const e = lessonMemory.get(id);
  if (e) return e;
  const c: LessonMemory = { introShown: false, cursor: 0, recent: [], warmedUp: false };
  lessonMemory.set(id, c);
  return c;
}
function randInt(n: number) { return Math.floor(Math.random() * n); }
function choose<T>(a: T[]): T { return a[randInt(a.length)]!; }
function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; }

function buildIntro(): CapTask {
  return {
    kind: "capacity", scene: "intro",
    prompt: "Read the measuring jug.",
    speakText: "Professor Gauge says: scientists read measuring jugs the same way we read rulers. Look at where the water reaches, then read the number and unit on the scale.",
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's read!", wrong: "Let's read!" },
  };
}

/** The reading is typed; `onNumber` is the lesson's warm-up, with the water on a numbered mark. */
function buildReadJug(memory: LessonMemory, onNumber = false): CapTask {
  const spec = choose(JUGS);
  const value = choose(onNumber ? spec.onNumber : spec.between);
  memory.recent = [`${value}${spec.unit}`];
  return {
    kind: "capacity", scene: "readJug",
    prompt: "How much liquid is in the jug?",
    speakText: "How much liquid is in the jug? Read where the water reaches on the scale.",
    badgeLabel: "Read the Jug",
    jug: { value, ...jugOf(spec) },
    correctNumber: value,
    readUnit: spec.unit,
    correctOption: `${value} ${spec.unit}`,
    feedback: {
      correct: `Yes — the water is at ${value} ${spec.unit}.`,
      wrong: onNumber
        ? `The top of the water is on the ${value} ${spec.unit} number.`
        : `The water is between two numbers. Each mark is ${spec.minorStep} ${spec.unit}: count on from the number below to ${value} ${spec.unit}.`,
    },
  };
}

function buildMatchJug(_memory: LessonMemory): CapTask {
  const spec = choose(JUGS);
  const vals: number[] = [];
  for (const value of shuffle(spec.between)) if (vals.length < 3 && vals.every((other) => Math.abs(other - value) >= spec.apart)) vals.push(value);
  const target = choose(vals);
  const jugs = shuffle(vals.map((v, i) => ({ id: `j${i}`, value: v, ...jugOf(spec) })));
  const correct = jugs.find((j) => j.value === target)!;
  return {
    kind: "capacity", scene: "matchJug",
    prompt: `Which jug shows ${target} ${spec.unit}?`,
    speakText: `Which jug shows ${target} ${spec.unit}? Read each scale.`,
    badgeLabel: "Match the Jug",
    jugs,
    correctJugId: correct.id,
    largeJugs: true,
    // The wrong sheet names the right jug the way a wrong pick is named.
    correctOption: `The jug at ${target} ${spec.unit}`,
    feedback: { correct: `Yes — that jug reads ${target} ${spec.unit}.`, wrong: `Read the water line — find the jug at ${target} ${spec.unit}.` },
  };
}

function buildWhichJug(memory: LessonMemory): CapTask {
  let o: CapObject = choose(ALL_CAP_OBJECTS);
  for (let k = 0; k < 20 && memory.recent.includes(o.label); k++) o = choose(ALL_CAP_OBJECTS);
  memory.recent.push(o.label); if (memory.recent.length > 6) memory.recent.shift();
  const correct = `${o.capacity} ${o.unit}`;
  const wrongUnit = o.unit === "mL" ? "L" : "mL";
  // One wrong choice keeps the number but changes the unit; the other keeps the unit at a silly
  // size, so the unit alone never picks out the answer.
  const sillySize = o.unit === "mL" && o.capacity >= 100 ? Math.max(1, Math.round(o.capacity / 50)) : o.capacity * 20;
  const distractors = [`${o.capacity} ${wrongUnit}`, `${sillySize} ${o.unit}`];
  return {
    kind: "capacity", scene: "whichJug",
    prompt: `Which is a sensible amount for ${withArticle(o.label)}?`,
    speakText: `Which is a sensible amount for ${withArticle(o.label)}?`,
    badgeLabel: "Which Reading Is Correct?",
    object: { label: o.label, emoji: o.emoji },
    options: shuffle([correct, ...distractors]),
    correctOption: correct,
    feedback: { correct: `Yes — ${withArticle(o.label)} holds about ${correct}.`, wrong: `Think about its size — ${withArticle(o.label)} holds about ${correct}.` },
  };
}

export function generateY3MeasurelandsWeek4Lesson2Task(lessonId: string, _d: Difficulty): PracticeTask {
  const m = getMemory(lessonId);
  if (!m.introShown) { m.introShown = true; return buildIntro(); }
  const a = ROTATION[m.cursor % ROTATION.length]!;
  m.cursor += 1;
  if (a === "matchJug") return buildMatchJug(m);
  if (a === "whichJug") return buildWhichJug(m);
  const warmUp = !m.warmedUp;
  m.warmedUp = true;
  return buildReadJug(m, warmUp);
}
/** Week 8's review: the same lesson with no warm-up, so every reading sits between the numbers. */
export function generateY3MeasurelandsWeek4Lesson2ReviewTask(lessonId: string, d: Difficulty): PracticeTask {
  getMemory(lessonId).warmedUp = true;
  return generateY3MeasurelandsWeek4Lesson2Task(lessonId, d);
}
export function resetY3MeasurelandsWeek4Lesson2TaskSessionState() { lessonMemory.clear(); }
export function buildY3MeasurelandsWeek4Lesson2QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    // The quiz always reads between the numbered marks.
    const s: LessonMemory = { introShown: true, cursor: 0, recent: [], warmedUp: true };
    return [buildReadJug(s), buildWhichJug(s), buildReadJug(s), buildWhichJug(s), buildReadJug(s)];
  });
}
