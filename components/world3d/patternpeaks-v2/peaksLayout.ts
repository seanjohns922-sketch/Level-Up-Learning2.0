// The shape of Pattern Peaks, a dwarf kingdom delved into a mountain.
// From the south you walk up a high valley with homes cut into its cliffs: doors, windows and chimneys
// in the rock, ledge walkways and stairs above. A river runs down the east side.
// The valley ends at a sheer mountain face with the Great Door carved into it, up a stepped approach.
// Behind the door, INSIDE the mountain (roofed: see "roof" below): a vast dark hall of square pillars split
// by a deep chasm and its bridge, mine galleries, a star shaft open to the sky far above (the Summit Lab)
// and the Great Forge throne hall (the finale).
// The landscape is one height function: the mountain, minus the carved floors ("carves"). The terrain
// mesh, the walking physics and every placed object read the same numbers.
// Pure data and maths here (no React).
import { hash01 } from "@/components/world3d/three-build-utils";
import type { RealmNextStep } from "@/lib/world3d/realm-world-link";
import { PATTERN_PEAKS_DISTRICTS } from "@/lib/world3d/pattern-peaks-world-state";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";

export type V3 = [number, number, number];
export type V2 = [number, number];

export const WEEKS = 8;
export const PEAKS_LEVELS = ["Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type PeaksLevel = (typeof PEAKS_LEVELS)[number];
export const levelLabel = (l: PeaksLevel) => `Level ${l.slice(5)}`;
/** The stronghold is built for Levels 3 to 6; anything else gets the Level 3 mine. */
export const toPeaksLevel = (level: string): PeaksLevel => ((PEAKS_LEVELS as readonly string[]).includes(level) ? (level as PeaksLevel) : "Year 3");

/* ───────────── Palette (Pattern Peaks: emerald and violet, with forge orange) ───────────── */
export const PP = {
  emerald: "#34d399",
  mint: "#6ee7b7",
  deep: "#059669",
  violet: "#a78bfa",
  purple: "#7c3aed",
  gold: "#facc15",
  warm: "#ffc978",
  forge: "#ff8a2a",
  stone: "#7d8a86",
  dark: "#26302f",
  fog: "#8b5cf6",
} as const;

/* ───────────── Noise ───────────── */

export function smooth(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
/** The noise lattice's corner values (hash01 of a whole number), kept as they are first read. Building a
 *  world reads millions of them, and a table lookup is far cheaper than hash01's sine. Same numbers. */
const LATTICE_SIZE = 1 << 19, LATTICE_MID = LATTICE_SIZE >> 1;
let lattice: Float64Array | null = null;
function latticeValue(n: number) {
  const i = n + LATTICE_MID;
  if (i < 0 || i >= LATTICE_SIZE) return hash01(n, 9.17);
  const table = lattice ??= new Float64Array(LATTICE_SIZE).fill(NaN);
  const v = table[i];
  return v === v ? v : (table[i] = hash01(n, 9.17));
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const n = xi * 157 + zi * 311;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = latticeValue(n), b = latticeValue(n + 157), c = latticeValue(n + 311), d = latticeValue(n + 468);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, z: number, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}

/* ───────────── The carves: every floor you can walk on ───────────── */

/** cap: a capsule along a→b (ramps and stairs rise from ya to yb). box: a rounded rectangle.
 *  cliff: how tall the near-vertical rock wall is before it eases into a steep hillside.
 *  noise: how ragged (natural) the edge is; 0 keeps a straight, carved edge. */
export type Carve =
  | { id: string; kind: "cap"; a: V2; b: V2; r: number; ya: number; yb: number; cliff: number; noise?: number; roof?: number }
  | { id: string; kind: "box"; c: V2; hx: number; hz: number; round: number; y: number; cliff: number; noise?: number; roof?: number };
/** roof: the space is INSIDE the mountain. Its walls go sheer up to the mountain's surface and a rock ceiling
 *  (PeaksDelve's roof caps) closes it `roof` metres over the floor, so the mountain above stays whole. */

export const VALLEY = { minX: -46, maxX: 46, minZ: -14, maxZ: 114 };
export const HALL = { minX: -34, maxX: 34, minZ: -152, maxZ: -28 };
export const CHASM = { minZ: -101, maxZ: -81, bridge: 5, floor: -92 };
export const RIVER_HALF = 3.2;
export const RIVER: V2[] = [[40, -9], [37, 14], [37.5, 34], [40, 58], [38, 84], [33, 106], [30, 124]];

export const CARVES: Carve[] = [
  // The high valley (ragged to the south, straight cliffs to the north where the homes and gate are).
  { id: "valley", kind: "box", c: [0, 50], hx: 46, hz: 64, round: 12, y: 0, cliff: 14, noise: 1 },
  // West ledges: two terraces of homes stepping back into the cliff, with stairs between.
  { id: "ledge1-stair", kind: "cap", a: [-46, 58], b: [-46, 40], r: 4.6, ya: 0, yb: 9, cliff: 9 },
  { id: "ledge1", kind: "cap", a: [-46, 40], b: [-46, -6], r: 4.6, ya: 9, yb: 9, cliff: 9 },
  { id: "ledge2-stair", kind: "cap", a: [-50.4, -6], b: [-50.4, 12], r: 4.6, ya: 9, yb: 18, cliff: 9 },
  { id: "ledge2", kind: "cap", a: [-50.4, 12], b: [-50.4, 36], r: 4.6, ya: 18, yb: 18, cliff: 12 },
  // East: the Ruleworks bay with its forge-mill and waterfall.
  { id: "ruleworks", kind: "box", c: [66, 24], hx: 20, hz: 16, round: 8, y: 0, cliff: 16, noise: 0.4 },
  // West: the Sequence Pass bay, with the Sequence Stair climbing its far wall to a lookout.
  { id: "seqbay", kind: "box", c: [-62, 76], hx: 16, hz: 13, round: 7, y: 0, cliff: 14 },
  { id: "seqstair", kind: "cap", a: [-78, 86], b: [-78, 66], r: 4.2, ya: 0, yb: 13, cliff: 10 },
  { id: "lookout", kind: "cap", a: [-78, 66], b: [-78, 58], r: 4.2, ya: 13, yb: 13, cliff: 10 },
  // Inside the mountain: the Great Door passage, the cart tunnel beside it and the Great Hall behind them.
  { id: "gate", kind: "box", c: [0, -21], hx: 8, hz: 9, round: 0.5, y: 0, cliff: 44, roof: 30 },
  { id: "cart", kind: "cap", a: [-24, -12], b: [-24, -30], r: 2.8, ya: 0, yb: 0, cliff: 20, roof: 6.5 },
  { id: "hall", kind: "box", c: [0, -90], hx: 34, hz: 62, round: 3, y: 0, cliff: 34, roof: 56 },
  // Mine galleries: east up to the Summit Lab star shaft, west to the Great Forge.
  { id: "gallery-e1", kind: "cap", a: [30, -146], b: [76, -146], r: 5, ya: 0, yb: 11, cliff: 22, roof: 11 },
  { id: "gallery-e2", kind: "cap", a: [76, -146], b: [76, -190], r: 5, ya: 11, yb: 26, cliff: 22, roof: 11 },
  // The Summit Lab: a deep shaft open to the stars far above.
  { id: "lab", kind: "box", c: [62, -214], hx: 26, hz: 22, round: 14, y: 26, cliff: 400, noise: 0.6 },
  { id: "gallery-w", kind: "cap", a: [-30, -146], b: [-50, -172], r: 6, ya: 0, yb: 0, cliff: 26, roof: 15 },
  { id: "forge", kind: "box", c: [-58, -208], hx: 34, hz: 30, round: 20, y: 0, cliff: 30, noise: 0.35, roof: 52 },
];

function sdBox(x: number, z: number, c: V2, hx: number, hz: number, r: number) {
  const qx = Math.abs(x - c[0]) - (hx - r), qz = Math.abs(z - c[1]) - (hz - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
export function distToSegment(px: number, pz: number, a: V2, b: V2) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}
function segT(px: number, pz: number, a: V2, b: V2) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  return l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0;
}

/** A carve's plain signed distance: its outline before the ragged edge and fluting are added. */
function outlineDistance(c: Carve, x: number, z: number) {
  return c.kind === "cap" ? distToSegment(x, z, c.a, c.b) - c.r : sdBox(x, z, c.c, c.hx, c.hz, c.round);
}

/** Signed distance (negative inside) and floor height of one carve. */
export function carveAt(c: Carve, x: number, z: number): { d: number; y: number } {
  if (c.kind === "cap") {
    const t = segT(x, z, c.a, c.b);
    return { d: outlineDistance(c, x, z), y: c.ya + (c.yb - c.ya) * t };
  }
  let d = outlineDistance(c, x, z);
  if (c.noise) {
    // The valley keeps straight cliffs in the north (homes and gate); only its southern half is ragged.
    const w = c.id === "valley" ? smooth(64, 92, z) : 1;
    d += (fbm(x / 22 + 3, z / 22 - 5, 3) - 0.5) * 16 * c.noise * w;
  }
  if (c.id === "valley") {
    // The mountain face is fluted with deep vertical grooves, so it reads as rock, not a flat wall.
    const nf = smooth(-6, -13, z);
    if (nf > 0) { const r = 0.5 + 0.5 * Math.sin(x * 0.8 + fbm(x / 9, 1.3, 2) * 5); d -= r * r * 2.2 * nf; }
  }
  return { d, y: c.y };
}

/** Rock profile beside a floor: a sheer cliff `cliff` tall, then a steep rocky hillside. */
function wallProfile(d: number, cliff: number, x: number, z: number, k = 14) {
  if (d <= 0) return 0;
  const edge = cliff / k;
  if (d < edge) return d * k;
  return cliff + (d - edge) * (1.25 + fbm(x / 30, z / 30, 2) * 0.9);
}

/* How low a carve could possibly bring the ground at a point, from its plain outline alone. heightAt
   skips the costly noise for any carve that cannot undercut the height it already has: the noise only
   ever nudges a carve within these bounds, so the landscape is exactly the same, just found sooner. */
/** The most the ragged edge ((fbm - 0.5) * 16 * noise, fbm never below 0) and the valley's fluting can pull a carve's edge outwards. */
const reach = (c: Carve) => (c.noise ? 0.5 * 16 * c.noise : 0) + (c.id === "valley" ? 2.2 : 0);
/** The lowest a carve's floor sits (floorShape's ripples are at most 0.35 down, plus the valley's slope). */
const lowestFloor = (c: Carve) => (c.kind === "cap" ? Math.min(c.ya, c.yb) : c.y) - 0.35;
/** Each carve's footprint as a box (its outline lies inside it), for a distance bound without square roots. */
const footprint = (c: Carve) => c.kind === "cap"
  ? { minX: Math.min(c.a[0], c.b[0]) - c.r, maxX: Math.max(c.a[0], c.b[0]) + c.r, minZ: Math.min(c.a[1], c.b[1]) - c.r, maxZ: Math.max(c.a[1], c.b[1]) + c.r }
  : { minX: c.c[0] - c.hx, maxX: c.c[0] + c.hx, minZ: c.c[1] - c.hz, maxZ: c.c[1] + c.hz };
const CARVE_BOUNDS = CARVES.map((c) => ({ reach: reach(c), floor: lowestFloor(c), ...footprint(c) }));
/** The least wallProfile can be `d` from a carve (its cliff is never under c.cliff; its hillside never gentler than 1.25). */
function lowestWall(c: Carve, d: number) {
  if (d <= 0) return 0;
  if (c.roof) return d * 90;
  const edge = c.cliff / 14;
  return d < edge ? d * 14 : c.cliff + (d - edge) * 1.25;
}
/** Leaves room for rounding, so a skipped carve is always clearly above the height so far. */
const BOUND_SLACK = 1e-6;

/** The least carveAt(c, x, z).d can be, from the plain outline alone (cheap: no noise). */
export const carveDistanceBound = (c: Carve, x: number, z: number) => outlineDistance(c, x, z) - reach(c) - BOUND_SLACK;

/** Whether a point lies less than `margin` from a carve (carveAt(c, x, z).d < margin), working out the
 *  ragged edge only when the plain outline leaves it in doubt. */
export function withinCarve(c: Carve, x: number, z: number, margin: number) {
  const outline = outlineDistance(c, x, z);
  if (outline - reach(c) >= margin + BOUND_SLACK) return false;
  // The ragged edge pushes a carve's edge in by at most (0.875 - 0.5) * 16 * noise; the fluting only pulls it out.
  if (outline + (c.noise ? 6 * c.noise : 0) < margin - BOUND_SLACK) return true;
  return carveAt(c, x, z).d < margin;
}
/** Whether a point lies less than `margin` from any carve. */
export const withinCarves = (x: number, z: number, margin: number) => CARVES.some((c) => withinCarve(c, x, z, margin));

/** The mountain itself, before anything is carved out of it. */
export function mountainAt(x: number, z: number) {
  const n = fbm(x / 80 + 11, z / 80 - 4, 4), ridge = 1 - Math.abs(fbm(x / 140 - 7, z / 140 + 3, 4) * 2 - 1);
  const north = Math.max(0, -z - 40) * 0.12;
  // The massif the kingdom is delved into: it towers over the valley's head, snow-capped.
  const massif = 150 * smooth(-16, -95, z) * (1 - smooth(60, 150, Math.abs(x + (z + 60) * 0.2))) * (0.75 + fbm(x / 45 + 2, z / 45, 3) * 0.5);
  const shoulder = 50 * smooth(-8, -26, z) * (1 - smooth(70, 120, Math.abs(x)));
  return 46 + n * 34 + ridge * 26 + north + massif + shoulder + Math.pow(Math.max(0, Math.abs(x) - 150), 1.1) * 0.4;
}
/** How tall the sheer rock is at a carve's edge: at the valley's head it is the towering mountain face (for
 *  every carve there, so the ledges' hillsides don't dip below the halls inside). */
function cliffOf(c: Carve, x: number, z: number) {
  return c.cliff + (78 + (fbm(x / 20 + 5, 7.7, 3) - 0.5) * 50) * smooth(-4, -13, z) * (1 - smooth(36, 58, Math.abs(x)));
}

/** Rocky knolls on the valley floor, with homes carved into their sides: [x, z, radius, height]. */
export const MOUNDS: [number, number, number, number][] = [[-22, 90, 9, 7.5], [-22, 30, 9.5, 8], [20, 96, 7.5, 6.5], [22, 45, 8, 7], [-24, 6, 7.5, 6.5], [20, 4, 7.5, 7]];
function moundAt(x: number, z: number) {
  let h = 0;
  for (const [mx, mz, r, mh] of MOUNDS) {
    // The knoll's ragged rim reaches at most 1.04 r (2-octave fbm stays under 0.75): beyond it, nothing.
    const dx = x - mx, dz = z - mz, rim = r * 1.05;
    if (dx * dx + dz * dz > rim * rim) continue;
    const d = Math.hypot(dx, dz) / (r * (0.92 + fbm(x / 6 + mx, z / 6, 2) * 0.16));
    if (d < 1) h = Math.max(h, mh * (1 - smooth(0.72, 1, d)) * (0.85 + 0.15 * (1 - d * d)));
  }
  return h;
}

/** Valley floor ripples and the slope down to the mouth. */
function floorShape(c: Carve, x: number, z: number, y: number) {
  // The valley floor is flat by the Great Door's stair (so the first step is a true step), rippled further out.
  if (c.id === "valley") return y - Math.max(0, z - 62) * 0.045 + (fbm(x / 14, z / 14, 2) - 0.5) * 0.7 * smooth(14, 34, z + Math.max(0, Math.abs(x) - 14));
  if (c.id === "seqbay" || c.id === "lab" || c.id === "forge" || c.id === "ruleworks") return y + (fbm(x / 12 + 4, z / 12, 2) - 0.5) * 0.5;
  return y;
}

/** Rendered landscape height (the river bed and the chasm are cut in; bridges are separate meshes).
 *  skip: a carve to leave out, or "roofed" for the mountain's surface over the spaces inside it. */
export function heightAt(x: number, z: number, skip?: string) {
  let h = mountainAt(x, z);
  const solid = skip === "roofed";
  for (let k = 0; k < CARVES.length; k++) {
    const c = CARVES[k];
    if (c.id === skip || (solid && c.roof)) continue;
    const b = CARVE_BOUNDS[k], floor = b.floor - Math.max(0, z - 62) * 0.045;
    // Cheapest first: how far outside the carve's footprint box the point is (never more than the true distance).
    const gap = Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ) - b.reach;
    if (gap > 60 + BOUND_SLACK || floor + lowestWall(c, gap) - BOUND_SLACK >= h) continue;
    const near = outlineDistance(c, x, z) - b.reach;
    if (near > 60 + BOUND_SLACK || floor + lowestWall(c, near) - BOUND_SLACK >= h) continue;
    const { d, y } = carveAt(c, x, z);
    if (d > 60) continue;
    // Spaces inside the mountain have sheer walls right up to the surface (the roof caps close them over).
    h = Math.min(h, floorShape(c, x, z, y) + (c.roof ? (d <= 0 ? 0 : d * 90) : wallProfile(d, cliffOf(c, x, z), x, z)));
  }
  h += moundAt(x, z);
  // The river bed down the east of the valley.
  const r = distToPolyline(x, z, RIVER);
  if (r < RIVER_HALF + 1.6 && z > -12) h -= 1.9 * (1 - smooth(RIVER_HALF - 1.4, RIVER_HALF + 1.6, r));
  // The Ruleworks millrace: from the foot of the waterfall to the river.
  const mr = distToPolyline(x, z, MILLRACE);
  if (mr < 2.6) h -= 1.2 * (1 - smooth(1.0, 2.6, mr));
  // The chasm across the Great Hall.
  if (!solid && z < CHASM.maxZ && z > CHASM.minZ && Math.abs(x) < 40) {
    h = Math.min(h, CHASM.floor + (fbm(x / 9, z / 9, 2) - 0.5) * 6);
  }
  // The valley mouth: a cliff drops away south into a sea of mist (the mountains continue beside it).
  if (z > 112) {
    const m = 1 - smooth(52, 96, Math.abs(x) + (fbm(z / 30, x / 30, 2) - 0.5) * 30);
    const drop = -3 - Math.pow(z - 112, 1.15) * 3.2;
    h = h * (1 - m) + Math.min(h, Math.max(drop, -130)) * m;
  }
  // Far south: the mountains sink into the mist valley.
  if (z > 160) h = h - smooth(160, 420, z) * 160;
  return h;
}

/* ───────────── Walking ───────────── */

export type Span = { a: V2; b: V2; half: number; y: (t: number) => number };
/** Bridges you can walk across (their decks; the terrain beneath is carved away). */
export const BRIDGES: Span[] = [
  { a: [0, CHASM.maxZ + 2], b: [0, CHASM.minZ - 2], half: CHASM.bridge, y: () => 0.1 },
  { a: [31, 24], b: [46, 24], half: 2.6, y: (t) => 0.05 + Math.sin(t * Math.PI) * 1.0 },
  { a: [31, 76], b: [45, 76], half: 1.7, y: (t) => 0.45 + Math.sin(t * Math.PI) * 0.5 },
  { a: [70, 7], b: [70, 17], half: 1.6, y: (t) => 0.4 + Math.sin(t * Math.PI) * 0.4 },
];

function bridgeAt(x: number, z: number): number | null {
  for (const s of BRIDGES) {
    const t = segT(x, z, s.a, s.b);
    if (distToSegment(x, z, s.a, s.b) < s.half && t > 0 && t < 1) return s.y(t);
  }
  return null;
}
/** The stepped approach to the Great Door: a broad stair up to the dais, the raised passage through the
 *  mountain wall, then a stair down into the Great Hall. Every step is 0.35 m, so the walk never snags. */
export const APPROACH = { half: 11, z0: 14, z1: -9, rise: 0.35, steps: 8, top: 2.8, inner: -30, hallHalf: 9, hallEnd: -38 };
export function approachAt(x: number, z: number): number | null {
  const A = APPROACH;
  if (Math.abs(x) < A.half && z < A.z0 && z >= A.z1) return Math.min(A.steps, Math.ceil(((A.z0 - z) / (A.z0 - A.z1)) * A.steps)) * A.rise;
  if (Math.abs(x) < A.half && z < A.z1 && z >= A.inner) return A.top;
  if (Math.abs(x) < A.hallHalf && z < A.inner && z > A.hallEnd) return A.top - Math.ceil(((A.inner - z) / (A.inner - A.hallEnd)) * A.steps) * A.rise;
  return null;
}
/** Height you walk on: bridges and the door stairs first, otherwise the ground. */
export function walkHeight(x: number, z: number) {
  return bridgeAt(x, z) ?? approachAt(x, z) ?? heightAt(x, z);
}
/** Too steep to step: cliffs, the river banks, the chasm edge. */
export function isSteep(x: number, z: number) {
  const d = 0.55, h = walkHeight(x, z);
  return Math.abs(walkHeight(x + d, z) - h) > 0.5 || Math.abs(walkHeight(x - d, z) - h) > 0.5 || Math.abs(walkHeight(x, z + d) - h) > 0.5 || Math.abs(walkHeight(x, z - d) - h) > 0.5;
}

export function distToPolyline(x: number, z: number, pts: V2[]) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, distToSegment(x, z, pts[i], pts[i + 1]));
  return best;
}
export const MILLRACE: V2[] = [[84, 10], [70, 12], [56, 14], [42, 16]];

