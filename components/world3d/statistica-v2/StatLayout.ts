// The plan of Statistica, a hidden valley sanctuary in a deep stone gorge.
// A broad river runs down the middle, ribbon waterfalls pour off the cliffs, and slender stone-and-timber
// halls sit on ledges and terraces. The valley never moves between levels: Level 1 is a few riverside
// pavilions, Level 6 a full sanctuary with a great hall under the biggest waterfall.
import { hash01 } from "@/components/world3d/three-build-utils";

export type V3 = [number, number, number];
export const WEEKS = 6;
export const STAT_LEVELS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type StatLevel = (typeof STAT_LEVELS)[number];
export const levelLabel = (l: StatLevel) => `Level ${l.slice(5)}`;

export type Spec = { tier: number; title: string; trail: boolean; citizens: number; falls: number; hallScale: number; boats: number };
export const LEVEL_SPECS: Record<StatLevel, Spec> = {
  "Year 1": { tier: 1, title: "The Riverside Haven", trail: true, citizens: 6, falls: 5, hallScale: 0.7, boats: 2 },
  "Year 2": { tier: 2, title: "The Lantern Glade", trail: false, citizens: 8, falls: 8, hallScale: 0.8, boats: 3 },
  "Year 3": { tier: 3, title: "The Terraced Falls", trail: false, citizens: 9, falls: 11, hallScale: 0.9, boats: 3 },
  "Year 4": { tier: 4, title: "The Cliffside Halls", trail: false, citizens: 10, falls: 13, hallScale: 1, boats: 4 },
  "Year 5": { tier: 5, title: "The Sky Bridges", trail: false, citizens: 11, falls: 14, hallScale: 1.1, boats: 4 },
  "Year 6": { tier: 6, title: "The Valley Sanctuary", trail: false, citizens: 12, falls: 15, hallScale: 1.25, boats: 5 },
};
export const BOUNDS = { minX: -60, maxX: 60, minZ: -232, maxZ: 74 };

/* ───────────── Maths ───────────── */

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ───────────── The gorge: two long walls and a rounded head ───────────── */

/** Valley centre line and half-width: wide at the south mouth, narrowing to the head. */
export const cx = (z: number) => 5 * Math.sin(z / 55);
export const halfW = (z: number) => 30 + 16 * smooth(-210, 60, z);
export const HEAD_Z = -205;
export const HEAD_C: [number, number] = [cx(HEAD_Z), HEAD_Z];
export const HEAD_R = halfW(HEAD_Z);

/** Distance inward from the cliff foot (negative = inside the rock). */
export function wallDist(x: number, z: number) {
  if (z > HEAD_Z) return halfW(z) - Math.abs(x - cx(z));
  return HEAD_R - Math.hypot(x - HEAD_C[0], z - HEAD_C[1]);
}
export const sideOf = (x: number, z: number): -1 | 1 => (x - (z > HEAD_Z ? cx(z) : HEAD_C[0]) < 0 ? -1 : 1);
/** A point `e` metres in from a side wall at depth z. */
export const wallPoint = (side: -1 | 1, z: number, e: number): [number, number] => [cx(z) + side * (halfW(z) - e), z];
/** Height of the cliff top. Higher at the head of the valley. */
export const rimHeight = (z: number, side: number) => 68 + 12 * Math.sin(z * 0.023 + side * 1.7) + 7 * Math.sin(z * 0.061 + side) + 42 * (1 - smooth(-215, -140, z));

/* ───────────── The river: from the Great Falls pool at the head, south out of the valley ───────────── */

const RIVER_PTS: [number, number][] = [[-226, 12], [-214, 14], [-195, 12], [-172, 5], [-150, 0], [-125, 1], [-100, -1], [-76, 4], [-52, 10], [-26, 9], [0, 3], [25, -4], [50, -6], [80, -2], [130, 4], [300, 0]];
export const RIVER_HALF = 6.5;
export function riverX(z: number) {
  const p = RIVER_PTS;
  if (z <= p[0][0]) return p[0][1];
  for (let i = 0; i < p.length - 1; i++) {
    if (z <= p[i + 1][0]) {
      // Catmull-Rom through the control points for a natural meander.
      const p0 = p[Math.max(0, i - 1)][1], p1 = p[i][1], p2 = p[i + 1][1], p3 = p[Math.min(p.length - 1, i + 2)][1];
      const t = (z - p[i][0]) / (p[i + 1][0] - p[i][0]), t2 = t * t, t3 = t2 * t;
      return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    }
  }
  return p[p.length - 1][1];
}
export const WATER_Y = -0.25;
export const RIVER_START_Z = -219;

/* ───────────── Fixed places (the same every level, so a child sees "my valley grew") ───────────── */

