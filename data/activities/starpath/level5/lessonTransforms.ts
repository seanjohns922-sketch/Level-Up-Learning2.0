import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { Point } from "./coordinates";
import { SHAPES, inBounds, reflect, reflectPoint, rotate, translate, type MirrorLine, type Shape } from "./transforms";

// Level 5 Starpath Weeks 6-8 lessons and weekly quizzes only. The frozen Level 5 tests import the
// generators in transformTasks.ts, which slide only "2 right, 1 up" or "3 right, 2 up" from (1, 1),
// mirror only in the line x = 3 and turn only a 2 x 2 square about its own corner, so those stay as they
// are. These slide in every direction, mirror in upright and flat lines at different places, and turn
// shapes that look different after every turn, clockwise or anticlockwise, about centres on or off them.

type TransformTask = Extract<PracticeTask, { kind: "starpathTransform" }>;
type Turn = 90 | 180 | 270;

const BOUNDS = { x: 8, y: 8 };

function hash(value: number): number {
  let x = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}
const roll = (seed: number, n: number) => hash(seed) % n;
const pick = <T,>(items: readonly T[], seed: number) => items[roll(seed, items.length)]!;
/** Item `round` of the list, wrapping round, so rounds in a row never repeat it. */
const cycle = <T,>(items: readonly T[], round: number) => items[((round % items.length) + items.length) % items.length]!;
const TURNS = [90, 180, 270] as const;
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swap = roll(seed * 31 + index, index + 1);
    [output[index], output[swap]] = [output[swap]!, output[index]!];
  }
  return output;
}

/** Turned clockwise about a centre by 90, 180 or 270 degrees (270 is a quarter turn anticlockwise). */
const turned = (shape: Shape, centre: Point, deg: Turn): Shape => rotate(shape, centre, deg);

// The L of four ("boot") in its four turns and their mirror images: no turn, flip or slide of one looks
// like a slide of another, so the facing always shows what happened.
const atOrigin = (shape: Shape) => translate(shape, -Math.min(...shape.map((p) => p.x)), -Math.min(...shape.map((p) => p.y)));
const BOOTS: readonly Shape[] = [SHAPES.boot!, ...([90, 180, 270] as const).map((deg) => turned(SHAPES.boot!, { x: 0, y: 0 }, deg))]
  .flatMap((shape) => [shape, reflect(shape, { axis: "vertical", at: 0 })])
  .map(atOrigin);
// Slides may also move shapes with symmetry: a slide keeps the facing whatever the shape.
const SLIDE_SHAPES: readonly Shape[] = [...BOOTS, SHAPES.tee!, SHAPES.ess!, SHAPES.ell!];
const TRIANGLES: readonly Shape[] = [
  [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 2 }],
  [{ x: 0, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 2 }],
  [{ x: 0, y: 1 }, { x: 2, y: 0 }, { x: 2, y: 2 }],
];
const VECTORS: readonly [number, number][] = [[3, 1], [2, -2], [-2, 1], [-3, -1], [1, 3], [4, 0], [0, -3], [-2, 3], [2, 3], [-3, 2]];

function slidePhrase(dx: number, dy: number): string {
  const across = dx > 0 ? `${dx} right` : dx < 0 ? `${-dx} left` : "";
  const up = dy > 0 ? `${dy} up` : dy < 0 ? `${-dy} down` : "";
  return [across, up].filter(Boolean).join(", ");
}
const turnPhrase = (deg: Turn) => (deg === 90 ? "a quarter turn clockwise" : deg === 180 ? "a half turn" : "a quarter turn anticlockwise");

const overlaps = (a: Shape, b: Shape) => a.some((p) => b.some((q) => p.x === q.x && p.y === q.y));
const SPOTS = 81;
/**
 * The shape moved to a spot where it and its image both fit on the grid (tiles also may not sit on their
 * image), trying every spot from a seeded one; null when there is none.
 */
function placeFor(shape: Shape, seed: number, image: (placed: Shape) => Shape, tiles = true): { shape: Shape; image: Shape } | null {
  const first = roll(seed, SPOTS);
  for (let index = 0; index < SPOTS; index += 1) {
    const spot = (first + index) % SPOTS;
    const placed = translate(shape, spot % 9, Math.floor(spot / 9));
    const moved = image(placed);
    if (inBounds(placed, BOUNDS) && inBounds(moved, BOUNDS) && !(tiles && overlaps(placed, moved))) return { shape: placed, image: moved };
  }
  return null;
}