/* ───────────── Roads, paths and rails ───────────── */

export type Road = { pts: V2[]; width: number; kind: "cobble" | "tile" | "plank" };
export const ROADS: Road[] = [
  { pts: [[0, 106], [0, 70], [0, 30], [0, 15]], width: 7, kind: "cobble" },
  { pts: [[0, 70], [-22, 74], [-46, 76], [-62, 78], [-74, 84]], width: 5, kind: "cobble" },
  { pts: [[0, 30], [18, 25], [31, 24]], width: 5.5, kind: "cobble" },
  { pts: [[46, 24], [60, 26], [72, 28]], width: 5, kind: "cobble" },
  { pts: [[-36, 58], [-36, 40], [-36, -8]], width: 4, kind: "cobble" },
  { pts: [[-36, 40], [-46, 52]], width: 3.4, kind: "cobble" },
  { pts: [[0, 50], [-36, 48]], width: 4, kind: "cobble" },
  { pts: [[0, 88], [31, 78]], width: 3.6, kind: "cobble" },
  { pts: [[45, 76], [52, 70], [64, 62]], width: 3, kind: "cobble" },
  // Inside the mountain.
  { pts: [[0, -38], [0, -80]], width: 9, kind: "tile" },
  { pts: [[0, -102], [0, -138], [16, -146], [30, -146]], width: 7, kind: "tile" },
  { pts: [[0, -138], [-16, -146], [-30, -146]], width: 7, kind: "tile" },
  { pts: [[30, -146], [76, -146], [76, -190], [70, -204]], width: 5, kind: "plank" },
  { pts: [[-30, -146], [-50, -172], [-56, -186]], width: 6, kind: "tile" },
];

