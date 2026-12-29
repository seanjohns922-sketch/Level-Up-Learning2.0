import type { PracticeTask, StarpathShape } from "@/data/activities/year1/practice-task";

// Shared route task builders for the Level 1 direction weeks: Build a Route
// (create an ordered algorithm) and Test & Fix (debug and improve a route).

type Dir = "up" | "down" | "left" | "right";
const GOAL_OBJECTS = ["star", "crystal", "flag"] as const;

// ── Build a Route (compose an ordered sequence) ──────────────────────────────
type RouteCase = {
  start: { r: number; c: number };
  goal: { r: number; c: number };
  preset?: Dir[];
};
const ROUTE_CASES: RouteCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 1, c: 2 }, preset: ["up"] },
  { start: { r: 3, c: 0 }, goal: { r: 3, c: 3 }, preset: ["right"] },
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 1 }, preset: ["up"] },
  { start: { r: 3, c: 3 }, goal: { r: 1, c: 1 }, preset: ["up"] },
];

const WIDE_ROUTE_CASES: RouteCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 7 }, preset: ["right", "right"] },
  { start: { r: 0, c: 0 }, goal: { r: 3, c: 7 }, preset: ["down", "right"] },
  { start: { r: 3, c: 7 }, goal: { r: 0, c: 0 }, preset: ["left", "left"] },
  { start: { r: 0, c: 7 }, goal: { r: 3, c: 0 }, preset: ["down", "left"] },
];

const RECORD_CASES: Array<{
  start: { r: number; c: number };
  route: Dir[];
}> = [
  { start: { r: 3, c: 0 }, route: ["up", "right", "up", "right"] },
  { start: { r: 3, c: 0 }, route: ["right", "right", "up", "right"] },
  { start: { r: 3, c: 3 }, route: ["up", "left", "left", "up"] },
  { start: { r: 2, c: 0 }, route: ["up", "right", "right", "down"] },
  { start: { r: 3, c: 1 }, route: ["right", "up", "up", "right"] },
  { start: { r: 1, c: 3 }, route: ["left", "down", "left", "down"] },
];

const MISSION_CASES: Array<{
  start: { r: number; c: number };
  goal: { r: number; c: number };
  blocked: Array<{ r: number; c: number }>;
  checkpoints: Array<{ r: number; c: number; object: string }>;
  rule: string;
}> = [
  {
    start: { r: 3, c: 0 },
    goal: { r: 0, c: 3 },
    blocked: [],
    checkpoints: [{ r: 2, c: 1, object: "crystal" }],
    rule: "Collect the crystal before reaching the goal.",
  },
  {
    start: { r: 3, c: 0 },
    goal: { r: 0, c: 3 },
    blocked: [{ r: 2, c: 0 }, { r: 1, c: 2 }],
    checkpoints: [],
    rule: "Avoid every asteroid square.",
  },
  {
    start: { r: 3, c: 3 },
    goal: { r: 0, c: 0 },
    blocked: [{ r: 1, c: 1 }],
    checkpoints: [{ r: 2, c: 2, object: "crystal" }],
    rule: "Collect the crystal and avoid the asteroid.",
  },
  {
    start: { r: 3, c: 1 },
    goal: { r: 0, c: 2 },
    blocked: [{ r: 2, c: 2 }],
    checkpoints: [{ r: 1, c: 1, object: "satellite" }],
    rule: "Visit the satellite and avoid the asteroid.",
  },
];

const WIDE_MISSION_CASES: Array<{
  start: { r: number; c: number };
  goal: { r: number; c: number };
  blocked: Array<{ r: number; c: number }>;
  checkpoints: Array<{ r: number; c: number; object: string }>;
  rule: string;
}> = [
  {
    start: { r: 3, c: 0 },
    goal: { r: 0, c: 7 },
    blocked: [{ r: 2, c: 2 }, { r: 1, c: 4 }],
    checkpoints: [
      { r: 3, c: 4, object: "crystal" },
      { r: 0, c: 5, object: "satellite" },
    ],
    rule: "Collect the crystal, visit the satellite and avoid both asteroids.",
  },
  {
    start: { r: 3, c: 7 },
    goal: { r: 0, c: 0 },
    blocked: [{ r: 2, c: 6 }, { r: 2, c: 3 }],
    checkpoints: [
      { r: 3, c: 4, object: "crystal" },
      { r: 1, c: 1, object: "satellite" },
    ],
    rule: "Collect both space objects, avoid the asteroids and reach the goal.",
  },
  {
    start: { r: 0, c: 0 },
    goal: { r: 3, c: 7 },
    blocked: [{ r: 1, c: 1 }, { r: 2, c: 4 }],
    checkpoints: [
      { r: 1, c: 3, object: "satellite" },
      { r: 2, c: 6, object: "crystal" },
    ],
    rule: "Visit the satellite and the crystal while avoiding both asteroids.",
  },
  {
    start: { r: 0, c: 7 },
    goal: { r: 3, c: 0 },
    blocked: [{ r: 1, c: 5 }, { r: 2, c: 2 }],
    checkpoints: [
      { r: 0, c: 3, object: "crystal" },
      { r: 3, c: 1, object: "satellite" },
    ],
    rule: "Collect the crystal and visit the satellite before reaching the goal.",
  },
];