/** A slide by the round's vector, or the next one that fits the shape on the grid. */
function slideFor(shape: Shape, round: number, seed: number, vectors: readonly (readonly [number, number])[] = VECTORS, tiles = true) {
  for (let step = 0; step < vectors.length; step += 1) {
    const [dx, dy] = cycle(vectors, round + step);
    const placed = placeFor(shape, seed, (s) => translate(s, dx, dy), tiles);
    if (placed) return { ...placed, dx, dy };
  }
  throw new Error("[Starpath Level 5] no slide fits the grid");
}

const base = (mode: TransformTask["mode"], render: TransformTask["render"], target: number): Pick<TransformTask, "kind" | "mode" | "render" | "target" | "bounds"> =>
  ({ kind: "starpathTransform", mode, render, target, bounds: BOUNDS });

/** Week 6 Lesson 1: slide the shape by a seeded vector, any direction. The child moves the copy. */
export function translateVariedTask(round: number, target: number): TransformTask {
  const { shape, dx, dy } = slideFor(pick(SLIDE_SHAPES, round + 1), round, round);
  const mark = shape[roll(round + 2, shape.length)]!;
  return {
    ...base("translate", "tap", target), shape, markStart: mark, answer: { x: mark.x + dx, y: mark.y + dy },
    prompt: `Slide the shape ${slidePhrase(dx, dy)}. Tap where the marked corner lands.`,
    speakText: `In a slide, every point moves the same. Move the marked corner ${slidePhrase(dx, dy)}.`,
    feedback: { correct: "Correct — every point slides the same amount.", wrong: `Move every corner ${slidePhrase(dx, dy)} from where it is now.` },
  };
}

/** Week 6 Lesson 1: slide a whole triangle by a seeded vector, any direction. */
export function translateWholeVariedTask(round: number, target: number): TransformTask {
  const { shape, image, dx, dy } = slideFor(pick(TRIANGLES, round + 3), round + 2, round + 5, VECTORS, false);
  return {
    ...base("translate", "tap", target), shape, markStart: shape[0], answer: image[0], expectedShape: image,
    prompt: `Translate the triangle ${slidePhrase(dx, dy)}. Tap all three vertices of its image.`,
    speakText: `Translate the triangle ${slidePhrase(dx, dy)}. Move each vertex the same way, then join them to make the whole image.`,
    feedback: { correct: "All three vertices are correct. The whole triangle keeps its size and shape.", wrong: `Move every vertex ${slidePhrase(dx, dy)}; keep the side lengths and angles unchanged.` },
  };
}

/** Week 6 Lesson 2: how did the shape slide? The choices mix up the two numbers and the directions. */
export function describeVariedTask(round: number, target: number): TransformTask {
  const { shape, image, dx, dy } = slideFor(pick(SLIDE_SHAPES, round + 4), round, round + 1, VECTORS.filter(([x, y]) => x !== 0 && y !== 0 && Math.abs(x) !== Math.abs(y)));
  const choices = shuffled([
    { id: "right", label: slidePhrase(dx, dy) },
    { id: "swapped", label: slidePhrase(Math.sign(dx) * Math.abs(dy), Math.sign(dy) * Math.abs(dx)) },
    { id: "backwards", label: roll(round + 5, 2) ? slidePhrase(-dx, dy) : slidePhrase(dx, -dy) },
  ], round);
  return {
    ...base("describe", "options", target), shape, image, options: choices, correctOptionIds: ["right"],
    prompt: "How did the shape slide to the purple image?",
    speakText: "Compare a corner of the shape with the matching corner of the image. How far across, and how far up or down?",
    feedback: { correct: "Yes — that is how far it slid.", wrong: "Track one corner from the shape to the image: how far across, then how far up or down?" },
  };
}

/** A one-way shape and a flipped or turned copy of it, slid away so the copy does not sit on the shape. */
function notASlidePlaced(shape: Shape, seed: number): { shape: Shape; image: Shape } {
  const flipped = roll(seed, 2) === 0;
  const changed = atOrigin(flipped ? reflect(shape, { axis: roll(seed + 1, 2) ? "vertical" : "horizontal", at: 0 }) : turned(shape, { x: 0, y: 0 }, pick(TURNS, seed + 2)));
  for (let step = 0; step < VECTORS.length; step += 1) {
    const [dx, dy] = cycle(VECTORS, seed + 3 + step);
    const placed = placeFor(shape, seed + 4, (s) => translate(changed, Math.min(...s.map((p) => p.x)) + dx, Math.min(...s.map((p) => p.y)) + dy));
    if (placed) return placed;
  }
  throw new Error("[Starpath Level 5] no room for the flipped or turned copy");
}

