import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getL4Figure, getL4QuizFigure, L4_QUIZ_FIGURES, figureSvg, type CompositeFigure } from "./composite-figures";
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

// A familiar shape described by its features, never by its name, for a written brief.
const SHAPE_CLUE: Record<string, string> = {
  triangle: "3 straight sides and 3 corners",
  square: "4 straight sides, all the same length",
  rectangle: "4 straight sides: 2 long and 2 short",
  circle: "round, with no corners",
};

/** A part as the subject of a sentence: "The roof", or "Wheel 2" for a numbered part. */
const partSubject = (label: string) => (/ \d+$/.test(label) ? label : `The ${label.toLowerCase()}`);

/**
 * Why a part is the shape it is: "The head has 4 straight sides, all the same length, so it is a square."
 * Leaves are many: "The top leaves have 3 straight sides and 3 corners, so they make a triangle."
 */
export function partShapeReason(label: string, shape: string): string {
  const many = /leaves$/i.test(label);
  const [is, has, so] = many ? ["are", "have", "so they make"] : ["is", "has", "so it is"];
  const clue = SHAPE_CLUE[shape];
  if (!clue) return `${partSubject(label)} ${is} shaped like ${withArticle(shape)}.`;
  return `${partSubject(label)} ${shape === "circle" ? is : has} ${clue}, ${so} ${withArticle(shape)}.`;
}

/** Parts and the shapes they get, in words: "Roof: triangle, Door: square". */
export const partsWords = (entries: Array<{ label: string; shape: string }>) => entries.map((entry) => `${entry.label}: ${entry.shape}`).join(", ");

type Box = { x: number; y: number; w: number; h: number };
/** Markers closer than this (viewBox units) would touch on screen. */
const MARKER_SPACING = 38;

/** Spots a marker may take in its part's box, as fractions across and down, the centre first. */
const MARKER_SPOTS = [0.5, 0.3, 0.7, 0.15, 0.85]
  .flatMap((fx, _, all) => all.map((fy) => [fx, fy] as const))
  .sort((a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5));

/**
 * Where each part's numbered marker sits: inside its own box, clear of every smaller part's box and at
 * least MARKER_SPACING from every other marker, as near the part's centre as that allows. Small parts
 * choose first; then every marker chooses again with all the others in place, so two narrow parts side
 * by side (a person's legs) both move apart rather than one being squeezed.
 */
export function briefMarkers(parts: Array<{ id: string; hit: Box }>): Map<string, { x: number; y: number }> {
  const area = (box: Box) => box.w * box.h;
  const inside = (point: { x: number; y: number }, box: Box) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  const placed = new Map<string, { x: number; y: number }>();
  const order = [...parts].sort((a, b) => area(a.hit) - area(b.hit));
  for (let pass = 0; pass < 3; pass += 1) {
    for (const part of order) {
      const candidates = MARKER_SPOTS.map(([fx, fy]) => ({ x: Math.round(part.hit.x + part.hit.w * fx), y: Math.round(part.hit.y + part.hit.h * fy) }));
      const others = [...placed].filter(([id]) => id !== part.id).map(([, point]) => point);
      const gap = (point: { x: number; y: number }) => Math.min(Infinity, ...others.map((other) => Math.hypot(other.x - point.x, other.y - point.y)));
      const clear = (point: { x: number; y: number }) => !parts.some((other) => other !== part && area(other.hit) < area(part.hit) && inside(point, other.hit));
      const best = candidates.find((point) => clear(point) && gap(point) >= MARKER_SPACING)
        ?? candidates.filter(clear).reduce((a, b) => (gap(b) > gap(a) ? b : a), candidates[0]!);
      placed.set(part.id, best);
    }
  }
  return placed;
}

/** A brief for a figure: every part by its sides and corners, never its shape's name, with its numbered marker. */
function partBrief(parts: Array<{ id: string; shape: string; hit: Box }>): CompositeTask["partBrief"] {
  const markers = briefMarkers(parts);
  return parts.map((part) => ({ partId: part.id, clue: SHAPE_CLUE[part.shape] ?? part.shape, at: markers.get(part.id)! }));
}

