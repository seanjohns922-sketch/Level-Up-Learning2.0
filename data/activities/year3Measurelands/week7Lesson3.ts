import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { drawWithoutRepeats } from "./quizDraw";

// ── Measurelands · Level 3 · Week 7 · Lesson 3 — "Right Angle Practice": order these angles (AC9M3M05) ──
// Lesson 2 compares one angle with a right angle and orders three. This lesson orders the angles
// themselves, whichever way they face and however long their lines:
//   A. four angles: one smaller than a right angle, a right angle, one larger, and a straight angle
//   B. three angles where two are on the same side of a right angle, so the child compares the turns,
//      not just "smaller or larger than a right angle"

type AngleTask = Extract<PracticeTask, { kind: "angleQuest" }>;
type Figure = NonNullable<AngleTask["figures"]>[number];

type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"four" | "close"> = ["four", "close", "four", "close"];

let figureId = 0;
const randRange = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

/**
 * An angle of `turn` degrees facing any way that keeps both lines above its point (the drawing has
 * no room below it). A long line on a small turn and a short line on a big one, now and then, so the
 * line length never tells the order.
 */
function figure(turn: number): Figure {
  const long = randRange(0, 1) === 0;
  return { id: `o${figureId++}`, kind: "angle", turn, rot: randRange(0, Math.max(0, 180 - turn)), arm1: long ? randRange(95, 110) : randRange(70, 85), arm2: long ? randRange(90, 110) : randRange(70, 85) };
}

/** Each angle gets a letter in the order it is drawn, so the answer can name every one apart. */
export function letterAngles(figures: Figure[]): Figure[] {
  return figures.map((figure, index) => ({ ...figure, label: String.fromCharCode(65 + index) }));
}

function orderTask(figures: Figure[], speakText: string): AngleTask {
  return {
    kind: "angleQuest",
    scene: "order",
    prompt: "Order these angles from the smallest turn to the largest.",
    speakText,
    badgeLabel: "Order These Angles",
    figures: letterAngles(shuffle(figures)),
    feedback: {
      correct: "Good ordering — smallest turn to largest, whichever way they face!",
      wrong: "Compare how far each angle opens, not which way it faces or how long its lines are. Start with the smallest turn.",
    },
  };
}

function buildIntroTask(): AngleTask {
  return {
    kind: "angleQuest",
    scene: "intro",
    prompt: "Order angles by how much they turn.",
    speakText:
      "Professor Gauge says: an angle can face any way and its lines can be long or short. To order angles, look only at how far each one opens. A right angle is a good one to compare with.",
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's order!", wrong: "Let's order!" },
  };
}

// Activity A — four angles, one of each kind of turn a Year 3 child compares.
export function buildOrderFourTask(): AngleTask {
  return orderTask([figure(randRange(30, 70)), figure(90), figure(randRange(115, 155)), figure(180)], "Look at how much each angle opens. Tap them from the smallest turn to the largest.");
}

// Activity B — two angles on the same side of a right angle, at least 30 degrees apart, and one on the other.
export function buildOrderCloseTask(): AngleTask {
  const small = randRange(0, 1) === 0;
  const pair = small ? [randRange(25, 45), randRange(70, 80)] : [randRange(100, 120), randRange(150, 170)];
  const other = small ? randRange(120, 160) : randRange(30, 60);
  return orderTask([...pair, other].map(figure), "Two of these angles are close. Compare how far each one opens, then tap them from the smallest turn to the largest.");
}

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY3MeasurelandsWeek7Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) { memory.introShown = true; return buildIntroTask(); }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  return activity === "four" ? buildOrderFourTask() : buildOrderCloseTask();
}

export function resetY3MeasurelandsWeek7Lesson3TaskSessionState() { lessonMemory.clear(); }

export function buildY3MeasurelandsWeek7Lesson3QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => [buildOrderFourTask(), buildOrderCloseTask(), buildOrderFourTask(), buildOrderCloseTask(), buildOrderFourTask()]);
}
