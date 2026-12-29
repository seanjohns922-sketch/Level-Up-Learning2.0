import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { HEXOMINOES, INVALID_NET_IDS, VALID_NET_IDS, foldNet, normalise, relationBetween, type Cell } from "./nets";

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
  return (round, target) => {
    const task = factory(scrambled(round), target) as PracticeTask & { textOptions?: Choice[]; options?: Choice[] };
    if (task.textOptions) return { ...task, textOptions: shuffled(task.textOptions, round) } as PracticeTask;
    if (task.options) return { ...task, options: shuffled(task.options, round) } as PracticeTask;
    return task;
  };
}

const cellsOf = (id: string) => normalise(HEXOMINOES[id] ?? []);
const key = (cell: Cell) => `${cell.r}:${cell.c}`;

/** One name per net shape, whatever way round it is drawn (a cross and an upside-down cross match). */
function shapeKey(cells: Cell[]): string {
  const forms: Cell[][] = [];
  let current = cells;
  for (let turn = 0; turn < 4; turn += 1) {
    current = current.map(({ r, c }) => ({ r: c, c: -r }));
    forms.push(current, current.map(({ r, c }) => ({ r, c: -c })));
  }
  return forms.map((form) => normalise(form).map(key).sort().join(" ")).sort()[0]!;
}

const DISTINCT_VALID = VALID_NET_IDS.filter((id, index) => VALID_NET_IDS.findIndex((other) => shapeKey(cellsOf(other)) === shapeKey(cellsOf(id))) === index);

/** "Tap ALL the nets that fold": one to three of the three nets fold, in any position, all different shapes. */
export function selectValidVariedTask(round: number, target: number): PracticeTask {
  const validCount = 1 + (hash(round) % 3);
  const valids = shuffled(DISTINCT_VALID, round).slice(0, validCount);
  const invalids = shuffled(INVALID_NET_IDS, round + 7).slice(0, 3 - validCount);
  const options = shuffled([...valids, ...invalids], round + 3).map((id, index) => ({ id: ["a", "b", "c"][index]!, cells: cellsOf(id) }));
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
  const id = folds ? DISTINCT_VALID[round % DISTINCT_VALID.length]! : INVALID_NET_IDS[round % INVALID_NET_IDS.length]!;
  const choices = shuffled([
    { id: "fold", label: "Its six faces fold up without overlapping" },
    { id: "overlap", label: "Two faces would land on the same spot" },
    { id: "colour", label: "All six faces are the same colour" },
  ], round);
  return {
    kind: "starpathNet", mode: "reason", render: "single", netId: `l5-reason-${round}`, target,
    cells: cellsOf(id), coloured: true, fold: true,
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
  const id = DISTINCT_VALID[round % DISTINCT_VALID.length]!;
  const cells = cellsOf(id);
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