export const SPAWN: V3 = [-20, 0.75, 58];
export const GREAT_FALLS = { x: 15, z: -232, width: 20 };
export const FALLS_POOL = { x: 11.5, z: -223, r: 12 };
export const DAIS = { x: -9, z: -205, r: 14, h: 6 };
export const BASTION = { side: -1 as const, z0: -134, z1: -100, w: 18, h: 24 };
export const CHART_POOL = { x: 19, z: -104, r: 8.5 };

export type District = { id: string; name: string; colour: string; weeks: [number, number]; centre: V3; gate: V3; gateRy: number; reward: string; motif: string };
export const DISTRICTS: District[] = [
  { id: "data-groves", name: "Data Groves", colour: "#e8a13a", weeks: [1, 2], centre: [-27, 0, -40], gate: [-17, 0, -16], gateRy: 0.35, reward: "the Tally Wall glows gold", motif: "Collect & Record" },
  { id: "chart-crystals", name: "Chart Crystals", colour: "#59c3d9", weeks: [3, 4], centre: [CHART_POOL.x, 0, CHART_POOL.z], gate: [12, 0, -85], gateRy: -0.55, reward: "the crystal columns rise from the pool", motif: "Represent & Compare" },
  { id: "insight-observatory", name: "Insight Observatory", colour: "#b48cff", weeks: [5, 6], centre: [wallPoint(-1, -117, 9.5)[0], BASTION.h, -117], gate: [-23.5, 0, -55], gateRy: 0, reward: "the star dome opens to the sky", motif: "Interpret & Investigate" },
];
export const FINALE_AT: V3 = [DAIS.x, DAIS.h, DAIS.z - 2];

export type GateLook = "locked" | "available" | "current" | "completed";
export function districtState(i: number, weeks: number, victory: boolean): GateLook {
  const [a, b] = DISTRICTS[i].weeks;
  if (victory || weeks >= b) return "completed";
  if (weeks + 1 >= a) return "current";
  return "locked";
}
export const districtProgress = (i: number, weeks: number, victory: boolean) => { const [a, b] = DISTRICTS[i].weeks; return victory ? 1 : clamp01((weeks - (a - 1)) / (b - a + 1)); };

/** How a Level 1 river stone looks: finished, the week to do now, open to replay or try, or still locked. */
export type StoneLook = "done" | "current" | "open" | "locked";
/** What the valley shows for the student's progress: one entry per district (in DISTRICTS order) and per week. */
export type ValleyProgress = {
  gates: { label: string; weeks: [number, number]; look: GateLook; /** Share of the district's weeks finished, 0 to 1. */ fill: number }[];
  stones: StoneLook[];
};
/** Progress for a simple "weeks finished in order" count (the review page's slider). */
export function valleyProgressFromWeeks(weeks: number, victory: boolean): ValleyProgress {
  const current = Math.min(weeks, WEEKS - 1);
  return {
    gates: DISTRICTS.map((d, i) => ({ label: d.name, weeks: d.weeks, look: districtState(i, weeks, victory), fill: districtProgress(i, weeks, victory) })),
    stones: Array.from({ length: WEEKS }, (_, k) => (weeks >= WEEKS || k < weeks ? "done" : k === current ? "current" : "locked")),
  };
}
export const districtForWeek = (week: number) => Math.max(0, DISTRICTS.findIndex((d) => week >= d.weeks[0] && week <= d.weeks[1]));

/** Level 1: six stepping stones along the riverside path, two per district. */
export const TRAIL6: V3[] = [[-18, 0, 24], [-19, 0, -14], [-8, 0, -64], [13, 0, -80], [-24, 0, -50], [-12, 0, -150]];

/** Lost data pieces: x and z are fixed; y is the height above the ground (or water) to float at. */
export const LOST_DATA: { at: V3; label: string; name: string; hint: string }[] = [
  { at: [-36, 1.4, -48], label: "𝍸", name: "a lost tally chart", hint: "under the golden trees of the Data Groves" },
  { at: [27, 1.4, -114], label: "📊", name: "a lost bar chart", hint: "behind the crystal waterfall" },
  { at: [wallPoint(-1, -130, 4)[0], 1.4, -130], label: "📈", name: "a lost line graph", hint: "on the cliff top by the star dome" },
  { at: [5, 1.4, -6], label: "🥧", name: "a lost pie chart", hint: "on the little river island" },
  { at: [4, 1.4, -226], label: "⁘", name: "a lost dot plot", hint: "in the pool under the Great Falls" },
];
/** Level 1 sparkles sit beside the trail stones so a child can tap them from each stop. */
export const TRAIL_FINDS: V3[] = [[-24, 1.4, 20], [-26, 1.4, -20], [-14, 1.4, -70], [20, 1.4, -86], [-30, 1.4, -54]];

