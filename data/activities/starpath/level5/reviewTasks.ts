import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { reflect, rotate, sameShape, translate, type MirrorLine, type Shape } from "./transforms";

// Level 5 Week 8 review items (L5-14): the symmetry and combined-move ideas the Level 5 tests assess.
// Figures are unit tiles on the 8 x 8 grid, tested against a mirror line at x = 4 and a centre at (4, 4).
type TransformTask = Extract<PracticeTask, { kind: "starpathTransform" }>;
const BOUNDS = { x: 8, y: 8 };
const LINE: MirrorLine = { axis: "vertical", at: 4 };
const CENTRE = { x: 4, y: 4 };
const tiles = (cells: Array<[number, number]>): Shape => cells.map(([x, y]) => ({ x, y }));
/** The choices turned round by a step, so the answer's place changes from item to item. */
const turned = <T,>(items: readonly T[], step: number): T[] => items.map((_, index) => items[(index + step) % items.length]!);

/** Two figures for each answer: both symmetries, the mirror only, the half turn only, and neither. */
const SYMMETRY_FIGURES: Shape[] = [
  tiles([[3, 3], [5, 3], [4, 4], [3, 5], [5, 5]]),
  tiles([[4, 3], [4, 4], [4, 5], [3, 4], [5, 4]]),
  tiles([[4, 3], [4, 4], [4, 5], [3, 5], [5, 5]]),
  tiles([[3, 3], [4, 3], [5, 3], [3, 4], [5, 4]]),
  tiles([[3, 5], [4, 5], [4, 4], [4, 3], [5, 3]]),
  tiles([[3, 3], [3, 4], [4, 4], [5, 4], [5, 5]]),
  tiles([[3, 3], [3, 4], [3, 5], [4, 3]]),
  tiles([[3, 3], [4, 3], [5, 3], [5, 4]]),
];
const SYMMETRY_ANSWERS = ["The mirror line and the half turn", "The mirror line only", "The half turn only", "Neither"] as const;

/** Which of the two symmetries a figure has, by testing each: the whole figure must land on itself. */
export function symmetriesOf(shape: Shape): (typeof SYMMETRY_ANSWERS)[number] {
  const mirror = sameShape(reflect(shape, LINE), shape);
  const turn = sameShape(rotate(shape, CENTRE, 180), shape);
  return SYMMETRY_ANSWERS[mirror && turn ? 0 : mirror ? 1 : turn ? 2 : 3];
}

export function symmetryTask(round: number, target: number): TransformTask {
  const shape = SYMMETRY_FIGURES[round % SYMMETRY_FIGURES.length]!;
  const answer = symmetriesOf(shape);
  const options = turned(SYMMETRY_ANSWERS.map((label, index) => ({ id: `s${index}`, label })), Math.floor(round / 2) + round);
  return {
    kind: "starpathTransform", mode: "symmetry", render: "options", target, bounds: BOUNDS,
    shape, line: LINE, centre: CENTRE, options, correctOptionIds: [options.find((option) => option.label === answer)!.id],
    prompt: "Which symmetries does this shape have?",
    speakText: "Test the mirror line: does the whole shape flip onto itself? Then test a half turn about the dot: does it turn onto itself?",
    feedback: {
      correct: `Correct: ${answer.toLowerCase()}.`,
      wrong: "Test each one on the whole shape: flip it in the line, then turn it half way about the dot. It must land exactly on itself.",
    },
  };
}

/**
 * Two ways to reach one image. A figure that matches itself across its own upright middle flips onto
 * the same image a slide gives; one that matches itself across its own flat middle flips onto the same
 * image a half turn gives.
 */
const TWO_WAY_FIGURES: Array<{ shape: Shape; other: string }> = [
  { shape: tiles([[1, 2], [2, 2], [3, 2], [2, 3], [2, 4]]), other: "a slide 4 right" },
  { shape: tiles([[1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [2, 6]]), other: "a slide 4 right" },
  { shape: tiles([[1, 3], [1, 4], [1, 5], [2, 4], [3, 4]]), other: "a half turn about the dot" },
  { shape: tiles([[1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [2, 4], [3, 4]]), other: "a half turn about the dot" },
];

/** Where the second move sends the figure, so the image is checked to be the flip as well. */
export function secondMoveImage(shape: Shape, other: string): Shape {
  return other.startsWith("a slide") ? translate(shape, 4, 0) : rotate(shape, CENTRE, 180);
}

export function twoWaysTask(round: number, target: number): TransformTask {
  const { shape, other } = TWO_WAY_FIGURES[round % TWO_WAY_FIGURES.length]!;
  const image = reflect(shape, LINE);
  const usesTurn = other.includes("turn");
  const labels = [`A flip in the line, or ${other}`, "Only a flip in the line", `Only ${other}`];
  const options = turned(labels.map((label, index) => ({ id: `w${index}`, label })), round + Math.floor(round / 4));
  return {
    kind: "starpathTransform", mode: "twoWays", render: "options", target, bounds: BOUNDS,
    shape, image, line: LINE, ...(usesTurn ? { centre: CENTRE } : {}), options, correctOptionIds: ["w0"],
    prompt: "Which moves take the blue shape onto the purple image?",
    speakText: `Try a flip in the line. Then try ${other}. Does each one put the shape exactly on the purple image?`,
    feedback: {
      correct: `Correct: both work. The shape matches itself across its middle, so ${other} lands where the flip does.`,
      wrong: `Test both moves on the whole shape: a flip in the line, and ${other}. Both land on the purple image.`,
    },
  };
}