/** Week 6 Lessons 2-3: is the purple image a slide of the shape, or has it been flipped or turned? */
export function checkVariedTask(round: number, target: number): TransformTask {
  const slide = roll(round + 6, 2) === 0;
  const boot = pick(BOOTS, round + 8);
  const { shape, image } = slide ? slideFor(boot, round + 7, round + 2) : notASlidePlaced(boot, round);
  return {
    ...base("check", "options", target), shape, image,
    options: shuffled([{ id: "yes", label: "Yes, it is a correct slide" }, { id: "no", label: "No, it is not a slide" }], round), correctOptionIds: [slide ? "yes" : "no"],
    prompt: "Is the purple image a correct slide of the shape?",
    speakText: "A slide keeps the shape facing the same way. If the image is flipped or turned, it is not a slide.",
    feedback: slide
      ? { correct: "Correct — it faces the same way, so it is a slide.", wrong: "Compare the facing: the image faces the same way as the shape, so it is a slide." }
      : { correct: "Correct — the image faces a different way, so it is not a slide.", wrong: "Check the facing: the image has been flipped or turned, so it is not a slide." },
  };
}

/** Week 6 Lesson 3: what a slide changes (only the position) and what it keeps (size, shape and facing). */
export function invariantTask(round: number, target: number): TransformTask {
  const { shape, image, dx, dy } = slideFor(pick(SLIDE_SHAPES, round + 10), round + 9, round + 3);
  const askChanged = roll(round + 11, 2) === 0;
  return {
    ...base("check", "options", target), shape, image,
    options: shuffled(askChanged
      ? [{ id: "right", label: "Only its position" }, { id: "size", label: "Its size and its position" }, { id: "facing", label: "The way it faces and its position" }]
      // Every choice names several properties, so the longest is not the answer (X-ALL-01).
      : [{ id: "right", label: "Its size, its shape and the way it faces" }, { id: "position", label: "Its position, its size and its shape" }, { id: "size", label: "Its size and shape, but not the way it faces" }], round),
    correctOptionIds: ["right"],
    prompt: askChanged ? `The shape slid ${slidePhrase(dx, dy)} to the purple image. What changed?` : `The shape slid ${slidePhrase(dx, dy)} to the purple image. What stayed the same?`,
    speakText: askChanged ? "Compare the shape and its image. What is different after the slide?" : "Compare the shape and its image. What is the same after the slide?",
    feedback: { correct: "Yes — a slide moves the shape but keeps its size, shape and facing.", wrong: "A slide changes only the position. Size, shape and facing stay the same." },
  };
}

/** A mirror line, upright (x = 3 to 5) or flat (y = 3 to 5). */
const mirrorFor = (seed: number): MirrorLine => ({ axis: roll(seed, 2) ? "vertical" : "horizontal", at: 3 + roll(seed + 1, 3) });
const sideOf = (shape: Shape, line: MirrorLine) => shape.every((p) => (line.axis === "vertical" ? p.x : p.y) < line.at) || shape.every((p) => (line.axis === "vertical" ? p.x : p.y) > line.at);

/** A shape on one side of the line whose mirror image also fits on the grid. */
function besideLine(shape: Shape, line: MirrorLine, seed: number): Shape {
  for (let tries = 0; tries < 80; tries += 1) {
    const placed = translate(shape, roll(seed + tries * 5, 8), roll(seed + tries * 5 + 2, 8));
    if (inBounds(placed, BOUNDS) && sideOf(placed, line) && inBounds(reflect(placed, line), BOUNDS)) return placed;
  }
  throw new Error("[Starpath Level 5] no room beside the mirror line");
}

/** Week 7 Lesson 1: reflect the shape in an upright or flat mirror line. The child flips the copy. */
export function reflectVariedTask(round: number, target: number): TransformTask {
  const line = mirrorFor(round);
  const shape = besideLine(pick(BOOTS, round + 1), line, round + 2);
  const mark = shape[roll(round + 3, shape.length)]!;
  return {
    ...base("reflect", "tap", target), shape, line, markStart: mark, answer: reflectPoint(mark, line),
    prompt: "Reflect the shape across the mirror line. Tap where the marked corner lands.",
    speakText: "A reflected point is the same distance from the mirror line, on the other side.",
    feedback: { correct: "Correct — same distance from the line, on the other side.", wrong: "Count how far each corner is from the line, then go the same distance on the other side." },
  };
}

/** Week 7 Lesson 1: reflect a whole triangle in an upright or flat mirror line. */
export function reflectWholeVariedTask(round: number, target: number): TransformTask {
  const line = mirrorFor(round + 4);
  const shape = besideLine(pick(TRIANGLES, round + 5), line, round + 6);
  const expectedShape = reflect(shape, line);
  return {
    ...base("reflect", "tap", target), shape, line, markStart: shape[0], answer: expectedShape[0], expectedShape,
    prompt: "Reflect the triangle across the mirror line. Tap all three vertices of its image.",
    speakText: "Reflect each vertex: the same distance from the mirror line, on the other side. Then join them to make the image.",
    feedback: { correct: "All three vertices are correct. The triangle keeps its size and shape.", wrong: "Reflect every vertex the same distance across the line, on the other side." },
  };
}