function endpoint(start: { r: number; c: number }, route: Dir[]) {
  return route.reduce(
    (cell, direction) => {
      const delta = {
        up: { dr: -1, dc: 0 },
        down: { dr: 1, dc: 0 },
        left: { dr: 0, dc: -1 },
        right: { dr: 0, dc: 1 },
      }[direction];
      return { r: cell.r + delta.dr, c: cell.c + delta.dc };
    },
    start
  );
}

export function routeBuildTask(
  round: number,
  target: number,
  mode: "build" | "record" | "improve",
  object = "rover",
  grid: "standard" | "wide" = "standard"
): PracticeTask {
  const cases = grid === "wide" ? WIDE_ROUTE_CASES : ROUTE_CASES;
  const routeCase = cases[round % cases.length]!;
  const goalObject = GOAL_OBJECTS[round % GOAL_OBJECTS.length]!;
  const cols = grid === "wide" ? 8 : 4;
  const rows = 4;
  const prompt =
    mode === "record"
      ? `Record a route that takes the rover to the ${goalObject}.`
      : mode === "improve"
        ? `A route was started for you. Finish it so the rover reaches the ${goalObject}.`
        : `Build a route that takes the rover to the ${goalObject}.`;
  return {
    kind: "starpathRouteBuild",
    mode,
    prompt,
    speakText: `${prompt} Any route that stays on the grid and reaches the goal will work. Add moves in order, then press Run route to test it.`,
    target,
    cols,
    rows,
    object,
    start: routeCase.start,
    goal: { r: routeCase.goal.r, c: routeCase.goal.c, object: goalObject },
    palette: ["up", "down", "left", "right"],
    preset: mode === "improve" ? routeCase.preset : undefined,
    // Permit every simple path across the board instead of enforcing the
    // shortest route.
    maxSteps: cols * rows,
    feedback: {
      correct: "Your route reaches the goal — one of many routes that can work!",
      wrong: "The route must stay on the grid and finish on the goal. Follow each move from the start square.",
    },
  };
}

export function routeRecordTask(round: number, target: number): PracticeTask {
  const routeCase = RECORD_CASES[round % RECORD_CASES.length]!;
  const goalObject = GOAL_OBJECTS[round % GOAL_OBJECTS.length]!;
  const goal = endpoint(routeCase.start, routeCase.route);
  return {
    kind: "starpathRouteRecord",
    prompt: `Record the glowing route so a friend can reach the ${goalObject}.`,
    speakText:
      "Read the numbered trail from the rover to the goal. Add the matching directions in the same order, then send them to your friend.",
    target,
    cols: 4,
    rows: 4,
    object: "rover",
    start: routeCase.start,
    goal: { ...goal, object: goalObject },
    route: routeCase.route,
    feedback: {
      correct: "Your directions match the trail. Your friend reached the goal!",
      wrong: "Read the numbered trail from the start and check each direction in order.",
    },
  };
}

export function routeMissionTask(
  round: number,
  target: number,
  difficulty: "standard" | "wide" = "standard"
): PracticeTask {
  const cases = difficulty === "wide" ? WIDE_MISSION_CASES : MISSION_CASES;
  const mission = cases[round % cases.length]!;
  // The goal never looks like a checkpoint: "route to the crystal" with a crystal
  // to collect on the way would leave two crystals and no clear goal.
  const goalChoices = GOAL_OBJECTS.filter((object) => !mission.checkpoints.some((checkpoint) => checkpoint.object === object));
  const goalObject = goalChoices[(round + 1) % goalChoices.length]!;
  const cols = difficulty === "wide" ? 8 : 4;
  const rows = 4;
  return {
    kind: "starpathRouteBuild",
    mode: "mission",
    prompt: `Plan a mission route to the ${goalObject}.`,
    speakText: `${mission.rule} Any route that follows the mission rule and reaches the goal will work.`,
    target,
    cols,
    rows,
    object: "rover",
    start: mission.start,
    goal: { ...mission.goal, object: goalObject },
    palette: ["up", "down", "left", "right"],
    blocked: mission.blocked,
    checkpoints: mission.checkpoints,
    missionRule: mission.rule,
    singleAttempt: true,
    maxSteps: cols * rows,
    feedback: {
      correct: "Mission complete. Your planned route followed every rule!",
      wrong: "This route did not complete the mission. Check each rule, one move at a time.",
    },
  };
}

