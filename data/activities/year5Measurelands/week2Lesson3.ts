import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import {
  UNITS, fmtMixed, comparePair, COMPARE_ITEMS,
  choose, shuffle, randInt, rangeStep, type Attr,
} from "@/data/activities/year5Measurelands/week2Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 2 · Lesson 3 — "Precision Challenges" (AC9M5M01) ──
// Use accurate measurements to solve authentic problems.
//   A. construction — which board is long enough? (length, "at least")
//   B. science      — which holds more / is heavier? (compare)
//   C. mission      — which is enough + justify the choice.

type PrecisionTask = Extract<PracticeTask, { kind: "precisionMeasure" }>;

type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"build" | "science" | "mission"> = ["build", "science", "mission", "build", "science", "mission"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

function buildIntroTask(): PrecisionTask {
  return {
    kind: "precisionMeasure",
    scene: "intro",
    attribute: "length",
    prompt: "Engineers rely on accurate measurements.",
    speakText:
      "Professor Gauge says: scientists and engineers rely on accurate measurements to make good decisions. Use precise, mixed-unit measurements to solve each challenge.",
    badgeLabel: "Meazurex Mission",
    valueSmall: 185,
    beforeAfter: { before: "about 2 m", after: "exactly 1 m 85 cm" },
    feedback: { correct: "Let's solve!", wrong: "Let's solve!" },
  };
}

// Activity A — Construction: a board long enough (at least X), or one that fits a gap (no more
// than X). Half the time the longest board is wrong, so the need must be read.
function buildConstructionTask(): PrecisionTask {
  const u = UNITS.length;
  const need = 100 + rangeStep(20, 80, u.step) + (randInt(2) === 0 ? 100 : 0); // e.g. 1 m 40, 2 m 30
  const fitGap = randInt(2) === 0;
  const correct = fitGap ? need - rangeStep(u.step, 40, u.step) : need + rangeStep(u.step, 40, u.step);
  const wrong1 = fitGap ? need + rangeStep(u.step, 30, u.step) : need - rangeStep(u.step, 30, u.step);
  const wrong2 = fitGap ? need + rangeStep(35, 60, u.step) : need - rangeStep(35, 60, u.step);
  const options = shuffle([correct, wrong1, wrong2].map((v) => fmtMixed(v, "length")));
  const limit = fmtMixed(need, "length");
  const prompt = fitGap ? `Which board fits in a ${limit} gap?` : `Which board is at least ${limit} long?`;
  return {
    kind: "precisionMeasure",
    scene: "problem",
    attribute: "length",
    prompt,
    speakText: fitGap ? `A shelf gap is ${limit} wide. The board must be no longer than the gap. Which board fits?` : `You need a board at least ${limit} long. Which board is long enough?`,
    badgeLabel: "Construction Challenge",
    object: { label: "timber board", emoji: "🪵", context: fitGap ? `gap of ${limit}` : `needs at least ${limit}` },
    note: fitGap ? `Must be no longer than ${limit}.` : `Needs to be at least ${limit}.`,
    options,
    correctOption: fmtMixed(correct, "length"),
    feedback: {
      correct: fitGap ? `Yes — ${fmtMixed(correct, "length")} fits in the ${limit} gap.` : `Yes — ${fmtMixed(correct, "length")} is long enough.`,
      wrong: fitGap ? `The others are too long — the board must be no more than ${limit}.` : `The others are too short — you need at least ${limit}.`,
    },
  };
}

// Activity B — Science: compare two measurements.
function buildScienceTask(): PrecisionTask {
  const attr: Attr = choose(["mass", "capacity"] as Attr[]);
  const { a, b } = comparePair(attr);
  const item = COMPARE_ITEMS[attr];
  const correctSide: "a" | "b" = a >= b ? "a" : "b";
  const label = attr === "mass" ? "Sample A" : "Beaker A";
  const labelB = attr === "mass" ? "Sample B" : "Beaker B";
  const emoji = attr === "mass" ? "⚗️" : "🧪";
  return {
    kind: "precisionMeasure",
    scene: "compareMixed",
    attribute: attr,
    prompt: attr === "mass" ? "Which sample is heavier?" : "Which beaker holds more?",
    speakText: `In the science lab, read both parts. ${item.ask}`,
    badgeLabel: "Science Investigation",
    pair: {
      a: { valueSmall: a, label, emoji },
      b: { valueSmall: b, label: labelB, emoji },
    },
    compareMode: "larger",
    correctSide,
    feedback: {
      correct: `Yes — ${fmtMixed(Math.max(a, b), attr)} ${item.claim}.`,
      wrong: `Read both parts — ${fmtMixed(Math.max(a, b), attr)} ${item.claim}.`,
    },
  };
}

// Activity C — Mission: which container holds enough, or which one is too small; or judge a
// chosen bottle. The amounts are in the question itself, at body size.
function buildMissionTask(asJustify = false): PrecisionTask {
  const u = UNITS.capacity;
  const need = 1000 + rangeStep(100, 800, u.step); // e.g. 1 L 500 mL
  if (asJustify) {
    const enough = randInt(2) === 0;
    const bottle = enough ? need + rangeStep(u.step, 300, u.step) : need - rangeStep(u.step, 300, u.step);
    const moreText = "It holds a little more than we need";
    const lessText = "It holds less than we need";
    const correctReason = enough ? moreText : lessText;
    return {
      kind: "precisionMeasure",
      scene: "problem",
      attribute: "capacity",
      prompt: enough
        ? `A ${fmtMixed(bottle, "capacity")} bottle was chosen for ${fmtMixed(need, "capacity")} of juice. Why is it a good choice?`
        : `A ${fmtMixed(bottle, "capacity")} bottle was chosen for ${fmtMixed(need, "capacity")} of juice. What is wrong with it?`,
      speakText: `A ${fmtMixed(bottle, "capacity")} bottle was chosen for ${fmtMixed(need, "capacity")} of juice. ${enough ? "Why is it a good choice?" : "What is wrong with it?"}`,
      badgeLabel: "Precision Mission",
      object: { label: "bottle", emoji: "🍶", context: `${fmtMixed(bottle, "capacity")} bottle · ${fmtMixed(need, "capacity")} juice` },
      reasonOptions: shuffle([moreText, lessText, "It is the biggest bottle"]),
      correctReason,
      feedback: enough
        ? { correct: "Yes — it holds just enough, with a little to spare.", wrong: `Compare ${fmtMixed(bottle, "capacity")} with ${fmtMixed(need, "capacity")}: the bottle holds a little more.` }
        : { correct: "Yes — the juice would overflow.", wrong: `Compare ${fmtMixed(bottle, "capacity")} with ${fmtMixed(need, "capacity")}: the bottle holds less.` },
    };
  }
  const tooSmall = randInt(2) === 0;
  const big1 = need + rangeStep(u.step, 300, u.step);
  const big2 = need + rangeStep(350, 700, u.step);
  const small1 = need - rangeStep(u.step, 300, u.step);
  const small2 = need - rangeStep(350, 700, u.step);
  // "Holds enough": one big enough, two too small. "Too small": one too small, two big enough.
  const [correct, others] = tooSmall ? [small1, [big1, big2]] : [big1, [small1, small2]];
  const options = shuffle([correct, ...others].map((v) => fmtMixed(v, "capacity")));
  const amount = fmtMixed(need, "capacity");
  return {
    kind: "precisionMeasure",
    scene: "problem",
    attribute: "capacity",
    prompt: tooSmall ? `Which container is too small for ${amount} of juice?` : `Which container holds ${amount} of juice?`,
    speakText: tooSmall ? `You need to pour ${amount} of juice. Which container is too small?` : `You need to pour ${amount} of juice. Which container holds enough?`,
    badgeLabel: "Precision Mission",
    object: { label: "juice", emoji: "🧃", context: `${amount} of juice` },
    note: tooSmall ? `Find the one that holds less than ${amount}.` : `Needs at least ${amount}.`,
    options,
    correctOption: fmtMixed(correct, "capacity"),
    feedback: {
      correct: tooSmall ? `Yes — ${fmtMixed(correct, "capacity")} is less than ${amount}.` : `Yes — ${fmtMixed(correct, "capacity")} holds enough.`,
      wrong: tooSmall ? `The others hold at least ${amount}.` : `The others are too small — you need at least ${amount}.`,
    },
  };
}

export function generateY5MeasurelandsWeek2Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "science") return buildScienceTask();
  if (activity === "mission") return buildMissionTask(randInt(2) === 0);
  return buildConstructionTask();
}

export function resetY5MeasurelandsWeek2Lesson3TaskSessionState() {
  lessonMemory.clear();
}

export function buildY5MeasurelandsWeek2Lesson3QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => [buildConstructionTask(), buildScienceTask(), buildMissionTask(false), buildScienceTask(), buildMissionTask(true)]);
}