/* ───────────── Terrain features that grow by level ───────────── */

/** A raised shelf against a side wall: from the cliff foot out to `w` metres, between z0 and z1. */
export type Shelf = { side: -1 | 1; z0: number; z1: number; w: number; h: number; tier: number };
/** A stair climbing along a wall from (zA, hA) to (zB, hB), between eIn and eOut metres from the cliff foot. */
export type Ramp = { side: -1 | 1; eIn: number; eOut: number; zA: number; zB: number; hA: number; hB: number; tier: number };
/** A straight stair in the open (x0..x1), climbing from zA to zB. */
export type RectRamp = { x0: number; x1: number; zA: number; zB: number; hA: number; hB: number; tier: number };
export type Pad = { x: number; z: number; r: number; h: number; tier: number };

export const SHELVES: Shelf[] = [
  { ...BASTION, tier: 1 },
  { side: -1, z0: 0, z1: 20, w: 11, h: 4.5, tier: 2 },
  { side: 1, z0: -44, z1: -22, w: 12, h: 5, tier: 2 },
  { side: 1, z0: -152, z1: -128, w: 13, h: 10, tier: 3 },
  { side: -1, z0: -186, z1: -164, w: 12, h: 9, tier: 4 },
  { side: 1, z0: 14, z1: 36, w: 11, h: 7, tier: 4 },
];
export const RAMPS: Ramp[] = [
  { side: -1, eIn: 18, eOut: 22.5, zA: -60, zB: -118, hA: 0, hB: BASTION.h, tier: 1 },
  { side: -1, eIn: 11, eOut: 15.2, zA: 30, zB: 17, hA: 0, hB: 4.5, tier: 2 },
  { side: 1, eIn: 12, eOut: 16.2, zA: -8, zB: -25, hA: 0, hB: 5, tier: 2 },
  { side: 1, eIn: 13, eOut: 17.2, zA: -172, zB: -149, hA: 0, hB: 10, tier: 3 },
  { side: -1, eIn: 12, eOut: 16.2, zA: -141, zB: -167, hA: 0, hB: 9, tier: 4 },
  { side: 1, eIn: 11, eOut: 15.2, zA: 52, zB: 33, hA: 0, hB: 7, tier: 4 },
];
export const RECT_RAMPS: RectRamp[] = [{ x0: -12, x1: -6, zA: -181, zB: -193, hA: 0, hB: DAIS.h, tier: 1 }];
export const PADS: Pad[] = [{ ...DAIS, tier: 1 }];
/** A rocky island in the river with a pavilion. */
export const ISLAND = { x: riverX(-6), z: -6, r: 4.2, h: 0.7 };

export type Pool = { x: number; z: number; r: number };
/** Side falls (by tier): where they pour off the rim, and the pool at their foot. */
export type Fall = { side: -1 | 1; z: number; width: number; tier: number };
export const FALLS: Fall[] = [
  { side: 1, z: -104, width: 6, tier: 1 },
  { side: -1, z: -70, width: 3.5, tier: 1 },
  { side: 1, z: 2, width: 4, tier: 1 },
  { side: -1, z: -190, width: 5, tier: 1 },
  { side: -1, z: -30, width: 2.2, tier: 1 },
  { side: 1, z: -58, width: 3, tier: 2 },
  { side: 1, z: 70, width: 2.5, tier: 2 },
  { side: -1, z: -140, width: 2.2, tier: 2 },
  // Level 3's terraced falls: a broad curtain of water right in view of the valley mouth.
  { side: 1, z: 46, width: 9, tier: 3 },
  { side: 1, z: -196, width: 4.5, tier: 3 },
  { side: -1, z: -150, width: 2.6, tier: 3 },
  { side: -1, z: -58, width: 2, tier: 4 },
  { side: -1, z: -11, width: 2.4, tier: 4 },
  { side: 1, z: -112, width: 2.4, tier: 5 },
  { side: -1, z: -92, width: 2.4, tier: 6 },
  { side: 1, z: -82, width: 2.2, tier: 6 },
];
export const fallsFor = (s: Spec) => FALLS.filter((f) => f.tier <= s.tier).slice(0, s.falls);
export const fallPool = (f: Fall): Pool => {
  if (f.side === 1 && f.z === CHART_POOL.z) return CHART_POOL;
  const [x, z] = wallPoint(f.side, f.z, 3 + f.width * 0.5);
  return { x, z, r: 2.6 + f.width * 0.55 };
};

/* ───────────── Ground height ───────────── */