/** Mine-cart rails: from the old mine portal across the valley, into the mountain by the cart tunnel beside
 *  the Great Door, and down the Great Hall to the forge gallery. */
export const RAILS: V2[][] = [
  [[44, 60], [26, 58], [4, 54], [-8, 44], [-12, 30], [-15, 16], [-16, 2], [-22, -8], [-24, -14], [-24, -38], [-28.5, -45], [-28.5, -138], [-36, -150]],
  [[28.5, -36], [28.5, -138], [40, -149.6], [72.2, -149.6], [72.2, -188]],
];

/* ───────────── Districts: the realm's real week grouping, placed in the mountain ───────────── */

export type GateLook = RealmWorldGateState;
export type District = { id: string; name: string; motif: string; colour: string; weeks: [number, number]; entrance: V3; ry: number; landmark: V3; reward: string };
type Place = Pick<District, "entrance" | "ry" | "landmark" | "reward">;
const PLACES: Record<string, Place> = {
  "sequence-pass": { entrance: [-46, 0, 77], ry: Math.PI / 2, landmark: [-78, 0, 76], reward: "the Sequence Stair is rebuilt, block by block" },
  ruleworks: { entrance: [28, 0, 24.5], ry: -Math.PI / 2, landmark: [76, 0, 28], reward: "the forge-mill's wheel and hammers work again" },
  "equation-ridge": { entrance: [0, 0, -72], ry: 0, landmark: [0, 0, -110], reward: "the Balance Gate levels out" },
  "summit-lab": { entrance: [27, 0, -146], ry: -Math.PI / 2, landmark: [62, 26, -220], reward: "the observatory's star rings light up" },
};
/** Names, colours and weeks come from the realm's own districts, so banners always match the lessons. */
export const DISTRICTS: District[] = PATTERN_PEAKS_DISTRICTS.map((d) => ({
  id: d.id, name: d.label, motif: d.motif, colour: d.accent, weeks: [d.weeks[0], d.weeks[d.weeks.length - 1]], ...PLACES[d.id],
}));
/** The finale: the Great Forge, where the Fog guardian waits. */
export const FORGE_ENTRANCE: V3 = [-27, 0, -146];
export const FORGE_HEART: V3 = [-58, 0, -206];
export const SPAWN: V3 = [0, 0.75, 98];

