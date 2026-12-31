import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { withArticle } from "./wording";
import { drawWithoutRepeats } from "./quizDraw";

// Measurelands · Level 3 · Week 3 · Lesson 2 — Read the Scale.
// AC9M3M01/AC9M3M02: read formal mass from marked scales.

type MassScaleTask = Extract<PracticeTask, { kind: "massScale" }>;
type MassItem = NonNullable<MassScaleTask["object"]>;
type LessonMemory = { introShown: boolean; cursor: number; recent: string[]; warmedUp: boolean };

// The 0-1000 g dial numbers every 250 g and marks every 50 g; the 0-20 kg dial numbers every 5 kg and
// marks every 1 kg. A reading on a numbered mark prints its own answer, so these objects all sit
// between the numbers (AC9M3M02: reading the unnumbered marks is the skill).
const BETWEEN_MARK_OBJECTS: MassItem[] = [
  { label: "orange", emoji: "🍊", mass: 150, unit: "g" },
  { label: "apple", emoji: "🍎", mass: 200, unit: "g" },
  { label: "tin of beans", emoji: "🥫", mass: 400, unit: "g" },
  { label: "pineapple", emoji: "🍍", mass: 900, unit: "g" },
  { label: "small book", emoji: "📕", mass: 350, unit: "g" },
  { label: "loaf of bread", emoji: "🍞", mass: 650, unit: "g" },
  { label: "suitcase", emoji: "🧳", mass: 12, unit: "kg" },
  { label: "bicycle", emoji: "🚲", mass: 13, unit: "kg" },
  { label: "dog", emoji: "🐕", mass: 18, unit: "kg" },
  { label: "watermelon", emoji: "🍉", mass: 4, unit: "kg" },
];

// The lesson's warm-up reading sits on a numbered mark, so the child first sees how a number is read.
const ON_NUMBER_OBJECTS: MassItem[] = [
  { label: "packet of pasta", emoji: "🍝", mass: 500, unit: "g" },
  { label: "bag of flour", emoji: "🛍️", mass: 750, unit: "g" },
  { label: "bag of dog food", emoji: "🦴", mass: 15, unit: "kg" },
];

/** The object's dial: kilograms are always read on the 0-20 kg dial, whose 1 kg marks carry no number. */
const KG_DIAL_MASS = 20;

const ROTATION: Array<"read" | "match" | "realistic"> = [
  "read",
  "match",
  "realistic",
  "read",
  "match",
  "realistic",
];

const lessonMemory = new Map<string, LessonMemory>();

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, recent: [], warmedUp: false };
  lessonMemory.set(lessonId, created);
  return created;
}

function randInt(maxExclusive: number) {
  return Math.floor(Math.random() * maxExclusive);
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

function massLabel(item: Pick<MassItem, "mass" | "unit">) {
  return `${item.mass} ${item.unit}`;
}

function pickObject(memory: LessonMemory, pool = BETWEEN_MARK_OBJECTS): MassItem {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const object = pool[randInt(pool.length)]!;
    if (!memory.recent.includes(object.label)) {
      memory.recent.push(object.label);
      if (memory.recent.length > 8) memory.recent.shift();
      return object;
    }
  }
  return pool[randInt(pool.length)]!;
}

/** Two other between-mark masses on the same dial, far enough apart to tell at a glance (a match task). */
function otherDialMasses(object: MassItem): number[] {
  const marks = object.unit === "g" ? [150, 200, 300, 350, 400, 450, 550, 600, 650, 700, 800, 850, 900] : [2, 3, 4, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19];
  const apart = object.unit === "g" ? 150 : 3;
  const picked: number[] = [];
  for (const mass of shuffle(marks)) {
    if (picked.length < 2 && [object.mass, ...picked].every((other) => Math.abs(other - mass) >= apart)) picked.push(mass);
  }
  return picked;
}

function buildIntroTask(): MassScaleTask {
  return {
    kind: "massScale",
    scene: "intro",
    prompt: "Read the scale.",
    speakText: "Professor Gauge says: real measurers do not guess. They read the number on the scale.",
    badgeLabel: "Mass Works",
    feedback: { correct: "Let's read scales.", wrong: "Let's read scales." },
  };
}

