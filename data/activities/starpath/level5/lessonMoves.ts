import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { GRID_8 } from "./coordinateTasks";
import { applyMove, coordLabel, fewestMoves, movePhrase, runCommands, type MoveDir, type Point } from "./coordinates";

// Level 5 Starpath Week 5 lessons and weekly quiz only. The frozen Level 5 tests import moveAxisTask,
// commandsTask and routeTask from coordinateTasks.ts, which only ever move up or right and never need a
// detour, so those stay as they are. These move in all four directions, by more than one square, and
// their blocked sectors stand in the way, so the shortest route has to go around them.

type CoordTask = Extract<PracticeTask, { kind: "starpathCoordinate" }>;
type Choice = { id: string; label: string };

const BOUNDS = GRID_8;
const DIRS: readonly MoveDir[] = ["up", "right", "down", "left"];

function hash(value: number): number {
  let x = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}
/** A seeded whole number from 0 to n - 1. */
const roll = (seed: number, n: number) => hash(seed) % n;
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swap = roll(seed * 31 + index, index + 1);
    [output[index], output[swap]] = [output[swap]!, output[index]!];
  }
  return output;
}

const inside = (p: Point) => p.x >= 0 && p.y >= 0 && p.x <= BOUNDS.x && p.y <= BOUNDS.y;
/** A point away from the edges, so a move of up to four squares fits in some direction. */
const startPoint = (seed: number): Point => ({ x: 1 + roll(seed, 7), y: 1 + roll(seed + 1, 7) });
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A move in a direction that stays on the grid: the seeded direction, or the next one that fits. */
function fittingMove(start: Point, seed: number, steps: number): MoveDir {
  const first = roll(seed, 4);
  for (let turn = 0; turn < 4; turn += 1) {
    const dir = DIRS[(first + turn) % 4]!;
    if (inside(applyMove(start, dir, steps))) return dir;
  }
  return "up";
}

const base = (mode: CoordTask["mode"], render: CoordTask["render"], target: number): Pick<CoordTask, "kind" | "mode" | "render" | "target" | "bounds"> =>
  ({ kind: "starpathCoordinate", mode, render, target, bounds: BOUNDS });

/** Week 5 Lesson 1: the rover moves 2 to 4 squares up, down, left or right; tap where it lands. */
export function moveVariedTask(round: number, target: number): CoordTask {
  const start = startPoint(round * 7 + 1);
  const steps = 2 + roll(round + 3, 3);
  const dir = fittingMove(start, round + 5, steps);
  const end = applyMove(start, dir, steps);
  return {
    ...base("move", "tap", target),
    prompt: `The rover is at ${coordLabel(start)}. It moves ${movePhrase(dir, steps)}. Tap where it lands.`,
    speakText: `Moving ${dir} changes only one number. Start at ${coordLabel(start)} and count ${steps}.`,
    points: [{ id: "rover", x: start.x, y: start.y, kind: "rover" }], start, answer: end,
    feedback: { correct: "Correct — only one coordinate changed.", wrong: `Moving ${dir} changes just one number. Count ${steps} from the start.` },
  };
}

/** Week 5 Lesson 1: which number changed? A move along one axis changes one number; a move with two parts changes both. */
export function moveAxisVariedTask(round: number, target: number): CoordTask {
  const start = startPoint(round * 11 + 2);
  const twoParts = roll(round + 7, 3) === 0;
  const steps = 2 + roll(round + 2, 2);
  const first = fittingMove(start, round + 1, steps);
  const firstEnd = applyMove(start, first, steps);
  const crossDirs = first === "up" || first === "down" ? (["left", "right"] as const) : (["up", "down"] as const);
  const second = crossDirs.find((dir) => inside(applyMove(firstEnd, dir, 2))) ?? crossDirs[0];
  const end = twoParts ? applyMove(firstEnd, second, 2) : firstEnd;
  const answer = twoParts ? "both" : first === "up" || first === "down" ? "up" : "across";
  return {
    ...base("moveAxis", "options", target),
    prompt: `The rover moves from ${coordLabel(start)} to ${coordLabel(end)}. Which number changed?`,
    speakText: "Compare the two coordinates: the across number first, then the up number.",
    points: [{ id: "rover", x: start.x, y: start.y, kind: "rover" }, { id: "goal", x: end.x, y: end.y, kind: "goal" }],
    options: shuffled([
      { id: "across", label: "The across number (x)" },
      { id: "up", label: "The up number (y)" },
      { id: "both", label: "Both numbers" },
    ], round),
    correctOptionIds: [answer],
    feedback: { correct: "Yes — compare the across numbers, then the up numbers.", wrong: "Compare the pairs number by number: across first, then up." },
  };
}

/** Week 5 Lesson 2: follow three to five commands in any direction, then tap where the rover ends. */
export function followVariedTask(round: number, target: number): CoordTask {
  const start = startPoint(round * 13 + 3);
  const length = 3 + roll(round + 4, 3);
  const commands: MoveDir[] = [];
  let at = start;
  for (let step = 0; step < length; step += 1) {
    const dir = fittingMove(at, round * 17 + step, 1);
    commands.push(dir);
    at = applyMove(at, dir);
  }
  // A route that ends where it began asks nothing; turn the last step if it does.
  if (at.x === start.x && at.y === start.y) {
    const back = applyMove(at, commands[commands.length - 1]!, -1);
    const other = DIRS.find((dir) => dir !== commands[commands.length - 1] && inside(applyMove(back, dir)) && !(applyMove(back, dir).x === start.x && applyMove(back, dir).y === start.y))!;
    commands[commands.length - 1] = other;
  }
  const end = runCommands(start, commands, BOUNDS).end;
  return {
    ...base("follow", "tap", target),
    prompt: "Follow the commands and tap where the rover ends.",
    speakText: "Apply each command in order, one square at a time, starting from the rover.",
    points: [{ id: "rover", x: start.x, y: start.y, kind: "rover" }], start, givenCommands: commands, answer: end,
    feedback: { correct: "Correct — you followed every command.", wrong: "Apply the commands one at a time from the start, then tap the final point." },
  };
}

