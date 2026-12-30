import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { gridReferenceForCell } from "@/lib/starpath-grid-reference";

export type GridRouteTask = Extract<PracticeTask, { kind: "starpathGridRoute" }>;
export type GridMove = NonNullable<GridRouteTask["route"]>[number];

const COLUMNS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const ROWS = ["1", "2", "3", "4", "5"];
const DELTA: Record<GridMove, { r: number; c: number }> = {
  up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 },
};

export function runGridRoute(task: Pick<GridRouteTask, "rows" | "cols" | "start" | "goal" | "blocked" | "checkpoints">, route: GridMove[]) {
  let position = { ...task.start };
  const visited = new Set<string>();
  const blocked = new Set((task.blocked ?? []).map((cell) => `${cell.r}:${cell.c}`));
  const required = new Set((task.checkpoints ?? []).map((cell) => `${cell.r}:${cell.c}`));
  for (let index = 0; index < route.length; index += 1) {
    const delta = DELTA[route[index]!];
    position = { r: position.r + delta.r, c: position.c + delta.c };
    const key = `${position.r}:${position.c}`;
    if (position.r < 0 || position.r >= task.rows || position.c < 0 || position.c >= task.cols) return { valid: false, position, firstFault: index };
    if (blocked.has(key)) return { valid: false, position, firstFault: index };
    if (required.has(key)) visited.add(key);
  }
  return { valid: position.r === task.goal.r && position.c === task.goal.c && visited.size === required.size, position, firstFault: null };
}

/** One path that solves a written-route task (through each relay, then to the goal), or null if it is blocked. */
export function gridRouteSolution(task: Pick<GridRouteTask, "rows" | "cols" | "start" | "goal" | "blocked" | "checkpoints">): GridMove[] | null {
  const route = routeFor(task.start, [...(task.checkpoints ?? []), task.goal]);
  return runGridRoute(task, route).valid ? route : null;
}

function routeFor(start: { r: number; c: number }, points: Array<{ r: number; c: number }>): GridMove[] {
  const moves: GridMove[] = [];
  const current = { ...start };
  for (const point of points) {
    while (current.c < point.c) { moves.push("right"); current.c += 1; }
    while (current.r < point.r) { moves.push("down"); current.r += 1; }
    while (current.c > point.c) { moves.push("left"); current.c -= 1; }
    while (current.r > point.r) { moves.push("up"); current.r -= 1; }
  }
  return moves;
}

function ref(rows: number, cols: number, cell: { r: number; c: number }) {
  return gridReferenceForCell({ rows, cols, columnLabels: COLUMNS.slice(0, cols), rowLabels: ROWS.slice(0, rows) }, cell)!;
}

type Cell = { r: number; c: number };
type RouteLayout = { start: Cell; checkpoint: Cell; goal: Cell; blockedFor: (route: Cell[]) => Cell[] };
const ROUTE_ROWS = 4;
const ROUTE_COLS = 8;

// The layout the frozen Level 4 tests were written with: two maps per mode.
function testLayout(round: number): RouteLayout {
  return {
    start: { r: round % 2, c: 0 },
    checkpoint: { r: 1 + (round % (ROUTE_ROWS - 2)), c: 2 },
    goal: { r: ROUTE_ROWS - 1 - (round % 2), c: ROUTE_COLS - 1 },
    blockedFor: () => [{ r: ROUTE_ROWS - 1, c: 1 }],
  };
}

// Lessons and weekly quizzes: 144 different maps (12 starts in columns A–C × 12 goals in columns F–H),
// one per round, so no two rounds below 144 share a map. Lessons use low rounds and quizzes start at 41.
function lessonLayout(round: number): RouteLayout {
  const i = ((round % 144) + 144) % 144;
  const startIndex = i % 12;
  const goalIndex = (Math.floor(i / 12) + startIndex) % 12;
  const start = { r: startIndex % ROUTE_ROWS, c: Math.floor(startIndex / ROUTE_ROWS) };
  const goal = { r: goalIndex % ROUTE_ROWS, c: 5 + Math.floor(goalIndex / ROUTE_ROWS) };
  const checkpoint = { r: (start.r + 2) % ROUTE_ROWS, c: 3 };
  // The closed sector sits off the working route, in the middle columns.
  const blockedFor = (route: Cell[]) => {
    const used = new Set(route.map((cell) => `${cell.r}:${cell.c}`));
    for (let k = 0; k < ROUTE_ROWS * 4; k += 1) {
      const cell = { r: (start.r + 1 + k) % ROUTE_ROWS, c: 1 + ((k + round) % 4) };
      if (!used.has(`${cell.r}:${cell.c}`)) return [cell];
    }
    return [];
  };
  return { start, checkpoint, goal, blockedFor };
}

