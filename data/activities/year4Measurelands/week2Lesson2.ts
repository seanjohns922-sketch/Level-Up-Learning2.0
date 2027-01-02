import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";
import { CAP_ML, CAP_L, JUG_DIALS, dialFor, dialOptions, markReading, fmtCap, choose, randInt, type CapItem, type Dial } from "@/data/activities/year4Measurelands/week2Common";

// ── Measurelands · Level 4 · Week 2 · Lesson 2 — "Read the Measuring Jug" (AC9M4M01) ──
// Read capacity from scaled jugs, including partial graduations: the unnumbered marks are worth
// 50 mL, 100 mL, 250 mL, 0.25 L or 0.5 L (L4-ML-02). The lesson's first reading sits on a numbered
// line as a warm-up; every later reading, and every quiz reading, sits between the numbers (L3-ML-01).
// FOUR rotating activities:
//   A. read      — read the jug (options bracket the true reading).
//   B. match     — three jugs; choose the one that shows the asked amount.
//   C. verify    — Professor Gauge's reading vs the jug; choose the correct one.
//   D. markWorth — what is each small mark worth? (typed, once a round)

type CapTask = Extract<PracticeTask, { kind: "capacity" }>;

/** [warmedUp]: the lesson's numbered-line warm-up is done (a quiz starts warmed up: every reading is between the numbers). */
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

/** A container on a jug with one of its marks: the first reading of a lesson on a number, then between. */
function pickCap(memory: LessonMemory): { item: CapItem; cfg: Dial } {
  const pool = randInt(2) === 0 ? CAP_ML : CAP_L;
  let spec = choose(pool);
  for (let attempt = 0; attempt < 20 && memory.recent.includes(spec.label); attempt += 1) spec = choose(pool);
  memory.recent.push(spec.label);
  if (memory.recent.length > 6) memory.recent.shift();
  const cfg = dialFor(JUG_DIALS[spec.unit], spec.values);
  const numbered = !memory.warmedUp;
  memory.warmedUp = true;
  return { item: { label: spec.label, emoji: spec.emoji, value: markReading(cfg, spec.values, numbered), unit: spec.unit }, cfg };
}

function buildIntroTask(): CapTask {
  return {
    kind: "capacity",
    scene: "intro",
    precision: true,
    prompt: "Every line on the jug has meaning.",
    speakText:
      "Professor Gauge says: just like a ruler, every line on a measuring jug has meaning. Watch the water level and read it where it meets the marking — even between the numbered lines.",
    badgeLabel: "Meazurex Mission",
    object: { label: "measuring jug", emoji: "🏺", image: "/images/measurelands/containers-3d/measuring-jug.png" },
    feedback: { correct: "Let's read!", wrong: "Let's read!" },
  };
}

// Activity A — Read the Jug.
function buildReadTask(memory: LessonMemory): CapTask {
  const { item, cfg } = pickCap(memory);
  const [options, correct] = [dialOptions(item.value, cfg), item.value];
  return {
    kind: "capacity",
    scene: "readJug",
    precision: true,
    prompt: `How much water is in the jug?`,
    speakText: `Read the measuring jug. How much water is in it?`,
    badgeLabel: "Read the Jug",
    jug: { value: item.value, unit: item.unit, max: cfg.max, majorStep: cfg.majorStep, minorStep: cfg.minorStep },
    numberOptions: options,
    correctNumber: correct,
    readUnit: item.unit,
    feedback: {
      correct: `Yes — the water is on ${fmtCap(item.value, item.unit)}.`,
      wrong: `Read the water level where it meets the mark — it's ${fmtCap(item.value, item.unit)}.`,
    },
  };
}

// Activity B — Choose the Correct Jug (three jugs, one matches).
function buildMatchTask(memory: LessonMemory): CapTask {
  const { item, cfg } = pickCap(memory);
  // One or two marks either way, so the matching jug is not always the middle level.
  const values = dialOptions(item.value, cfg);
  const jugs = values.map((v, i) => ({ id: `j${i}`, value: v, unit: item.unit, max: cfg.max, majorStep: cfg.majorStep, minorStep: cfg.minorStep }));
  const correct = jugs.find((j) => j.value === item.value)!;
  return {
    kind: "capacity",
    scene: "matchJug",
    precision: true,
    prompt: `Which jug holds ${fmtCap(item.value, item.unit)}?`,
    speakText: `Which measuring jug is filled to ${fmtCap(item.value, item.unit)}?`,
    badgeLabel: "Choose the Correct Jug",
    jugs,
    correctJugId: correct.id,
    feedback: {
      correct: "Yes — that water level is on the right mark.",
      wrong: `Find the jug filled to ${fmtCap(item.value, item.unit)}.`,
    },
  };
}

// Activity C — Which Jug Reading Is Correct? (Professor Gauge vs the jug).
function buildVerifyTask(memory: LessonMemory): CapTask {
  const { item, cfg } = pickCap(memory);
  const step = cfg.minorStep;
  // Professor Gauge always misreads by one graduation, so his claim never equals the true reading.
  const claim = Number((item.value - step >= step ? item.value - step : item.value + step).toFixed(4));
  const [options, correct] = [dialOptions(item.value, cfg), item.value];
  return {
    kind: "capacity",
    scene: "readJug",
    precision: true,
    prompt: "How much water is really in the jug?",
    speakText: `Professor Gauge read ${fmtCap(claim, item.unit)}. Read the jug yourself. How much water is really in it?`,
    badgeLabel: "Check the Reading",
    jug: { value: item.value, unit: item.unit, max: cfg.max, majorStep: cfg.majorStep, minorStep: cfg.minorStep },
    statement: `Professor Gauge read ${fmtCap(claim, item.unit)}.`,
    numberOptions: options,
    correctNumber: correct,
    readUnit: item.unit,
    feedback: {
      correct: `Yes — the water is really on ${fmtCap(item.value, item.unit)}.`,
      wrong: `Read the water level — it's ${fmtCap(item.value, item.unit)}, not ${fmtCap(claim, item.unit)}.`,
    },
  };
}

// Activity D — What Is Each Mark Worth? (typed: 100 mL, 0.25 L …).
function buildMarkWorthTask(memory: LessonMemory): CapTask {
  const { item, cfg } = pickCap(memory);
  return {
    kind: "capacity",
    scene: "markWorth",
    precision: true,
    prompt: "What is each small mark on this jug worth?",
    speakText: "Look at two numbered lines next to each other on the jug. Count the small spaces between them. What is each small mark worth?",
    badgeLabel: "What Is Each Mark Worth?",
    jug: { value: item.value, unit: item.unit, max: cfg.max, majorStep: cfg.majorStep, minorStep: cfg.minorStep },
    answerValue: cfg.minorStep,
    answerUnit: item.unit,
    feedback: {
      correct: `Yes — each small mark is worth ${fmtCap(cfg.minorStep, item.unit)}.`,
      wrong: `From ${fmtCap(0, item.unit)} to ${fmtCap(cfg.majorStep, item.unit)} there are ${Math.round(cfg.majorStep / cfg.minorStep)} small spaces, so each mark is worth ${fmtCap(cfg.minorStep, item.unit)}.`,
    },
  };
}

export function generateY4MeasurelandsWeek2Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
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

export function resetY4MeasurelandsWeek2Lesson2TaskSessionState() {
  lessonMemory.clear();
}

export function buildY4MeasurelandsWeek2Lesson2QuizTasks(): PracticeTask[] {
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
