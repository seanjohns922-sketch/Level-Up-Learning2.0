import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import {
  buildY4MeasurelandsWeek7Lesson1QuizTasks,
  generateY4MeasurelandsWeek7Lesson1Task,
  resetY4MeasurelandsWeek7Lesson1TaskSessionState,
} from "@/data/activities/year4Measurelands/week7Lesson1";
import { drawWithoutRepeats } from "./quizDraw";

// ── Measurelands · Level 3 · Week 7 · Lesson 1 — "Angles as Turns" (AC9M3M05) ──
// An angle is a measure of turn. The lesson finds the angle (two lines that meet at a point, from
// Level 4's "Meet Angles") and names quarter, half and three-quarter turns: the child turns the
// hand round from the gold start to the purple finish, then names the turn.

type TurnTask = Extract<PracticeTask, { kind: "fractionTurn" }>;
type Turn = "quarter" | "half" | "three-quarter";

const TURNS: Turn[] = ["quarter", "half", "three-quarter"];
const STARTS = ["up", "right", "down", "left"] as const;
const TURN_OPTIONS = ["quarter turn", "half turn", "three-quarter turn", "full turn"];
const QUARTERS: Record<Turn, string> = { quarter: "1 quarter", half: "2 quarters", "three-quarter": "3 quarters" };

type LessonMemory = { cursor: number; turns: number };
const lessonMemory = new Map<string, LessonMemory>();
// Level 4's lesson opens with its intro and finds angles; every other task here is a turn.
const ROTATION: Array<"angle" | "turn"> = ["angle", "turn", "turn", "angle", "turn", "turn"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { cursor: 0, turns: Math.floor(Math.random() * 12) };
  lessonMemory.set(lessonId, created);
  return created;
}

/** Turn `index` of twelve: each turn size from each start, the direction alternating, so none repeats soon. */
export function buildY3TurnTask(index: number): TurnTask {
  const turn = TURNS[index % TURNS.length]!;
  const clockwise = Math.floor(index / TURNS.length) % 2 === 0;
  return {
    kind: "fractionTurn",
    scene: "turn",
    turnFraction: turn,
    clockwise,
    startDirection: STARTS[Math.floor(index / TURNS.length) % STARTS.length],
    prompt: `How much ${clockwise ? "clockwise" : "anticlockwise"} turn is shown?`,
    speakText: `Turn the hand from the gold start to the purple finish. How much ${clockwise ? "clockwise" : "anticlockwise"} turn is it?`,
    badgeLabel: "Angles as Turns",
    options: TURN_OPTIONS,
    correctOption: `${turn} turn`,
    feedback: {
      correct: `Yes — ${QUARTERS[turn]} of a full turn is a ${turn} turn.`,
      wrong: `Count the quarter turns from the gold start to the purple finish: ${QUARTERS[turn]} is a ${turn} turn.`,
    },
  };
}

export function generateY3MeasurelandsWeek7Lesson1Task(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  // Level 4's generator shows its intro first, then its find-the-angle tasks.
  if (memory.cursor === 0) {
    memory.cursor += 1;
    return generateY4MeasurelandsWeek7Lesson1Task(lessonId, difficulty);
  }
  const activity = ROTATION[(memory.cursor - 1) % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "angle") return generateY4MeasurelandsWeek7Lesson1Task(lessonId, difficulty);
  memory.turns += 1;
  return buildY3TurnTask(memory.turns);
}

export function resetY3MeasurelandsWeek7Lesson1TaskSessionState() {
  lessonMemory.clear();
  resetY4MeasurelandsWeek7Lesson1TaskSessionState();
}

/** Two "find the angle" tasks and three turns (one of each size), in a new order each attempt. */
export function buildY3MeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  return drawWithoutRepeats(() => {
    const angles = buildY4MeasurelandsWeek7Lesson1QuizTasks().slice(0, 2);
    const first = Math.floor(Math.random() * 12);
    const turns = [0, 5, 10].map((offset) => buildY3TurnTask(first + offset));
    return [angles[0]!, turns[0]!, angles[1]!, turns[1]!, turns[2]!];
  });
}
