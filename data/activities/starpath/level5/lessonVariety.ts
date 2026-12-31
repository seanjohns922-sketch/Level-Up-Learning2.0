import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { LESSON_CUBE_NETS, LESSON_NON_NETS } from "./lessonNets";
import { foldNet, relationBetween, type Cell } from "./nets";
import { SOLID_KINDS, SOLID_META, type SolidKind } from "./solids";
import { nameSolidTask, solidFacesTask, solidPartsTask } from "./solidTasks";

// Level 5 Starpath lessons and weekly quizzes only. The shared generators in netTasks.ts and
// transformTasks.ts choose yes/no, opposite/adjacent and valid/invalid from the round's parity,
// and order their choices by the same parity, so the right choice was always the first button and
// the answers alternated. The frozen Level 5 tests use those generators directly, so they stay as
// they are; lessons and quizzes go through these wrappers instead.

type Factory = (round: number, target: number) => PracticeTask;
type NetTask = Extract<PracticeTask, { kind: "starpathNet" }>;
type Choice = { id: string; label: string };

function hash(value: number): number {
  let x = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Seeded Fisher-Yates: the same round always gives the same order. */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const output = [...items];
  let state = hash(seed + 1);
  for (let index = output.length - 1; index > 0; index -= 1) {
    state = hash(state);
    const swap = state % (index + 1);
    [output[index], output[swap]] = [output[swap]!, output[index]!];
  }
  return output;
}

/** A round whose parity follows a hash rather than the count, so parity-chosen answers do not alternate. */
const scrambled = (round: number) => 2 * round + (hash(round) & 1);

/** The generator's task on a scrambled round, with its choices in a seeded order. */
export function varied(factory: Factory): Factory {
  return (round, target) => shuffleChoices(factory(scrambled(round), target), round);
}

/** The task with its choices in a seeded order. */
function shuffleChoices(task: PracticeTask, seed: number): PracticeTask {
  const withChoices = task as PracticeTask & { textOptions?: Choice[]; options?: Choice[] };
  if (withChoices.textOptions) return { ...task, textOptions: shuffled(withChoices.textOptions, seed) } as PracticeTask;
  if (withChoices.options) return { ...task, options: shuffled(withChoices.options, seed) } as PracticeTask;
  return task;
}

const key = (cell: Cell) => `${cell.r}:${cell.c}`;
/**
 * The round's net from a pool: rounds in a row show different nets, and each lap of the pool starts seven
 * further on, so lesson slots a pool's length apart (11 or 23 rounds) do not show the same nets. Each
 * generator adds its own salt, so two generators on the same round show different nets.
 */
const netFrom = <T,>(items: readonly T[], round: number, salt: number) => {
  const index = round + salt + 7 * Math.floor(round / items.length);
  return items[((index % items.length) + items.length) % items.length]!;
};
const pick = <T,>(items: readonly T[], index: number) => items[((index % items.length) + items.length) % items.length]!;
const VALID = LESSON_CUBE_NETS;
const INVALID = LESSON_NON_NETS;

/** "Tap ALL the nets that fold": one to three of the three nets fold, in any position, all different shapes. */
export function selectValidVariedTask(round: number, target: number): PracticeTask {
  const validCount = 1 + (hash(round) % 3);
  const valids = shuffled(VALID, round).slice(0, validCount);
  const invalids = shuffled(INVALID, round + 7).slice(0, 3 - validCount);
  const options = shuffled([...valids, ...invalids], round + 3).map((cells, index) => ({ id: ["a", "b", "c"][index]!, cells }));
  return {
    kind: "starpathNet", mode: "selectValid", render: "options", netId: `l5-select-${round}`, target,
    netOptions: options, correctOptionIds: options.filter((option) => foldNet(option.cells).valid).map((option) => option.id), multi: true, coloured: false,
    prompt: "Tap ALL the nets that fold into a cube.", speakText: "One, two or all three of these may fold into a cube. Choose every net that folds with no overlaps.",
    feedback: { correct: "Every net you chose folds into a cube.", wrong: "Fold each one in your mind: some of these overlap when folded and some fold cleanly." },
  } satisfies NetTask;
}

