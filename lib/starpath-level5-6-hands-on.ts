// Starpath Levels 5-6 hands-on rules: Level 5 transformations are done by moving a copy of the shape
// (drag to slide, flip over the mirror line, turn about the centre) instead of tapping one point, and
// Level 6 tessellations build a patch of tile copies before the question. Pure functions, shared by the
// cards and the integrity script. The task data is never changed: a moved copy is marked exactly as a
// tapped point was, against the task's own answer.
import type { Point } from "@/data/activities/starpath/level5/coordinates";
import { reflect, rotate, type MirrorLine } from "@/data/activities/starpath/level5/transforms";

/** The level whose slides, flips and turns move a copy of the shape. */
export const STARPATH_TRANSFORM_LEVEL = 5;
/** The level whose tessellations are built as a patch first. */
export const STARPATH_TESSELLATION_LEVEL = 6;
/** Tiles in a patch before the question wakes. */
export const PATCH_MIN_TILES = 7;

type TransformLike = { kind: string; mode?: string; render?: string; shape?: Point[]; markStart?: Point; answer?: Point; expectedShape?: Point[]; line?: MirrorLine; centre?: Point; rotation?: number };

/** "Slide/reflect/turn the shape, tap where the marked corner lands" and "tap all three vertices": moved as a copy. */
export function moveCopyTask(task: TransformLike): boolean {
  if (task.kind !== "starpathTransform" || task.render !== "tap" || !task.shape?.length) return false;
  if (!["translate", "reflect", "rotate"].includes(task.mode ?? "")) return false;
  if (task.expectedShape) return task.expectedShape.length === task.shape.length;
  return !!task.markStart && !!task.answer && task.shape.some((p) => p.x === task.markStart!.x && p.y === task.markStart!.y);
}

/** Which point of the shape is the marked one (the first for a whole-shape task). */
export const markIndex = (task: TransformLike) => Math.max(0, task.shape!.findIndex((p) => p.x === task.markStart?.x && p.y === task.markStart?.y));

/** A slide by whole steps, kept on the grid. */
export function slideCopy(points: Point[], dx: number, dy: number, bounds: { x: number; y: number }): Point[] {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const ddx = Math.max(-Math.min(...xs), Math.min(bounds.x - Math.max(...xs), dx));
  const ddy = Math.max(-Math.min(...ys), Math.min(bounds.y - Math.max(...ys), dy));
  return points.map((p) => ({ x: p.x + ddx, y: p.y + ddy }));
}

/** A flip: over the task's mirror line, or (with none) over the copy's own upright middle. */
export function flipCopy(points: Point[], line?: MirrorLine): Point[] {
  if (line) return reflect(points, line);
  const xs = points.map((p) => p.x);
  return reflect(points, { axis: "vertical", at: (Math.min(...xs) + Math.max(...xs)) / 2 });
}

/** A quarter turn clockwise: about the task's centre, or (with none) about the copy's first point. */
export const turnCopy = (points: Point[], centre?: Point): Point[] => rotate(points, centre ?? points[0]!, 90);

/** A quarter turn anticlockwise ("Turn ¼ back"), about the same centre: it undoes one clockwise turn. */
export const turnCopyBack = (points: Point[], centre?: Point): Point[] => rotate(points, centre ?? points[0]!, 270);

/** The shape's image, corner for corner: slid by the marked corner's step, flipped in the mirror line, or turned about the centre. */
export function copyImage(task: TransformLike): Point[] {
  const shape = task.shape!;
  if (task.expectedShape) return task.expectedShape;
  if (task.mode === "reflect") return flipCopy(shape, task.line);
  if (task.mode === "rotate") {
    // The copy turns a quarter turn clockwise per press: once, twice for a half turn, three times for a
    // quarter turn anticlockwise.
    let turned = turnCopy(shape, task.centre);
    for (let press = 90; press < (task.rotation ?? 90); press += 90) turned = turnCopy(turned, task.centre);
    return turned;
  }
  const dx = task.answer!.x - task.markStart!.x, dy = task.answer!.y - task.markStart!.y;
  return shape.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

/**
 * The moved copy is right only when every corner, in order, sits where the slide, flip or turn sends that
 * corner. A copy that was only slid (or slid by a tap) onto the answer point faces the wrong way, so it is
 * marked wrong even when its marked corner is on the answer.
 */
export function copyIsRight(task: TransformLike, copy: Point[]): boolean {
  const image = copyImage(task);
  return copy.length === image.length && copy.every((p, i) => p.x === image[i]!.x && p.y === image[i]!.y);
}

/** True when every point is on the grid. */
export const onGrid = (points: Point[], bounds: { x: number; y: number }) => points.every((p) => p.x >= 0 && p.y >= 0 && p.x <= bounds.x && p.y <= bounds.y);

/**
 * What the child reads when a flip or turn would take the copy off the grid, so a press is never silently
 * ignored. A half turn is the same both ways round, so there the other button is named; for a quarter turn
 * the direction is the skill, so no button is named.
 */
export function offGridWords(task: TransformLike, press: "flip" | "turn" | "turnBack"): string {
  if (press === "flip") return "That flip would take the copy off the grid.";
  if (task.rotation === 180) return `That turn would take the copy off the grid. A half turn is the same both ways round: try ${press === "turn" ? "Turn ¼ back" : "Turn ¼"}.`;
  return "That turn would take the copy off the grid.";
}

/** The prompt as the child now works it: the copy is moved, not a point tapped. The task's own words are kept otherwise. */
export function moveCopyPrompt(prompt: string): string {
  return prompt
    .replace(/ Tap where the marked corner lands\.$/, " Move the copy so its marked corner lands in the right place.")
    .replace(/ Tap all three vertices of its image\.$/, " Move the copy onto its image.");
}

type TessellationLike = { kind: string; tileId?: string };
/** Every Level 6 tessellation question builds a patch of copies first; the question itself is unchanged. */
export const patchTask = (task: TessellationLike) => task.kind === "starpathTessellation" && !!task.tileId;
