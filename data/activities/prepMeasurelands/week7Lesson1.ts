import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { WEEK5_DAYS, type DayOfWeek } from "@/data/activities/prepMeasurelands/week5Days";
import { ACTIVITY_BY_ID, type DayActivity } from "@/data/activities/prepMeasurelands/week6TimesOfDay";
import { WEEK7_ACCENTS, dayById, todaySchoolTask, todaySortTask, todayStopTask, todayTrainTask } from "@/data/activities/prepMeasurelands/week7Calendar";

// ── Measurelands · Ground Level · Week 7 · Lesson 1 — "Today" ──
// Foundation calendar concepts (AC9MFM02): name today and connect it to the week and to the day's
// events. Every question names the day ("Today is Tuesday."), so the child reasons with day names.
// Five kinds, in turn:
//   Today or Another Day? (sort) · Find Today (week train) · Is Today a School Day? (sort)
//   Build My Day (order today's routine) · Which Day Is Today? (week train, school or weekend stop)

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type MObj = CompareTask["objects"][number];
type Accent = MObj["accent"];
type Kind = "sort" | "train" | "school" | "routine" | "stop";

type LessonMemory = { introShown: boolean; cursor: number; lastTodayId: string | null };

const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Kind[] = ["sort", "train", "school", "routine", "stop"];

// Today's routine (one event per part of the day) — reuses the Week 6 scenes.
const ROUTINE: DayActivity[] = [ACTIVITY_BY_ID.breakfast!, ACTIVITY_BY_ID.lunch!, ACTIVITY_BY_ID.dinner!, ACTIVITY_BY_ID.sleeping!];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastTodayId: null };
  lessonMemory.set(lessonId, created);
  return created;
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

function choose<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/** A new "today" each question, never the one before. */
function pickToday(memory: LessonMemory): DayOfWeek {
  const today = choose(WEEK5_DAYS.filter((day) => day.id !== memory.lastTodayId));
  memory.lastTodayId = today.id;
  return today;
}

function toRoutineObj(act: DayActivity, accent: Accent, suffix: string): MObj {
  return { id: `${act.id}${suffix}`, label: act.label, icon: "", imageSrc: act.imageSrc, compareValue: ROUTINE.indexOf(act), axis: "timeofday", accent };
}

function buildIntroTask(): CompareTask {
  return {
    kind: "measurementCompare",
    scene: "intro",
    prompt: "Let's talk about today!",
    speakText: "Professor Gauge says today is the day we are in right now. Every day has a name, like Monday or Saturday. Let's find today in the week, and think about what we do today.",
    badgeLabel: "Professor Gauge",
    introIcon: "",
    introBody: [
      "Today is the day we are in right now.",
      "Every day has a name, like Monday or Saturday.",
      "Let's find today and build our day!",
    ],
    objects: [],
    correctOptionId: "continue",
    feedback: { correct: "Let's begin!", wrong: "Let's get ready." },
  };
}

function buildMyDayTask(tag: string): CompareTask {
  const accents = shuffle(WEEK7_ACCENTS);
  const ordered = ROUTINE.map((act, i) => toRoutineObj(act, accents[i]!, `-${tag}${i}`));
  return {
    kind: "measurementCompare",
    scene: "order",
    prompt: "Build my day. Put it in order.",
    speakText: "Build my day. Put what we do today in order, from first to last.",
    badgeLabel: "Build My Day",
    objects: shuffle(ordered),
    orderedIds: ordered.map((o) => o.id),
    correctOptionId: ordered[ordered.length - 1]!.id,
    feedback: { correct: "Perfect — that's my day!", wrong: "Start with what we do first today." },
  };
}

function buildTask(kind: Kind, memory: LessonMemory, tag: string): CompareTask {
  switch (kind) {
    case "sort": {
      const today = pickToday(memory);
      return todaySortTask(today, Math.random() < 0.5 ? today : choose(WEEK5_DAYS.filter((day) => day.id !== today.id)), tag);
    }
    case "train": return todayTrainTask(pickToday(memory), tag, Math.random);
    case "school": return todaySchoolTask(pickToday(memory), tag);
    case "routine": return buildMyDayTask(tag);
    case "stop": return todayStopTask(Math.random() < 0.5, tag, Math.random);
  }
}

/** Five questions, one of each kind, on different days. */
export function buildMeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  return [
    todaySortTask(dayById("tuesday"), dayById("friday"), "q1"),
    todayTrainTask(dayById("thursday"), "q2", Math.random, [dayById("monday"), dayById("saturday")]),
    todaySchoolTask(dayById("sunday"), "q3"),
    buildMyDayTask("q4"),
    todayStopTask(false, "q5", Math.random),
  ];
}

export function generatePrepMeasurelandsWeek7Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const kind = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  return buildTask(kind, memory, "c");
}

export function resetPrepMeasurelandsWeek7Lesson1TaskSessionState() {
  lessonMemory.clear();
}
