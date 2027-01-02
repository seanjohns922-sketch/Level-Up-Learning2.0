import type { PracticeTask } from "@/data/activities/year1/practice-task";

/*
 * The right answer to a Level 3-5 Starpath weekly quiz question in words, for "Correct answer" in the review,
 * where the task has no single option to name: the object to tap, a sort, a map's clues, a route that works,
 * a grid reference, a repaired tile or the fewest cubes (LATER-034). Null for any other task.
 */

type Move = "up" | "down" | "left" | "right";
type Cell = { r: number; c: number };

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const MOVE_WORDS: Record<Move, string> = { up: "Up", down: "Down", left: "Left", right: "Right" };
// The symmetry card's three tile colours. A child never reads "cyan": the middle one is blue.
const TILE_COLOUR_WORDS: Record<string, string> = { "#7c3aed": "purple", "#0891b2": "blue", "#f59e0b": "orange" };

/**
 * A shortest path of single-square moves from start to goal that stays on the grid and off blocked squares,
 * visiting the checkpoints in order. Rows count down the grid; null when there is none.
 */
export function shortestGridRoute(start: Cell, goal: Cell, size: { rows: number; cols: number }, blocked: readonly Cell[] = [], checkpoints: readonly Cell[] = []): Move[] | null {
  const closed = new Set(blocked.map((cell) => `${cell.r}:${cell.c}`));
  const leg = (from: Cell, to: Cell): Move[] | null => {
    const previous = new Map<string, { from: string; move: Move }>([[`${from.r}:${from.c}`, { from: "", move: "up" }]]);
    const queue: Cell[] = [from];
    while (queue.length) {
      const cell = queue.shift()!;
      if (cell.r === to.r && cell.c === to.c) break;
      for (const [move, dr, dc] of [["up", -1, 0], ["down", 1, 0], ["left", 0, -1], ["right", 0, 1]] as const) {
        const next = { r: cell.r + dr, c: cell.c + dc };
        const key = `${next.r}:${next.c}`;
        if (next.r < 0 || next.c < 0 || next.r >= size.rows || next.c >= size.cols || closed.has(key) || previous.has(key)) continue;
        previous.set(key, { from: `${cell.r}:${cell.c}`, move });
        queue.push(next);
      }
    }
    const moves: Move[] = [];
    for (let key = `${to.r}:${to.c}`; key !== `${from.r}:${from.c}`;) {
      const step = previous.get(key);
      if (!step) return null;
      moves.unshift(step.move);
      key = step.from;
    }
    return moves;
  };
  const stops = [start, ...checkpoints, goal];
  const route: Move[] = [];
  for (let index = 1; index < stops.length; index += 1) {
    const part = leg(stops[index - 1]!, stops[index]!);
    if (!part) return null;
    route.push(...part);
  }
  return route;
}

const routeWords = (moves: readonly Move[]) => moves.map((move) => MOVE_WORDS[move]).join(", ");

/** The rover's commands to reach a square: turn to face each way it must go, then go forward that many squares. */
function steerRoute(start: Cell & { facing: "N" | "E" | "S" | "W" }, goal: Cell): string {
  const headings = ["N", "E", "S", "W"] as const;
  let facing: (typeof headings)[number] = start.facing;
  const words: string[] = [];
  const go = (heading: (typeof headings)[number], squares: number) => {
    if (!squares) return;
    const turns = (headings.indexOf(heading) - headings.indexOf(facing) + 4) % 4;
    if (turns === 1) words.push("Turn right");
    if (turns === 2) words.push("Turn right", "Turn right");
    if (turns === 3) words.push("Turn left");
    facing = heading;
    words.push(squares === 1 ? "Go forward" : `Go forward ${squares} times`);
  };
  go(goal.r < start.r ? "N" : "S", Math.abs(goal.r - start.r));
  go(goal.c < start.c ? "W" : "E", Math.abs(goal.c - start.c));
  return words.join(", ");
}

const cellReference = (task: { columnLabels: string[]; rowLabels: string[] }, cell: Cell) => `${task.columnLabels[cell.c] ?? ""}${task.rowLabels[cell.r] ?? ""}`;