// ── Test & Fix (find the broken step in a route) ─────────────────────────────
type DebugCase = {
  goal: { r: number; c: number };
  steps: Dir[];
  corruptIndex: number;
  corruptDir: Dir;
  start: { r: number; c: number };
};
const DEBUG_CASES: DebugCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 1, c: 2 }, steps: ["up", "right", "up", "right"], corruptIndex: 2, corruptDir: "down" },
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 1 }, steps: ["up", "up", "right", "up"], corruptIndex: 1, corruptDir: "down" },
  { start: { r: 3, c: 3 }, goal: { r: 1, c: 1 }, steps: ["up", "left", "up", "left"], corruptIndex: 2, corruptDir: "down" },
  { start: { r: 0, c: 0 }, goal: { r: 2, c: 3 }, steps: ["right", "down", "right", "right", "down"], corruptIndex: 4, corruptDir: "up" },
  { start: { r: 3, c: 3 }, goal: { r: 0, c: 2 }, steps: ["up", "up", "left", "up"], corruptIndex: 1, corruptDir: "down" },
  { start: { r: 0, c: 3 }, goal: { r: 2, c: 0 }, steps: ["left", "down", "left", "left", "down"], corruptIndex: 2, corruptDir: "right" },
];

const WIDE_DEBUG_CASES: DebugCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 1, c: 6 }, steps: ["up", "right", "right", "up", "right", "right", "right", "right"], corruptIndex: 3, corruptDir: "down" },
  { start: { r: 0, c: 0 }, goal: { r: 3, c: 5 }, steps: ["right", "right", "down", "right", "down", "right", "right", "down"], corruptIndex: 4, corruptDir: "up" },
  { start: { r: 3, c: 7 }, goal: { r: 0, c: 1 }, steps: ["left", "left", "up", "left", "left", "up", "left", "left", "up"], corruptIndex: 5, corruptDir: "down" },
  { start: { r: 0, c: 7 }, goal: { r: 3, c: 2 }, steps: ["down", "left", "left", "down", "left", "left", "down", "left"], corruptIndex: 2, corruptDir: "right" },
];

export function routeDebugTask(
  round: number,
  target: number,
  object = "rover",
  grid: "standard" | "wide" = "standard"
): PracticeTask {
  const cases = grid === "wide" ? WIDE_DEBUG_CASES : DEBUG_CASES;
  const debugCase = cases[round % cases.length]!;
  const goalObject = GOAL_OBJECTS[round % GOAL_OBJECTS.length]!;
  const cols = grid === "wide" ? 8 : 4;
  const steps = debugCase.steps.map((direction, index) => ({
    id: `step-${target}-${index}`,
    direction: index === debugCase.corruptIndex ? debugCase.corruptDir : direction,
  }));
  return {
    kind: "starpathRouteDebug",
    prompt: `This route should reach the ${goalObject}, but one step is wrong. Which step?`,
    speakText: `Follow the steps in your head from the rover. One step goes the wrong way. Tap the step that breaks the route.`,
    target,
    cols,
    rows: 4,
    object,
    start: debugCase.start,
    goal: { r: debugCase.goal.r, c: debugCase.goal.c, object: goalObject },
    steps,
    wrongStepId: `step-${target}-${debugCase.corruptIndex}`,
    feedback: {
      correct: "You found the broken step. Swap it and the route works.",
      wrong: "Follow each step from the start. Find the one that heads the wrong way.",
    },
  };
}

// ── Week 8 Pathfinder (L1-17) ─────────────────────────────────────────────────
// Lesson 1: shape landmarks stand on the map and the rover goes to one of them by its shape.
const LANDMARK_LAYOUTS: Array<Array<{ r: number; c: number }>> = [
  [{ r: 0, c: 3 }, { r: 1, c: 0 }, { r: 0, c: 1 }, { r: 2, c: 3 }],
  [{ r: 0, c: 0 }, { r: 1, c: 3 }, { r: 2, c: 1 }, { r: 0, c: 2 }],
  [{ r: 1, c: 2 }, { r: 0, c: 0 }, { r: 2, c: 3 }, { r: 0, c: 3 }],
];
const LANDMARK_SHAPES: StarpathShape[] = ["triangle", "circle", "square", "rectangle"];