/** A small seeded generator, so a round always draws the same map. */
function seeded(seed: number) {
  let state = (seed * 2654435761) >>> 0;
  return (lo: number, hi: number) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return lo + Math.floor(unit * (hi - lo + 1));
  };
}

/**
 * Lesson and quiz routes to trace: two or three legs that turn (right or left, then up or down, …),
 * 4 to 9 moves in all, starting anywhere in columns A–D. The seed mixes in the mode, so a trace item
 * and a missing-reference item never share a route.
 */
function turningRoute(round: number, mode: "trace" | "missingReference"): { start: Cell; route: GridMove[] } {
  const draw = seeded(round * 2 + (mode === "trace" ? 0 : 1) + 1);
  for (;;) {
    const start = { r: draw(0, ROUTE_ROWS - 1), c: draw(0, 3) };
    const legs = draw(2, 3);
    let horizontal = draw(0, 1) === 0;
    const route: GridMove[] = [];
    const at = { ...start };
    for (let leg = 0; leg < legs; leg += 1, horizontal = !horizontal) {
      const options: Array<{ move: GridMove; room: number }> = horizontal
        ? [{ move: "right", room: ROUTE_COLS - 1 - at.c }, { move: "left", room: at.c }]
        : [{ move: "down", room: ROUTE_ROWS - 1 - at.r }, { move: "up", room: at.r }];
      const open = options.filter((option) => option.room > 0);
      if (!open.length) break;
      const { move, room } = open[draw(0, open.length - 1)]!;
      const length = draw(1, Math.min(room, horizontal ? 4 : 3));
      for (let step = 0; step < length; step += 1) { route.push(move); at.r += DELTA[move].r; at.c += DELTA[move].c; }
    }
    const turns = route.filter((move, index) => index > 0 && move !== route[index - 1]).length;
    if (route.length >= 4 && route.length <= 9 && turns >= 1) return { start, route };
  }
}

function cellsOf(start: Cell, route: GridMove[]): Cell[] {
  const cells = [{ ...start }];
  for (const move of route) { const last = cells.at(-1)!; cells.push({ r: last.r + DELTA[move].r, c: last.c + DELTA[move].c }); }
  return cells;
}