/** The reading is typed (AC9M3M02: read the scale); `onNumber` is the lesson's warm-up on a numbered mark. */
function buildReadTask(memory: LessonMemory, onNumber = false): MassScaleTask {
  const object = onNumber ? ON_NUMBER_OBJECTS[randInt(ON_NUMBER_OBJECTS.length)]! : pickObject(memory);
  const between = object.unit === "g" ? "Count on in 50s from the number before it." : "Count on in 1s from the number before it.";
  return {
    kind: "massScale",
    scene: "read",
    prompt: "What mass is shown?",
    speakText: `Read the scale. What mass is shown for the ${object.label}?`,
    badgeLabel: "Read the Scale",
    // Read from the dial's marks: a kilogram scale is digital by default and would print the answer.
    scaleType: "dial",
    ...(object.unit === "kg" ? { dialMass: KG_DIAL_MASS } : {}),
    object,
    correctOption: massLabel(object),
    feedback: {
      correct: `Yes — the scale reads ${massLabel(object)}.`,
      wrong: onNumber ? `The needle points at the ${massLabel(object)} number.` : `The needle is between two numbers. ${between} It shows ${massLabel(object)}.`,
    },
  };
}

function buildMatchTask(memory: LessonMemory): MassScaleTask {
  const object = pickObject(memory);
  const scales = shuffle([object, ...otherDialMasses(object).map((mass) => ({ ...object, mass }))]).map((scale, index) => ({
    id: `${scale.mass}-${scale.unit}-${index}`,
    mass: scale.mass,
    unit: scale.unit,
    // Every scale is a dial the child reads: a digital kilogram scale printed its reading, so "Find 18 kg"
    // was matched by the number, not read from the scale (AC9M3M01/02).
    scaleType: "dial" as const,
  }));
  const correct = scales.find((scale) => scale.mass === object.mass && scale.unit === object.unit)!;
  return {
    kind: "massScale",
    scene: "match",
    prompt: `Find ${massLabel(object)}.`,
    speakText: `Which scale shows ${massLabel(object)} for the ${object.label}?`,
    badgeLabel: "Match the Scale",
    ...(object.unit === "kg" ? { dialMass: KG_DIAL_MASS } : {}),
    object,
    scales,
    correctOptionId: correct.id,
    feedback: {
      correct: `Yes — that scale shows ${massLabel(object)}.`,
      wrong: `Look for the scale that reads ${massLabel(object)}.`,
    },
  };
}

function buildRealisticTask(memory: LessonMemory): MassScaleTask {
  const object = pickObject(memory);
  const wrongUnit = object.unit === "g" ? "kg" : "g";
  const wrongMass = `${object.mass} ${wrongUnit}`;
  // The silly size keeps the object's own unit, so the unit alone never picks out the answer.
  const wildMass = object.unit === "g" ? `${Math.max(2, Math.round(object.mass / 50))} g` : `${object.mass * 50} kg`;
  return {
    kind: "massScale",
    scene: "realistic",
    prompt: `Which mass feels right for ${withArticle(object.label)}?`,
    speakText: `Which mass feels right for ${withArticle(object.label)}?`,
    badgeLabel: "Feels Right",
    object,
    options: shuffle([massLabel(object), wrongMass, wildMass]),
    correctOption: massLabel(object),
    feedback: {
      correct: `Yes — ${massLabel(object)} is sensible for ${withArticle(object.label)}.`,
      wrong: `Think about the object. ${massLabel(object)} is the sensible mass.`,
    },
  };
}

export function generateY3MeasurelandsWeek3Lesson2Task(
  lessonId: string,
  _difficulty: Difficulty,
): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }

  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "match") return buildMatchTask(memory);
  if (activity === "realistic") return buildRealisticTask(memory);
  const warmUp = !memory.warmedUp;
  memory.warmedUp = true;
  return buildReadTask(memory, warmUp);
}

/** Week 8's review: the same lesson with no warm-up, so every reading sits between the numbers. */
export function generateY3MeasurelandsWeek3Lesson2ReviewTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  getMemory(lessonId).warmedUp = true;
  return generateY3MeasurelandsWeek3Lesson2Task(lessonId, difficulty);
}

export function resetY3MeasurelandsWeek3Lesson2TaskSessionState() {
  lessonMemory.clear();
}

export function buildY3MeasurelandsWeek3Lesson2QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    // The quiz always reads between the numbered marks.
    const seed: LessonMemory = { introShown: true, cursor: 0, recent: [], warmedUp: true };
    return [
      buildReadTask(seed),
      buildMatchTask(seed),
      buildRealisticTask(seed),
      buildReadTask(seed),
      buildMatchTask(seed),
    ];
  });
}
