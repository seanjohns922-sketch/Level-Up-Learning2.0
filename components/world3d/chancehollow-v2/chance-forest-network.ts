// The forest network inside Chance Hollow: little glades joined by narrow winding trails, and creeks
// running off the river into small pools. It grows with the level (Levels 3 to 6 are Years 3 to 6):
// Level 3 has the south loop, Level 4 adds the middle glades and two creeks, Level 5 the west loop and
// a third creek. Plain numbers and functions (no drawing), shared by the world and the QA checks.
import * as THREE from "three";
import { segDist, type V2 } from "./chance-layout";

export type GladeId = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J";
export type GladeLandmark = "mushrooms" | "fox-den" | "old-oak" | "jetty" | "hollow-log" | "wishing-well" | "spinner-stones" | "berries" | "owl-tree" | "frog-pond";
export type Glade = { id: GladeId; name: string; at: V2; r: number; level: number; landmark: GladeLandmark };
export type Trail = { level: number; path: V2[]; from: GladeId | "path"; to: GladeId | "path" };
export type Pool = { at: V2; r: number };
export type Creek = { level: number; path: V2[]; pool: Pool };

/** A trail is about three metres wide. */
export const TRAIL_HALF = 1.5;
/** How far past a trail's or glade's edge the explorer may step onto the moss (the path and village allow the same). */
export const FOREST_MARGIN = 1.4;
/** The first stretch of a trail that opens at a later level: overgrown, with a branch across it. */
export const STUB_LENGTH = 8;

/** The ten glades, each a small clearing with its own landmark, and the level it opens at. */
export const GLADES: readonly Glade[] = [
  { id: "A", name: "Mushroom Ring", at: [29, -59], r: 6.5, level: 3, landmark: "mushrooms" },
  { id: "J", name: "Frog Pond", at: [-18, -22], r: 6.5, level: 3, landmark: "frog-pond" },
  { id: "E", name: "Hollow Log", at: [8, -62], r: 6.5, level: 3, landmark: "hollow-log" },
  { id: "D", name: "Fishing Jetty", at: [76.5, -63], r: 3.4, level: 3, landmark: "jetty" },
  { id: "B", name: "Fox Den", at: [25, -87], r: 6.5, level: 4, landmark: "fox-den" },
  { id: "F", name: "Wishing Well", at: [-6, -90], r: 6.5, level: 4, landmark: "wishing-well" },
  { id: "I", name: "Owl Tree", at: [-50, -36], r: 6.5, level: 4, landmark: "owl-tree" },
  { id: "G", name: "Spinner Stones", at: [-42, -72], r: 6.5, level: 5, landmark: "spinner-stones" },
  { id: "H", name: "Berry Patch", at: [-34, -110], r: 6.5, level: 5, landmark: "berries" },
  { id: "C", name: "Old Oak Lookout", at: [-12, -128], r: 6.5, level: 5, landmark: "old-oak" },
];
export const gladeById = (id: GladeId) => GLADES.find((g) => g.id === id)!;
const g = (id: GladeId) => gladeById(id).at;

/** The Frog Pond's pond, at the side of its glade. */
export const FROG_POND: Pool = { at: [-22, -16.2], r: 3.4 };

/** The jetty: a short boardwalk from the bank out over the river, at deck height. */
export const JETTY = { a: [73.5, -62.6] as V2, b: [82.5, -63.4] as V2, half: 1.25, deck: -0.3 };
export const onJetty = (x: number, z: number) => segDist(x, z, JETTY.a, JETTY.b) < JETTY.half;

/** A smooth curve through the control points (Catmull-Rom), `n` pieces per span. */
export function smoothCurve(pts: readonly V2[], n = 8): V2[] {
  if (pts.length < 3) return [...pts];
  const out: V2[] = [], P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as V2);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const trail = (level: number, from: Trail["from"], to: Trail["to"], pts: V2[]): Trail => ({ level, from, to, path: smoothCurve(pts) });
