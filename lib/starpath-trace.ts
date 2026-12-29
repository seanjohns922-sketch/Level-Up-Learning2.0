// Starpath Level 2 "Trace the shape": the outline a finger follows round a shape, worked out in the
// shape's own 0-48 drawing box. Kept free of React so the integrity scripts can check every shape.
import { getL2Shape, l2ShapeVertices } from "@/data/activities/starpath/level2/l2-shapes";

export type Point = readonly [number, number];
export type TraceMode = "edge" | "sides" | "parallel" | "compare";
export type Side = { from: Point; to: Point; start: number; end: number };

/** A shape's outline as the trace sees it: the points in order round it, closed back to the first. */
export type TraceOutline = {
  curved: boolean;
  points: Point[];
  /** Distance round the outline at each point; the last entry is the whole way round. */
  at: number[];
  /** The straight sides in trace order (none on a curve). */
  sides: Side[];
  /** Where a tap or a key moves the trace on to: each corner, or each quarter of a curve. */
  stops: number[];
  total: number;
};

const CURVE_POINTS = 72;
/** How far (in drawing units) a finger may stray from the outline and still be tracing it. */
export const TRACE_REACH = 6;
/** How far ahead of the trace a finger may jump: a little under one short side. */
const TRACE_LOOKAHEAD = 0.22;
/** Close enough to the end to count as all the way round. */
const FINISH_SHARE = 0.03;

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The nearest point to `p` on the segment from `a` to `b`, and how far along it lies (0 to 1). */
export function closestOnSegment(a: Point, b: Point, p: Point): { point: Point; t: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return { point: [a[0] + dx * t, a[1] + dy * t], t };
}

export function traceOutline(shapeId: string): TraceOutline {
  const shape = getL2Shape(shapeId);
  const vertices = l2ShapeVertices(shape);
  const render = shape.render;
  const ring: Point[] = vertices ?? (render.kind === "ellipse"
    ? Array.from({ length: CURVE_POINTS }, (_, i) => {
      // Start at the top and go clockwise, like the hands of a clock.
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / CURVE_POINTS;
      return [render.x + render.w / 2 + (render.w / 2) * Math.cos(a), render.y + render.h / 2 + (render.h / 2) * Math.sin(a)] as Point;
    })
    : []);
  const points = [...ring, ring[0]!];
  const at = [0];
  for (let i = 1; i < points.length; i += 1) at.push(at[i - 1]! + dist(points[i - 1]!, points[i]!));
  const total = at[at.length - 1]!;
  const sides = vertices ? vertices.map((from, i) => ({ from, to: points[i + 1]!, start: at[i]!, end: at[i + 1]! })) : [];
  const stops = vertices ? sides.map((side) => side.end) : [1, 2, 3, 4].map((q) => (total * q) / 4);
  return { curved: !vertices, points, at, sides, stops, total };
}

