import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { WEEK5_DAYS, type DayOfWeek } from "@/data/activities/prepMeasurelands/week5Days";
import { dayById, flagTask, sideSortTask, sideTrainTask, threeDaysTask, type Week7Side } from "@/data/activities/prepMeasurelands/week7Calendar";

// ── Measurelands · Ground Level · Week 7 · Lesson 2 — "Yesterday and Tomorrow" ──
// Foundation calendar concepts (AC9MFM02): yesterday is the day before today and tomorrow is the
// day after. Every question names today ("Today is Thursday."), so the child works the answer out
// from the order of the days. Five kinds, in turn:
//   Find Yesterday · Find Tomorrow (week train) · Flag the Day (calendar train, star on today)
//   Yesterday or Tomorrow? (sort a named day) · Yesterday, Today, Tomorrow (order three days)

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type Kind = "yesterday" | "tomorrow" | "flag" | "sort" | "order";

type LessonMemory = { introShown: boolean; cursor: number; lastTodayId: string | null };

const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Kind[] = ["yesterday", "tomorrow", "flag", "sort", "order"];
// Three days in order never run from Sunday across to Monday.
const ORDER_TODAYS = WEEK5_DAYS.filter((day) => day.dayIndex >= 1 && day.dayIndex <= 5);

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastTodayId: null };
  lessonMemory.set(lessonId, created);
  return created;
}

function choose<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/** A new "today" each question, never the one before. */
function pickToday(memory: LessonMemory, pool: readonly DayOfWeek[] = WEEK5_DAYS): DayOfWeek {
  const today = choose(pool.filter((day) => day.id !== memory.lastTodayId));
  memory.lastTodayId = today.id;
  return today;
}

const randomSide = (): Week7Side => (Math.random() < 0.5 ? "yesterday" : "tomorrow");

function buildIntroTask(): CompareTask {
  return {
    kind: "measurementCompare",
    scene: "intro",
    prompt: "Let's learn yesterday and tomorrow!",
    speakText: "Professor Gauge says the day before today is yesterday. The day after today is tomorrow. If today is Tuesday, yesterday was Monday and tomorrow will be Wednesday.",
    badgeLabel: "Professor Gauge",
    introIcon: "",
    introBody: [
      "The day before today is yesterday.",
      "The day after today is tomorrow.",
      "If today is Tuesday, yesterday was Monday.",
      "And tomorrow will be Wednesday!",
    ],
    objects: [],
    correctOptionId: "continue",
    feedback: { correct: "Let's begin!", wrong: "Let's get ready." },
  };
}

function buildTask(kind: Kind, memory: LessonMemory, tag: string): CompareTask {
  switch (kind) {
    case "yesterday": return sideTrainTask(pickToday(memory), "yesterday", tag, Math.random);
    case "tomorrow": return sideTrainTask(pickToday(memory), "tomorrow", tag, Math.random);
    case "flag": return flagTask(pickToday(memory), randomSide(), tag);
    case "sort": return sideSortTask(pickToday(memory), randomSide(), tag);
    case "order": return threeDaysTask(pickToday(memory, ORDER_TODAYS), tag, Math.random);
  }
}

/** Five questions, one of each kind, on different days. Week 7 Lesson 3 asks before/after Monday,
 *  Sunday, Thursday and Saturday, so none of these repeats it. */
export function buildMeasurelandsWeek7Lesson2QuizTasks(): PracticeTask[] {
  return [
    sideTrainTask(dayById("wednesday"), "yesterday", "q1", Math.random, [dayById("friday"), dayById("sunday")]),
    sideTrainTask(dayById("friday"), "tomorrow", "q2", Math.random, [dayById("tuesday"), dayById("thursday")]),
    flagTask(dayById("monday"), "yesterday", "q3"),
    sideSortTask(dayById("thursday"), "tomorrow", "q4"),
    threeDaysTask(dayById("saturday"), "q5", Math.random),
  ];
}

export function generatePrepMeasurelandsWeek7Lesson2Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const kind = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  return buildTask(kind, memory, "c");
}

export function resetPrepMeasurelandsWeek7Lesson2TaskSessionState() {
  lessonMemory.clear();
}