/** Why a net does or does not fold: a valid net needs the "no overlap" reason, an invalid one the "overlap" reason. */
export function reasonVariedTask(round: number, target: number): PracticeTask {
  const folds = (hash(round) & 1) === 0;
  const cells = folds ? netFrom(VALID, round, 5) : netFrom(INVALID, round, 5);
  const choices = shuffled([
    { id: "fold", label: "Its six faces fold up without overlapping" },
    { id: "overlap", label: "Two faces would land on the same spot" },
    { id: "colour", label: "All six faces are the same colour" },
  ], round);
  return {
    kind: "starpathNet", mode: "reason", render: "single", netId: `l5-reason-${round}`, target,
    cells, coloured: true, fold: true,
    prompt: folds ? "Why does this net fold into a cube?" : "Why can't this net fold into a cube?",
    speakText: "Fold it up. A cube needs six faces that meet edge to edge with no gaps and no overlaps.",
    textOptions: choices, correctOptionIds: [folds ? "fold" : "overlap"],
    feedback: folds
      ? { correct: "Yes — six faces that meet without overlapping make a cube.", wrong: "Colour does not decide it — a cube needs six faces that fold without overlapping." }
      : { correct: "Yes — two faces try to cover the same side, so it cannot close.", wrong: "Fold it up: two faces end up on the same side of the cube." },
  } satisfies NetTask;
}

/** How many faces touch the marked face (4), or never touch it (1, the opposite face). */
export function countVariedTask(round: number, target: number): PracticeTask {
  const cells = netFrom(VALID, round, 7);
  const mark = cells[hash(round) % cells.length]!;
  const touch = (hash(round + 11) & 1) === 0;
  const fold = foldNet(cells);
  const answer = touch ? 4 : cells.filter((cell) => key(cell) !== key(mark) && relationBetween(fold, mark, cell) === "opposite").length;
  return {
    kind: "starpathNet", mode: "count", render: "single", netId: `l5-count-${round}`, target,
    cells, coloured: true, fold: true, focusKeys: [key(mark)],
    prompt: touch ? "After folding, how many faces touch the marked face?" : "After folding, how many faces never touch the marked face?",
    speakText: "Fold it up. Faces touch if they share an edge. Only the opposite face never touches.",
    textOptions: shuffled([1, 3, 4, 5].map((n) => ({ id: `n${n}`, label: `${n} face${n === 1 ? "" : "s"}` })), round),
    correctOptionIds: [`n${answer}`],
    feedback: { correct: touch ? "Right — four faces touch it and only the opposite face does not." : "Right — only the opposite face never touches it.", wrong: "On a cube a face touches four others; just the opposite face stays apart." },
  } satisfies NetTask;
}

const netTask = (fields: Omit<NetTask, "kind" | "target">, target: number): PracticeTask => ({ kind: "starpathNet", target, ...fields } as NetTask);

/** One flat net of three folds into a cube; the other two cannot. Each round shows a different cube net. */
export function chooseNetVariedTask(round: number, target: number): PracticeTask {
  const invalids = shuffled(INVALID, round + 5).slice(0, 2);
  const options = shuffled([netFrom(VALID, round, 9), ...invalids], round).map((cells, index) => ({ id: ["a", "b", "c"][index]!, cells }));
  return netTask({
    mode: "chooseNet", render: "options", netId: `l5-choose-${round}`, showCube: true, coloured: false, netOptions: options,
    correctOptionIds: options.filter((option) => foldNet(option.cells).valid).map((option) => option.id),
    prompt: "Which flat net folds into a cube?", speakText: "A net folds up when its six faces close with no overlaps. Choose the flat shape that folds into a closed cube.",
    feedback: { correct: "That net folds into a cube with every face in place.", wrong: "Two faces of that net would land on the same spot, so it cannot fold into a cube." },
  }, target);
}

