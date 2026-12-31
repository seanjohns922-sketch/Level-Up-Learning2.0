import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { shuffled } from "@/data/activities/year2Measurelands/quizUtils";

type Task = Extract<PracticeTask, { kind: "fractionTurn" }>;
type Memory = { cursor: number };
const memory = new Map<string, Memory>();
const OPTIONS = ["one half", "one quarter", "one eighth", "not equal parts"];
const NAMES = { 2: "one half", 4: "one quarter", 8: "one eighth" } as const;
const LOOK_SPEECH = "Look at the parts of this whole. One part is shaded. Are the parts equal? Count the parts. What fraction is shaded?";

/** A whole cut into equal parts, one part shaded. */
function equalParts(parts: 2 | 4 | 8): Task {
  return {
    kind: "fractionTurn",
    scene: "fraction",
    parts,
    shadedParts: 1,
    prompt: "Look at the parts of this whole. What fraction is shaded?",
    speakText: LOOK_SPEECH,
    badgeLabel: "Equal Parts",
    options: OPTIONS,
    correctOption: NAMES[parts],
    feedback: { correct: "Correct. Every part is equal.", wrong: `Count ${parts} equal parts in the whole.` },
  };
}

/**
 * The unequal wholes (L2-ML-01). The shaded part is 2 fifths and 4 tenths of the whole: never a
 * unit fraction and never a choice, so "not equal parts" is the only right answer
 * (scripts/audit-measurelands-level2-lessons.ts proves it for every item).
 */
export const UNEQUAL_WHOLES = { two: [2, 3], four: [4, 1, 3, 2] } as const;

/** A whole cut into parts that are NOT the same size (L2-ML-01): "not equal parts" is the answer. */
function unequalParts(parts: 2 | 4, sizes: readonly number[]): Task {
  return {
    kind: "fractionTurn",
    scene: "fraction",
    parts,
    sizes: [...sizes],
    shadedParts: 1,
    prompt: "Look at the parts of this whole. What fraction is shaded?",
    speakText: LOOK_SPEECH,
    badgeLabel: "Equal Parts",
    options: OPTIONS,
    correctOption: "not equal parts",
    feedback: { correct: "Correct. The parts are different sizes, so they are not halves, quarters or eighths.", wrong: "Look at the size of each part. Halves, quarters and eighths are always equal parts." },
  };
}

/** An everyday whole (L2-ML-01): a pizza cut into equal slices, one with pepperoni. */
function pizza(parts: 4 | 8): Task {
  return {
    kind: "fractionTurn",
    scene: "fraction",
    parts,
    picture: "pizza",
    shadedParts: 1,
    prompt: "This pizza is cut into equal slices. One slice has pepperoni. What fraction of the pizza is that slice?",
    speakText: "This pizza is cut into equal slices. One slice has pepperoni. Count the slices. What fraction of the pizza is that slice?",
    badgeLabel: "Pizza Slices",
    options: OPTIONS,
    correctOption: NAMES[parts],
    feedback: { correct: `Correct. 1 of ${parts} equal slices is ${NAMES[parts]}.`, wrong: `Count the ${parts} equal slices. One slice is 1 of ${parts}.` },
  };
}

/** Shade a fraction by tapping slices (L2-ML-01). One quarter of 8 slices is 2 of them. */
function shade(parts: 4 | 8, fraction: "one quarter" | "one half"): Task {
  const shadeTarget = parts / (fraction === "one half" ? 2 : 4);
  const each = `${shadeTarget} ${shadeTarget === 1 ? "slice" : "slices"}`;
  const part = fraction === "one half" ? "1 half" : "1 quarter";
  return {
    kind: "fractionTurn",
    scene: "shade",
    parts,
    picture: "pizza",
    shadeTarget,
    prompt: `Put pepperoni on ${fraction} of this pizza. Tap the slices.`,
    speakText: `This pizza is cut into ${parts} equal slices. Put pepperoni on ${fraction} of the pizza. Tap the slices, then press Check.`,
    badgeLabel: "Shade a Fraction",
    options: [],
    correctOption: `${shadeTarget} of ${parts} slices`,
    feedback: {
      correct: `Correct. ${shadeTarget} of ${parts} equal slices is ${fraction}.`,
      wrong: `${fraction === "one half" ? "One half is 1 of 2" : "One quarter is 1 of 4"} equal parts. ${parts} slices: ${part} is ${each}.`,
    },
  };
}

/** The lesson's pictures, in the order they come round: equal, unequal, pizza and shading mixed. */
const LESSON: Array<() => Task> = [
  () => equalParts(2),
  () => unequalParts(2, UNEQUAL_WHOLES.two),
  () => equalParts(4),
  () => pizza(4),
  () => shade(4, "one quarter"),
  () => equalParts(8),
  () => unequalParts(4, UNEQUAL_WHOLES.four),
  () => pizza(8),
  () => shade(8, "one quarter"),
  () => shade(4, "one half"),
];

export function generateY2MeasurelandsWeek5Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const state = memory.get(lessonId) ?? { cursor: 0 };
  memory.set(lessonId, state);
  const task = LESSON[state.cursor % LESSON.length]!();
  state.cursor += 1;
  return task;
}

export function resetY2MeasurelandsWeek5Lesson3TaskSessionState() { memory.clear(); }
export function buildY2MeasurelandsWeek5Lesson3QuizTasks(): PracticeTask[] {
  // Five different pictures each attempt: two equal wholes, an unequal whole, a pizza and a shading step.
  const equal = shuffled([equalParts(2), equalParts(4), equalParts(8)]).slice(0, 2);
  const unequal = shuffled([unequalParts(2, UNEQUAL_WHOLES.two), unequalParts(4, UNEQUAL_WHOLES.four)])[0]!;
  const slices = shuffled([pizza(4), pizza(8)])[0]!;
  const shading = shuffled([shade(4, "one quarter"), shade(8, "one quarter")])[0]!;
  return shuffled([...equal, unequal, slices, shading]);
}