/** Which district's Fog covers a spot (4 = the Great Forge). */
export function regionAt(x: number, z: number) {
  if (x < -18 && z < -150) return 4;
  if (z < -140 && x < -8) return 4;
  if (x > 30 && z < -136) return 3;
  if (z < -14) return 2;
  return x > 14 ? 1 : 0;
}

/* ───────────── Wayfinding: the glowing route from the valley to each district in turn ───────────── */

export const ROUTE: V2[][] = [
  [[0, 98], [0, 74], [-24, 74], [-44, 77]],
  [[-44, 77], [-20, 72], [0, 52], [0, 34], [16, 26], [28, 24.5]],
  [[28, 24.5], [12, 18], [0, 12], [0, -20], [0, -70]],
  [[0, -70], [0, -102], [0, -134], [14, -145], [26, -146]],
  [[26, -146], [0, -140], [-16, -145], [-28, -146]],
];
export const TARGETS: { name: string; at: V3; colour: string }[] = [
  ...DISTRICTS.map((d) => ({ name: d.name, at: d.entrance, colour: d.colour })),
  { name: "The Great Forge", at: FORGE_ENTRANCE, colour: "#ff8a2a" },
];
export const FINALE_TARGET = TARGETS.length - 1;

/* ───────────── How far the student has come, as the world shows it ───────────── */

