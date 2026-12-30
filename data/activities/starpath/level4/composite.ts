import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getL4Figure, figureSvg, type CompositeFigure } from "./composite-figures";
import { getL4Object } from "./composite-objects";

export type CompositeTask = Extract<PracticeTask, { kind: "starpathComposite" }>;
export type CompositePlacement = { r: number; c: number; pieceId: string };

const key = (cell: { r: number; c: number }) => `${cell.r}:${cell.c}`;

const stackHeight = (item: CompositePlacement) => Number(item.pieceId.split("-")[1] ?? 0);

/**
 * The views a cube build makes, read off its own footprint (where on the board it sits does not matter):
 * front = the tallest stack in each column, left to right; side = the tallest stack in each row,
 * front row first; top = how many cells are covered.
 */
export function cubeViews(placements: CompositePlacement[]) {
  if (!placements.length) return { front: [], side: [], top: 0 };
  const rows = placements.map((item) => item.r);
  const cols = placements.map((item) => item.c);
  const [r0, r1, c0, c1] = [Math.min(...rows), Math.max(...rows), Math.min(...cols), Math.max(...cols)];
  const tallest = (inLine: (item: CompositePlacement) => boolean) => Math.max(0, ...placements.filter(inLine).map(stackHeight));
  return {
    front: Array.from({ length: c1 - c0 + 1 }, (_, i) => tallest((item) => item.c === c0 + i)),
    side: Array.from({ length: r1 - r0 + 1 }, (_, i) => tallest((item) => item.r === r1 - i)),
    top: placements.length,
  };
}

const cubeCount = (placements: CompositePlacement[]) => placements.reduce((sum, item) => sum + stackHeight(item), 0);
const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((value, index) => value === b[index]);

// Week 2 cube boards. A build that shows the given front, side and top views is right, wherever it sits
// and however its stacks are arranged; "Hidden Structure" builds must also use the fewest cubes.
export function isCompositeSolution(task: CompositeTask, placements: CompositePlacement[]) {
  if (task.viewLabels) {
    const views = cubeViews(placements);
    const matches = sameList(views.front, task.viewLabels.front) && sameList(views.side, task.viewLabels.side) && views.top === task.viewLabels.top;
    const fewest = Math.min(...(task.validSolutions ?? []).map(cubeCount));
    return matches && (task.mode !== "hidden" || cubeCount(placements) <= fewest);
  }
  const actual = new Map(placements.map((item) => [key(item), item.pieceId]));
  const solutions = task.validSolutions ?? [];
  return solutions.some((solution) => solution.length === actual.size && solution.every((item) => actual.get(key(item)) === item.pieceId));
}

function rotate<T>(items: T[], by: number): T[] {
  const n = items.length;
  if (!n) return items;
  const s = ((by % n) + n) % n;
  return [...items.slice(s), ...items.slice(0, s)];
}

const SHAPE_ORDER = ["triangle", "square", "rectangle", "circle"] as const;
const ALL_SHAPES: string[] = [...SHAPE_ORDER];
// Figure names are title case for labels; sentences use the lower-case noun ("an ice cream").
const withArticle = (noun: string) => `${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}`;
function distinctShapes(fig: CompositeFigure): string[] {
  const set = new Set(fig.parts.map((p) => p.shape));
  return SHAPE_ORDER.filter((s) => set.has(s));
}

// ── Figure build (W1/W3 construct / alternate / model / simplify) ─────────────
function figureBuild(round: number, mode: CompositeTask["mode"], targetNumber: number): CompositeTask {
  const fig = getL4Figure(round);
  const noun = fig.name.toLowerCase();
  const framing: Record<string, string> = {
    construct: `Build the ${noun}.`,
    alternate: `Build the ${noun} from familiar shapes.`,
    model: `Create a clear ${noun} from the brief.`,
    simplify: `Build a simple ${noun} icon from familiar shapes.`,
  };
  return {
    kind: "starpathComposite",
    mode,
    target: targetNumber,
    prompt: framing[mode] ?? `Build the ${noun}.`,
    speakText: `Pick a familiar shape, then tap the glowing socket it fits. Build the ${noun}.`,
    designBrief: `A composite shape is made from familiar shapes. Fill each glowing socket with the shape that matches it to complete the ${noun}.`,
    figure: { id: fig.id, name: fig.name, viewBox: fig.viewBox, parts: fig.parts.map((p) => ({ id: p.id, label: p.label, shape: p.shape, solid: p.solid, ghost: p.ghost, hit: p.hit })) },
    buildPalette: ALL_SHAPES,
    feedback: { correct: `The ${noun} is complete!`, wrong: "Each glowing socket needs the familiar shape that matches its outline." },
  };
}