// ── Figure build (W1/W3 construct / alternate / model / simplify) ─────────────
/** Which pictures a figure task draws: the lesson set, or the Weeks 1 and 3 quiz-only set (L4-SP-03). */
type FigurePick = (round: number) => CompositeFigure;

function figureBuild(round: number, mode: CompositeTask["mode"], targetNumber: number, pick: FigurePick = getL4Figure): CompositeTask {
  const fig = pick(round);
  const noun = fig.name.toLowerCase();
  const framing: Record<string, string> = {
    construct: `Build the ${noun}.`,
    alternate: `Build the ${noun} from familiar shapes.`,
    model: `Create a clear ${noun} from the brief.`,
    simplify: `Build a simple ${noun} icon from familiar shapes.`,
  };
  // "Create a clear … from the brief" shows its brief, beside the glowing sockets (which it names) in a lesson.
  const brief = mode === "model" ? partBrief(fig.parts) : undefined;
  return {
    kind: "starpathComposite",
    mode,
    target: targetNumber,
    prompt: framing[mode] ?? `Build the ${noun}.`,
    speakText: brief
      ? `Read the brief. Pick the familiar shape each part needs, then tap that part's glowing socket to build the ${noun}.`
      : `Pick a familiar shape, then tap the glowing socket it fits. Build the ${noun}.`,
    designBrief: `A composite shape is made from familiar shapes. Fill each glowing socket with the shape that matches it to complete the ${noun}.`,
    figure: { id: fig.id, name: fig.name, viewBox: fig.viewBox, parts: fig.parts.map((p) => ({ id: p.id, label: p.label, shape: p.shape, solid: p.solid, ghost: p.ghost, hit: p.hit })) },
    buildPalette: ALL_SHAPES,
    ...(brief ? { partBrief: brief } : {}),
    feedback: { correct: `The ${noun} is complete!`, wrong: "Each glowing socket needs the familiar shape that matches its outline." },
  };
}

type Point = [number, number];
/** The corners of a part's drawing (or points round its rim, for a circle), read from its own SVG. */
function partPoints(solid: string): Point[] {
  const value = (name: string) => Number(new RegExp(`\\b${name}="(-?[\\d.]+)"`).exec(solid)?.[1]);
  if (solid.startsWith("<rect")) {
    const [x, y, w, h] = [value("x"), value("y"), value("width"), value("height")];
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  }
  if (solid.startsWith("<circle")) {
    const [cx, cy, r] = [value("cx"), value("cy"), value("r")];
    return Array.from({ length: 24 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 12), cy + r * Math.sin((i * Math.PI) / 12)] as Point);
  }
  const d = /\bd="([^"]+)"/.exec(solid)?.[1] ?? "";
  return [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) => [Number(match[1]), Number(match[2])] as Point);
}

/** Room left between the object and its outline (viewBox units). */
const OUTLINE_GAP = 7;
/**
 * One outline round the whole object: the smallest convex shape that holds every part, with a little room.
 * It shows where the object is without tracing any one part, so the shape of a part never shows.
 */
export function objectOutline(parts: Array<{ solid: string }>): string {
  const ring = (point: Point) => Array.from({ length: 8 }, (_, i) => [point[0] + OUTLINE_GAP * Math.cos((i * Math.PI) / 4), point[1] + OUTLINE_GAP * Math.sin((i * Math.PI) / 4)] as Point);
  const points = parts.flatMap((part) => partPoints(part.solid).flatMap(ring)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const hull: Point[] = [];
    for (const point of list) {
      while (hull.length >= 2 && cross(hull[hull.length - 2]!, hull[hull.length - 1]!, point) <= 0) hull.pop();
      hull.push(point);
    }
    return hull.slice(0, -1);
  };
  const hull = [...half(points), ...half([...points].reverse())];
  return `${hull.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} Z`;
}

