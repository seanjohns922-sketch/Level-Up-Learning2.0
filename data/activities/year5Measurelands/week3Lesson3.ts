import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { regularShape, irregularShape, rectShape, perimeterOptions, randInt, randRange, shuffle, type Shape } from "@/data/activities/year5Measurelands/week3Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 3 · Lesson 3 — "Perimeter Problems" (AC9M5M02) ──
// Solve authentic perimeter problems across regular and irregular land.
//   A. fence   — fence the farm (how much fencing?).
//   B. trail   — walking trail (how far around?).
//   C. mission — survey mission (mixed regular / irregular).

type SurveyorTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;

type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
// Real fencing problems (L5-7): a missing side from the perimeter, and fencing that leaves a gate. Five
// steps: every task here is a perimeter problem, so the lesson often rerolls (up to 9 draws a question);
// a cycle of five still reaches every step, where a cycle of six would alternate between two.
const ROTATION: Array<"fence" | "trail" | "mission" | "missing" | "gate"> = ["fence", "missing", "trail", "gate", "mission"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

function core(s: Shape) {
  return { poly: s.poly, sideLabels: s.sideLabels, perimeter: s.perimeter, unit: s.unit, theme: s.theme, shapeName: s.shapeName };
}

function buildIntroTask(): SurveyorTask {
  const s = regularShape(8, 14);
  return {
    kind: "perimeterCalc",
    scene: "intro",
    prompt: "Surveyors measure boundaries every day.",
    speakText:
      "Professor Gauge says: surveyors measure boundaries every day. Use perimeter to work out fences, paths and walking tracks around real land.",
    badgeLabel: "Meazurex Mission",
    introLines: [
      "Surveyors measure boundaries every day.",
      "Use perimeter to work out fences, paths and walking tracks.",
    ],
    ...core(s),
    feedback: { correct: "Let's survey!", wrong: "Let's survey!" },
  };
}

// Activity A — Fence the farm (typed or MCQ).
function buildFenceTask(asMcq = false): SurveyorTask {
  const s = regularShape(8, 22);
  const base = {
    kind: "perimeterCalc" as const,
    scene: "problem" as const,
    prompt: `How much fencing goes around the ${s.shapeName}?`,
    speakText: `A farmer is fencing the ${s.shapeName}. How much fencing goes all the way around?`,
    badgeLabel: "Fence the Farm",
    ...core(s),
    answerUnit: s.unit,
    feedback: { correct: `Yes — ${s.perimeter} ${s.unit} of fencing.`, wrong: `Add every side — ${s.perimeter} ${s.unit}.` },
  };
  if (asMcq) { const { options, correct } = perimeterOptions(s); return { ...base, options, correctNumber: correct }; }
  return { ...base, answerValue: s.perimeter };
}

// Activity B — Walking trail (MCQ).
function buildTrailTask(): SurveyorTask {
  const s = randInt(2) === 0 ? irregularShape(8, 18) : regularShape(8, 20);
  const { options, correct } = perimeterOptions(s);
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `How far is it around the ${s.shapeName}?`,
    speakText: `How far is the walking trail all the way around the ${s.shapeName}?`,
    badgeLabel: "Walking Trail",
    ...core(s),
    options,
    correctNumber: correct,
    answerUnit: s.unit,
    feedback: { correct: `Yes — ${correct} ${s.unit} around.`, wrong: `Add every side — it's ${correct} ${s.unit}.` },
  };
}

// Activity C — Survey mission (mixed regular / irregular, MCQ).
function buildMissionTask(): SurveyorTask {
  const s = randInt(2) === 0 ? irregularShape(8, 18) : regularShape(8, 22);
  const { options, correct } = perimeterOptions(s);
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `What is the perimeter of the ${s.shapeName}?`,
    speakText: `Survey mission: what is the perimeter all the way around the ${s.shapeName}?`,
    badgeLabel: "Survey Mission",
    ...core(s),
    options,
    correctNumber: correct,
    answerUnit: s.unit,
    feedback: { correct: `Yes — ${correct} ${s.unit} around the ${s.shapeName}.`, wrong: `Measure all the way around — ${correct} ${s.unit}.` },
  };
}

