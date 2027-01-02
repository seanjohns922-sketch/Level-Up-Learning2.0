import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 1 · Week 5 · Lesson 3 — "Month Explorer" ──
// AC9M1M03: months form a year, repeat in the same order, and sequence around
// from December back to January.
//   A — What Comes Next?      (next month)
//   B — Build the Year Trail  (order 4 connected months)
//   C — Find the Missing Month (fill the gap in a month sequence)

type WeekTask = Extract<PracticeTask, { kind: "weekCycle" }>;
type MonthCard = { id: string; label: string; imageSrc: string };

function monthImageSrc(file: string) {
  return `/images/measurelands/months-3d/${file}.png`;
}

export const YEAR1_MEASURELANDS_MONTHS: MonthCard[] = [
  { id: "jan", label: "January", imageSrc: monthImageSrc("january") },
  { id: "feb", label: "February", imageSrc: monthImageSrc("february") },
  { id: "mar", label: "March", imageSrc: monthImageSrc("march") },
  { id: "apr", label: "April", imageSrc: monthImageSrc("april") },
  { id: "may", label: "May", imageSrc: monthImageSrc("may") },
  { id: "jun", label: "June", imageSrc: monthImageSrc("june") },
  { id: "jul", label: "July", imageSrc: monthImageSrc("july") },
  { id: "aug", label: "August", imageSrc: monthImageSrc("august") },
  { id: "sep", label: "September", imageSrc: monthImageSrc("september") },
  { id: "oct", label: "October", imageSrc: monthImageSrc("october") },
  { id: "nov", label: "November", imageSrc: monthImageSrc("november") },
  { id: "dec", label: "December", imageSrc: monthImageSrc("december") },
];

const MONTH_IDS = YEAR1_MEASURELANDS_MONTHS.map((month) => month.id);

type LessonMemory = { introShown: boolean; cursor: number; lastStart: number | null };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"A" | "B" | "C"> = ["A", "B", "C", "A", "C", "B"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastStart: null };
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

function monthAt(index: number): MonthCard {
  return YEAR1_MEASURELANDS_MONTHS[((index % 12) + 12) % 12]!;
}

const toCard = (month: MonthCard) => ({ id: month.id, label: month.label, imageSrc: month.imageSrc });

function distinctMonths(indices: number[]): MonthCard[] {
  const seen = new Set<string>();
  const months: MonthCard[] = [];
  for (const index of indices) {
    const month = monthAt(index);
    if (seen.has(month.id)) continue;
    seen.add(month.id);
    months.push(month);
  }
  return months;
}

function chooseStart(memory: LessonMemory, maxStart: number) {
  const pool = Array.from({ length: maxStart + 1 }, (_, index) => index).filter((value) => value !== memory.lastStart);
  const picked = pool[randInt(pool.length)] ?? 0;
  memory.lastStart = picked;
  return picked;
}

function buildIntroTask(): WeekTask {
  return {
    kind: "weekCycle",
    scene: "intro",
    prompt: "Months make a year.",
    speakText:
      "Professor Gauge says there are 12 months in every year. The months always repeat in the same order. When December ends, a new year begins with January again.",
    badgeLabel: "Professor Gauge",
    introTitle: "Month Explorer",
    introBody: [
      "There are 12 months in every year.",
      "Months repeat in the same order every year.",
      "After December, January begins a new year.",
    ],
    introVisual: "monthCycle",
    teachingDays: YEAR1_MEASURELANDS_MONTHS.map(toCard),
    feedback: { correct: "Let's explore the months!", wrong: "Look at the year trail. The months always repeat in the same order." },
  };
}

function buildNextMonthTask(memory: LessonMemory, forceIndex?: number): WeekTask {
  const index = typeof forceIndex === "number" ? forceIndex : chooseStart(memory, 11);
  const current = monthAt(index);
  const answer = monthAt(index + 1);
  const distractors = distinctMonths([index - 1, index + 2]).filter((month) => month.id !== answer.id);
  return {
    kind: "weekCycle",
    scene: "next",
    prompt: "What comes next?",
    speakText: `What month comes after ${current.label}?`,
    badgeLabel: "What Comes Next?",
    sequence: [toCard(current)],
    choices: shuffle([toCard(answer), ...distractors.map(toCard)]),
    correctOptionId: answer.id,
    feedback: { correct: "Yes — the months keep going in the same order.", wrong: `${current.label} comes before ${answer.label}. Say the months in order to find what comes next.` },
  };
}

