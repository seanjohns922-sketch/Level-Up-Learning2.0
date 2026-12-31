import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";
import { MASS_G, MASS_KG, MASS_DIALS, dialFor, dialOptions, markReading, fmtMass, choose, randInt, type Dial, type MassItem } from "@/data/activities/year4Measurelands/week2Common";

// ── Measurelands · Level 4 · Week 2 · Lesson 1 — "Read the Scale" (AC9M4M01) ──
// Read analog mass scales accurately, including partial graduations: the small marks are worth
// 20 g, 50 g, 0.25 kg or 0.5 kg (L4-ML-02). The lesson's first reading sits on a numbered mark as a
// warm-up; every later reading, and every quiz reading, sits between the numbers (L3-ML-01).
// FOUR rotating activities:
//   A. read      — read the scale (options bracket the true reading).
//   B. match     — three scales; choose the one that matches the object.
//   C. verify    — Professor Gauge's reading vs the scale; choose the correct one.
//   D. markWorth — what is each small mark worth? (typed, once a round)

type MassScaleTask = Extract<PracticeTask, { kind: "massScale" }>;

/** [warmedUp]: the lesson's numbered-mark warm-up is done (a quiz starts warmed up: every reading is between the numbers). */
type LessonMemory = { introShown: boolean; cursor: number; recent: string[]; warmedUp: boolean };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"read" | "match" | "verify" | "markWorth"> = ["read", "match", "verify", "markWorth", "read", "match", "verify"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, recent: [], warmedUp: false };
  lessonMemory.set(lessonId, created);
  return created;
}

/** An object on a dial with one of its marks: the first reading of a lesson on a number, then between. */
function pickMass(memory: LessonMemory): { object: MassItem; dial: Dial } {
  const pool = randInt(2) === 0 ? MASS_G : MASS_KG;
  let spec = choose(pool);
  for (let attempt = 0; attempt < 20 && memory.recent.includes(spec.label); attempt += 1) spec = choose(pool);
  memory.recent.push(spec.label);
  if (memory.recent.length > 6) memory.recent.shift();
  const dial = dialFor(MASS_DIALS[spec.unit], spec.masses);
  const numbered = !memory.warmedUp;
  memory.warmedUp = true;
  return { object: { label: spec.label, emoji: spec.emoji, mass: markReading(dial, spec.masses, numbered), unit: spec.unit }, dial };
}

function buildIntroTask(): MassScaleTask {
  return {
    kind: "massScale",
    scene: "intro",
    precision: true,
    scaleType: "dial",
    prompt: "Scientists trust the instrument, not their eyes.",
    speakText:
      "Professor Gauge says: scientists trust the measuring instrument, not their eyes. Read the scale carefully — the needle can rest between the numbered marks. A different instrument gives the same answer.",
    badgeLabel: "Meazurex Mission",
    object: { label: "melon", emoji: "🍈", mass: 2.5, unit: "kg" },
    feedback: { correct: "Let's read!", wrong: "Let's read!" },
  };
}

// Activity A — Read the Scale.
function buildReadTask(memory: LessonMemory): MassScaleTask {
  const { object, dial } = pickMass(memory);
  const options = dialOptions(object.mass, dial).map((value) => fmtMass(value, object.unit));
  const correct = fmtMass(object.mass, object.unit);
  return {
    kind: "massScale",
    scene: "read",
    precision: true,
    dial,
    // Always the dial: a digital readout would print the very number the child is asked to read.
    scaleType: "dial",
    prompt: `How much does the ${object.label} weigh?`,
    speakText: `Read the scale. How much does the ${object.label} weigh?`,
    badgeLabel: "Read the Scale",
    object,
    options,
    correctOption: correct,
    feedback: {
      correct: `Yes — the needle reads ${fmtMass(object.mass, object.unit)}.`,
      wrong: `Read where the needle points — it's ${fmtMass(object.mass, object.unit)}.`,
    },
  };
}