export type Terrain = { tier: number; shelves: Shelf[]; ramps: Ramp[]; rectRamps: RectRamp[]; pads: Pad[]; pools: Pool[] };
export function terrainFor(s: Spec): Terrain {
  const pools = [FALLS_POOL, ...fallsFor(s).map(fallPool)];
  return { tier: s.tier, shelves: SHELVES.filter((v) => v.tier <= s.tier), ramps: RAMPS.filter((v) => v.tier <= s.tier), rectRamps: RECT_RAMPS.filter((v) => v.tier <= s.tier), pads: PADS.filter((v) => v.tier <= s.tier), pools };
}

/** Bare valley floor: gentle swells, a talus slope at the cliff foot and the river channel. */
function floorHeight(x: number, z: number, e: number) {
  let h = 0.35 * Math.sin(x * 0.09 + 1) * Math.sin(z * 0.07) + 0.22 * Math.sin(x * 0.23 + z * 0.17) + 0.3;
  h += 3.2 * (1 - smooth(0, 9, e));
  const rd = Math.abs(x - riverX(z));
  if (z > RIVER_START_Z) h = lerp(h, -1.05, 1 - smooth(RIVER_HALF - 1.6, RIVER_HALF + 1.6, rd));
  return h;
}

/** Height of the ground the player walks on (cliffs excluded: they are blocked, not climbed). */
export function groundAt(t: Terrain, x: number, z: number) {
  const e = wallDist(x, z), side = sideOf(x, z);
  let h = floorHeight(x, z, Math.max(e, 0));
  for (const p of t.pools) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 2) h = lerp(h, -1.2, 1 - smooth(p.r - 1.2, p.r + 1.5, d)); }
  { const d = Math.hypot(x - ISLAND.x, z - ISLAND.z); if (d < ISLAND.r + 2) h = lerp(h, ISLAND.h, 1 - smooth(ISLAND.r - 0.6, ISLAND.r + 1.2, d)); }
  for (const s of t.shelves) {
    if (s.side !== side) continue;
    const m = smooth(s.w + 0.8, s.w - 0.2, e) * smooth(s.z0 - 0.8, s.z0 + 0.2, z) * smooth(s.z1 + 0.8, s.z1 - 0.2, z);
    if (m > 0) h = lerp(h, s.h, m);
  }
  for (const p of t.pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 1) h = lerp(h, p.h, smooth(p.r + 0.8, p.r - 0.2, d)); }
  for (const r of t.ramps) {
    if (r.side !== side) continue;
    const zl = Math.min(r.zA, r.zB), zh = Math.max(r.zA, r.zB);
    if (z < zl - 1 || z > zh + 1 || e < r.eIn - 1 || e > r.eOut + 1) continue;
    const m = smooth(r.eIn - 0.6, r.eIn, e) * smooth(r.eOut + 0.6, r.eOut, e) * smooth(zl - 0.6, zl, z) * smooth(zh + 0.6, zh, z);
    const tt = clamp01((z - r.zA) / (r.zB - r.zA));
    h = lerp(h, lerp(r.hA, r.hB, tt), m);
  }
  for (const r of t.rectRamps) {
    const zl = Math.min(r.zA, r.zB), zh = Math.max(r.zA, r.zB);
    if (z < zl - 1 || z > zh + 1 || x < r.x0 - 1 || x > r.x1 + 1) continue;
    const m = smooth(r.x0 - 0.6, r.x0, x) * smooth(r.x1 + 0.6, r.x1, x) * smooth(zl - 0.6, zl, z) * smooth(zh + 0.6, zh, z);
    h = lerp(h, lerp(r.hA, r.hB, clamp01((z - r.zA) / (r.zB - r.zA))), m);
  }
  return h;
}

/** Height used to draw the land, including the cliff tops beyond the walls. */
export function landHeight(t: Terrain, x: number, z: number) {
  const e = wallDist(x, z);
  if (e < -6) {
    // Rugged forested uplands, not a lawn: rounded knolls, craggy bumps and a broken lip at the rim.
    const knoll = 9 * Math.pow(Math.abs(Math.sin(x * 0.083 + Math.sin(z * 0.061) * 1.7) * Math.sin(z * 0.071 + Math.cos(x * 0.052) * 1.3)), 0.7) * smooth(-8, -26, e);
    const crag = 3 * Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.27 - x * 0.11) * smooth(-6, -12, e);
    return rimHeight(z, sideOf(x, z)) + 4 * Math.sin(x * 0.05 + z * 0.03) * smooth(-6, -40, e) + 10 * smooth(-30, -120, e) + knoll + crag;
  }
  return groundAt(t, x, z);
}

/* ───────────── Bridges over the river ───────────── */

