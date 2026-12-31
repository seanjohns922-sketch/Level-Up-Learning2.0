import type { PracticeTask } from "@/data/activities/year1/practice-task";

export type SymmetryTask = Extract<PracticeTask, { kind: "starpathSymmetry" }>;
export type SymmetryCell = SymmetryTask["seedCells"][number];
const COLOURS = ["#7c3aed", "#0891b2", "#f59e0b"];
const key = (cell: { r: number; c: number }) => `${cell.r}:${cell.c}`;

export function transformCell(task: Pick<SymmetryTask, "size" | "line" | "rotation" | "centre">, cell: { r: number; c: number }) {
  if (task.line === "vertical") return { r: cell.r, c: task.size - 1 - cell.c };
  if (task.line === "horizontal") return { r: task.size - 1 - cell.r, c: cell.c };
  if (task.line === "diagonal") return { r: cell.c, c: cell.r };
  const centre = task.centre ?? { r: Math.floor(task.size / 2), c: Math.floor(task.size / 2) };
  const dr = cell.r - centre.r;
  const dc = cell.c - centre.c;
  return task.rotation === 90 ? { r: centre.r - dc, c: centre.c + dr } : { r: centre.r - dr, c: centre.c - dc };
}

export function isSymmetricDesign(task: SymmetryTask, cells: SymmetryCell[]) {
  if (cells.length < (task.minSeedCells ?? 1)) return false;
  const map = new Map(cells.map((cell) => [key(cell), cell.colour]));
  return cells.every((cell) => {
    const transformed = transformCell(task, cell);
    return transformed.r >= 0 && transformed.r < task.size && transformed.c >= 0 && transformed.c < task.size && map.get(key(transformed)) === cell.colour;
  });
}

function closure(task: Pick<SymmetryTask, "size" | "line" | "rotation" | "centre">, seeds: SymmetryCell[]) {
  const result = new Map(seeds.map((cell) => [key(cell), cell]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const cell of [...result.values()]) {
      const transformed = { ...transformCell(task, cell), colour: cell.colour };
      if (!result.has(key(transformed))) { result.set(key(transformed), transformed); changed = true; }
    }
  }
  return [...result.values()];
}

// Test answers follow a period-4 cycle (yes, yes, no, no) so that the answer is never tied to
// the round's parity. Line, turn amount and turn record all cycle on parity, so a parity-based
// answer would let the line or angle give the result away (every 90° test failing, for example).
const testIsValid = (round: number) => Math.floor(round / 2) % 2 === 0;

/**
 * Which boards a task draws (L4-SP-03): "classic" is the one board per line or turn the frozen tests were
 * written with; Weeks 6 and 7 lessons draw "lesson" boards (the classic one and two more) and their
 * weekly quizzes draw "quiz" boards that no lesson shows. Each board is two seed tiles off the line (or
 * centre), in different mirror (or turn) groups, so the finished design is always four tiles or more.
 */
export type DesignSet = "classic" | "lesson" | "quiz";
type Seed = { r: number; c: number };
type Line = NonNullable<SymmetryTask["line"]>;
const LINE_DESIGNS: Record<DesignSet, Record<Line, Seed[][]>> = {
  classic: {
    vertical: [[{ r: 1, c: 1 }, { r: 3, c: 0 }]],
    horizontal: [[{ r: 0, c: 1 }, { r: 1, c: 3 }]],
    diagonal: [[{ r: 0, c: 2 }, { r: 1, c: 3 }]],
  },
  lesson: {
    vertical: [[{ r: 1, c: 1 }, { r: 3, c: 0 }], [{ r: 0, c: 0 }, { r: 2, c: 1 }], [{ r: 1, c: 0 }, { r: 4, c: 1 }]],
    horizontal: [[{ r: 0, c: 1 }, { r: 1, c: 3 }], [{ r: 0, c: 0 }, { r: 1, c: 2 }], [{ r: 1, c: 4 }, { r: 0, c: 3 }]],
    diagonal: [[{ r: 0, c: 2 }, { r: 1, c: 3 }], [{ r: 0, c: 1 }, { r: 2, c: 4 }], [{ r: 1, c: 0 }, { r: 3, c: 2 }]],
  },
  quiz: {
    vertical: [[{ r: 0, c: 1 }, { r: 2, c: 0 }], [{ r: 4, c: 0 }, { r: 1, c: 1 }], [{ r: 3, c: 1 }, { r: 0, c: 0 }]],
    horizontal: [[{ r: 0, c: 2 }, { r: 1, c: 0 }], [{ r: 1, c: 1 }, { r: 0, c: 4 }], [{ r: 0, c: 0 }, { r: 1, c: 4 }]],
    diagonal: [[{ r: 0, c: 3 }, { r: 1, c: 4 }], [{ r: 2, c: 0 }, { r: 4, c: 3 }], [{ r: 0, c: 4 }, { r: 3, c: 1 }]],
  },
};
const TURN_DESIGNS: Record<DesignSet, Seed[][]> = {
  classic: [[{ r: 1, c: 2 }, { r: 1, c: 3 }]],
  lesson: [[{ r: 1, c: 2 }, { r: 1, c: 3 }], [{ r: 0, c: 2 }, { r: 1, c: 1 }], [{ r: 0, c: 1 }, { r: 1, c: 2 }]],
  quiz: [[{ r: 0, c: 0 }, { r: 1, c: 2 }], [{ r: 0, c: 2 }, { r: 1, c: 2 }], [{ r: 1, c: 1 }, { r: 0, c: 3 }]],
};
/** The round's board from the set, its two tiles coloured by the round; the board id names a non-classic board. */
function seedsFor(designs: Seed[][], round: number, set: DesignSet) {
  const index = Math.floor(round / 3) % designs.length;
  const seeds = designs[index]!.map((seed, i) => ({ ...seed, colour: COLOURS[(round + i) % 3]! }));
  return { seeds, suffix: set === "classic" ? "" : `-${set}${index}` };
}

