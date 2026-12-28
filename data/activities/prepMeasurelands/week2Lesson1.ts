import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import {
  WEEK2_HEAVY_OBJECTS,
  WEEK2_LIGHT_OBJECTS,
  WEEK2_SORT_HEAVY_OBJECTS,
  WEEK2_SORT_LIGHT_OBJECTS,
  WEEK2_MASS_OBJECTS,
  toWeek2BalanceItem,
  toWeek2MassCompareObject,
  type Week2MassThing,
} from "./week2MassObjects";

// ── Measurelands · Ground · Week 2 · Lesson 1 — "Heavy or Light?" ──
// AC9MFM01 (Ground, no formal units): compare mass using heavier / lighter.
//   A — Which Is Heavier?   (scene "pair", tap the heavier)
//   B — Which Is Lighter?   (scene "pair", tap the lighter)
//   C — Heavy or Light Sort (scene "sort", drop one object into Heavy / Light)
//   D — How Do You Know?    (balance, pick how you can tell: its side went down)
// Pairs always join a heavy object (7 or more) with a light one (6 or less), so every
// comparison has one answer; the sort uses only clear-cut objects (feather, leaf, pencil;
// chair, rock, watermelon).

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type MObj = CompareTask["objects"][number];
type Accent = MObj["accent"];

type LessonMemory = { introShown: boolean; cursor: number; lastSetId: string | null };

const lessonMemory = new Map<string, LessonMemory>();
// D, "How can you tell?", comes once a round, after the child has weighed on the scale.
const ROTATION: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D", "A", "C", "B"];

// A small heavy object against a bigger light one, so the scale, not the size, gives the answer.
const SIZE_TRAP_PAIRS: Array<[Week2MassThing, Week2MassThing]> = [
  [WEEK2_MASS_OBJECTS.rock, WEEK2_MASS_OBJECTS.chair],
  [WEEK2_MASS_OBJECTS.rock, WEEK2_MASS_OBJECTS.backpack],
  [WEEK2_MASS_OBJECTS.rock, WEEK2_MASS_OBJECTS.bucket],
  [WEEK2_MASS_OBJECTS.boot, WEEK2_MASS_OBJECTS.backpack],
];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastSetId: null };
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
function choose<T>(items: T[]): T {
  return items[randInt(items.length)]!;
}

const ACCENTS: Accent[] = ["rose", "gold", "teal", "sky", "violet", "leaf"];

// Object mass is real-world obvious. Heavy ≥ 7, light ≤ 3 — never ambiguous.
const TEACHING_MOMENTS: NonNullable<CompareTask["teachingMoments"]> = [
  {
    id: "rock-feather",
    title: "Heavier and Lighter",
    left: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.rock, "gold") },
    right: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.feather, "sky") },
    narration: "The rock is heavier. The feather is lighter.",
  },
  {
    id: "watermelon-apple",
    title: "Which Pushes Down More?",
    left: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.watermelon, "leaf") },
    right: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.apple, "rose") },
    narration: "The watermelon is heavier. The apple is lighter.",
  },
  {
    id: "backpack-feather",
    title: "Heavy or Light?",
    left: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.backpack, "violet") },
    right: { ...toWeek2MassCompareObject(WEEK2_MASS_OBJECTS.feather, "teal") },
    narration: "The backpack is heavier. The feather is lighter.",
  },
];

function buildIntroTask(): CompareTask {
  return {
    kind: "measurementCompare",
    scene: "intro",
    prompt: "Welcome to Balance Basin!",
    speakText:
      "Welcome to Balance Basin! Today we're going to discover which things are heavy and which things are light. When something is heavier, it pushes down more. When something is lighter, it stays higher. Let's look carefully and spot the heavy objects!",
    badgeLabel: "Meazurex Mission",
    introIcon: "⚖️",
    introBody: [
      "A giant golden scale is wobbling at Balance Basin!",
      "When something is heavier, it pushes down. When something is lighter, it stays up high.",
      "Let's spot the heavy and light objects.",
    ],
    objects: [],
    teachingMoments: TEACHING_MOMENTS,
    correctOptionId: "continue",
    feedback: { correct: "Let's start comparing!", wrong: "Let's get ready." },
  };
}