/** Every trail joins two glades or a glade and the river path, so there are no dead ends. Three lead back to the path (plus the jetty spur). */
export const TRAILS: readonly Trail[] = [
  trail(3, "path", "A", [[69.4, -45.4], [58, -52], [43, -59], g("A")]),
  trail(3, "A", "E", [g("A"), [19, -64], g("E")]),
  trail(3, "A", "J", [g("A"), [14, -44], [-2, -32], g("J")]),
  trail(3, "E", "J", [g("E"), [-6, -44], g("J")]),
  trail(3, "path", "D", [[70.9, -60], [73.6, -62.6]]),
  trail(4, "E", "F", [g("E"), [2, -74], g("F")]),
  trail(4, "F", "B", [g("F"), [10, -88], g("B")]),
  trail(4, "B", "path", [g("B"), [40, -87], [56, -87], [67.2, -87.5]]),
  trail(4, "J", "I", [g("J"), [-36, -26], g("I")]),
  trail(5, "E", "G", [g("E"), [-12, -55], [-28, -62], g("G")]),
  trail(5, "G", "I", [g("G"), [-48, -55], g("I")]),
  trail(5, "G", "H", [g("G"), [-44, -92], g("H")]),
  trail(5, "F", "H", [g("F"), [-20, -100], g("H")]),
  trail(5, "H", "C", [g("H"), [-26, -124], g("C")]),
  trail(5, "C", "path", [g("C"), [-6, -138], [3.5, -140.5]]),
];

/** Where a creek leaves the river: a point on its inside bank, `deg` degrees round from the east. */
const riverMouth = (deg: number): V2 => { const t = (deg * Math.PI) / 180; return [79 * Math.cos(t), -62 + 87 * Math.sin(t)]; };
/** Thin creeks off the river, each ending in a small pool, and each crossing one trail on the way. */
export const CREEKS: readonly Creek[] = [
  { level: 4, path: smoothCurve([riverMouth(150), [-58, -24], [-46, -24], [-38, -30], [-33, -37]], 10), pool: { at: [-31.5, -39], r: 2.8 } },
  { level: 4, path: smoothCurve([riverMouth(180), [-64, -60], [-50, -55], [-41, -51]], 10), pool: { at: [-39, -50], r: 2.8 } },
  { level: 5, path: smoothCurve([riverMouth(215), [-52, -101], [-43, -98], [-35, -95.5]], 10), pool: { at: [-33, -95], r: 2.8 } },
];
/** A creek is about two metres wide, widening a little towards the river. */
export const CREEK_HALF = 1.3;

export const openGlades = (L: number) => GLADES.filter((gl) => gl.level <= L);
export const openTrails = (L: number) => TRAILS.filter((t) => t.level <= L);
export const openCreeks = (L: number) => CREEKS.filter((c) => c.level <= L);
/** Pools the explorer walks round (the Frog Pond from Level 3, and each creek's pool once it runs). */
export const openPools = (L: number): Pool[] => [FROG_POND, ...openCreeks(L).map((c) => c.pool)];

type Box = [number, number, number, number];
const boxOf = (pts: readonly V2[]): Box => pts.reduce<Box>((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
const boxDist = (b: Box, x: number, z: number) => Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3]));
const TRAIL_BOXES = new Map(TRAILS.map((t) => [t, boxOf(t.path)]));

/** Distance from a polyline, skipping it early when its bounding box is already further than `best`. */
function lineDist(x: number, z: number, pts: readonly V2[], box: Box, best: number) {
  if (boxDist(box, x, z) >= best) return best;
  let d = best;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
  return d;
}

/** How far outside this level's open trails and glades a point is (negative = on them). */
export function forestDist(L: number, x: number, z: number) {
  let d = Infinity;
  for (const gl of GLADES) if (gl.level <= L) d = Math.min(d, Math.hypot(x - gl.at[0], z - gl.at[1]) - gl.r);
  for (const t of TRAILS) if (t.level <= L) d = Math.min(d, lineDist(x, z, t.path, TRAIL_BOXES.get(t)!, d + TRAIL_HALF) - TRAIL_HALF);
  return d;
}