/**
 * A quiz build: the same figure, worked from the brief alone. No part is outlined or shaded; the object
 * shows only as one outline with a numbered position for each part, and the brief describes every part
 * ("Roof: 3 straight sides and 3 corners"), so the child chooses each familiar shape from its features,
 * as the lessons' briefs teach. The build is checked once, when every part is placed.
 */
export function briefBuild(task: CompositeTask): CompositeTask {
  const figure = task.figure;
  if (!figure) return task;
  const noun = figure.name.toLowerCase();
  return {
    ...task,
    speakText: `Read the brief. Pick the familiar shape each numbered part needs, then tap that part's number. Press Check when the ${noun} is built.`,
    partBrief: task.partBrief ?? partBrief(figure.parts),
    briefOnly: { outline: objectOutline(figure.parts) },
    feedback: { ...task.feedback, wrong: "Read each part's clue in the brief: its sides and corners tell you the familiar shape." },
  };
}

// ── Figure scan (W1 "Shapes Within Shapes") — name the components ──────────────
function figureScan(round: number, targetNumber: number, pick: FigurePick = getL4Figure): CompositeTask {
  const fig = pick(round);
  const noun = fig.name.toLowerCase();
  const shapes = distinctShapes(fig);
  const correct = shapes.join(" + ");
  const missing = SHAPE_ORDER.filter((s) => !shapes.includes(s));
  // One wrong choice lists as many shapes as the right one or more: an extra shape, or, for a figure that uses all
  // four, its circle misread as an oval. So the right choice is never the only long one.
  const pool = [
    shapes.length > 1 ? shapes.slice(1).join(" + ") : `${shapes[0]} + circle`,
    (missing.length ? [...shapes, missing[0]] : [...shapes.slice(0, -1), "oval"]).join(" + "),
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

/**
 * How a sentence names a figure's lost or kept part: "its cab" and "the cab", or, for one of several
 * numbered parts ("Wheel 2"), "one of its wheels" and "every wheel". A person's parts are "their" parts.
 */
function partPhrases(figure: CompositeFigure, label: string): { missing: string; kept: string } {
  const owner = figure.id === "person" ? "their" : "its";
  const numbered = /^(.*\S) \d+$/.exec(label);
  if (numbered) {
    const noun = numbered[1]!.toLowerCase();
    return { missing: `one of ${owner} ${noun}s`, kept: `every ${noun}` };
  }
  const noun = label.toLowerCase();
  return { missing: `${owner} ${noun}`, kept: `the ${noun}` };
}

/** Why the complete build is better, in one of three wordings: every part, the part the other lost, or keeping that part. */
function completeReason(round: number, noun: string, lost: { missing: string; kept: string }): string {
  const wordings = [
    `It has every part that makes it look like ${withArticle(noun)}.`,
    `The other ${noun} is missing ${lost.missing}.`,
    `It keeps ${lost.kept}, so it looks like ${withArticle(noun)}.`,
  ];
  return wordings[((round % wordings.length) + wordings.length) % wordings.length]!;
}

// The two builds sit side by side: the first on the left, the second on the right.
const BUILD_SIDES = ["left", "right"] as const;

// ── Figure compare (W1/W3 "Evaluate") — pick the complete build + reason ───────
function figureCompare(round: number, targetNumber: number, pick: FigurePick = getL4Figure): CompositeTask {
  const fig = pick(round);
  const noun = fig.name.toLowerCase();
  // The quiz-only set has six pictures, so a picture comes round again within one quiz: each time round
  // it loses a different part, and the two rounds never ask the same question.
  const quizSet = pick === getL4QuizFigure;
  const dropped = fig.parts[(round + (quizSet ? Math.floor(round / L4_QUIZ_FIGURES.length) : 0)) % fig.parts.length]!;
  const lost = partPhrases(fig, dropped.label);
  const complete = figureSvg(fig, () => true);
  // The missing part leaves plain empty space (no outline), so the child has to notice what is gone.
  const broken = `<svg viewBox="${fig.viewBox}" xmlns="http://www.w3.org/2000/svg">${fig.parts.filter((part) => part.id !== dropped.id).map((part) => part.solid).join("")}</svg>`;
  // The complete build is A or B in a yes, no, no, yes rhythm, so neither letter runs on.
  const correctFirst = Math.floor(round / 2) % 2 === 0;
  const [completeSide, brokenSide] = correctFirst ? ["left", "right"] : ["right", "left"];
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
      { id: "whole", label: completeReason(round, noun, lost) },
      { id: "simple", label: `It uses fewer shapes, so the ${noun} is simpler.` },
      { id: "big", label: `Its shapes are bigger, so the ${noun} is easier to see.` },
    ], round % 3),
    correctReasonId: "whole",
    feedback: { correct: `Right — a complete ${noun} keeps every part.`, wrong: `The ${brokenSide} ${noun} is missing ${lost.missing}, so the ${completeSide} one is complete.` },
  };
}