// A heavy + a light object → guaranteed clear difference, no repeat of last set.
function pickPair(memory: LessonMemory): [MObj, MObj] {
  let heavy = choose(WEEK2_HEAVY_OBJECTS);
  let light = choose(WEEK2_LIGHT_OBJECTS);
  let guard = 0;
  while (`${heavy.id}-${light.id}` === memory.lastSetId && guard++ < 20) {
    heavy = choose(WEEK2_HEAVY_OBJECTS);
    light = choose(WEEK2_LIGHT_OBJECTS);
  }
  memory.lastSetId = `${heavy.id}-${light.id}`;
  const acc = shuffle(ACCENTS);
  return [toWeek2MassCompareObject(heavy, acc[0]!), toWeek2MassCompareObject(light, acc[1]!)];
}

// Activity A — Which is heavier?
function buildHeavierTask(memory: LessonMemory): CompareTask {
  const [heavy, light] = pickPair(memory);
  return {
    kind: "measurementCompare", scene: "pair", targetMode: "heavier",
    prompt: "Which is heavier?", speakText: "Which is heavier?", badgeLabel: "Which Is Heavier?",
    objects: shuffle([heavy, light]), correctOptionId: heavy.id,
    feedback: { correct: choose(["Great spotting!", "That's heavier!", "Excellent!"]), wrong: "Look carefully at the scale." },
  };
}

// Activity B — Which is lighter?
function buildLighterTask(memory: LessonMemory): CompareTask {
  const [heavy, light] = pickPair(memory);
  return {
    kind: "measurementCompare", scene: "pair", targetMode: "lighter",
    prompt: "Which is lighter?", speakText: "Which is lighter?", badgeLabel: "Which Is Lighter?",
    objects: shuffle([heavy, light]), correctOptionId: light.id,
    feedback: { correct: choose(["You found the lighter object!", "Nice work!"]), wrong: "Look carefully at the scale." },
  };
}

// Activity C — Heavy or Light Sort: drop one object into the right basket.
function buildSortTask(memory: LessonMemory): CompareTask {
  const fromHeavy = Math.random() < 0.5;
  const pool = fromHeavy ? WEEK2_SORT_HEAVY_OBJECTS : WEEK2_SORT_LIGHT_OBJECTS;
  let thing = choose(pool);
  let guard = 0;
  while (thing.id === memory.lastSetId && guard++ < 20) thing = choose(pool);
  memory.lastSetId = thing.id;
  const correctBin = fromHeavy ? "heavy" : "light";

  return {
    kind: "measurementCompare", scene: "sort",
    prompt: "Is it heavy or light?", speakText: `Is the ${thing.label.toLowerCase()} heavy or light?`,
    badgeLabel: "Heavy or Light Sort",
    objects: [toWeek2MassCompareObject(thing, choose(ACCENTS))],
    bins: [
      { id: "heavy", label: "Heavy", icon: "🪨" },
      { id: "light", label: "Light", icon: "🪶" },
    ],
    correctOptionId: correctBin,
    feedback: { correct: choose(["Great sorting!", "Excellent!"]), wrong: "Look carefully — does it push down or stay up?" },
  };
}

// Activity D — How can you tell it is heavier? (a method question, AC9MFM01 "explain how they know")
function buildHowDoYouKnowTask(): PracticeTask {
  const [heavy, light] = choose(SIZE_TRAP_PAIRS);
  const heavyOnLeft = Math.random() < 0.5;
  const name = heavy.label.toLowerCase();
  return {
    kind: "balanceScale",
    prompt: `How can you tell the ${name} is heavier?`,
    speakText: `The ${name} and the ${light.label.toLowerCase()} are on the scale. How can you tell the ${name} is heavier?`,
    badgeLabel: "How Do You Know?",
    leftItems: [toWeek2BalanceItem(heavyOnLeft ? heavy : light, "-L")],
    rightItems: [toWeek2BalanceItem(heavyOnLeft ? light : heavy, "-R")],
    target: "right",
    supply: { mode: "shelf", items: [] },
    fixActions: shuffle([
      { id: "down", label: "Its side went down", icon: "⬇️" },
      { id: "up", label: "Its side went up", icon: "⬆️" },
      { id: "bigger", label: "It looks bigger", icon: "🔍" },
    ]),
    correctFixId: "down",
    feedback: { correct: "Yes! The heavier side goes down.", wrong: "Look at the scale. The heavier side goes down." },
  };
}

export function generatePrepMeasurelandsWeek2Lesson1Task(
  lessonId: string,
  _difficulty: Difficulty,
): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }

  const rotation = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;

  if (rotation === "A") return buildHeavierTask(memory);
  if (rotation === "B") return buildLighterTask(memory);
  if (rotation === "D") return buildHowDoYouKnowTask();
  return buildSortTask(memory);
}

export function resetPrepMeasurelandsWeek2Lesson1TaskSessionState() {
  lessonMemory.clear();
}