function make(round: number, mode: GridRouteTask["mode"], target: number, layoutFor: (round: number) => RouteLayout = lessonLayout): GridRouteTask {
  const cols = ROUTE_COLS;
  const rows = ROUTE_ROWS;
  const layout = layoutFor(round);
  const start = layout.start;
  const checkpoint = { ...layout.checkpoint, label: "Signal relay" };
  const goal = { ...layout.goal, label: "Research base" };
  const route = routeFor(start, mode === "checkpoint" ? [checkpoint, goal] : [goal]);
  const blocked = mode === "checkpoint" || mode === "debug" || mode === "compare" ? layout.blockedFor(cellsOf(start, route)) : [];
  const expectedReference = ref(rows, cols, goal);
  const base = {
    kind: "starpathGridRoute" as const, mode, target, mapId: `l4-route-${mode}-${round}`,
    cols, rows, columnLabels: COLUMNS.slice(0, cols), rowLabels: ROWS.slice(0, rows), start, goal,
    checkpoints: mode === "checkpoint" ? [checkpoint] : [], blocked, maxSteps: route.length + 3,
    rule: mode === "checkpoint" ? `Visit ${ref(rows, cols, checkpoint)} before ${expectedReference}.` : `Reach ${expectedReference}.`,
    feedback: { correct: "The route is precise and reaches every required sector.", wrong: "Replay the commands and check the first sector where the route breaks its rule." },
  };
  if ((mode === "trace" || mode === "missingReference") && layoutFor !== testLayout) {
    const traced = turningRoute(round, mode);
    const end = cellsOf(traced.start, traced.route).at(-1)!;
    const reached = ref(rows, cols, end);
    return {
      ...base,
      start: traced.start,
      goal: { ...end, label: "Research base" },
      route: traced.route,
      maxSteps: traced.route.length + 3,
      expectedReference: reached,
      rule: "",
      feedback: {
        correct: `Yes. The route ends at ${reached}.`,
        wrong: `Start at ${ref(rows, cols, traced.start)} and move one cell for each arrow. The route ends at ${reached}.`,
      },
      prompt: mode === "trace" ? "Trace the dispatch. Which reference does it reach?" : "Complete the route log with the missing final reference.",
      speakText: `Start at ${ref(rows, cols, traced.start)}. Follow every command, then type the final cell reference.`,
    };
  }
  if (mode === "trace" || mode === "missingReference") {
    return { ...base, route, expectedReference, prompt: mode === "trace" ? "Trace the dispatch. Which reference does it reach?" : "Complete the route log with the missing final reference.", speakText: `Start at ${ref(rows, cols, start)}. Follow every command, then type the final cell reference.` };
  }
  if ((mode === "author" || mode === "checkpoint") && layoutFor !== testLayout) {
    // The wrong-answer sheet shows the child's path as arrows with where it went wrong, and one path that works.
    const from = ref(rows, cols, start);
    return {
      ...base,
      prompt: mode === "author" ? `Write a path from ${from} to ${expectedReference}.` : `Write a path that visits the relay before ${expectedReference}.`,
      speakText: "Build the commands, run them, and revise the route until every condition passes.",
      feedback: {
        correct: base.feedback.correct,
        wrong: mode === "author"
          ? `Start at ${from} and move one cell for each arrow. The path must end on ${expectedReference}. The correct answer shows one path that works.`
          : `Start at ${from} and move one cell for each arrow. The path must visit the relay at ${ref(rows, cols, checkpoint)}, keep out of the closed sector, and end on ${expectedReference}. The correct answer shows one path that works.`,
      },
    };
  }
  if (mode === "author" || mode === "checkpoint") {
    return { ...base, prompt: mode === "author" ? `Write a path from ${ref(rows, cols, start)} to ${expectedReference}.` : `Author a route that visits the relay before ${expectedReference}.`, speakText: `Build the commands, run them, and revise the route until every condition passes.` };
  }
  const invalid = [...route];
  invalid[Math.max(0, invalid.length - 2)] = invalid[Math.max(0, invalid.length - 2)] === "right" ? "down" : "right";
  if (layoutFor === testLayout) {
    const options = [
      { id: `valid-${round}`, label: `Route ${String.fromCharCode(65 + (round % 3))}`, route },
      { id: `fault-${round}`, label: `Route ${String.fromCharCode(66 + (round % 3))}`, route: invalid },
    ];
    if (round % 2) options.reverse();
    return { ...base, routeOptions: options, correctOptionId: `valid-${round}`, prompt: mode === "debug" ? "Which repaired route now reaches the destination?" : "Which route satisfies the mission rule?", speakText: `Replay each candidate from ${ref(rows, cols, start)} and choose the route that satisfies the whole rule.` };
  }
  // Three candidates (the right route, one wrong turn, one that stops a move short); the right one moves between A, B and C.
  const candidates = [
    { id: `valid-${round}`, route },
    { id: `fault-${round}`, route: invalid },
    { id: `short-${round}`, route: route.slice(0, -1) },
  ];
  const shift = (round * 2) % 3;
  const options = [...candidates.slice(shift), ...candidates.slice(0, shift)].map((option, index) => ({ ...option, label: `Route ${String.fromCharCode(65 + index)}` }));
  return { ...base, routeOptions: options, correctOptionId: `valid-${round}`, prompt: mode === "debug" ? "Which repaired route now reaches the destination?" : "Which route satisfies the mission rule?", speakText: `Replay each candidate from ${ref(rows, cols, start)} and choose the route that satisfies the whole rule.` };
}

export const traceRouteTask = (round: number, target: number) => make(round, "trace", target);
export const missingReferenceTask = (round: number, target: number) => make(round + 3, "missingReference", target);
export const authorRouteTask = (round: number, target: number) => make(round + 7, "author", target);
export const checkpointRouteTask = (round: number, target: number) => make(round + 11, "checkpoint", target);

/** The frozen Level 4 tests keep the maps they were written with. */
export const testMissingReferenceTask = (round: number, target: number) => make(round + 3, "missingReference", target, testLayout);
export const testAuthorRouteTask = (round: number, target: number) => make(round + 7, "author", target, testLayout);
export const testCheckpointRouteTask = (round: number, target: number) => make(round + 11, "checkpoint", target, testLayout);
export const debugGridRouteTask = (round: number, target: number) => make(round + 17, "debug", target);
export const compareGridRouteTask = (round: number, target: number) => make(round + 23, "compare", target);
