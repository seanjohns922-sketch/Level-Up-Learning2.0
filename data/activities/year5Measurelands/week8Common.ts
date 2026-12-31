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
import { regularShape } from "@/data/activities/year5Measurelands/week3Common";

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
const PARK_PLACES = [
  { theme: "playground", name: "playground" },
  { theme: "park", name: "dog park" },
  { theme: "garden", name: "vegetable garden" },
  { theme: "park", name: "school field" },
] as const;

/** Three different numbers with the answer among them (typed at Level 5, matched to a choice). */
function missionChoices(correct: number, wrongs: number[]): number[] {
  const distinct = [...new Set(wrongs.filter((n) => n > 0 && n !== correct))].slice(0, 2);
  while (distinct.length < 2) distinct.push(correct + (distinct.length + 1) * 3);
  return shuffle([correct, ...distinct]);
}

/**
 * A two-step park mission on a rectangle or square with every side labelled: the perimeter first,
 * then a gate left open, fencing left over from a roll, or two pens the same size.
 */
export function parkMission(): SurveyorTask {
  const place = choose([...PARK_PLACES]);
  const s = { ...regularShape(6, 14), theme: place.theme, shapeName: place.name };
  const p = s.perimeter;
  const sides = s.sideLabels.join(" + ");
  const kind = choose(["gate", "roll", "twoPens"] as const);
  const base = { kind: "perimeterCalc" as const, scene: "problem" as const, badgeLabel: "Park Mission", poly: s.poly, sideLabels: s.sideLabels, perimeter: p, unit: s.unit, theme: s.theme, shapeName: s.shapeName, answerUnit: s.unit };
  if (kind === "gate") {
    const gate = choose([2, 3, 4]);
    const answer = p - gate;
    return {
      ...base,
      prompt: `Fence the ${s.shapeName}, but leave a ${gate} m gap for the gate. How much fencing is needed?`,
      speakText: `Two steps. Fence all the way around the ${s.shapeName}, but leave a ${gate} metre gap for the gate. How much fencing is needed?`,
      options: missionChoices(answer, [p, p + gate, answer - gate]),
      correctNumber: answer,
      answerLabel: "How much fencing is needed?",
      feedback: { correct: `Yes — the perimeter is ${p} m, and ${p} − ${gate} = ${answer} m.`, wrong: `First find the perimeter: ${sides} = ${p} m. Then leave out the ${gate} m gate: ${p} − ${gate} = ${answer} m.` },
    };
  }
  if (kind === "roll") {
    const roll = (Math.floor(p / 10) + choose([1, 2])) * 10;
    const answer = roll - p;
    return {
      ...base,
      prompt: `A roll holds ${roll} m of fencing. After fencing all the way around the ${s.shapeName}, how much is left on the roll?`,
      speakText: `Two steps. A roll holds ${roll} metres of fencing. After fencing all the way around the ${s.shapeName}, how much fencing is left on the roll?`,
      options: missionChoices(answer, [p, roll - p / 2, answer + 10]),
      correctNumber: answer,
      answerLabel: "How much is left on the roll?",
      feedback: { correct: `Yes — the perimeter is ${p} m, and ${roll} − ${p} = ${answer} m left.`, wrong: `First find the perimeter: ${sides} = ${p} m. Then take it from the roll: ${roll} − ${p} = ${answer} m.` },
    };
  }
  const answer = p * 2;
  return {
    ...base,
    prompt: `The park needs two pens, each the same size as this ${s.shapeName}. How much fencing goes around both pens?`,
    speakText: `Two steps. The park needs two pens, each the same size as this ${s.shapeName}. How much fencing goes all the way around both pens?`,
    options: missionChoices(answer, [p, p + 2, answer + s.sideLabels[0]!]),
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