export type Bridge = { z: number; x0: number; x1: number; rise: number; half: number; tier: number };
const bridgeAt = (z: number, tier: number, rise = 2.4): Bridge => { const x = riverX(z); return { z, x0: x - RIVER_HALF - 3.5, x1: x + RIVER_HALF + 3.5, rise, half: 2.2, tier }; };
export const BRIDGES: Bridge[] = [bridgeAt(-72, 1), bridgeAt(10, 2), bridgeAt(-150, 3), bridgeAt(-188, 5, 2)];
export const bridgesFor = (s: Spec) => BRIDGES.filter((b) => b.tier <= s.tier);
export const bridgeDeck = (b: Bridge, x: number) => 0.35 + Math.sin(clamp01((x - b.x0) / (b.x1 - b.x0)) * Math.PI) * b.rise;
/** Footbridge to the island (a short plank bridge from the west bank). */
export const ISLAND_BRIDGE = { z: ISLAND.z, x0: ISLAND.x - RIVER_HALF - 3, x1: ISLAND.x - ISLAND.r + 0.5, half: 1.1 };

/* ───────────── Paths (stone walks along the river and up to every place) ───────────── */

export type Path = { pts: [number, number][]; w: number; tier: number };
export const PATHS: Path[] = [
  // The west riverwalk from the valley mouth to the Great Hall stair.
  { pts: [[-22, 76], [-21, 52], [-19, 30], [-17, 6], [-17, -16], [-15, -40], [-12, -62], [-8, -72], [-12, -86], [-14, -110], [-13, -135], [-11, -160], [-9, -176], [-9, -181]], w: 3.6, tier: 1 },
  // Over the first bridge to the Chart Crystals pool.
  { pts: [[BRIDGES[0].x1, -72], [16, -76], [12, -85], [10, -92]], w: 3.2, tier: 1 },
  { pts: [[-17, -16], [-24, -30], [-27, -38]], w: 2.6, tier: 1 },
  { pts: [[-12, -62], [-18, -56], [-23.5, -54]], w: 3, tier: 1 },
  { pts: [[ISLAND_BRIDGE.x0 - 2, -6], [-17, -4]], w: 2.4, tier: 1 },
  // East bank walk (Level 2 up).
  { pts: [[BRIDGES[1].x1, 10], [20, 6], [19, -10], [19, -40], [31, -52], [24, -68], [16, -76]], w: 3, tier: 2 },
  { pts: [[BRIDGES[1].x0, 10], [-17, 6]], w: 3, tier: 2 },
  { pts: [[20, 6], [22, 30], [20, 56], [18, 76]], w: 3, tier: 3 },
  { pts: [[BRIDGES[2].x1, -150], [16, -160], [17, -172]], w: 3, tier: 3 },
  { pts: [[BRIDGES[2].x0, -150], [-11, -160]], w: 3, tier: 3 },
];
export const pathsFor = (s: Spec) => PATHS.filter((p) => p.tier <= s.tier);

const segDist = (x: number, z: number, a: [number, number], b: [number, number]) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / l2);
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};
export const pathDist = (paths: Path[], x: number, z: number) => paths.reduce((m, p) => Math.min(m, ...p.pts.slice(1).map((b, i) => segDist(x, z, p.pts[i], b) - p.w / 2)), Infinity);

/** Where to walk to reach the current week's district (for the glowing guide path). */
export const ROUTES: [number, number][][] = [
  [[-20, 54], [-19, 30], [-17, 6], [-17, -12]],
  [[-20, 54], [-19, 30], [-17, 6], [-17, -16], [-15, -40], [-12, -62], [-8, -72], [BRIDGES[0].x0, -72], [BRIDGES[0].x1, -72], [16, -76], [12, -82]],
  [[-20, 54], [-19, 30], [-17, 6], [-17, -16], [-15, -40], [-12, -62], [-18, -56], [-23.5, -51]],
  [[-20, 54], [-19, 30], [-17, 6], [-17, -16], [-15, -40], [-12, -62], [-8, -72], [-12, -86], [-14, -110], [-13, -135], [-11, -160], [-9, -176], [-9, -180]],
];

/* ───────────── Buildings ───────────── */

export type Site =
  | { kind: "hall"; x: number; z: number; y: number; ry: number; w: number; d: number; storeys: number; seed: number; balcony?: boolean; tower?: boolean; tier: number }
  | { kind: "pavilion"; x: number; z: number; y: number; r: number; seed: number; tier: number }
  | { kind: "spire"; x: number; z: number; y: number; h: number; r: number; seed: number; tier: number }
  | { kind: "house"; x: number; z: number; y: number; ry: number; w: number; d: number; seed: number; tier: number };

/** Rotation about Y that turns a +Z front from (x, z) toward (tx, tz). */
/** Where each level begins in walk view. Every level arrives somewhere new, facing its signature sight:
 *  the lantern avenue (2), the terraced falls (3), the cliff halls (4), the sky bridge back up the valley (5),
 *  the sanctuary gate (6). `lead` walks from there onto the riverwalk the guide routes follow. */
