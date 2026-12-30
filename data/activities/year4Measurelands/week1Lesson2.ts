import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { y4WithoutRepeats } from "@/data/activities/year4Measurelands/quizRepeats";
import { howLongPrompt, pickW1Object, rulerFor, shuffle, randInt, spreadOptions, tenths, W1_MAX_RULER } from "@/data/activities/year4Measurelands/week1Common";

// ── Measurelands · Level 4 · Week 1 · Lesson 2 — "Measure Precisely" (AC9M4M01) ──
// Students actively MEASURE (not just read a prepared value). The precision ruler
// is reused. Headline misconceptions: starting at 1 cm, reading the wrong
// graduation, guessing, forgetting to check the finish point.
// THREE rotating activities:
//   A. measure     — measure one object to the millimetre (typed at Level 4).
//   B. whichRuler  — the same object on three rulers; pick the one aligned to 0
//                    AND read correctly (beats start-at-1 and wrong-graduation).
//   C. notAtZero   — the object does not start at 0 (a broken ruler): read where
//                    it starts and ends, and type its length.

type RulerTask = Extract<PracticeTask, { kind: "rulerMeasure" }>;

type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"measure" | "whichRuler" | "notAtZero"> = [
  "measure", "whichRuler", "notAtZero", "measure", "whichRuler", "notAtZero",
];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

function buildIntroTask(): RulerTask {
  return {
    kind: "rulerMeasure",
    scene: "intro",
    precision: true,
    prompt: "Good measurers don't rush.",
    speakText:
      "Professor Gauge says: good measurers don't rush. They line the object up carefully at zero, read every mark, and always check their answer. Start at zero, then read the final mark carefully.",
    badgeLabel: "Meazurex Mission",
    rulerCm: 12,
    object: { label: "crayon", icon: "🖍️", lengthCm: 8.5 },
    feedback: { correct: "Let's measure!", wrong: "Let's measure!" },
  };
}

// Activity A — Measure the Object.
function buildMeasureTask(): RulerTask {
  const object = pickW1Object();
  const len = object.lengthCm;
  const prompt = howLongPrompt(object.label);
  return {
    kind: "rulerMeasure",
    scene: "measure",
    precision: true,
    prompt,
    speakText: `Measure the ${object.label}. Line it up at zero and read the final mark carefully.`,
    badgeLabel: "Measure the Object",
    rulerCm: rulerFor(len),
    object,
    options: spreadOptions(len, 1, { min: 1 }),
    correctAnswer: len,
    feedback: {
      correct: `Yes — the ${object.label} is ${len} cm long.`,
      wrong: `Check from 0 to the finish point — it's ${len} cm.`,
    },
  };
}

// Activity B — Which Ruler Is Correct? (alignment + reading).
function buildWhichRulerTask(): RulerTask {
  const object = pickW1Object({ maxLen: 14.5 });
  const len = object.lengthCm;
  const misread = tenths(len + (randInt(2) === 0 ? 0.5 : -0.5)); // read the half mark as the end
  const options = shuffle([
    { id: "ok", startCm: 0, claim: len, correct: true },
    // Not lined up at 0: it claims the end mark it reaches, the reading a child gets by forgetting the start.
    { id: "start1", startCm: 1, claim: tenths(len + 1), correct: false },
    { id: "misread", startCm: 0, claim: misread <= 0 ? len + 0.5 : misread, correct: false }, // wrong graduation
  ]);
  return {
    kind: "rulerMeasure",
    scene: "whichRuler",
    precision: true,
    prompt: `Which ruler measures the ${object.label} correctly?`,
    speakText: `Which ruler measures the ${object.label} correctly? Check where the object starts and where it finishes.`,
    badgeLabel: "Which Ruler Is Correct?",
    rulerCm: Math.min(W1_MAX_RULER, Math.ceil(len) + 4),
    object,
    rulerOptions: options,
    feedback: {
      correct: "Yes — lined up at 0 and read to the right mark.",
      wrong: "A correct measure starts at 0 and reads the mark the object finishes on.",
    },
  };
}

// Activity C — Not at Zero: the object starts on a later mark (like a broken ruler), so the end
// mark is not its length. The child reads both ends and types the length.
function buildNotAtZeroTask(): RulerTask {
  const startCm = 1 + randInt(3); // 1, 2 or 3 cm
  const picked = pickW1Object({ maxLen: W1_MAX_RULER - startCm - 1 });
  const object = { ...picked, startCm };
  const len = object.lengthCm;
  const rulerCm = Math.min(W1_MAX_RULER, Math.ceil(startCm + len) + 1 + randInt(2));
  const prompt = object.label === "scissors"
    ? "The scissors do not start at 0. How long are they?"
    : `The ${object.label} does not start at 0. How long is it?`;
  return {
    kind: "rulerMeasure",
    scene: "measure",
    precision: true,
    prompt,
    speakText: `${prompt} Find where it starts and where it ends.`,
    badgeLabel: "Not at Zero",
    rulerCm,
    object,
    options: spreadOptions(len, 1, { min: 1 }),
    correctAnswer: len,
    feedback: {
      correct: `Yes — from ${startCm} to ${tenths(startCm + len)} is ${len} cm.`,
      wrong: `It starts at ${startCm} and ends at ${tenths(startCm + len)}. ${tenths(startCm + len)} take away ${startCm} is ${len} cm.`,
    },
  };
}

export function generateY4MeasurelandsWeek1Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "whichRuler") return buildWhichRulerTask();
  if (activity === "notAtZero") return buildNotAtZeroTask();
  return buildMeasureTask();
}

export function resetY4MeasurelandsWeek1Lesson2TaskSessionState() {
  lessonMemory.clear();
}

export function buildY4MeasurelandsWeek1Lesson2QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return y4WithoutRepeats(() => {
    return [
      buildMeasureTask(),
      buildWhichRulerTask(),
      buildNotAtZeroTask(),
      buildMeasureTask(),
      buildWhichRulerTask(),
    ];
  });
}