function buildYearTrailTask(memory: LessonMemory): WeekTask {
  const length = memory.cursor <= 2 ? 3 : 4;
  const start = chooseStart(memory, 12 - length);
  const months = Array.from({ length }, (_, offset) => monthAt(start + offset));
  return {
    kind: "weekCycle",
    scene: "build",
    prompt: "Build the year trail in order.",
    speakText: "Tap the months in order to build the year trail.",
    badgeLabel: "Build the Year Trail",
    items: shuffle(months.map(toCard)),
    orderedIds: months.map((month) => month.id),
    feedback: { correct: "Great sequencing — the months stay in that order every year!", wrong: "Start with the earliest month you can see, then keep moving forward through the year." },
  };
}

function buildMissingMonthTask(memory: LessonMemory, forceStart?: number, forceGap?: number): WeekTask {
  const length = memory.cursor <= 4 ? 3 : 4;
  const start = typeof forceStart === "number" ? forceStart : chooseStart(memory, 12 - length);
  const sequence = Array.from({ length }, (_, offset) => monthAt(start + offset));
  const gap = typeof forceGap === "number" ? forceGap : randInt(length);
  const missing = sequence[gap]!;
  const strip = sequence.map((month, index) => (index === gap ? null : toCard(month)));
  const distractors = distinctMonths([
    start - 1,
    start + length,
    YEAR1_MEASURELANDS_MONTHS.findIndex((month) => month.id === missing.id) - 2,
    YEAR1_MEASURELANDS_MONTHS.findIndex((month) => month.id === missing.id) + 2,
  ]).filter((month) => month.id !== missing.id).slice(0, 2);
  // A gap at the end of the trail asks what comes next, and at the start what comes before (LATER-107):
  // only a gap between two months is "missing".
  const ask = gap === length - 1
    ? { prompt: "Which month comes next?", speakText: "Look at the months. Which month comes next?", badgeLabel: "Next Month", correct: "Yes, that month comes next!", wrong: `Say the year trail in order: which month comes after ${sequence[gap - 1]!.label}?` }
    : gap === 0
      ? { prompt: "Which month comes just before?", speakText: "Look at the months. Which month comes just before them?", badgeLabel: "Month Before", correct: "Yes, that month comes just before!", wrong: `Say the year trail in order: which month comes just before ${sequence[1]!.label}?` }
      : { prompt: "Find the missing month.", speakText: "Look at the months. Which month is missing?", badgeLabel: "Missing Month", correct: "You found the missing month!", wrong: "Look at the months before and after the gap, then say the year trail in order." };
  return {
    kind: "weekCycle",
    scene: "missing",
    prompt: ask.prompt,
    speakText: ask.speakText,
    badgeLabel: ask.badgeLabel,
    strip,
    choices: shuffle([toCard(missing), ...distractors.map(toCard)]),
    correctOptionId: missing.id,
    feedback: { correct: ask.correct, wrong: ask.wrong },
  };
}

export function generateY1MeasurelandsWeek5Lesson3Task(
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
  if (rotation === "A") return buildNextMonthTask(memory);
  if (rotation === "B") return buildYearTrailTask(memory);
  return buildMissingMonthTask(memory);
}

export function resetY1MeasurelandsWeek5Lesson3TaskSessionState() {
  lessonMemory.clear();
}

export function buildY1MeasurelandsWeek5Lesson3QuizTasks(): PracticeTask[] {
  const seed: LessonMemory = { introShown: true, cursor: 0, lastStart: null };
  // Random months each build (January to April every time was learnt by heart); the last item keeps
  // the December to January wrap.
  const [firstNext, secondNext] = shuffle(Array.from({ length: 11 }, (_, index) => index));
  const trail = randInt(9);
  const trailMonths = [0, 1, 2, 3].map((offset) => monthAt(trail + offset));
  return [
    buildNextMonthTask(seed, firstNext),
    buildNextMonthTask(seed, secondNext),
    buildMissingMonthTask(seed, randInt(9), 1 + randInt(2)),
    {
      kind: "weekCycle",
      scene: "build",
      prompt: "Put the months in order.",
      speakText: "Put the months in order.",
      badgeLabel: "Build the Year Trail",
      items: shuffle(trailMonths.map(toCard)),
      orderedIds: trailMonths.map((month) => month.id),
      feedback: { correct: `${trailMonths.map((month) => month.label).join(", ")}!`, wrong: "Put the months in their usual order." },
    },
    buildNextMonthTask(seed, 11), // December -> January
  ];
}