export type Arrival = { at: V3; yaw: number; pitch: number; lead: [number, number][] };
const facing = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const ARRIVALS: Arrival[] = [
  { at: SPAWN, yaw: 0, pitch: -0.1, lead: [] },
  { at: SPAWN, yaw: 0, pitch: -0.1, lead: [] },
  { at: [20, 0.75, 66], yaw: facing(1, -0.8), pitch: 0.05, lead: [[20, 66], [20, 56], [22, 30], [20, 6], [BRIDGES[1].x1, 10], [BRIDGES[1].x0, 10], [-17, 6]] },
  { at: [-17, 0.75, 4], yaw: facing(-0.8, -1), pitch: 0.12, lead: [] },
  { at: [-15.5, 0.75, -30], yaw: facing(0.1, 1), pitch: 0.32, lead: [] },
  { at: [-18.6, 0.75, 37], yaw: 0, pitch: 0.08, lead: [] },
];
export const arrivalFor = (s: Spec) => ARRIVALS[s.tier - 1];
/** A guide route that starts where the player arrives. */
export function routeFrom(a: Arrival, route: [number, number][]): [number, number][] {
  const from = a.lead.length ? a.lead[a.lead.length - 1] : [a.at[0], a.at[2]];
  let best = 0;
  route.forEach((p, i) => { if (Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(route[best][0] - from[0], route[best][1] - from[1])) best = i; });
  return a.lead.length ? [...a.lead, ...route.slice(best + 1)] : [[a.at[0], a.at[2]], ...route.slice(best)];
}