export type PeaksProgress = {
  /** Each district's gate, in DISTRICTS order. */
  gates: GateLook[];
  /** How much of each district's weeks is done (0 to 1): its landmark comes back to life as this grows. */
  done: number[];
  /** Share of the level's weeks cleared (0 to 1). */
  cleared: number;
  /** Index into TARGETS of where to go next, or -1 once the level is complete. */
  target: number;
  finale: GateLook;
  victory: boolean;
};

/** Reads the realm's real progress into what the stronghold shows. */
export function progressFromWorld(state: RealmWorldState, step: RealmNextStep): PeaksProgress {
  const victory = step.kind === "complete", postTest = step.kind === "posttest";
  const real = (id: string) => state.districts.find((d) => d.id === id);
  const current = DISTRICTS.findIndex((d) => state.currentWeek >= d.weeks[0] && state.currentWeek <= d.weeks[1]);
  return {
    gates: DISTRICTS.map((d) => (victory ? "completed" : real(d.id)?.state ?? "locked")),
    done: DISTRICTS.map((d) => {
      if (victory) return 1;
      const weeks = real(d.id)?.weeks ?? [];
      return weeks.length ? weeks.filter((w) => state.completedWeeks.includes(w)).length / weeks.length : 0;
    }),
    cleared: victory ? 1 : state.completedWeeks.length / Math.max(1, state.weekNodes.length),
    target: victory ? -1 : postTest ? FINALE_TARGET : Math.max(0, current >= 0 ? current : DISTRICTS.findIndex((d) => d.id === state.currentDistrictId)),
    finale: victory ? "completed" : postTest ? "current" : "locked",
    victory,
  };
}