/** A point `s` metres along a polyline, and the direction there. */
export function alongLine(pts: readonly V2[], s: number): { p: V2; dir: V2 } {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === pts.length - 2) { const t = THREE.MathUtils.clamp(s / Math.max(l, 1e-6), 0, 1); return { p: [ax + (bx - ax) * t, az + (bz - az) * t], dir: [(bx - ax) / l, (bz - az) / l] }; }
    s -= l;
  }
  return { p: pts[pts.length - 1], dir: [0, -1] };
}
export const lineLength = (pts: readonly V2[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** Where a trail leaves an end it can be reached from: the glade's edge, or the path's edge. */
function endOffset(end: Trail["from"]) { return end === "path" ? 3 : gladeById(end).r - 0.5; }
const isOpen = (L: number, end: Trail["from"]) => end === "path" || gladeById(end).level <= L;

/**
 * The visible start of each trail that opens at a later level, from every end you can already reach:
 * a short overgrown stretch with a fallen branch across it. Never walkable.
 */
export function lockedStubs(L: number) {
  const out: { trail: Trail; pts: V2[]; opensAt: number }[] = [];
  for (const t of TRAILS) {
    if (t.level <= L) continue;
    const length = lineLength(t.path);
    ([["from", t.path], ["to", [...t.path].reverse()]] as const).forEach(([end, pts]) => {
      if (!isOpen(L, t[end])) return;
      const s0 = endOffset(t[end]), stub: V2[] = [];
      for (let s = s0; s <= Math.min(length / 2, s0 + STUB_LENGTH) + 0.01; s += 1) stub.push(alongLine(pts, s).p);
      if (stub.length > 1) out.push({ trail: t, pts: stub, opensAt: t.level });
    });
  }
  return out;
}

/** Each open trail's two entrances (where it leaves the path or a glade), for the fireflies that mark them. */
export function trailEntrances(L: number) {
  return openTrails(L).flatMap((t) => {
    const back = [...t.path].reverse();
    return [alongLine(t.path, endOffset(t.from) + 1.5), alongLine(back, endOffset(t.to) + 1.5)].map(({ p, dir }) => ({ at: p, dir }));
  });
}

/** Where two polylines cross, if they do. */
function crossing(a: readonly V2[], b: readonly V2[]) {
  for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < b.length - 1; j++) {
    const [p, p2] = [a[i], a[i + 1]], [q, q2] = [b[j], b[j + 1]];
    const r: V2 = [p2[0] - p[0], p2[1] - p[1]], s: V2 = [q2[0] - q[0], q2[1] - q[1]], den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-9) continue;
    const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den, u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { const l = Math.hypot(...r), m = Math.hypot(...s); return { at: [p[0] + r[0] * t, p[1] + r[1] * t] as V2, trailDir: [r[0] / l, r[1] / l] as V2, creekDir: [s[0] / m, s[1] / m] as V2 }; }
  }
  return null;
}

/** Every place an open trail crosses a running creek: the first gets a little footbridge, the rest stepping stones. */
export function creekCrossings(L: number) {
  const out: { at: V2; trailDir: V2; creekDir: V2; bridge: boolean }[] = [];
  openCreeks(L).forEach((c) => openTrails(L).forEach((t) => {
    const hit = crossing(t.path, c.path);
    if (hit) out.push({ ...hit, bridge: CREEKS.indexOf(c) === 1 });
  }));
  return out;
}

/** Each open glade as a named quest place (beside its landmark): "find the lost dice at the Fox Den". */
export function gladeQuestPlaces(L: number): { id: GladeId; name: string; at: V2 }[] {
  return openGlades(L).map((gl) => ({ id: gl.id, name: gl.name, at: gl.landmark === "jetty" ? [JETTY.b[0] - 1, gl.at[1]] : [gl.at[0] + gl.r * 0.55, gl.at[1] - gl.r * 0.35] }));
}
/** Hunt spots in the open glades: one either side of each landmark (two at the end of the jetty). */
export function gladeQuestSpots(L: number): V2[] {
  return openGlades(L).flatMap((gl): V2[] => gl.landmark === "jetty" ? [[JETTY.b[0] - 1, gl.at[1]], [JETTY.a[0] + 3, gl.at[1]]] : [[gl.at[0] + gl.r * 0.55, gl.at[1] - gl.r * 0.35], [gl.at[0] - gl.r * 0.5, gl.at[1] + gl.r * 0.4]]);
}