export const faceToward = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const onWall = (side: -1 | 1, z: number, e: number): { x: number; z: number; ry: number } => {
  const [x] = wallPoint(side, z, e);
  return { x, z, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
};

export const SITES: Site[] = [
  // Level 1: a few riverside pavilions, the haven hall at the mouth and the watermill.
  { kind: "hall", ...onWall(-1, 40, 9), y: 0, w: 12, d: 9, storeys: 2, seed: 1, tower: true, tier: 2 },
  { kind: "pavilion", x: 8, z: 34, y: 0, r: 3, seed: 2, tier: 1 },
  { kind: "pavilion", x: ISLAND.x, z: ISLAND.z, y: ISLAND.h, r: 2.6, seed: 3, tier: 1 },
  { kind: "pavilion", x: -6.6, z: -90, y: 0, r: 2.4, seed: 4, tier: 1 },
  { kind: "house", x: -6, z: -44, y: 0, ry: Math.PI / 2, w: 6, d: 5, seed: 5, tier: 1 },
  { kind: "pavilion", x: 26, z: -90, y: 0, r: 2.4, seed: 6, tier: 1 },
  { kind: "spire", x: -30, z: -128, y: BASTION.h, h: 16, r: 1.6, seed: 7, tier: 3 },
  // Level 2: halls on the first terraces, more pavilions, the east bank.
  { kind: "hall", ...onWall(-1, 10, 5.5), y: 4.5, w: 14, d: 8, storeys: 2, seed: 11, balcony: true, tier: 2 },
  { kind: "hall", ...onWall(1, -33, 6), y: 5, w: 15, d: 9, storeys: 2, seed: 12, balcony: true, tower: true, tier: 2 },
  { kind: "pavilion", x: 14, z: 22, y: 0, r: 2.8, seed: 13, tier: 2 },
  { kind: "house", ...onWall(1, -8, 5), y: 0, w: 7, d: 6, seed: 14, tier: 2 },
  { kind: "house", ...onWall(-1, 62, 6), y: 0, w: 7, d: 6, seed: 15, tier: 2 },
  { kind: "pavilion", x: -26, z: 6, y: 0, r: 2.4, seed: 16, tier: 2 },
  // Level 3: higher terraces, spires and balconies over the water.
  { kind: "hall", ...onWall(1, -140, 6.5), y: 10, w: 18, d: 9, storeys: 3, seed: 21, balcony: true, tower: true, tier: 3 },
  { kind: "spire", ...onWall(1, -131, 3), y: 10, h: 22, r: 1.8, seed: 22, tier: 3 },
  { kind: "hall", x: 21, z: -56, y: 0, ry: -Math.PI / 2, w: 11, d: 7, storeys: 2, seed: 23, balcony: true, tier: 3 },
  { kind: "spire", ...onWall(-1, 22, 3), y: 4.5, h: 18, r: 1.5, seed: 24, tier: 3 },
  { kind: "pavilion", x: 10, z: 50, y: 0, r: 2.6, seed: 26, tier: 3 },
  // Level 4: cliffside halls on both walls.
  { kind: "hall", ...onWall(-1, -175, 6), y: 9, w: 16, d: 9, storeys: 3, seed: 31, balcony: true, tower: true, tier: 4 },
  { kind: "hall", ...onWall(1, 25, 5.5), y: 7, w: 16, d: 8, storeys: 2, seed: 32, balcony: true, tier: 4 },
  { kind: "spire", ...onWall(1, 16, 3), y: 7, h: 20, r: 1.6, seed: 33, tier: 4 },
  { kind: "spire", x: -38, z: -104, y: BASTION.h, h: 12, r: 1.3, seed: 34, tier: 4 },
  { kind: "pavilion", x: -22, z: -150, y: 0, r: 2.6, seed: 35, tier: 4 },
  // Level 5 and 6: the full sanctuary.
  { kind: "hall", ...onWall(-1, 56, 7), y: 0, w: 14, d: 9, storeys: 3, seed: 41, tower: true, tier: 5 },
  { kind: "spire", x: 24, z: -165, y: 0, h: 26, r: 2, seed: 42, tier: 5 },
  { kind: "pavilion", x: 26, z: 40, y: 0, r: 3, seed: 43, tier: 5 },
  { kind: "spire", x: -24, z: -196, y: 0, h: 30, r: 2, seed: 51, tier: 6 },
  { kind: "spire", x: 22, z: -190, y: 0, h: 24, r: 1.7, seed: 52, tier: 6 },
  { kind: "house", ...onWall(1, -16, 5), y: 0, w: 6, d: 5, seed: 53, tier: 6 },
  { kind: "pavilion", x: 28, z: -20, y: 0, r: 2.6, seed: 54, tier: 6 },
  // Level 6's ceremonial gateway over the riverwalk: twin spires joined by a high leaf arch.
  { kind: "spire", x: -24, z: 26, y: 0, h: 20, r: 1.6, seed: 61, tier: 6 },
  { kind: "spire", x: -13.2, z: 26, y: 0, h: 20, r: 1.6, seed: 62, tier: 6 },
];

/** Buildings high on the cliff faces (out of reach; they make the valley feel lived-in). */
export type Ledge = { side: -1 | 1; z: number; y: number; kind: "hall" | "pavilion" | "spire"; size: number; tier: number };
export const LEDGES: Ledge[] = [
  { side: 1, z: -70, y: 22, kind: "pavilion", size: 2.6, tier: 2 },
  { side: -1, z: -20, y: 18, kind: "hall", size: 9, tier: 2 },
  { side: 1, z: -180, y: 30, kind: "hall", size: 11, tier: 3 },
  { side: -1, z: 30, y: 26, kind: "pavilion", size: 2.8, tier: 3 },
  { side: 1, z: -22, y: 34, kind: "spire", size: 1.4, tier: 3 },
  { side: -1, z: -160, y: 38, kind: "pavilion", size: 3, tier: 4 },
  { side: 1, z: 30, y: 30, kind: "hall", size: 10, tier: 4 },
  { side: -1, z: -84, y: 40, kind: "spire", size: 1.5, tier: 4 },
  { side: 1, z: -122, y: 42, kind: "hall", size: 10, tier: 4 },
  { side: -1, z: 0, y: 44, kind: "hall", size: 12, tier: 5 },
  { side: 1, z: -150, y: 50, kind: "pavilion", size: 3, tier: 5 },
  { side: -1, z: -128, y: 52, kind: "spire", size: 1.6, tier: 5 },
  { side: 1, z: 10, y: 52, kind: "pavilion", size: 2.6, tier: 5 },
  { side: -1, z: -176, y: 58, kind: "hall", size: 13, tier: 6 },
  { side: 1, z: -90, y: 56, kind: "spire", size: 1.8, tier: 6 },
  { side: -1, z: 50, y: 48, kind: "hall", size: 10, tier: 6 },
  // Level 4 arrival: a cliff hall straight above the valley mouth.
  { side: -1, z: 64, y: 22, kind: "hall", size: 10, tier: 4 },
  { side: 1, z: 60, y: 44, kind: "pavilion", size: 2.8, tier: 6 },
  { side: -1, z: -50, y: 56, kind: "pavilion", size: 3, tier: 6 },
];
/** Stone sky bridges spanning the gorge high up (Level 5+). */
export const SKY_BRIDGES: { z: number; y: number; tier: number }[] = [{ z: 20, y: 38, tier: 5 }, { z: -168, y: 46, tier: 5 }, { z: -40, y: 52, tier: 6 }];
/** How wide a cliff ledge's platform is along the wall. */
export const ledgeWidth = (l: Ledge) => (l.kind === "hall" ? l.size + 4 : l.size * 3 + 3);

/** Thin "bridal veil" springs bursting from cracks high on the faces and falling to the scree (no pool). */
export type Spring = Fall & { topFrac: number };
export const SPRINGS: Spring[] = (() => {
  const out: Spring[] = [];
  let n = 0;
  for (let z = -200; z <= 72; z += 4.5, n++) ([-1, 1] as const).forEach((side) => {
    const k = n * 2 + (side > 0 ? 1 : 0);
    if (hash01(k, 91) > 0.75) return;
    const sz = z + (hash01(k, 92) - 0.5) * 2, width = 0.8 + hash01(k, 93) * 0.9;
    const clearOf = (zz: number, half: number) => Math.abs(sz - zz) > half + width / 2 + 0.6;
    if (!FALLS.every((f) => f.side !== side || clearOf(f.z, f.width / 2 + 2))) return;
    if (!SHELVES.every((v) => v.side !== side || sz < v.z0 - 2 || sz > v.z1 + 2)) return;
    if (!SKY_BRIDGES.every((b) => clearOf(b.z, 2))) return;
    out.push({ side, z: sz, width, tier: 1, topFrac: 0.5 + hash01(k, 95) * 0.38 });
  });
  // Spread the first few along the whole valley rather than bunching them at the head.
  return out.map((f, i) => ({ f, o: hash01(i, 96) })).sort((a, b) => a.o - b.o).map((v) => v.f);
})();
/** A level's springs: those clear of its cliff buildings, more of them as the valley grows. */
export const springsFor = (s: Spec) => {
  const ledges = LEDGES.filter((l) => l.tier <= s.tier);
  return SPRINGS.filter((f) => ledges.every((l) => l.side !== f.side || Math.abs(f.z - l.z) > ledgeWidth(l) / 2 + f.width / 2 + 0.6)).slice(0, 3 + s.tier * 2);
};

/* ───────────── Walking: what is solid, and how high the ground is ───────────── */

export type Box2 = { x: number; z: number; ry: number; w: number; d: number };
export function insideBox(b: Box2, x: number, z: number, pad = 0) {
  const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad;
}

export type Physics = {
  canStandAt: (x: number, z: number) => boolean; groundHeightAt: (x: number, z: number) => number; swimSurfaceAt: (x: number, z: number) => number | null;
  /** Solid ground for the follow camera: the floor inside the valley, the cliff top beyond its walls. */
  solidHeightAt: (x: number, z: number) => number;
};
/** How far past a shelf's edge its front wall reaches. */
const SHELF_WALL = 1.2;

export function makePhysics(s: Spec, t: Terrain, boxes: Box2[], circles: [number, number, number][]): Physics {
  const bridges = bridgesFor(s);
  const deck = (x: number, z: number) => {
    for (const b of bridges) if (Math.abs(z - b.z) < b.half && x > b.x0 - 0.5 && x < b.x1 + 0.5) return bridgeDeck(b, x);
    const ib = ISLAND_BRIDGE;
    if (Math.abs(z - ib.z) < ib.half && x > ib.x0 - 0.5 && x < ib.x1 + 0.5) return 0.55;
    return null;
  };
  const groundHeightAt = (x: number, z: number) => deck(x, z) ?? groundAt(t, x, z);
  const canStandAt = (x: number, z: number) => {
    if (wallDist(x, z) < 1.8) return false;
    if (deck(x, z) !== null) return true;
    const h = groundAt(t, x, z), q = 0.45;
    // Too steep to walk (shelf edges, stair sides): blocked like a wall.
    if (Math.max(Math.abs(groundAt(t, x + q, z) - h), Math.abs(groundAt(t, x - q, z) - h), Math.abs(groundAt(t, x, z + q) - h), Math.abs(groundAt(t, x, z - q) - h)) > 0.42) return false;
    if (boxes.some((b) => insideBox(b, x, z, 0.4))) return false;
    return !circles.some(([cx0, cz0, r]) => Math.hypot(x - cx0, z - cz0) < r);
  };
  const swimSurfaceAt = (x: number, z: number) => (deck(x, z) === null && groundAt(t, x, z) < WATER_Y - 0.15 ? WATER_Y : null);
  // Shelves count right out to their front walls (the walkable floor slopes away just before them).
  const shelfAt = (x: number, z: number) => {
    const e = wallDist(x, z), side = sideOf(x, z);
    return t.shelves.reduce((top, sh) => (sh.side === side && z >= sh.z0 && z <= sh.z1 && e <= sh.w + SHELF_WALL ? Math.max(top, sh.h) : top), -Infinity);
  };
  const solidHeightAt = (x: number, z: number) => (wallDist(x, z) < 0 ? rimHeight(z, sideOf(x, z)) : Math.max(groundHeightAt(x, z), shelfAt(x, z)));
  return { canStandAt, groundHeightAt, swimSurfaceAt, solidHeightAt };
}

/** Small deterministic jitter used by the builders. */
export const jitter = (n: number, salt: number, amp = 1) => (hash01(n, salt) - 0.5) * 2 * amp;