/** A centre on one of the shape's own corners, or one or two squares off it. */
function centreFor(shape: Shape, seed: number): Point {
  if (roll(seed, 2) === 0) return shape[roll(seed + 1, shape.length)]!;
  const corner = shape[roll(seed + 2, shape.length)]!;
  const [dx, dy] = pick([[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]] as const, seed + 3);
  return { x: corner.x + dx, y: corner.y + dy };
}

/** A shape and centre whose turned image fits on the grid and does not sit on the shape. */
function turnable(shapes: readonly Shape[], deg: Turn, seed: number): { shape: Shape; centre: Point } {
  for (let tries = 0; tries < 120; tries += 1) {
    const shape = translate(pick(shapes, seed + tries), roll(seed + tries * 3, 7), roll(seed + tries * 3 + 1, 7));
    const centre = centreFor(shape, seed + tries * 11);
    const image = turned(shape, centre, deg);
    if (inBounds(shape, BOUNDS) && inBounds(image, BOUNDS) && inBounds([centre], BOUNDS) && !overlaps(shape, image.filter((p) => p.x !== centre.x || p.y !== centre.y))) return { shape, centre };
  }
  throw new Error("[Starpath Level 5] no room to turn the shape");
}

/** Week 7 Lesson 2: turn an L shape a quarter turn either way, or a half turn, about a centre on or off it. */
export function rotateVariedTask(round: number, target: number): TransformTask {
  const deg = cycle(TURNS, round);
  const { shape, centre } = turnable(BOOTS, deg, round + 1);
  const movers = shape.filter((p) => p.x !== centre.x || p.y !== centre.y);
  const mark = movers[roll(round + 2, movers.length)]!;
  return {
    ...base("rotate", "tap", target), shape, centre, rotation: deg, markStart: mark, answer: turned([mark], centre, deg)[0]!,
    prompt: `Turn the shape ${turnPhrase(deg)} about the centre. Tap where the marked corner lands.`,
    speakText: `Turn every corner ${turnPhrase(deg)} around the centre, keeping the same distance from it.`,
    feedback: { correct: "Correct — turned around the centre.", wrong: `Turn each corner ${turnPhrase(deg)} about the centre; it stays the same distance from the centre.` },
  };
}

/** Week 7 Lesson 2: turn a whole triangle about a centre off the triangle. */
export function rotateWholeVariedTask(round: number, target: number): TransformTask {
  const deg = cycle(TURNS, round + 1);
  const { shape, centre } = turnable(TRIANGLES, deg, round + 4);
  const expectedShape = turned(shape, centre, deg);
  return {
    ...base("rotate", "tap", target), shape, centre, rotation: deg, markStart: shape[0], answer: expectedShape[0], expectedShape,
    prompt: `Rotate the triangle ${turnPhrase(deg)} around the marked centre. Tap all three vertices of its image.`,
    speakText: `Turn each vertex ${turnPhrase(deg)} around the centre, keeping its distance from the centre. Then join them to make the image.`,
    feedback: { correct: "All three vertices are correct. The triangle keeps its size and shape.", wrong: `Turn every vertex ${turnPhrase(deg)} about the centre, keeping the same distance from it.` },
  };
}

/** Week 7 Lesson 3: slide, flip or turn? Upright and flat mirrors, quarter and half turns, slides in any direction. */
export function compareVariedTask(round: number, target: number): TransformTask {
  const kind = round % 3;
  const line = mirrorFor(round + 14);
  const deg = cycle(TURNS, Math.floor(round / 3));
  let shape: Shape, image: Shape;
  if (kind === 0) ({ shape, image } = slideFor(pick(BOOTS, round + 16), round + 13, round + 4));
  else if (kind === 1) { shape = besideLine(pick(BOOTS, round + 16), line, round + 5); image = reflect(shape, line); }
  else { const turn = turnable(BOOTS, deg, round + 6); shape = turn.shape; image = turned(shape, turn.centre, deg); }
  return {
    ...base("compare", "options", target), shape, image,
    options: shuffled([{ id: "slide", label: "Translation (slide)" }, { id: "flip", label: "Reflection (flip)" }, { id: "turn", label: "Rotation (turn)" }], round),
    correctOptionIds: [["slide", "flip", "turn"][kind]!],
    prompt: "Which transformation takes the shape to the purple image?",
    speakText: "A slide keeps it facing the same way, a flip mirrors it, and a turn rotates it around a point. Which one is this?",
    feedback: { correct: "Correct — that is the transformation.", wrong: "A slide keeps the facing; a flip mirrors it; a turn rotates it. Compare the facing." },
  };
}