function lineTask(round: number, mode: SymmetryTask["mode"], target: number, forcedLine?: SymmetryTask["line"], variedRepair = true, set: DesignSet = "classic"): SymmetryTask {
  const line = forcedLine ?? (["vertical", "horizontal", "diagonal"] as const)[round % 3];
  const size = 5;
  const { seeds, suffix } = seedsFor(LINE_DESIGNS[set][line], round, set);
  const spec = { size, line };
  const expectedCells = closure(spec, seeds);
  // Repair: keep the full symmetric layout but recolour exactly one off-axis
  // tile. That leaves a single, unambiguous mismatch across the line — the tile
  // whose colour no longer matches its mirror partner — so the fix is to recolour
  // it back, not to add or move tiles.
  // Lessons and quizzes recolour a different off-axis tile from round to round (a tile on the line is
  // its own mirror, so recolouring it would not break the symmetry); the frozen tests keep the last tile.
  const offAxis = expectedCells.filter((cell) => key(transformCell(spec, cell)) !== key(cell));
  const recoloured = variedRepair && offAxis.length ? offAxis[Math.floor(round / 3) % offAxis.length]! : expectedCells.at(-1)!;
  const shown = mode === "complete" ? seeds : mode === "repair" ? expectedCells.map((cell) => cell === recoloured ? { ...cell, colour: COLOURS[(COLOURS.indexOf(cell.colour) + 1) % COLOURS.length]! } : cell) : expectedCells;
  const valid = mode !== "test" || testIsValid(round);
  const testCells = valid ? expectedCells : expectedCells.slice(0, -1);
  return { kind: "starpathSymmetry", mode, prompt: mode === "test" ? `Does this design have ${line} line symmetry?` : mode === "complete" ? `Complete the ${line} reflection.` : mode === "create" ? `Create a design with ${line} line symmetry.` : "Repair the unmatched tile.", speakText: "Use corresponding positions at equal distances from the stated symmetry line. Test every colour and tile, not just the overall balance.", target, boardId: `l4-line-${mode}-${line}-${round}${suffix}`, size, line, seedCells: mode === "test" ? testCells : mode === "create" ? [] : shown, expectedCells, minSeedCells: 4, options: mode === "test" ? [{ id: "yes", label: "Yes, every tile has a matching partner" }, { id: "no", label: "No, at least one corresponding tile fails" }] : undefined, correctOptionIds: mode === "test" ? [valid ? "yes" : "no"] : undefined, feedback: { correct: "The reflection test passes for every corresponding position.", wrong: "Check equal distance, corresponding position and colour across the line." } };
}