/**
 * Object to net (SP5-16): the cube comes first, and the child picks the flat net it unfolds into.
 * One choice is a cube net; the other two are six squares that cannot fold back into it.
 */
export function unfoldObjectTask(round: number, target: number): PracticeTask {
  const invalids = shuffled(INVALID, round + 11).slice(0, 2);
  const options = shuffled([netFrom(VALID, round, 4), ...invalids], round + 2).map((cells, index) => ({ id: ["a", "b", "c"][index]!, cells }));
  return netTask({
    mode: "chooseNet", render: "options", netId: `l5-unfold-${round}`, showCube: true, coloured: false, netOptions: options,
    correctOptionIds: options.filter((option) => foldNet(option.cells).valid).map((option) => option.id),
    prompt: "Cut this cube along some edges and lay it flat. Which net does it make?",
    speakText: "Imagine cutting the cube along some of its edges and unfolding it flat. Which of these nets could the cube make?",
    feedback: { correct: "Yes — that net folds back up into the cube.", wrong: "That one would have two faces on the same spot, so it could not come from the cube." },
  }, target);
}

/** Does this one net fold into a cube? Folding and non-folding nets come in no fixed pattern. */
export function foldPredictVariedTask(round: number, target: number): PracticeTask {
  const folds = (hash(round + 3) & 1) === 0;
  return netTask({
    mode: "foldPredict", render: "single", netId: `l5-fold-${round}`, cells: folds ? netFrom(VALID, round, 0) : netFrom(INVALID, round, 0), coloured: false, fold: true,
    prompt: "Does this net fold into a cube?", speakText: "Fold it up in your mind, then test it. Watch for two faces trying to cover the same spot.",
    textOptions: shuffled([{ id: "yes", label: "Yes, it folds into a cube" }, { id: "no", label: "No, it cannot fold" }], round), correctOptionIds: [folds ? "yes" : "no"],
    feedback: { correct: "Correct — the fold test agrees.", wrong: "Use Fold it: the faces show whether it closes into a cube or overlaps." },
  }, target);
}

/** A cube net with one end face taken away: five faces that stay joined. */
function withFaceMissing(cells: readonly Cell[], round: number): Cell[] {
  const joined = (rest: Cell[]) => {
    const keys = new Set(rest.map(key));
    const seen = new Set([key(rest[0]!)]);
    const queue = [rest[0]!];
    while (queue.length) {
      const { r, c } = queue.shift()!;
      for (const next of [{ r: r + 1, c }, { r: r - 1, c }, { r, c: c + 1 }, { r, c: c - 1 }]) {
        if (keys.has(key(next)) && !seen.has(key(next))) { seen.add(key(next)); queue.push(next); }
      }
    }
    return seen.size === rest.length;
  };
  const options = cells.map((_, index) => cells.filter((__, other) => other !== index)).filter(joined);
  return pick(options, hash(round + 9));
}

/** What happens when this net folds: a cube, two faces overlap, or a face is missing. */
export function classifyVariedTask(round: number, target: number): PracticeTask {
  const phase = hash(round + 1) % 3;
  const cells = phase === 0 ? netFrom(VALID, round, 2) : phase === 1 ? netFrom(INVALID, round, 2) : withFaceMissing(netFrom(VALID, round, 2), round);
  return netTask({
    mode: "classify", render: "single", netId: `l5-classify-${round}`, cells, coloured: false, fold: true,
    prompt: "What happens when you fold this net?", speakText: "Test the fold. A cube needs six faces that close up with no overlap and no gap.",
    textOptions: shuffled([{ id: "folds", label: "It folds into a cube" }, { id: "overlap", label: "Two faces overlap" }, { id: "missing", label: "A face is missing" }], round),
    correctOptionIds: [["folds", "overlap", "missing"][phase]!],
    feedback: { correct: "Correct — the fold test shows it.", wrong: "Fold it and watch: does it close cleanly, do two faces overlap, or is a face missing?" },
  }, target);
}