/** A "Which one is complete?" answer in words: "Left build, because it has every part …". */
export function compareChoiceWords(task: CompositeTask, choiceId: string, reasonId: string): string {
  const index = (task.figureOptions ?? []).findIndex((option) => option.id === choiceId);
  const side = BUILD_SIDES[index] ?? BUILD_SIDES[0];
  const reason = task.reasonOptions?.find((option) => option.id === reasonId)?.label ?? "";
  const build = `${side.charAt(0).toUpperCase()}${side.slice(1)} build`;
  return reason ? `${build}, because ${reason.charAt(0).toLowerCase()}${reason.slice(1)}` : build;
}

/** A composite task's right answer in words, for the wrong-answer sheet and the quiz review. */
export function compositeAnswerWords(task: CompositeTask): string | null {
  if (task.figureOptions?.length && task.correctOptionId) return compareChoiceWords(task, task.correctOptionId, task.correctReasonId ?? "");
  if (task.figure) return partsWords(task.figure.parts);
  return task.options?.find((option) => option.id === task.correctOptionId)?.label ?? null;
}

// ── Week 1 / Week 3 exports (figure-based) ─────────────────────────────────────
export const componentScanTask = (round: number, targetNumber: number) => figureScan(round, targetNumber);
export const constructShapeTask = (round: number, targetNumber: number) => figureBuild(round, "construct", targetNumber);
export const alternateShapeTask = (round: number, targetNumber: number) => figureBuild(round + 2, "alternate", targetNumber);
export const modelTask = (round: number, targetNumber: number) => figureBuild(round + 5, "model", targetNumber);
export const simplifyTask = (round: number, targetNumber: number) => figureBuild(round + 3, "simplify", targetNumber);
export const evaluateModelTask = (round: number, targetNumber: number) => figureCompare(round, targetNumber);

// Weeks 1 and 3 weekly quizzes: the same tasks on pictures no lesson shows (L4-SP-03).
export const quizComponentScanTask = (round: number, targetNumber: number) => figureScan(round, targetNumber, getL4QuizFigure);
export const quizConstructShapeTask = (round: number, targetNumber: number) => figureBuild(round, "construct", targetNumber, getL4QuizFigure);
// The quiz's "from familiar shapes" builds start nine pictures on, so in Week 1 they take the pictures its other
// builds leave (twelve quiz pictures, ten builds): no picture is built twice in one quiz.
export const quizAlternateShapeTask = (round: number, targetNumber: number) => figureBuild(round + 9, "alternate", targetNumber, getL4QuizFigure);
export const quizModelTask = (round: number, targetNumber: number) => figureBuild(round + 5, "model", targetNumber, getL4QuizFigure);
export const quizSimplifyTask = (round: number, targetNumber: number) => figureBuild(round + 3, "simplify", targetNumber, getL4QuizFigure);
export const quizEvaluateModelTask = (round: number, targetNumber: number) => figureCompare(round, targetNumber, getL4QuizFigure);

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