function rotationTask(round: number, mode: SymmetryTask["mode"], target: number, rotation: 90 | 180 = round % 2 ? 90 : 180, set: DesignSet = "classic"): SymmetryTask {
  const size = 5;
  const centre = { r: 2, c: 2 };
  const { seeds, suffix } = seedsFor(TURN_DESIGNS[set], round, set);
  const spec = { size, rotation, centre };
  const expectedCells = closure(spec, seeds);
  const valid = mode !== "test" || testIsValid(round);
  // Repair: recolour one tile of the finished pattern so a single tile no longer
  // matches its turn-partners — the same one-clear-fix model as the line repair.
  const shown = mode === "complete" ? seeds : mode === "repair" ? expectedCells.map((cell, index) => index === expectedCells.length - 1 ? { ...cell, colour: COLOURS[(COLOURS.indexOf(cell.colour) + 1) % COLOURS.length]! } : cell) : mode === "create" ? [] : valid ? expectedCells : expectedCells.slice(0, -1);
  const options = mode === "test" ? [{ id: "match", label: `Matches after ${rotation}°` }, { id: "fail", label: `Does not match after ${rotation}°` }] : mode === "record" ? [{ id: "90", label: "Quarter-turn, 90°" }, { id: "180", label: "Half-turn, 180°" }, { id: "360", label: "Full turn only" }] : undefined;
  return { kind: "starpathSymmetry", mode, prompt: mode === "record" ? "Record the smallest tested turn that matches." : mode === "test" ? `Test the design after a ${rotation}° turn.` : mode === "create" ? `Create a pattern that matches after a ${rotation}° turn.` : mode === "repair" ? "Repair the rotational pattern." : "Complete the turning pattern.", speakText: `Rotate every feature ${rotation} degrees around the marked centre. A match must preserve position and colour.`, target, boardId: `l4-rotation-${mode}-${rotation}-${round}${suffix}`, size, rotation, centre, seedCells: shown, expectedCells, minSeedCells: rotation === 90 ? 4 : 2, options, correctOptionIds: mode === "test" ? [valid ? "match" : "fail"] : mode === "record" ? [String(rotation)] : undefined, feedback: { correct: "The rotation test preserves every feature around the stated centre.", wrong: "Track the turn amount, centre, corresponding position and colour." } };
}

export const lineTestTask = (round: number, target: number) => lineTask(round, "test", target);
export const verticalCompleteTask = (round: number, target: number) => lineTask(round, "complete", target, "vertical");
export const horizontalCompleteTask = (round: number, target: number) => lineTask(round, "complete", target, "horizontal");
export const diagonalCompleteTask = (round: number, target: number) => lineTask(round, "complete", target, "diagonal");
export const lineCreateTask = (round: number, target: number) => lineTask(round, "create", target);
export const lineRepairTask = (round: number, target: number) => lineTask(round, "repair", target);
/** The frozen Level 4 tests keep the repair they were written with. */
export const testLineRepairTask = (round: number, target: number) => lineTask(round, "repair", target, undefined, false);
export const rotationTestTask = (round: number, target: number) => rotationTask(round, "test", target);
export const rotationRecordTask = (round: number, target: number) => rotationTask(round, "record", target, testIsValid(round) ? 180 : 90);
export const rotationCompleteTask = (round: number, target: number) => rotationTask(round, "complete", target);
export const rotationCreateTask = (round: number, target: number) => rotationTask(round, "create", target);
export const rotationRepairTask = (round: number, target: number) => rotationTask(round, "repair", target);

/**
 * Weeks 6 and 7 tasks on their own boards (L4-SP-03): "lesson" for the lessons, "quiz" for the weekly
 * quizzes. The plain exports above keep the classic board the frozen tests (and Week 8) use.
 */
export function symmetryTasks(set: Exclude<DesignSet, "classic">) {
  type Make = (round: number, target: number) => SymmetryTask;
  return {
    lineTest: ((round, target) => lineTask(round, "test", target, undefined, true, set)) as Make,
    verticalComplete: ((round, target) => lineTask(round, "complete", target, "vertical", true, set)) as Make,
    horizontalComplete: ((round, target) => lineTask(round, "complete", target, "horizontal", true, set)) as Make,
    diagonalComplete: ((round, target) => lineTask(round, "complete", target, "diagonal", true, set)) as Make,
    lineCreate: ((round, target) => lineTask(round, "create", target, undefined, true, set)) as Make,
    lineRepair: ((round, target) => lineTask(round, "repair", target, undefined, true, set)) as Make,
    rotationTest: ((round, target) => rotationTask(round, "test", target, round % 2 ? 90 : 180, set)) as Make,
    rotationRecord: ((round, target) => rotationTask(round, "record", target, testIsValid(round) ? 180 : 90, set)) as Make,
    rotationComplete: ((round, target) => rotationTask(round, "complete", target, round % 2 ? 90 : 180, set)) as Make,
    rotationCreate: ((round, target) => rotationTask(round, "create", target, round % 2 ? 90 : 180, set)) as Make,
    rotationRepair: ((round, target) => rotationTask(round, "repair", target, round % 2 ? 90 : 180, set)) as Make,
  };
}