/* ───────────── Growth per level: the same mountain, carved deeper every year ───────────── */

export type Finale = "oldForge" | "gateForge" | "deepForge" | "giantForge";
export type SkyMood = "day" | "storm" | "darkStorm" | "stars";
export type GateStyle = "mine" | "carved" | "grand" | "kingdom";
export type Spec = {
  title: string; sub: string; sky: SkyMood; gate: GateStyle; finale: Finale;
  homes: number; pillars: "timber" | "small" | "massive" | "giant"; channels: boolean; hallDoors: boolean; walls: boolean; towers: number;
  gold: boolean; carts: number; citizens: number; crystals: number; banners: number; scaffold: boolean;
};
export const LEVEL_SPECS: Record<PeaksLevel, Spec> = {
  "Year 3": { title: "Pattern Peaks Mine", sub: "a little mining settlement in the hills", sky: "day", gate: "mine", finale: "oldForge", homes: 14, pillars: "timber", channels: false, hallDoors: false, walls: false, towers: 0, gold: false, carts: 3, citizens: 18, crystals: 40, banners: 1, scaffold: true },
  "Year 4": { title: "Pattern Peaks Gatehold", sub: "a town round a great carved gate", sky: "storm", gate: "carved", finale: "gateForge", homes: 26, pillars: "small", channels: true, hallDoors: false, walls: false, towers: 1, gold: false, carts: 4, citizens: 22, crystals: 60, banners: 2, scaffold: false },
  "Year 5": { title: "The Deep Hall Stronghold", sub: "a stronghold of deep carved halls", sky: "darkStorm", gate: "grand", finale: "deepForge", homes: 36, pillars: "massive", channels: true, hallDoors: true, walls: true, towers: 2, gold: false, carts: 5, citizens: 25, crystals: 80, banners: 3, scaffold: false },
  "Year 6": { title: "The Mountain Kingdom", sub: "a mountain kingdom with a giant forge", sky: "stars", gate: "kingdom", finale: "giantForge", homes: 46, pillars: "giant", channels: true, hallDoors: true, walls: true, towers: 4, gold: true, carts: 6, citizens: 28, crystals: 110, banners: 4, scaffold: false },
};

/* ───────────── The five lost pattern tiles, tucked into nooks ───────────── */

export const LOST_TILES: { at: V2; label: string; name: string; colour: string; hint: string }[] = [
  { at: [-52.5, 30], label: "▲", name: "triangle", colour: "#fde68a", hint: "high on the west ledges" },
  { at: [-78, 59.5], label: "■", name: "square", colour: "#6ee7b7", hint: "at the top of the Sequence Stair" },
  { at: [80, 34], label: "◆", name: "diamond", colour: "#c4b5fd", hint: "behind the forge-mill" },
  { at: [-30, -77], label: "⬢", name: "hexagon", colour: "#fca5a5", hint: "by the chasm in the Great Hall" },
  { at: [80, -224], label: "●", name: "circle", colour: "#93c5fd", hint: "on the edge of the Summit Lab" },
];