export function starpathUpperAnswer(task: PracticeTask): string | null {
  switch (task.kind) {
    case "starpathObject": {
      if (task.mode === "find") {
        const object = task.scene.find((item) => item.id === task.correctObjectId);
        return object ? capitalise(object.label) : null;
      }
      if (task.mode === "classify") {
        return task.groups.map((group) => {
          const members = task.scene.filter((item) => task.assignments[item.id] === group.id).map((item) => item.label);
          return `${group.label}: ${members.join(", ")}`;
        }).join(". ") + ".";
      }
      if (task.mode === "build") return task.slots.map((slot) => `${capitalise(slot.label)}: ${slot.shape}`).join(", ");
      return null;
    }
    case "starpathMapCreate": return task.constraints.map((constraint) => constraint.text).join(" ");
    case "starpathSteer":
      return task.mode === "drive" && task.goal ? `Any route that reaches ${task.goal.label}, such as: ${steerRoute(task.start, task.goal)}` : null;
    case "starpathGridReference": {
      if (task.expectedReference) return task.expectedReference;
      if (task.mode === "labelGrid" || task.mode === "repairLabels") return `Columns ${task.columnLabels.join(", ")}; rows ${task.rowLabels.join(", ")}`;
      const cell = task.correctCell ?? (task.mode === "placeAtReference" ? null : task.highlight);
      if (cell) return cellReference(task, cell);
      return task.reference ?? null;
    }
    case "starpathGridRoute": {
      const option = task.routeOptions?.find((candidate) => candidate.id === task.correctOptionId);
      if (option) return option.label;
      const reference = task.referenceOptions?.find((candidate) => candidate.id === task.correctOptionId)?.label ?? task.expectedReference;
      if (reference && (task.mode === "trace" || task.mode === "missingReference")) return reference;
      const route = shortestGridRoute(task.start, task.goal, task, task.blocked, task.checkpoints);
      return route ? `Any route that works, such as ${routeWords(route)}` : null;
    }
    case "starpathSymmetry": {
      if (task.correctOptionIds?.length && task.options?.length) {
        return task.correctOptionIds.map((id) => task.options!.find((option) => option.id === id)?.label ?? id).join(" and ");
      }
      // The tiles the finished pattern needs that the start does not have, each by place and colour.
      const start = new Map(task.seedCells.map((cell) => [`${cell.r}:${cell.c}`, cell.colour]));
      const needed = task.expectedCells.filter((cell) => start.get(`${cell.r}:${cell.c}`) !== cell.colour);
      if (!needed.length) return null;
      const tiles = needed.map((cell) => `Row ${cell.r + 1}, column ${cell.c + 1}: ${TILE_COLOUR_WORDS[cell.colour] ?? "the matching colour"}`).join("; ");
      // A design of the child's own is right whenever it is symmetric, so the review gives one as an example.
      return task.mode === "create" ? `Any symmetric design, such as ${tiles}` : tiles;
    }
    case "starpathComposite": {
      if (!task.validSolutions?.length) return null;
      const cubes = (solution: { pieceId: string }[]) => solution.reduce((sum, cell) => sum + (Number(cell.pieceId.split("-")[1]) || 1), 0);
      const fewest = Math.min(...task.validSolutions.map(cubes));
      return `A build of ${fewest} cubes that matches the front, side and top views`;
    }
    case "starpathCoordinate": {
      if (task.render !== "commands" || !task.start || !task.goal || !task.bounds) return null;
      // Coordinates count up the grid, so "up" adds to y; the route is found on a flipped row index.
      const rows = task.bounds.y + 1;
      const toCell = (point: { x: number; y: number }) => ({ r: task.bounds!.y - point.y, c: point.x });
      const route = shortestGridRoute(toCell(task.start), toCell(task.goal), { rows, cols: task.bounds.x + 1 }, (task.blocked ?? []).map(toCell));
      return route ? `The fewest moves, such as ${routeWords(route)}` : null;
    }
    default:
      return null;
  }
}
