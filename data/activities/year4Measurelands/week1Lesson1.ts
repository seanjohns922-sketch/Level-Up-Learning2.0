import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { howLongPrompt, pickW1Object, randInt, rulerFor, shuffle, spreadOptions, tenths, type W1Object } from "@/data/activities/year4Measurelands/week1Common";
import { y4WithoutRepeats } from "@/data/activities/year4Measurelands/quizRepeats";

// ── Measurelands · Level 4 (Year 4) · Week 1 · Lesson 1 — "Reading Between the Marks" ──
// AC9M4M01: interpret scaled instruments and read measurements that fall BETWEEN
// whole units. The ruler is the reusable Level 3 Precision Ruler, now showing
// millimetre graduations with a longer 5 mm mark. Halves come up most often (the
// first step past whole centimetres); the rest end on any millimetre mark, or on a
// whole centimetre. Decimal notation ("7.5 cm", "6.3 cm").
//
// Philosophy: Interpret → Solve → Apply.
// THREE rotating activities:
//   A. read        — read the length of one object (typed at Level 4).
//   B. whichReading — read it exactly, without rounding (typed at Level 4).
//   C. spotAccurate — Professor Gauge states a reading; is he correct? (mix of
//                     correct readings and his usual slips.)

type RulerTask = Extract<PracticeTask, { kind: "rulerMeasure" }>;

/** Halves are the first step past whole centimetres, so this lesson draws them most often. */
const HALF_SHARE = 0.5;

type LessonMemory = { introShown: boolean; cursor: number; recent: string[] };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"read" | "whichReading" | "spotAccurate"> = [
  "read", "whichReading", "spotAccurate", "whichReading", "read", "spotAccurate",
];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, recent: [] };
  lessonMemory.set(lessonId, created);
  return created;
}

function remember(memory: LessonMemory, key: string) {
  memory.recent.push(key);
  if (memory.recent.length > 4) memory.recent.shift();
}

/** Pick an object and a millimetre length, avoiding the last few. */
function pickObject(memory: LessonMemory): W1Object {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const object = pickW1Object({ halfShare: HALF_SHARE });
    const key = `${object.label}-${object.lengthCm}`;
    if (!memory.recent.includes(key)) {
      remember(memory, key);
      return object;
    }
  }
  return pickW1Object({ halfShare: HALF_SHARE });
}

function buildIntroTask(): RulerTask {
  return {
    kind: "rulerMeasure",
    scene: "intro",
    precision: true,
    prompt: "Real measurements aren't always whole numbers.",
    speakText:
      "Professor Gauge says: last level we measured whole centimetres. But real objects don't always finish exactly on a whole number. The small marks are millimetres — ten of them make one centimetre. The longer mark in the middle is the half. Count the whole centimetres, then the small marks past the last one: 8 centimetres and 5 small marks is 8.5 centimetres.",
    badgeLabel: "Meazurex Mission",
    rulerCm: 12,
    object: { label: "pencil", icon: "✏️", lengthCm: 8.5 },
    feedback: { correct: "Let's measure!", wrong: "Let's measure!" },
  };
}

/** Whole centimetres, then the millimetre marks past them: the reading the feedback walks through. */
function readingWords(len: number): string {
  const whole = Math.floor(len);
  const mm = Math.round((len - whole) * 10);
  if (mm === 0) return `The end is exactly on ${whole}, so it's ${len} cm.`;
  return `It ends ${mm} small mark${mm === 1 ? "" : "s"} past ${whole}, so it's ${len} cm.`;
}