// A familiar shape described by its features, never by its name, for a written brief.
const SHAPE_CLUE: Record<string, string> = {
  triangle: "3 straight sides and 3 corners",
  square: "4 straight sides, all the same length",
  rectangle: "4 straight sides: 2 long and 2 short",
  circle: "round, with no corners",
};

type Box = { x: number; y: number; w: number; h: number };
/** Markers closer than this (viewBox units) would touch on screen. */
const MARKER_SPACING = 26;

/**
 * Where each part's numbered marker sits: inside its own box, clear of every smaller part's box and of
 * the markers already placed. Small parts are placed first, at their centres; a larger part that holds
 * one (a wall round its door) moves its marker to a free spot of its own.
 */
export function briefMarkers(parts: Array<{ id: string; hit: Box }>): Map<string, { x: number; y: number }> {
  const area = (box: Box) => box.w * box.h;
  const inside = (point: { x: number; y: number }, box: Box) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  const spots = [[0.5, 0.5], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const;
  const placed = new Map<string, { x: number; y: number }>();
  for (const part of [...parts].sort((a, b) => area(a.hit) - area(b.hit))) {
    const candidates = spots.map(([fx, fy]) => ({ x: Math.round(part.hit.x + part.hit.w * fx), y: Math.round(part.hit.y + part.hit.h * fy) }));
    const gap = (point: { x: number; y: number }) => Math.min(Infinity, ...[...placed.values()].map((other) => Math.hypot(other.x - point.x, other.y - point.y)));
    const clear = (point: { x: number; y: number }) => !parts.some((other) => other !== part && area(other.hit) < area(part.hit) && inside(point, other.hit));
    const best = candidates.find((point) => clear(point) && gap(point) >= MARKER_SPACING)
      ?? candidates.reduce((a, b) => (gap(b) > gap(a) ? b : a));
    placed.set(part.id, best);
  }
  return placed;
}

/**
 * The Week 3 quiz's builds: the same figure, but no socket shows the shape it needs. Each part is a
 * numbered marker on the figure's shadow and the brief describes it ("Roof: 3 straight sides and 3
 * corners"), so the child chooses each familiar shape from its features, as the lessons' briefs ask.
 */
export function briefBuild(task: CompositeTask): CompositeTask {
  const figure = task.figure;
  if (!figure) return task;
  const noun = figure.name.toLowerCase();
  const markers = briefMarkers(figure.parts);
  return {
    ...task,
    speakText: `Read the brief. Pick the familiar shape each numbered part needs, then tap that part's number to build the ${noun}.`,
    partBrief: figure.parts.map((part) => ({ partId: part.id, clue: SHAPE_CLUE[part.shape] ?? part.shape, at: markers.get(part.id)! })),
    feedback: { ...task.feedback, wrong: "Read each part's clue in the brief: its sides and corners tell you the familiar shape." },
  };
}

// ── Figure scan (W1 "Shapes Within Shapes") — name the components ──────────────
function figureScan(round: number, targetNumber: number): CompositeTask {
  const fig = getL4Figure(round);
  const noun = fig.name.toLowerCase();
  const shapes = distinctShapes(fig);
  const correct = shapes.join(" + ");
  const missing = SHAPE_ORDER.filter((s) => !shapes.includes(s));
  const pool = [
    shapes.length > 1 ? shapes.slice(1).join(" + ") : `${shapes[0]} + circle`,
    [...new Set([...shapes, missing[0] ?? "circle"])].join(" + "),
    `${shapes[0]} + ${missing[0] ?? "circle"}`,
  ];
  const wrong = pool.filter((p) => p && p !== correct);
  const options = rotate([
    { id: "a", label: correct },
    { id: "b", label: wrong[0] ?? "square + circle" },
    { id: "c", label: wrong[1] ?? "triangle + circle" },
  ], round % 3);
  return {
    kind: "starpathComposite",
    mode: "scan",
    target: targetNumber,
    prompt: `Which familiar shapes make this ${noun}?`,
    speakText: `Look at the ${noun}. Which familiar shapes is it built from?`,
    designBrief: `A composite shape is made from familiar shapes. Name the shapes you can see.`,
    figureSvg: figureSvg(fig, () => true),
    options,
    correctOptionId: "a",
    feedback: { correct: `Yes — ${withArticle(noun)} is ${correct}.`, wrong: `Look at each part: this ${noun} is ${correct}.` },
  };
}

/** Why the complete build is better, in one of three wordings: every part, the part the other lost, or keeping that part. */
function completeReason(round: number, noun: string, lostPart: string): string {
  const wordings = [
    `It has every part that makes it look like ${withArticle(noun)}.`,
    `The other ${noun} is missing its ${lostPart}.`,
    `It keeps the ${lostPart}, so it still looks like ${withArticle(noun)}.`,
  ];
  return wordings[((round % wordings.length) + wordings.length) % wordings.length]!;
}

// ── Figure compare (W1/W3 "Evaluate") — pick the complete build + reason ───────
function figureCompare(round: number, targetNumber: number): CompositeTask {
  const fig = getL4Figure(round);
  const noun = fig.name.toLowerCase();
  const dropId = fig.parts[round % fig.parts.length]!.id;
  const complete = figureSvg(fig, () => true);
  // The missing part leaves plain empty space (no outline), so the child has to notice what is gone.
  const broken = `<svg viewBox="${fig.viewBox}" xmlns="http://www.w3.org/2000/svg">${fig.parts.filter((part) => part.id !== dropId).map((part) => part.solid).join("")}</svg>`;
  // The complete build is A or B in a yes, no, no, yes rhythm, so neither letter runs on.
  const correctFirst = Math.floor(round / 2) % 2 === 0;
  return {
    kind: "starpathComposite",
    mode: "evaluate",
    target: targetNumber,
    prompt: `Two builders made ${withArticle(noun)}. Which one is complete?`,
    speakText: `Two ${noun} builds. Choose the complete one, then the reason.`,
    designBrief: `A good model keeps every part that gives the ${noun} its shape.`,
    figureOptions: correctFirst ? [{ id: "a", svg: complete }, { id: "b", svg: broken }] : [{ id: "a", svg: broken }, { id: "b", svg: complete }],
    correctOptionId: correctFirst ? "a" : "b",
    // Every reason names the object and sounds possible; only one is about the model's shape. The right
    // reason is worded three ways, so it is never the same sentence every time.
    reasonOptions: rotate([
      { id: "whole", label: completeReason(round, noun, fig.parts.find((part) => part.id === dropId)!.label.toLowerCase()) },
      { id: "simple", label: `It uses fewer shapes, so the ${noun} is simpler.` },
      { id: "big", label: `Its shapes are bigger, so the ${noun} is easier to see.` },
    ], round % 3),
    correctReasonId: "whole",
    feedback: { correct: `Right — a complete ${noun} keeps every part.`, wrong: `Look for the build that is missing a part of the ${noun}.` },
  };
}

// ── Week 1 / Week 3 exports (figure-based) ─────────────────────────────────────
export const componentScanTask = (round: number, targetNumber: number) => figureScan(round, targetNumber);
export const constructShapeTask = (round: number, targetNumber: number) => figureBuild(round, "construct", targetNumber);
export const alternateShapeTask = (round: number, targetNumber: number) => figureBuild(round + 2, "alternate", targetNumber);
export const modelTask = (round: number, targetNumber: number) => figureBuild(round + 5, "model", targetNumber);
export const simplifyTask = (round: number, targetNumber: number) => figureBuild(round + 3, "simplify", targetNumber);
export const evaluateModelTask = (round: number, targetNumber: number) => figureCompare(round, targetNumber);

// ── Week 2 exports (cube solids — unchanged this pass) ─────────────────────────
const SOLIDS = [
  { id: "cube-1", label: "1 cube high", colour: "#8b5cf6" },
  { id: "cube-2", label: "2 cubes high", colour: "#0ea5e9" },
  { id: "cube-3", label: "3 cubes high", colour: "#f97316" },
];

// Cube boards drawn from above, back row first ("." is an empty cell; a digit is a stack's height).
// "Build from a View" boards: each needs every stack it shows.
const VIEW_BOARDS = [
  [".2.", "131"], ["2..", "121"], ["13", "2."], [".3", "12", "1."],
  ["21", ".3"], ["1.2", "131"], ["3.", "12"], ["12.", ".21"],
];
// "Hidden Structure" boards: one cube sits behind a taller stack, where neither camera can see how
// tall it is, so the fewest-cubes build keeps it at 1 cube.
const HIDDEN_BOARDS = [
  ["21", "13"], ["12", "31"], ["1.", "13", "2."], ["211", ".3."], [".12", "231"], ["31", "12"],
];

function solid(round: number, mode: CompositeTask["mode"], targetNumber: number): CompositeTask {
  const boards = mode === "hidden" ? HIDDEN_BOARDS : VIEW_BOARDS;
  const board = boards[((round % boards.length) + boards.length) % boards.length]!;
  // Sit the build in the front-left of the 4 × 3 board.
  const rowOffset = 3 - board.length;
  const solution: CompositePlacement[] = board.flatMap((line, r) => [...line].flatMap((cell, c) => (cell === "." ? [] : [{ r: r + rowOffset, c, pieceId: `cube-${cell}` }])));
  const views = cubeViews(solution);
  return {
    kind: "starpathComposite",
    mode,
    prompt: mode === "hidden" ? "Build it to match all three views, using the fewest cubes." : mode === "views" ? "Build the object to match all three views." : "Combine solids to satisfy the equipment brief.",
    speakText: mode === "hidden"
      ? "Choose stack heights and positions so the front, side and top views all match, using the fewest cubes."
      : "Choose stack heights and positions so the front, side and top views all match.",
    target: targetNumber,
    boardId: `l4-solid-${mode}-${round}`,
    cols: 4,
    rows: 3,
    palette: SOLIDS,
    targetCells: solution.map(({ r, c }) => ({ r, c })),
    validSolutions: [solution],
    maxPieces: solution.length,
    viewLabels: views,
    designBrief: mode === "hidden" ? "Use the fewest cubes that still match every view." : "Every stack must agree with the front, side and top views.",
    feedback: { correct: "The structure matches the front, side and top views.", wrong: "Compare every stack with the front, side and top views." },
  };
}

// "Combine the Solids" builds a composite OBJECT from familiar solids (same
// figure-build card, 3D-solid palette). Views/hidden keep the cube-evidence board.
const SOLID_SHAPES = ["cube", "cylinder", "cone", "sphere", "prism"];
function objectBuild(round: number, targetNumber: number): CompositeTask {
  const obj = getL4Object(round);
  const noun = obj.name.toLowerCase();
  return {
    kind: "starpathComposite",
    mode: "solid",
    target: targetNumber,
    prompt: `Build the ${noun} from familiar solids.`,
    speakText: `Pick a familiar solid, then tap the glowing socket it fits. Build the ${noun}.`,
    designBrief: `A composite object is made from familiar solids. Fill each glowing socket with the solid that matches it to build the ${noun}.`,
    figure: { id: obj.id, name: obj.name, viewBox: obj.viewBox, parts: obj.parts.map((p) => ({ id: p.id, label: p.label, shape: p.shape, solid: p.solid, ghost: p.ghost, hit: p.hit })) },
    buildPalette: SOLID_SHAPES,
    feedback: { correct: `The ${noun} is complete!`, wrong: "Each glowing socket needs the familiar solid that matches its outline." },
  };
}

export const solidAssemblyTask = (round: number, targetNumber: number) => objectBuild(round, targetNumber);
export const viewBuildTask = (round: number, targetNumber: number) => solid(round + 2, "views", targetNumber);
export const hiddenStructureTask = (round: number, targetNumber: number) => solid(round + 4, "hidden", targetNumber);