/** The point a given distance round the outline. */
export function pointAt(outline: TraceOutline, distance: number): Point {
  const d = Math.max(0, Math.min(outline.total, distance));
  let i = 1;
  while (i < outline.at.length - 1 && outline.at[i]! < d) i += 1;
  const a = outline.points[i - 1]!;
  const b = outline.points[i]!;
  const span = outline.at[i]! - outline.at[i - 1]! || 1;
  const t = (d - outline.at[i - 1]!) / span;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** The traced part of the outline, as points from the start to the trace's head. */
export function tracedPoints(outline: TraceOutline, distance: number): Point[] {
  const inside = outline.points.filter((_, i) => outline.at[i]! < distance);
  return [...inside, pointAt(outline, distance)];
}

/**
 * Where the trace gets to when a finger is at `point`: the nearest spot on the outline that lies a
 * little ahead of the trace so far. A finger far from the outline, or jumping across the shape,
 * leaves the trace where it is. The trace never goes backwards, and snaps shut near the end.
 */
export function advanceTrace(outline: TraceOutline, traced: number, point: Point): number {
  const lookahead = outline.total * TRACE_LOOKAHEAD;
  let best = traced;
  for (let i = 1; i < outline.points.length; i += 1) {
    const a = outline.points[i - 1]!;
    const b = outline.points[i]!;
    const len = outline.at[i]! - outline.at[i - 1]!;
    if (!len) continue;
    const { point: near, t } = closestOnSegment(a, b, point);
    if (dist(near, point) > TRACE_REACH) continue;
    const along = outline.at[i - 1]! + len * t;
    if (along > traced && along <= traced + lookahead) best = Math.max(best, along);
  }
  return best >= outline.total * (1 - FINISH_SHARE) ? outline.total : best;
}

/** A tap (or a key) traces on to the next corner, or the next quarter of a curve. */
export function nextStop(outline: TraceOutline, traced: number): number {
  return outline.stops.find((stop) => stop > traced + 0.01) ?? outline.total;
}

/** The straight side a tap lands on (within reach), or null. */
export function sideAt(outline: TraceOutline, point: Point): number | null {
  let best: number | null = null;
  let bestGap = TRACE_REACH;
  outline.sides.forEach((side, index) => {
    const gap = dist(closestOnSegment(side.from, side.to, point).point, point);
    if (gap <= bestGap) { best = index; bestGap = gap; }
  });
  return best;
}

/** How many straight sides the trace has finished. */
export function sidesTraced(outline: TraceOutline, traced: number): number {
  return outline.sides.filter((side) => side.end <= traced + 0.01).length;
}

/** Where a side's number sits: just outside the middle of the side. */
export function sideLabelPoint(side: Side, centre: Point = [24, 24], offset = 5): Point {
  const mid: Point = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
  const away = dist(mid, centre) || 1;
  return [mid[0] + ((mid[0] - centre[0]) / away) * offset, mid[1] + ((mid[1] - centre[1]) / away) * offset];
}

/** Two straight sides are parallel when they run the same way: they never meet, however long they get. */
export function sidesParallel(a: Side, b: Side): boolean {
  const ax = a.to[0] - a.from[0];
  const ay = a.to[1] - a.from[1];
  const bx = b.to[0] - b.from[0];
  const by = b.to[1] - b.from[1];
  return Math.abs(ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by)) < 0.02;
}

/** Where two sides would meet if they ran on, or null for parallel sides. */
export function sidesMeetAt(a: Side, b: Side): Point | null {
  if (sidesParallel(a, b)) return null;
  const [x1, y1] = a.from; const [x2, y2] = a.to; const [x3, y3] = b.from; const [x4, y4] = b.to;
  const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
  return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
}

/** Every pair of parallel sides, by side index. */
export function parallelSidePairs(outline: TraceOutline): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  outline.sides.forEach((a, i) => outline.sides.forEach((b, j) => { if (j > i && sidesParallel(a, b)) pairs.push([i, j]); }));
  return pairs;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What the pad tells the child as the trace goes round, and once it is done. */
export function traceStatus(outline: TraceOutline, mode: TraceMode, traced: number, pair: [number, number] | null): string {
  const done = traced >= outline.total;
  if (traced === 0) return "Trace round with your finger.";
  if (outline.curved) {
    if (!done) return "This edge curves. Keep going round.";
    return mode === "parallel" ? "No straight sides, so no parallel sides." : "One curved edge, and no corners.";
  }
  const sides = sidesTraced(outline, traced);
  if (!done) return mode === "edge" ? `${plural(sides, "straight side")} so far.` : `${plural(sides, "side")} so far.`;
  if (mode === "parallel") {
    if (!pair) return "Now tap two sides to test them.";
    return sidesParallel(outline.sides[pair[0]]!, outline.sides[pair[1]]!) ? "These two never meet. They are parallel!" : "These two would meet. Not parallel.";
  }
  return mode === "edge" ? `${plural(sides, "straight side")}, ${plural(sides, "corner")}.` : `${plural(sides, "side")} all the way round.`;
}