/** Three different numbers, the answer among them, in a shuffled order (typed at Level 5; matched to a choice). */
function numberChoices(correct: number, wrongs: number[]): number[] {
  const distinct = [...new Set(wrongs.filter((n) => n > 0 && n !== correct))].slice(0, 2);
  while (distinct.length < 2) distinct.push(correct + distinct.length + 1);
  return shuffle([correct, ...distinct]);
}

// The perimeter and one pair of sides are known; the other pair is the question, drawn as "?".
function buildMissingSideTask(): SurveyorTask {
  const s = rectShape(8, 20);
  const [w, h] = [s.sideLabels[0]!, s.sideLabels[1]!];
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `The ${s.shapeName} has a perimeter of ${s.perimeter} ${s.unit}. How long is each side marked "?"?`,
    speakText: `The ${s.shapeName} is a rectangle with a perimeter of ${s.perimeter} ${s.unit}. Two sides are ${w} ${s.unit} each. How long is each of the other two sides?`,
    badgeLabel: "Missing Side",
    ...core(s),
    hiddenSides: [1, 3],
    options: numberChoices(h, [s.perimeter - 2 * w, s.perimeter / 2, s.perimeter - w]),
    correctNumber: h,
    answerUnit: s.unit,
    answerLabel: "How long is each missing side?",
    feedback: {
      correct: `Yes — ${w} + ${w} = ${2 * w}, and ${s.perimeter} − ${2 * w} = ${2 * h}, so each missing side is ${h} ${s.unit}.`,
      wrong: `Take the two known sides from the perimeter: ${s.perimeter} − ${2 * w} = ${2 * h}. That is shared by two sides, so each is ${h} ${s.unit}.`,
    },
  };
}

// Fencing all the way around except a gate: the perimeter, take away the gate.
function buildGateTask(): SurveyorTask {
  const s = randInt(2) === 0 ? irregularShape(8, 18) : regularShape(8, 22);
  const gate = randRange(2, 4);
  const fencing = s.perimeter - gate;
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `Fence the ${s.shapeName} all the way around, leaving a ${gate} ${s.unit} gate. How much fencing is needed?`,
    speakText: `The ${s.shapeName} needs a fence all the way around, except for a ${gate} ${s.unit} gate. How much fencing is needed?`,
    badgeLabel: "Leave a Gate",
    ...core(s),
    options: numberChoices(fencing, [s.perimeter, s.perimeter + gate, fencing - gate]),
    correctNumber: fencing,
    answerUnit: s.unit,
    answerLabel: "How much fencing?",
    feedback: {
      correct: `Yes — the perimeter is ${s.perimeter} ${s.unit}; take away the ${gate} ${s.unit} gate: ${fencing} ${s.unit}.`,
      wrong: `Find the perimeter (${s.perimeter} ${s.unit}), then take away the ${gate} ${s.unit} gate: ${fencing} ${s.unit}.`,
    },
  };
}

export function generateY5MeasurelandsWeek3Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) { memory.introShown = true; return buildIntroTask(); }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "trail") return buildTrailTask();
  if (activity === "mission") return buildMissionTask();
  if (activity === "missing") return buildMissingSideTask();
  if (activity === "gate") return buildGateTask();
  return buildFenceTask(randInt(2) === 0);
}

export function resetY5MeasurelandsWeek3Lesson3TaskSessionState() {
  lessonMemory.clear();
}

export function buildY5MeasurelandsWeek3Lesson3QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => [buildFenceTask(true), buildMissingSideTask(), buildGateTask(), buildTrailTask(), buildMissionTask()]);
}