/** Tap the face that ends up opposite the marked one, on any of the 11 cube nets. */
export function trackCellVariedTask(round: number, target: number): PracticeTask {
  const cells = netFrom(VALID, round, 0);
  const fold = foldNet(cells);
  const mark = cells[hash(round + 4) % cells.length]!;
  const opposite = cells.find((cell) => relationBetween(fold, mark, cell) === "opposite")!;
  return netTask({
    mode: "trackCell", render: "single", netId: `l5-track-${round}`, cells, coloured: true, fold: true, focusKeys: [key(mark)], answerCells: [key(opposite)],
    prompt: "Tap the face that ends up opposite the marked face.", speakText: "Opposite faces never touch. Fold it up, then find the face on the far side from the marked one.",
    feedback: { correct: "That face lands on the far side, opposite the marked one.", wrong: "Opposite faces sit across the cube and never share an edge. Fold it and look at the far side." },
  }, target);
}

/** Are the two marked faces opposite or next to each other? */
export function relationVariedTask(round: number, target: number): PracticeTask {
  const cells = netFrom(VALID, round, 3);
  const fold = foldNet(cells);
  const a = cells[hash(round + 6) % cells.length]!;
  const wantOpposite = (hash(round + 8) & 1) === 0;
  const others = cells.filter((cell) => key(cell) !== key(a) && relationBetween(fold, a, cell) === (wantOpposite ? "opposite" : "adjacent"));
  const b = pick(others, hash(round + 2));
  return netTask({
    mode: "relation", render: "single", netId: `l5-rel-${round}`, cells, coloured: true, fold: true, focusKeys: [key(a), key(b)],
    prompt: "How do the two marked faces meet on the cube?", speakText: "Fold it up. Faces are opposite if they sit across the cube, or next to each other if they share an edge.",
    textOptions: shuffled([{ id: "opp", label: "They are opposite" }, { id: "adj", label: "They are next to each other" }], round), correctOptionIds: [wantOpposite ? "opp" : "adj"],
    feedback: { correct: "Correct — the fold shows how they meet.", wrong: "Fold it up and check: opposite faces sit across the cube; touching faces share an edge." },
  }, target);
}

// Solids: round n shows solid n of four (so four rounds in a row show four different solids), and the
// choices come in a seeded order.
const solidOf = (round: number): SolidKind => pick(SOLID_KINDS, round);
export const nameSolidVariedTask = (round: number, target: number) => shuffleChoices(nameSolidTask(round, target, solidOf(round)), round);
export const solidFacesVariedTask = (round: number, target: number) => shuffleChoices(solidFacesTask(round, target, solidOf(round)), round);
export const solidPartsVariedTask = (round: number, target: number) => shuffleChoices(solidPartsTask(round, target, solidOf(round)), round);

const PRISM_OR_PYRAMID: readonly SolidKind[] = ["triPrism", "pyramid", "cuboid"];
/** Week 1 Lesson 1 "Prism or Pyramid?": a prism has two matching ends joined by rectangles; a pyramid rises to a point. */
export function prismOrPyramidTask(round: number, target: number): PracticeTask {
  const solid = pick(PRISM_OR_PYRAMID, round);
  const answer = solid === "pyramid" ? "pyramid" : "prism";
  return netTask({
    mode: "nameSolid", render: "solid", netId: `l5-family-${round}`, solid, fold: true,
    prompt: "Fold it up. Is this solid a prism or a pyramid?",
    speakText: "A prism has two matching ends joined by rectangles. A pyramid has one base and triangles that meet at a point. Fold it up and decide.",
    textOptions: shuffled([{ id: "prism", label: "A prism" }, { id: "pyramid", label: "A pyramid" }], round), correctOptionIds: [answer],
    feedback: answer === "prism"
      ? { correct: `Yes — a ${SOLID_META[solid].name.toLowerCase()} has two matching ends joined by rectangles.`, wrong: "Look at the ends: two matching ends joined by rectangles make a prism." }
      : { correct: "Yes — its triangles meet at one point above the square base.", wrong: "Its triangles all meet at one point, so it is a pyramid." },
  }, target);
}