export function landmarkRouteTask(round: number, target: number): PracticeTask {
  const layout = LANDMARK_LAYOUTS[round % LANDMARK_LAYOUTS.length]!;
  const shapes = LANDMARK_SHAPES.map((_, i) => LANDMARK_SHAPES[(i + round) % LANDMARK_SHAPES.length]!);
  const landmarks = layout.map((cell, i) => ({ ...cell, shape: shapes[i]! }));
  const goal = landmarks[round % landmarks.length]!;
  const prompt = `Take the rover to the ${goal.shape} landmark.`;
  return {
    kind: "starpathRouteBuild",
    mode: "build",
    prompt,
    speakText: `${prompt} Find the ${goal.shape} on the map, then add moves in order and press Run route.`,
    target,
    cols: 4,
    rows: 4,
    object: "rover",
    start: { r: 3, c: round % 2 === 0 ? 0 : 3 },
    goal: { r: goal.r, c: goal.c, object: "landmark" },
    shapeLandmarks: landmarks,
    palette: ["up", "down", "left", "right"],
    maxSteps: 16,
    feedback: { correct: `The rover reached the ${goal.shape} landmark!`, wrong: `Find the ${goal.shape} on the map first, then follow each move from the start.` },
  };
}

// Lesson 2: asteroid squares block the way, so the route must go around them.
const OBSTACLE_CASES: Array<RouteCase & { blocked: Array<{ r: number; c: number }> }> = [
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 3 }, blocked: [{ r: 2, c: 0 }, { r: 1, c: 2 }, { r: 3, c: 2 }] },
  { start: { r: 3, c: 3 }, goal: { r: 0, c: 0 }, blocked: [{ r: 3, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 3 }] },
  { start: { r: 0, c: 0 }, goal: { r: 3, c: 3 }, blocked: [{ r: 0, c: 2 }, { r: 2, c: 1 }, { r: 1, c: 3 }] },
  { start: { r: 3, c: 1 }, goal: { r: 0, c: 2 }, blocked: [{ r: 2, c: 1 }, { r: 2, c: 2 }] },
];

export function obstacleRouteTask(round: number, target: number): PracticeTask {
  const routeCase = OBSTACLE_CASES[round % OBSTACLE_CASES.length]!;
  const goalObject = GOAL_OBJECTS[round % GOAL_OBJECTS.length]!;
  const prompt = `Plan a route to the ${goalObject} that goes around the asteroids.`;
  return {
    kind: "starpathRouteBuild",
    mode: "build",
    prompt,
    speakText: `${prompt} The rover cannot drive onto an asteroid square. Add moves in order, then press Run route.`,
    target,
    cols: 4,
    rows: 4,
    object: "rover",
    start: routeCase.start,
    goal: { ...routeCase.goal, object: goalObject },
    blocked: routeCase.blocked,
    palette: ["up", "down", "left", "right"],
    maxSteps: 16,
    feedback: { correct: "Your route went around every asteroid!", wrong: "Your route must not drive onto an asteroid square. Follow each move from the start." },
  };
}

// Lesson 3: two routes reach the same goal; the shorter one has fewer moves.
const COMPARE_CASES: Array<{ start: { r: number; c: number }; a: Dir[]; b: Dir[] }> = [
  { start: { r: 3, c: 0 }, a: ["up", "up", "right", "right"], b: ["right", "up", "up", "up", "right", "down"] },
  { start: { r: 3, c: 3 }, a: ["left", "up", "left", "up", "up", "right"], b: ["up", "up", "left"] },
  { start: { r: 0, c: 0 }, a: ["right", "down", "right", "down"], b: ["down", "down", "down", "right", "right", "up"] },
  { start: { r: 3, c: 1 }, a: ["up", "right", "right", "up", "left", "up"], b: ["up", "up", "up", "right"] },
];

export function routeCompareTask(round: number, target: number): PracticeTask {
  const compare = COMPARE_CASES[round % COMPARE_CASES.length]!;
  const goalObject = GOAL_OBJECTS[round % GOAL_OBJECTS.length]!;
  const goal = endpoint(compare.start, compare.a);
  const shorter = compare.a.length < compare.b.length ? 0 : 1;
  return {
    kind: "starpathRouteCompare",
    prompt: `Both routes reach the ${goalObject}. Which route is shorter?`,
    speakText: `Route A and Route B both take the rover to the ${goalObject}. Count the moves in each route. Which route is shorter?`,
    target,
    cols: 4,
    rows: 4,
    object: "rover",
    start: compare.start,
    goal: { ...goal, object: goalObject },
    routes: [compare.a, compare.b],
    shorter,
    feedback: {
      correct: `Yes! Route ${shorter ? "B" : "A"} takes ${Math.min(compare.a.length, compare.b.length)} moves, fewer than the other.`,
      wrong: `Count the moves: Route A has ${compare.a.length} and Route B has ${compare.b.length}. Fewer moves is shorter.`,
    },
  };
}