// Activity A — Read the Measurement. Typed at Level 4; the choices are the read-aloud fallback only.
function buildReadTask(memory: LessonMemory): RulerTask {
  const object = pickObject(memory);
  const len = object.lengthCm;
  const prompt = howLongPrompt(object.label);
  return {
    kind: "rulerMeasure",
    scene: "measure",
    precision: true,
    prompt,
    speakText: `${prompt} Read carefully — look at the smaller marks.`,
    badgeLabel: "Read the Measurement",
    rulerCm: rulerFor(len),
    object,
    options: spreadOptions(len, 1, { min: 1 }),
    correctAnswer: len,
    feedback: {
      correct: `Yes — the ${object.label} is ${len} cm long.`,
      wrong: `Look again from 0. ${readingWords(len)}`,
    },
  };
}

// Activity B — Read It Exactly: the same reading, with the usual slip named (rounding to a whole
// centimetre). Typed at Level 4, so the prompt asks for the length itself.
function buildWhichReadingTask(memory: LessonMemory): RulerTask {
  const object = pickObject(memory);
  const len = object.lengthCm;
  const rulerCm = rulerFor(len);
  const prompt = howLongPrompt(object.label);
  return {
    kind: "rulerMeasure",
    scene: "measure",
    precision: true,
    prompt,
    speakText: `${prompt} Don't round — read the exact mark it ends on.`,
    badgeLabel: "Read It Exactly",
    rulerCm,
    object,
    options: spreadOptions(len, 1, { min: 1, max: rulerCm }),
    correctAnswer: len,
    feedback: {
      correct: `Yes — no rounding. It's ${len} cm.`,
      wrong: `Count the whole centimetres from 0, then the small marks. ${readingWords(len)}`,
    },
  };
}

/** Professor Gauge's slips: ignoring the millimetres, counting a centimetre too many or too few, or misreading the half mark. */
function gaugeSlip(len: number): number {
  const slips = [Math.floor(len), len + 1, len - 1, len + 0.5, len - 0.5]
    .map(tenths)
    .filter((claim) => claim !== len && claim >= 1);
  return slips[randInt(slips.length)]!;
}

// Activity C — Spot the Accurate Measurement (Professor Gauge checks himself). The choices carry no
// numbers, so the child has to read the ruler to decide.
function buildSpotAccurateTask(memory: LessonMemory): RulerTask {
  const object = pickObject(memory);
  const len = object.lengthCm;
  const gaugeCorrect = randInt(2) === 0;
  const claim = gaugeCorrect ? len : gaugeSlip(len);
  const yes = "Yes, he is correct";
  const no = "No, he is wrong";
  return {
    kind: "rulerMeasure",
    scene: "measure",
    precision: true,
    prompt: "Is Professor Gauge correct?",
    speakText: `Professor Gauge measured the ${object.label} and wrote ${claim} centimetres. Is he correct?`,
    badgeLabel: "Spot the Accurate Measurement",
    rulerCm: rulerFor(len),
    object,
    displayedMeasurement: claim,
    detectiveOptions: shuffle([yes, no]),
    correctDetectiveAnswer: gaugeCorrect ? yes : no,
    feedback: {
      correct: gaugeCorrect
        ? `Right — ${len} cm is spot on.`
        : `Right — it's really ${len} cm, not ${claim} cm.`,
      wrong: gaugeCorrect
        ? `Look again. ${readingWords(len)} He is correct.`
        : `Look at the smaller marks. ${readingWords(len)}`,
    },
  };
}

export function generateY4MeasurelandsWeek1Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "whichReading") return buildWhichReadingTask(memory);
  if (activity === "spotAccurate") return buildSpotAccurateTask(memory);
  return buildReadTask(memory);
}

export function resetY4MeasurelandsWeek1Lesson1TaskSessionState() {
  lessonMemory.clear();
}

// Weekly-quiz contribution: exactly 5 fixed questions (no intro/teaching).
export function buildY4MeasurelandsWeek1Lesson1QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return y4WithoutRepeats(() => {
    const seed: LessonMemory = { introShown: true, cursor: 0, recent: [] };
    return [
      buildReadTask(seed),
      buildWhichReadingTask(seed),
      buildSpotAccurateTask(seed),
      buildWhichReadingTask(seed),
      buildReadTask(seed),
    ];
  });
}
