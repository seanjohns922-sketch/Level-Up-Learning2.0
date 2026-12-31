import type { PracticeTask } from "@/data/activities/year1/practice-task";
// Level 5 solve-task sources.
import { buildY5MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week1Lesson1";
import { buildY5MeasurelandsWeek2Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson1";
import { buildY5MeasurelandsWeek2Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson2";
import { buildY5MeasurelandsWeek2Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week2Lesson3";
import { buildY5MeasurelandsWeek3Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week3Lesson3";
import { buildY5MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week4Lesson3";
import { buildY5MeasurelandsWeek5Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week5Lesson2";
import { buildY5MeasurelandsWeek6Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week6Lesson2";
import { buildY5MeasurelandsWeek6Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week6Lesson3";
import { buildY5MeasurelandsWeek7Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week7Lesson1";
import { buildY5MeasurelandsWeek7Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week7Lesson2";
// The Week 5 "Measurement Choice" decision (area / perimeter / both).
import { BINARY, BOTH, decisionTask } from "@/data/activities/year5Measurelands/week5Common";

// ── Measurelands · Level 5 · Week 8 — shared helpers (Master Measurement Missions) ──
// The Level 5 capstone. NO new mechanics — every activity either poses a "which
// measurement / tool?" decision or pulls a render-safe solve task from an earlier
// Level 5 week (mass and capacity come from the Week 2 mixed-unit reads and precision
// problems; temperature is Level 4, not Year 5). Students choose the mathematics, then solve.

type ToolTask = Extract<PracticeTask, { kind: "toolChoice" }>;

export function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}
export function choose<T>(items: T[]): T {
  return items[randInt(items.length)]!;
}
export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}
/** Pull one fresh, render-safe task from an earlier week's quiz builder. */
export function pull(build: () => PracticeTask[]): PracticeTask {
  return choose(build());
}
export function pullFrom(builders: Array<() => PracticeTask[]>): PracticeTask {
  return pull(choose(builders));
}

// Strand sources.
export const UNITS = [buildY5MeasurelandsWeek1Lesson1QuizTasks];
export const PRECISION = [buildY5MeasurelandsWeek2Lesson1QuizTasks, buildY5MeasurelandsWeek2Lesson2QuizTasks];
export const PERIMETER = [buildY5MeasurelandsWeek3Lesson3QuizTasks];
export const AREA = [buildY5MeasurelandsWeek4Lesson3QuizTasks];
export const AREA_OR_PERIM = [buildY5MeasurelandsWeek5Lesson2QuizTasks];
export const TIME = [buildY5MeasurelandsWeek6Lesson2QuizTasks, buildY5MeasurelandsWeek6Lesson3QuizTasks];
export const ANGLE = [buildY5MeasurelandsWeek7Lesson1QuizTasks, buildY5MeasurelandsWeek7Lesson2QuizTasks];
/** Week 2 precision challenges: boards, containers and bottles measured in mixed units. */
export const PRECISION_PROBLEMS = [buildY5MeasurelandsWeek2Lesson3QuizTasks];

// ── Two-step park missions (ML5-13): find the perimeter, then use it ──────────
type SurveyorTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
type ParkStep = "gate" | "roll" | "twoPens";
/** Places a real fence goes around, with side lengths (in metres) that fit them. */
const FENCED_PLACES = [
  { theme: "park", name: "dog park", min: 15, max: 40 },
  { theme: "playground", name: "playground", min: 12, max: 30 },
  { theme: "garden", name: "community garden", min: 12, max: 24 },
] as const;
const PENS = [
  { theme: "paddock", name: "goat pen", min: 12, max: 20 },
  { theme: "paddock", name: "sheep pen", min: 12, max: 20 },
] as const;

/** Every step comes up in turn (in a fresh order each round), so a lesson never runs without one of them. */
let parkSteps: ParkStep[] = [];
function nextParkStep(): ParkStep {
  if (parkSteps.length === 0) parkSteps = shuffle<ParkStep>(["gate", "roll", "twoPens"]);
  return parkSteps.shift()!;
}

/** A rectangle (or now and then a square) whose sides are whole metres between `min` and `max`. */
function fencedRectangle(min: number, max: number): { w: number; h: number } {
  const side = () => min + randInt(max - min + 1);
  if (randInt(4) === 0) { const s = side(); return { w: s, h: s }; }
  for (;;) {
    const w = side(), h = side();
    if (w !== h && Math.max(w, h) / Math.min(w, h) <= 1.7) return { w, h };
  }
}

/** Three different numbers with the answer among them (typed at Level 5, matched to a choice). */
function missionChoices(correct: number, wrongs: number[]): number[] {
  const distinct = [...new Set(wrongs.filter((n) => n > 0 && n !== correct))].slice(0, 2);
  while (distinct.length < 2) distinct.push(correct + (distinct.length + 1) * 3);
  return shuffle([correct, ...distinct]);
}

/**
 * A two-step park mission on a fenced rectangle with every side labelled: the perimeter first, then
 * a gap left for the gate, the fencing left on a roll, or two pens the same size built apart. The
 * second step travels in `parkStep`, so the picture draws it: the gap in the fence, the roll with its
 * length, or the two pens side by side with space between them.
 */
export function parkMission(step: ParkStep = nextParkStep()): SurveyorTask {
  const place = step === "twoPens" ? choose([...PENS]) : choose([...FENCED_PLACES]);
  const { w, h } = fencedRectangle(place.min, place.max);
  const sideLabels = [w, h, w, h];
  const p = 2 * (w + h);
  const sides = sideLabels.join(" + ");
  const base = {
    kind: "perimeterCalc" as const,
    scene: "problem" as const,
    badgeLabel: "Park Mission",
    poly: [[0, 0], [w, 0], [w, h], [0, h]] as Array<[number, number]>,
    sideLabels,
    perimeter: p,
    unit: "m" as const,
    theme: place.theme,
    shapeName: place.name,
    answerUnit: "m" as const,
    // The lesson's rotation places every park mission and the step bag picks its type, so the lesson
    // never rerolls one as a repeat of the last (all park missions share one target): a reroll used up
    // a step and left the three types uneven.
    inSequence: true,
  };
  if (step === "gate") {
    const gate = choose([2, 3, 4]);
    const answer = p - gate;
    return {
      ...base,
      parkStep: { step, gate },
      prompt: `Fence the ${place.name}, but leave a ${gate} m gap for the gate. How much fencing is needed?`,
      speakText: `Two steps. Fence all the way around the ${place.name}, but leave a ${gate} metre gap for the gate. How much fencing is needed?`,
      options: missionChoices(answer, [p, p + gate, answer - gate]),
      correctNumber: answer,
      answerLabel: "How much fencing is needed?",
      feedback: { correct: `Yes — the perimeter is ${p} m, and ${p} − ${gate} = ${answer} m.`, wrong: `First find the perimeter: ${sides} = ${p} m. Then leave out the ${gate} m gate: ${p} − ${gate} = ${answer} m.` },
    };
  }
  if (step === "roll") {
    const roll = (Math.floor(p / 10) + choose([1, 2])) * 10;
    const answer = roll - p;
    return {
      ...base,
      parkStep: { step, roll },
      prompt: `A roll holds ${roll} m of fencing. After fencing all the way around the ${place.name}, how much is left on the roll?`,
      speakText: `Two steps. A roll holds ${roll} metres of fencing. After fencing all the way around the ${place.name}, how much fencing is left on the roll?`,
      options: missionChoices(answer, [p, roll - p / 2, answer + 10]),
      correctNumber: answer,
      answerLabel: "How much is left on the roll?",
      feedback: { correct: `Yes — the perimeter is ${p} m, and ${roll} − ${p} = ${answer} m left.`, wrong: `First find the perimeter: ${sides} = ${p} m. Then take it from the roll: ${roll} − ${p} = ${answer} m.` },
    };
  }
  const answer = p * 2;
  return {
    ...base,
    parkStep: { step },
    prompt: `The farm builds two ${place.name}s the same size, apart from each other. How much fencing goes around both pens?`,
    speakText: `Two steps. The farm builds two ${place.name}s the same size, apart from each other. How much fencing goes all the way around both pens?`,
    options: missionChoices(answer, [p, p + 2, answer + w]),
    correctNumber: answer,
    answerLabel: "How much fencing for both pens?",
    feedback: { correct: `Yes — one pen takes ${p} m, so two pens take ${p} × 2 = ${answer} m.`, wrong: `First find one pen's perimeter: ${sides} = ${p} m. Then double it for two pens: ${p} × 2 = ${answer} m.` },
  };
}

/** A "Measurement Choice" decision (area / perimeter / both). */
export function measurementDecision(): PracticeTask {
  return decisionTask(choose([...BOTH, ...BINARY]), true);
}

// ── Tool-choice decisions (which instrument for the job?) ─────────────────────
type ToolSpec = {
  prompt: string;
  object: { label: string; iconKey: string };
  tools: Array<{ id: string; label: string; iconKey: string }>;
  correctToolId: string;
  correct: string;
  wrong: string;
};

const PARK_TOOLS: ToolSpec[] = [
  {
    prompt: "You need to measure the long fence around the whole park. Which tool is best?",
    object: { label: "park fence", iconKey: "playground" },
    tools: [
      { id: "wheel", label: "Trundle wheel", iconKey: "wheel" },
      { id: "ruler", label: "Small ruler", iconKey: "m-length" },
      { id: "scales", label: "Kitchen scales", iconKey: "m-mass" },
    ],
    correctToolId: "wheel",
    correct: "Yes — a trundle wheel measures long distances outdoors.",
    wrong: "A small ruler would take forever — use the trundle wheel for big distances.",
  },
  {
    prompt: "You need to measure a play-equipment bolt precisely. Which tool is best?",
    object: { label: "bolt", iconKey: "bolt" },
    tools: [
      { id: "ruler", label: "Precision ruler", iconKey: "m-length" },
      { id: "wheel", label: "Trundle wheel", iconKey: "wheel" },
      { id: "jug", label: "Measuring jug", iconKey: "m-capacity" },
    ],
    correctToolId: "ruler",
    correct: "Yes — a precision ruler measures small lengths accurately.",
    wrong: "A trundle wheel is for big spaces — a bolt needs a precision ruler.",
  },
  {
    prompt: "How heavy is the bag of soil for the garden beds? What should you measure?",
    object: { label: "bag of soil", iconKey: "tree" },
    tools: [
      { id: "mass", label: "Mass (scales)", iconKey: "m-mass" },
      { id: "length", label: "Length (ruler)", iconKey: "m-length" },
      { id: "perimeter", label: "Perimeter", iconKey: "m-perimeter" },
    ],
    correctToolId: "mass",
    correct: "Yes — how heavy the soil is means mass, on scales.",
    wrong: "The clue is 'how heavy' — that's mass, on scales.",
  },
  {
    prompt: "You want to know how much water the splash pad holds. What should you measure?",
    object: { label: "splash pad", iconKey: "oval" },
    tools: [
      { id: "capacity", label: "Capacity (jug)", iconKey: "m-capacity" },
      { id: "area", label: "Area", iconKey: "m-area" },
      { id: "mass", label: "Mass", iconKey: "m-mass" },
    ],
    correctToolId: "capacity",
    correct: "Yes — how much water it holds is capacity.",
    wrong: "The clue is 'how much water' — that's capacity, with a jug.",
  },
];

export function toolDecision(): ToolTask {
  const spec = choose(PARK_TOOLS);
  return {
    kind: "toolChoice",
    scene: "best",
    prompt: spec.prompt,
    speakText: spec.prompt,
    badgeLabel: "Choose the Right Tool",
    object: spec.object,
    tools: shuffle(spec.tools),
    correctToolId: spec.correctToolId,
    feedback: { correct: spec.correct, wrong: spec.wrong },
  };
}

/** A mission-briefing intro (Professor Gauge briefs, Meazurex badge). */
export function briefingIntro(prompt: string, lines: string[], speak: string): ToolTask {
  return {
    kind: "toolChoice",
    scene: "intro",
    prompt,
    speakText: speak,
    badgeLabel: "Meazurex Mission",
    introLines: lines,
    introTools: [
      { id: "length", label: "Length", focus: "How long?", iconKey: "m-length" },
      { id: "perimeter", label: "Perimeter", focus: "Around the edge", iconKey: "m-perimeter" },
      { id: "area", label: "Area", focus: "Space covered", iconKey: "m-area" },
      { id: "capacity", label: "Capacity", focus: "How much fits?", iconKey: "m-capacity" },
      { id: "time", label: "Time", focus: "When & how long", iconKey: "m-time" },
    ],
    feedback: { correct: "Let's build!", wrong: "First decide what to measure." },
  };
}