// Activity B — Match the Reading (three scales, one matches the object).
function buildMatchTask(memory: LessonMemory): MassScaleTask {
  const { object, dial } = pickMass(memory);
  // One or two marks either way, so the matching scale is not always the middle reading.
  const masses = dialOptions(object.mass, dial);
  const scales = masses.map((mass) => ({ id: mass === object.mass ? "ok" : `d${mass}`, mass, unit: object.unit, scaleType: "dial" as const }));
  return {
    kind: "massScale",
    scene: "match",
    precision: true,
    dial,
    prompt: `Which scale shows the ${object.label} at ${fmtMass(object.mass, object.unit)}?`,
    speakText: `The ${object.label} weighs ${fmtMass(object.mass, object.unit)}. Which scale shows that reading?`,
    badgeLabel: "Match the Reading",
    object,
    scales,
    correctOptionId: "ok",
    feedback: {
      correct: "Yes — that needle points to the right mark.",
      wrong: `Look for the needle on ${fmtMass(object.mass, object.unit)}.`,
    },
  };
}

// Activity C — Which Reading Is Correct? (Professor Gauge vs the scale).
function buildVerifyTask(memory: LessonMemory): MassScaleTask {
  const { object, dial } = pickMass(memory);
  const step = dial.minorStep;
  const claim = Number((object.mass - step >= step ? object.mass - step : object.mass + step).toFixed(4)); // Gauge reads the next mark
  const options = dialOptions(object.mass, dial).map((value) => fmtMass(value, object.unit));
  const correct = fmtMass(object.mass, object.unit);
  return {
    kind: "massScale",
    scene: "read",
    precision: true,
    dial,
    scaleType: "dial",
    prompt: "What does the scale really read?",
    speakText: `Professor Gauge read ${fmtMass(claim, object.unit)}. Read the scale yourself. What does it really read?`,
    badgeLabel: "Check the Reading",
    object,
    statement: `Professor Gauge read ${fmtMass(claim, object.unit)}.`,
    options,
    correctOption: correct,
    feedback: {
      correct: `Yes — the needle really reads ${fmtMass(object.mass, object.unit)}, not ${fmtMass(claim, object.unit)}.`,
      wrong: `Don't trust the claim — read the needle. It's ${fmtMass(object.mass, object.unit)}.`,
    },
  };
}

// Activity D — What Is Each Mark Worth? (typed: 20 g, 0.25 kg …).
function buildMarkWorthTask(memory: LessonMemory): MassScaleTask {
  const { object, dial } = pickMass(memory);
  const unit = object.unit;
  return {
    kind: "massScale",
    scene: "markWorth",
    precision: true,
    scaleType: "dial",
    dial,
    prompt: "What is each small mark on this scale worth?",
    speakText: `Look at two numbers next to each other on the scale. Count the small spaces between them. What is each small mark worth?`,
    badgeLabel: "What Is Each Mark Worth?",
    object,
    answerValue: dial.minorStep,
    answerUnit: unit,
    feedback: {
      correct: `Yes — each small mark is worth ${fmtMass(dial.minorStep, unit)}.`,
      wrong: `From ${fmtMass(0, unit)} to ${fmtMass(dial.majorStep, unit)} there are ${Math.round(dial.majorStep / dial.minorStep)} small spaces, so each mark is worth ${fmtMass(dial.minorStep, unit)}.`,
    },
  };
}

export function generateY4MeasurelandsWeek2Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "match") return buildMatchTask(memory);
  if (activity === "verify") return buildVerifyTask(memory);
  if (activity === "markWorth") return buildMarkWorthTask(memory);
  return buildReadTask(memory);
}

export function resetY4MeasurelandsWeek2Lesson1TaskSessionState() {
  lessonMemory.clear();
}

export function buildY4MeasurelandsWeek2Lesson1QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => {
    const seed: LessonMemory = { introShown: true, cursor: 0, recent: [], warmedUp: true };
    return [
      buildReadTask(seed),
      buildMatchTask(seed),
      buildVerifyTask(seed),
      buildReadTask(seed),
      buildVerifyTask(seed),
    ];
  });
}