/** Week 5 Lesson 2: send the rover to the star in the fewest moves, any direction. */
export function commandsVariedTask(round: number, target: number): CoordTask {
  const start = startPoint(round * 19 + 4);
  let goal = startPoint(round * 23 + 5);
  if (Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y) < 3) goal = { x: BOUNDS.x - start.x, y: BOUNDS.y - start.y };
  return {
    ...base("commands", "commands", target),
    prompt: "Send the rover to the star in the fewest moves.",
    speakText: "Build a list of moves, then run it. Each command moves the rover one square. Use as few moves as you can.",
    points: [], start, goal, maxSteps: fewestMoves(start, goal, BOUNDS),
    feedback: { correct: "The rover reached the star in the fewest moves.", wrong: "Run your commands and check where the rover stops. Count across and up to the star, then use just those moves." },
  };
}

/**
 * A route around a wall of blocked sectors. Laid out in its own across (u) and up (v) frame, then flipped
 * and turned onto the grid, so walls stand upright or lie flat and the star can be in any direction.
 */
type Detour = { start: Point; goal: Point; blocked: Point[]; best: MoveDir[]; longer: MoveDir[]; straight: MoveDir[] };
function detour(round: number): Detour {
  const su = roll(round, 2), gu = 5 + roll(round + 1, 3), wall = su + 2 + roll(round + 2, gu - su - 3);
  const sv = 2 + roll(round + 3, 4), gv = 2 + roll(round + 4, 4);
  // The wall covers every straight row between the start and the star, and one more on one side, so going
  // round one end is shorter than going round the other.
  const lo = Math.min(sv, gv) - (roll(round + 5, 2) ? 1 : 0), hi = Math.max(sv, gv) + (roll(round + 5, 2) ? 0 : 1);
  const flipU = roll(round + 6, 2) === 1, flipV = roll(round + 7, 2) === 1, turn = roll(round + 8, 2) === 1;
  const place = (u: number, v: number): Point => {
    const x = flipU ? BOUNDS.x - u : u, y = flipV ? BOUNDS.y - v : v;
    return turn ? { x: y, y: x } : { x, y };
  };
  const dirOf = (axis: "u" | "v", sign: 1 | -1): MoveDir => {
    const flipped = (axis === "u" ? flipU : flipV) ? -sign : sign;
    const across = (axis === "u") !== turn;
    return across ? (flipped > 0 ? "right" : "left") : (flipped > 0 ? "up" : "down");
  };
  const run = (axis: "u" | "v", from: number, to: number) => Array.from({ length: Math.abs(to - from) }, () => dirOf(axis, to > from ? 1 : -1));
  const around = (row: number) => [...run("v", sv, row), ...run("u", su, gu), ...run("v", row, gv)];
  const over = around(hi + 1), under = around(lo - 1);
  const [best, longer] = over.length <= under.length ? [over, under] : [under, over];
  return {
    start: place(su, sv), goal: place(gu, gv),
    blocked: Array.from({ length: hi - lo + 1 }, (_, index) => place(wall, lo + index)),
    best, longer, straight: [...run("u", su, gu), ...run("v", sv, gv)],
  };
}

/** "3 up, 4 right, 2 down": a route in words, one part per straight run. */
function routeWords(moves: readonly MoveDir[]): string {
  const parts: string[] = [];
  moves.forEach((dir, index) => {
    if (index > 0 && moves[index - 1] === dir) return;
    let count = 1;
    while (moves[index + count] === dir) count += 1;
    parts.push(`${count} ${dir}`);
  });
  return parts.join(", ");
}

/** Week 5 Lesson 3: reach the star in the fewest moves; the blocked sectors force the rover round them. */
export function routeVariedTask(round: number, target: number): CoordTask {
  const { start, goal, blocked } = detour(round);
  return {
    ...base("route", "commands", target),
    prompt: "Reach the star with the fewest moves. Avoid the blocked sectors.",
    speakText: "Plan the shortest path around the blocked sectors. Every extra move or blocked sector fails the route.",
    points: [], start, goal, blocked, maxSteps: fewestMoves(start, goal, BOUNDS, blocked),
    feedback: { correct: "A clean, shortest route to the star.", wrong: "Go round the blocked sectors by the shorter end, and use no extra moves." },
  };
}

/** Week 5 Lesson 3, compare pathways: which written route is shortest and avoids the blocked sectors? */
export function routeCompareTask(round: number, target: number): CoordTask {
  const { start, goal, blocked, best, longer, straight } = detour(round);
  const labels: Choice[] = [
    { id: "best", label: capitalised(routeWords(best)) },
    { id: "longer", label: capitalised(routeWords(longer)) },
    { id: "straight", label: capitalised(routeWords(straight)) },
  ];
  return {
    ...base("route", "options", target),
    prompt: "Which route reaches the star in the fewest moves without crossing a blocked sector?",
    speakText: "Trace each route from the rover. Rule out any that crosses a blocked sector, then count the moves.",
    points: [], start, goal, blocked,
    options: shuffled(labels, round), correctOptionIds: ["best"],
    feedback: { correct: "Yes — it goes round the blocked sectors by the shorter end.", wrong: "Trace each route: one crosses a blocked sector, and one goes the long way round." },
  };
}
