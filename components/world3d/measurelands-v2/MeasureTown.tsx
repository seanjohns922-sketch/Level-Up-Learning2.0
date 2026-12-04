"use client";
// Measurelands as a real storybook town on a street grid that GROWS with the
// student. Ground is a garden village, Level 1 a dusk hamlet, Level 2 a river village, Level 3 the
// timber-framed town, Level 4 the scholar town, Level 5 moonlit Measurelands and Level 6 the Academy
// of Proportion. Same river, square, high street and clock tower every year: "my town grew".
import * as THREE from "three";
import type { CameraColumn } from "@/components/world3d/CameraObstacle";
import { hash01 } from "@/components/world3d/three-build-utils";
import { MEASURELANDS_LEVEL_3_DISTRICTS } from "@/lib/world3d/measurelands-level3-state";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";
import { Baker, ClothBuilder, box, cyl, worldUV, type MeasureLevel, type V3 } from "./MeasureKit";
import type { GateLook, TowerSize } from "./MeasureLandmarks";
import { SHOP_COUNT, milestoneCell, signCell } from "./MeasureLife";

export const WEEKS = 8;
export const P = 32;
export const B = 24, HALF = 12, SLAB = 0.3, STOREY = 3.4;
export const RIVER_Z = P / 2, RIVER_HALF = 4;
const key = (i: number, j: number) => `${i},${j}`;

/* ───────────── Levels: the same town, growing every year ───────────── */

export type Spec = {
  title: string; grid: [number, number, number, number]; storeys: [number, number]; stoneBase: boolean; cottage: number; park: number; civic: number;
  carts: number; citizens: number; trail: boolean; tower: TowerSize; mill: boolean; windmill: boolean; mountains: boolean; autumn: number; floaters: number;
  runes: boolean; colonnade: boolean; birds: number; gardenRulers: boolean; turrets: boolean; aqueduct: boolean;
};
export const LEVEL_SPECS: Record<MeasureLevel, Spec> = {
  Prep: { title: "Measurelands Garden Village", grid: [-1, 1, -4, 1], storeys: [1, 1], stoneBase: false, cottage: 0.75, park: 0.25, civic: 0, carts: 2, citizens: 12, trail: true, tower: { w: 9, h: 22, spire: 9, crown: "spire", wings: false }, mill: false, windmill: false, mountains: false, autumn: 0, floaters: 4, runes: false, colonnade: false, birds: 8, gardenRulers: true, turrets: false, aqueduct: false },
  "Year 1": { title: "Measurelands Hamlet", grid: [-2, 2, -4, 1], storeys: [1, 2], stoneBase: false, cottage: 0.5, park: 0.15, civic: 0, carts: 4, citizens: 16, trail: true, tower: { w: 10, h: 26, spire: 10, crown: "spire", wings: false }, mill: false, windmill: true, mountains: false, autumn: 0.15, floaters: 4, runes: false, colonnade: false, birds: 8, gardenRulers: true, turrets: false, aqueduct: false },
  "Year 2": { title: "Measurelands River Village", grid: [-2, 2, -5, 1], storeys: [2, 2], stoneBase: false, cottage: 0.3, park: 0.15, civic: 0, carts: 6, citizens: 18, trail: false, tower: { w: 11, h: 32, spire: 12, crown: "spire", wings: false }, mill: true, windmill: true, mountains: true, autumn: 0.5, floaters: 0, runes: false, colonnade: false, birds: 10, gardenRulers: false, turrets: false, aqueduct: false },
  "Year 3": { title: "Measurelands Town", grid: [-3, 3, -5, 1], storeys: [2, 3], stoneBase: false, cottage: 0.15, park: 0.1, civic: 0.12, carts: 8, citizens: 20, trail: false, tower: { w: 12, h: 38, spire: 13, crown: "spire", wings: false }, mill: true, windmill: true, mountains: true, autumn: 0.4, floaters: 0, runes: false, colonnade: false, birds: 9, gardenRulers: false, turrets: false, aqueduct: true },
  "Year 4": { title: "Measurelands Scholar Town", grid: [-3, 3, -5, 2], storeys: [2, 3], stoneBase: true, cottage: 0.05, park: 0.1, civic: 0.18, carts: 8, citizens: 20, trail: false, tower: { w: 13, h: 46, spire: 15, crown: "spire", wings: true }, mill: true, windmill: false, mountains: true, autumn: 0.8, floaters: 12, runes: true, colonnade: false, birds: 9, gardenRulers: false, turrets: true, aqueduct: false },
  "Year 5": { title: "Moonlit Measurelands", grid: [-4, 4, -6, 2], storeys: [3, 4], stoneBase: true, cottage: 0, park: 0.08, civic: 0.2, carts: 8, citizens: 20, trail: false, tower: { w: 14, h: 54, spire: 17, crown: "spire", wings: true }, mill: true, windmill: false, mountains: true, autumn: 0.1, floaters: 8, runes: true, colonnade: false, birds: 0, gardenRulers: false, turrets: true, aqueduct: false },
  "Year 6": { title: "The Academy of Proportion", grid: [-4, 4, -6, 2], storeys: [3, 4], stoneBase: true, cottage: 0, park: 0.1, civic: 0.25, carts: 8, citizens: 20, trail: false, tower: { w: 15, h: 62, spire: 16, crown: "armillary", wings: true }, mill: true, windmill: false, mountains: true, autumn: 0.05, floaters: 12, runes: true, colonnade: true, birds: 9, gardenRulers: false, turrets: true, aqueduct: true },
};

/* ───────────── Districts (the realm's real districts and weeks) ───────────── */

export type District = { id: string; name: string; colour: string; motif: string; weeks: [number, number]; block: [number, number]; reward: string };
const BLOCKS: [number, number][] = [[-1, -1], [1, -1], [-1, -2], [1, -2]];
const REWARDS = ["the Ruler Bridge is rebuilt", "the Great Balance levels out", "the Tick-Tock Tower ticks again", "the Area Garden blooms"];
export const DISTRICTS: District[] = MEASURELANDS_LEVEL_3_DISTRICTS.map((d, i) => ({ id: d.id, name: d.label, colour: d.accent, motif: d.motif, weeks: [d.weeks[0], d.weeks[d.weeks.length - 1]] as [number, number], block: BLOCKS[i], reward: REWARDS[i] }));
const DISTRICT_KEYS = new Set(BLOCKS.map(([i, j]) => key(i, j)));

/** A trail stepping stone (Ground and Level 1): one per week. */
export type StoneLook = "done" | "current" | "locked";

/** Everything the town shows about how far the student has got. */
export type TownProgress = {
  /** Weeks fully cleared: fills the fountain and loosens the Fog on the Grand Clock. */
  cleared: number;
  /** The level's post-test is passed: the Fog is gone. */
  victory: boolean;
  /** One per district, in DISTRICTS order. `progress` is the share of its weeks cleared (0 to 1). */
  districts: { state: GateLook; progress: number }[];
  /** One per week, for the Ground and Level 1 trail. */
  stones: StoneLook[];
  /** Where the beacon and gold tape point: a week's district (or stone), or the Grand Clock for the post-test. */
  goal: { kind: "week"; week: number } | { kind: "finale" } | null;
};

/** The student's real progress, as the town shows it. Open weeks that aren't the current one still look open. */
export function townProgressFromWorld(world: RealmWorldState, outlook: { victory: boolean; posttestOpen: boolean }): TownProgress {
  const { victory, posttestOpen } = outlook;
  const done = new Set(world.completedWeeks);
  const look = (state: RealmWorldGateState): GateLook => (victory || state === "completed" ? "completed" : state === "locked" ? "locked" : "current");
  return {
    cleared: done.size,
    victory,
    districts: DISTRICTS.map((d) => {
      const real = world.districts.find((candidate) => candidate.id === d.id);
      const weeks = real?.weeks ?? [];
      return { state: real ? look(real.state) : "locked", progress: victory ? 1 : weeks.length ? weeks.filter((w) => done.has(w)).length / weeks.length : 0 };
    }),
    stones: Array.from({ length: WEEKS }, (_, k) => {
      const node = world.weekNodes.find((candidate) => candidate.week === k + 1);
      const state = node ? look(node.state) : "locked";
      return state === "completed" ? "done" : state;
    }),
    goal: victory ? null : posttestOpen ? { kind: "finale" } : { kind: "week", week: world.currentWeek },
  };
}

/** A stand-in for `weeks` finished in order (the comparison page's slider). */
export function sampleTownProgress(weeks: number, victory: boolean): TownProgress {
  return {
    cleared: weeks,
    victory,
    districts: DISTRICTS.map(({ weeks: [a, b] }) => ({
      state: victory || weeks >= b ? "completed" : weeks + 1 >= a ? "current" : "locked",
      progress: victory ? 1 : THREE.MathUtils.clamp((weeks - (a - 1)) / (b - a + 1), 0, 1),
    })),
    stones: Array.from({ length: WEEKS }, (_, k) => (weeks >= WEEKS || k < weeks ? "done" : k === weeks ? "current" : "locked")),
    goal: victory ? null : weeks >= WEEKS ? { kind: "finale" } : { kind: "week", week: weeks + 1 },
  };
}

/** Changes whenever anything the town draws from progress changes (for re-merging static meshes). */
export const townProgressKey = (p: TownProgress) =>
  [p.cleared, p.victory, p.districts.map((d) => `${d.state}${d.progress}`).join(), p.stones.join(), p.goal ? (p.goal.kind === "week" ? p.goal.week : "finale") : "none"].join("|");

export const districtForWeek = (week: number) => Math.max(0, DISTRICTS.findIndex((d) => week >= d.weeks[0] && week <= d.weeks[1]));

export function districtGate(i: number): { at: V3; ry: number } {
  const [bi, bj] = DISTRICTS[i].block;
  return { at: [bi * P - Math.sign(bi) * (HALF - 1.2), SLAB, bj * P], ry: bi < 0 ? Math.PI / 2 : -Math.PI / 2 };
}
export const landmarkAt = (i: number): V3 => { const [bi, bj] = DISTRICTS[i].block; return [bi * P + Math.sign(bi) * 1.5, SLAB, bj * P]; };

export const FINALE_AT: V3 = [0, SLAB, -4 * P];
/** A new arrival: on the road just outside the welcome arch, near enough that the follow camera behind
 *  stays on the open road, short of the south park's bandstand in the bigger towns (Level 4 up). */
export const SPAWN: V3 = [0, 0.75, 1 * P + 13];

/** Ground and Level 1: eight stepping stones from the green, over the bridge, up the high street. */
export const TRAIL: V3[] = [[-2.6, SLAB, 38], [2.6, SLAB, 26], [6.5, SLAB, -6], [-2.6, SLAB, -22], [2.6, SLAB, -42], [-2.6, SLAB, -62], [2.6, SLAB, -82], [0, SLAB, -102]];

export const LOST_TOOLS: { at: V3; kind: "ruler" | "hourglass" | "weight" | "jug" | "clock"; label: string }[] = [
  { at: [-16, 1.6, -44], kind: "ruler", label: "Lost ruler" },
  { at: [48, 1.6, -4], kind: "weight", label: "Lost 1 kg weight" },
  { at: [-48, 1.6, -60], kind: "hourglass", label: "Lost hourglass" },
  { at: [16, 1.6, -100], kind: "clock", label: "Lost pocket clock" },
  { at: [-9, 1.9, 34], kind: "jug", label: "Lost measuring jug" },
];
export const TRAIL_TOOLS: V3[] = [[-9, 1.9, 34], [9, 1.9, -14], [-8, 1.9, -50], [8, 1.9, -76], [-7, 1.9, -96]];

export const townBounds = (s: Spec) => ({ minX: (s.grid[0] - 0.62) * P, maxX: (s.grid[1] + 0.62) * P, minZ: (s.grid[2] - 0.62) * P, maxZ: (s.grid[3] + 0.62) * P });
export function blocksOf(s: Spec) {
  const out: [number, number][] = [];
  for (let i = s.grid[0]; i <= s.grid[1]; i++) for (let j = s.grid[2]; j <= s.grid[3]; j++) out.push([i, j]);
  return out;
}
export type BlockKind = "square" | "green" | "high" | "finale" | "district" | "terrace" | "cottages" | "park" | "civic";
export function blockKind(i: number, j: number, s: Spec): BlockKind {
  const k = key(i, j);
  if (k === key(0, 0)) return "square";
  if (k === key(0, 1)) return "green";
  if (i === 0 && j <= -1 && j >= -3) return "high";
  if (k === key(0, -4)) return "finale";
  if (DISTRICT_KEYS.has(k)) return "district";
  const r = hash01((i + 20) * 61 + (j + 20), 7.7);
  const ring = Math.max(Math.abs(i), Math.abs(j + 2));
  // Bigger civic buildings sit near the centre; cottages and parks at the edges of small towns.
  if (r < s.civic && ring <= 3) return "civic";
  if (r < s.civic + s.park) return "park";
  if (r < s.civic + s.park + s.cottage) return "cottages";
  return "terrace";
}

/* ───────────── Physics: buildings and water block you; footpaths are a step up ───────────── */

export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
/** Rough roof heights above the walls, for the follow camera's stand-in boxes. */
const HOUSE_ROOF_H = 3, LANDMARK_ROOF_H = 6;
/** A park bandstand's roof radius and the top of its finial above the slab. */
const BANDSTAND_ROOF_R = 4.8, BANDSTAND_TOP = 6.8;
export type Circle = [number, number, number];
export function bridgeXs(s: Spec) {
  const out = [0];
  for (let i = s.grid[0] - 1; i <= s.grid[1]; i++) out.push((i + 0.5) * P);
  return out;
}
export function makePhysics(s: Spec, rects: Rect[], circles: Circle[]) {
  const bridges = bridgeXs(s);
  const inWater = (x: number, z: number) => Math.abs(z - RIVER_Z) < RIVER_HALF + 0.4 && !bridges.some((bx) => Math.abs(x - bx) < (bx === 0 ? 4 : 3.6));
  const canStandAt = (x: number, z: number) => !inWater(x, z) && !rects.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) && !circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
  const groundHeightAt = (x: number, z: number) => {
    const i = Math.round(x / P), j = Math.round(z / P);
    if (Math.abs(z - RIVER_Z) <= RIVER_HALF + 1) return SLAB;
    return i >= s.grid[0] && i <= s.grid[1] && j >= s.grid[2] && j <= s.grid[3] && Math.abs(x - i * P) <= HALF && Math.abs(z - j * P) <= HALF ? SLAB : 0;
  };
  return { canStandAt, groundHeightAt };
}

/* ───────────── The builder: every static piece of the town baked into a few meshes ───────────── */

export type Built = { geos: Map<string, THREE.BufferGeometry>; cloth: THREE.BufferGeometry; rects: Rect[]; circles: Circle[]; cameraColumns: CameraColumn[]; chimneys: V3[]; lamps: V3[]; gardens: V3[]; walkBlocks: [number, number][] };
const FLOWERS = ["flowerR", "flowerP", "flowerY", "flowerV", "flowerW"];
const BANNER_COLOURS = ["#7c3aed", "#c2410c", "#0f766e", "#b91c1c", "#1d4ed8", "#a16207"];

class TownBuilder {
  bk = new Baker(); cloth = new ClothBuilder(); rects: Rect[] = []; circles: Circle[] = []; cameraColumns: CameraColumn[] = []; chimneys: V3[] = []; lamps: V3[] = []; gardens: V3[] = [];
  constructor(public s: Spec, public level: MeasureLevel) {}

  rect(cx: number, cz: number, w: number, d: number, ry: number, pad = 0.45) {
    const q = Math.round(ry / (Math.PI / 2)) % 2 !== 0;
    const ww = q ? d : w, dd = q ? w : d;
    this.rects.push({ minX: cx - ww / 2 - pad, maxX: cx + ww / 2 + pad, minZ: cz - dd / 2 - pad, maxZ: cz + dd / 2 + pad });
  }

  /* ── Small things ── */
  tree(x: number, y: number, z: number, s: number, seed: number, detailWanted = 1) {
    // Rounder canopies only near the arrival green and square, where you see trees up close (iPad budget).
    const detail = Math.hypot(x, (z - 24) * 0.7) < 46 ? detailWanted : 0;
    const autumn = hash01(seed, 3.1) < this.s.autumn;
    const leaf = autumn ? (hash01(seed, 3.2) > 0.5 ? "leafAutumn" : "leafGold") : hash01(seed, 3.3) > 0.5 ? "leaf" : "leafB";
    this.bk.add("trunk", new THREE.CylinderGeometry(0.18 * s, 0.3 * s, 3 * s, 6, 1, true).translate(x, y + 1.5 * s, z));
    const blobs: V3[] = [[0, 3.6, 0], [0.9, 3.1, 0.3], [-0.8, 3.2, -0.4], [0.2, 4.4, -0.2]];
    blobs.forEach(([bx, by, bz], k) => { const r = (k === 0 ? 1.6 : 1.15) * s * (0.9 + hash01(seed + k, 3.4) * 0.25); this.bk.add(leaf, new THREE.IcosahedronGeometry(r, detail).translate(x + bx * s, y + by * s, z + bz * s)); });
    // The canopy, so the follow camera stops short of the leaves instead of passing into them.
    this.cameraColumns.push({ x, z, w: 3.6 * s, d: 3.6 * s, h: 3.6 * s, y: y + 2 * s });
  }
  pine(x: number, y: number, z: number, s: number) {
    this.bk.add("trunk", cyl(0.2 * s, 0.25 * s, 1.6 * s, x, y + 0.8 * s, z, 6));
    this.bk.add("pine", new THREE.ConeGeometry(1.8 * s, 3.6 * s, 7).translate(x, y + 3 * s, z));
    this.bk.add("pine", new THREE.ConeGeometry(1.3 * s, 3 * s, 7).translate(x, y + 4.8 * s, z));
  }
  flowers(x: number, y: number, z: number, w: number, d: number, n: number, seed: number) {
    for (let k = 0; k < n; k++) {
      const fx = x + (hash01(seed * 31 + k, 4.1) - 0.5) * w, fz = z + (hash01(seed * 31 + k, 4.2) - 0.5) * d;
      this.bk.add("bush", new THREE.OctahedronGeometry(0.28, 0).translate(fx, y + 0.18, fz));
      this.bk.add(FLOWERS[(seed + k) % FLOWERS.length], new THREE.OctahedronGeometry(0.18, 0).translate(fx + 0.08, y + 0.42, fz - 0.05));
    }
  }
  bed(x: number, z: number, w: number, d: number, seed: number) {
    if (seed % 3 === 0) this.gardens.push([x, SLAB + 0.4, z]);
    this.bk.addW("kerb", box(w + 0.3, 0.35, d + 0.3, x, SLAB + 0.17, z), 2);
    this.bk.add("soil", box(w, 0.05, d, x, SLAB + 0.36, z));
    this.flowers(x, SLAB + 0.36, z, w - 0.3, d - 0.3, Math.max(4, Math.round(w * d * 0.9)), seed);
  }
  lamp(x: number, z: number, banner?: { ry: number; colour: string }) {
    const y = SLAB;
    // Lean geometry: there are hundreds of lamps (open-ended post, six-sided base).
    this.bk.add("iron", new THREE.CylinderGeometry(0.07, 0.11, 4.2, 5, 1, true).translate(x, y + 2.1, z));
    this.bk.add("iron", cyl(0.2, 0.26, 0.4, x, y + 0.2, z, 6));
    this.bk.add("iron", box(0.5, 0.08, 0.5, x, y + 4.25, z));
    this.bk.add("glow", box(0.36, 0.5, 0.36, x, y + 4.55, z));
    this.bk.add("iron", new THREE.ConeGeometry(0.36, 0.35, 4).rotateY(Math.PI / 4).translate(x, y + 4.98, z));
    this.bk.add("iron", new THREE.OctahedronGeometry(0.08).translate(x, y + 5.2, z));
    this.bk.add("pool", new THREE.CircleGeometry(3.4, 20).rotateX(-Math.PI / 2).translate(x, y + 0.03, z));
    this.lamps.push([x, y + 4.55, z]);
    if (banner) {
      const dx = Math.sin(banner.ry), dz = Math.cos(banner.ry);
      this.bk.add("iron", box(0.06, 0.06, 1.1, x + dx * 0.55, y + 3.7, z + dz * 0.55, banner.ry));
      this.cloth.banner(x + dx * 0.75, y + 3.65, z + dz * 0.75, 0.8, 1.7, banner.ry + Math.PI / 2, banner.colour);
    }
  }
  bench(x: number, z: number, ry: number) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, SLAB, z);
    for (let k = 0; k < 3; k++) this.bk.add("wood", box(2, 0.08, 0.16, 0, 0.5, -0.2 + k * 0.2), m);
    for (let k = 0; k < 2; k++) this.bk.add("wood", box(2, 0.14, 0.06, 0, 0.75 + k * 0.22, -0.34, 0, -0.15), m);
    [-0.85, 0.85].forEach((sx) => { this.bk.add("iron", box(0.08, 0.5, 0.6, sx, 0.25, 0), m); this.bk.add("iron", box(0.08, 0.6, 0.08, sx, 0.75, -0.34), m); });
  }
  barrel(x: number, z: number) { this.bk.addW("wood", cyl(0.42, 0.42, 1, x, SLAB + 0.5, z, 12), 1); this.bk.add("iron", new THREE.TorusGeometry(0.45, 0.03, 4, 14).rotateX(Math.PI / 2).translate(x, SLAB + 0.25, z)); this.bk.add("iron", new THREE.TorusGeometry(0.45, 0.03, 4, 14).rotateX(Math.PI / 2).translate(x, SLAB + 0.75, z)); }
  crate(x: number, y: number, z: number, s = 0.8, ry = 0) { this.bk.addW("wood", box(s, s, s, x, y + s / 2, z, ry), 1); }
  stall(x: number, z: number, ry: number, seed: number) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, SLAB, z);
    [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]].forEach(([px, pz]) => this.bk.add("wood", box(0.14, 2.6, 0.14, px, 1.3, pz), m));
    this.bk.addW("wood", box(3, 0.9, 1.2, 0, 0.45, 0.25), 1, m);
    this.bk.add(["awningR", "awningB", "awningG", "awningY"][seed % 4], box(3.4, 0.08, 2.1, 0, 2.75, 0.15, 0, 0.22), m);
    this.bk.add(["awningR", "awningB", "awningG", "awningY"][seed % 4], box(3.4, 0.4, 0.04, 0, 2.45, 1.2), m);
    for (let k = 0; k < 9; k++) this.bk.add(["fruitR", "fruitO", "fruitG", "flowerY"][(seed + Math.floor(k / 3)) % 4], new THREE.IcosahedronGeometry(0.15, 0).translate(-1 + (k % 3) * 0.22 + Math.floor(k / 3) * 0.75, 0.98, 0.35 + (k % 2) * 0.15), m);
    this.bk.addW("wood", box(0.6, 0.5, 0.6, 1.0, 1.15, 0.3), 1, m);
    this.rect(x, z, 3.2, 1.8, ry, 0.3);
  }
  rulerPost(x: number, z: number, h: number, ry: number) {
    // A giant painted ruler standing in the garden; drawn by the "ruler" material.
    this.bk.add("ruler", box(1.1, h, 0.25, x, SLAB + h / 2, z, ry, 0, (hash01(x + z, 5.5) - 0.5) * 0.25));
  }
  hedge(x0: number, z0: number, x1: number, z1: number, h = 1.3, collide = true) {
    const w = Math.max(0.9, Math.abs(x1 - x0)), d = Math.max(0.9, Math.abs(z1 - z0));
    this.bk.addW("hedge", box(w, h, d, (x0 + x1) / 2, SLAB + h / 2, (z0 + z1) / 2), 2);
    if (collide) this.rects.push({ minX: Math.min(x0, x1) - 0.5, maxX: Math.max(x0, x1) + 0.5, minZ: Math.min(z0, z1) - 0.5, maxZ: Math.max(z0, z1) + 0.5 });
  }
  fence(x0: number, z0: number, x1: number, z1: number) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 0.45)), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let k = 0; k <= n; k++) { const t = k / n; this.bk.add("paint", box(0.1, 0.9, 0.06, x0 + (x1 - x0) * t, SLAB + 0.45, z0 + (z1 - z0) * t, ry)); }
    [0.3, 0.65].forEach((y) => this.bk.add("paint", box(0.04, 0.07, len, (x0 + x1) / 2, SLAB + y, (z0 + z1) / 2, ry)));
  }

  /* ── A timber-framed house. Local frame: frontage along x, front door facing +z. ── */
  house(cx: number, cz: number, ry: number, w: number, d: number, storeys: number, seed: number, opts: { shop?: boolean; stoneBase?: boolean; gableFront?: boolean; turret?: boolean; y?: number } = {}) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(cx, opts.y ?? 0, cz);
    const tint = Math.floor(hash01(seed, 6.1) * 5);
    const bayOff = Math.floor(hash01(seed, 6.2) * 4);
    for (let st = 0; st < storeys; st++) {
      const jet = st > 0 ? 0.3 : 0, ww = w + jet * 2, dd = d + jet * 2;
      const stone = (opts.stoneBase && st === 0) || false;
      const g = wallBox(ww, STOREY, dd, Math.max(1, Math.round(ww / 3)), Math.max(1, Math.round(dd / 3)), (st + seed) % 4, bayOff);
      g.translate(0, SLAB + st * STOREY + STOREY / 2, 0);
      this.bk.add(stone ? "wallS" : `wall${tint}`, g, m);
      if (st > 0) this.bk.add("darkWood", box(ww + 0.12, 0.24, dd + 0.12, 0, SLAB + st * STOREY + 0.05, 0), m);
      // Window boxes on upper floors.
      if (st > 0 && hash01(seed + st, 6.3) > 0.35) {
        const nb = Math.max(1, Math.round(ww / 3)), bw = ww / nb;
        for (let b = 0; b < nb; b++) {
          const bx = -ww / 2 + (b + 0.5) * bw, by = SLAB + st * STOREY + STOREY * 0.31;
          this.bk.add("wood", box(bw * 0.5, 0.28, 0.36, bx, by, dd / 2 + 0.18), m);
          this.bk.add(FLOWERS[(seed + b) % 5], new THREE.OctahedronGeometry(1, 0).scale(bw * 0.24, 0.2, 0.2).translate(bx, by + 0.2, dd / 2 + 0.2), m);
        }
      }
    }
    const top = SLAB + storeys * STOREY, jetTop = storeys > 1 ? 0.3 : 0;
    // Roof: ridge along the frontage, or a gable facing the street.
    const gf = opts.gableFront ?? hash01(seed, 6.4) > 0.55;
    const Lx = (gf ? d : w) + jetTop * 2, Sz = (gf ? w : d) + jetTop * 2;
    const rise = Sz * (0.5 + hash01(seed, 6.5) * 0.2), o = 0.5;
    const rm = new THREE.Matrix4().makeRotationY(gf ? Math.PI / 2 : 0).setPosition(0, top, 0).premultiply(m);
    const ang = Math.atan2(rise, Sz / 2), L = Math.hypot(Sz / 2, rise) + o;
    const roofKey = this.level === "Year 5" || hash01(seed, 6.6) > 0.3 ? "slate" : "clay";
    [-1, 1].forEach((side) => {
      const g = worldUV(new THREE.BoxGeometry(Lx + o * 2, 0.28, L).toNonIndexed(), 3);
      g.rotateX(side * ang).translate(0, rise / 2 + 0.12, side * (Sz / 4 + o * 0.25));
      this.bk.add(roofKey, g, rm);
    });
    this.bk.add("darkWood", box(Lx + o * 2 + 0.1, 0.22, 0.3, 0, rise + 0.12, 0), rm);
    const tri = new THREE.Shape([new THREE.Vector2(-Sz / 2, 0), new THREE.Vector2(Sz / 2, 0), new THREE.Vector2(0, rise)]);
    const gable = new THREE.ExtrudeGeometry(tri, { depth: Lx, bevelEnabled: false }).translate(0, 0, -Lx / 2).rotateY(Math.PI / 2);
    gableUV(gable, storeys % 4, bayOff);
    this.bk.add(`wall${tint}`, gable, rm);
    // Gable-end beams (the storybook look).
    [-1, 1].forEach((e) => { [-1, 1].forEach((side) => this.bk.add("darkWood", box(0.16, 0.2, L - 0.2, e * (Lx / 2 + 0.02), rise / 2, side * Sz / 4, 0, side * ang), rm)); });
    // Dormer on long roofs facing the street.
    if (!gf && Lx >= 6 && hash01(seed, 6.7) > 0.4) {
      const dz = Sz * 0.22, dy = rise * 0.45;
      const dm = new THREE.Matrix4().makeTranslation(0, dy, dz).premultiply(rm);
      const dg = wallBox(1.8, 1.6, 1.6, 1, 1, 1, bayOff); dg.translate(0, 0.8, 0);
      this.bk.add(`wall${tint}`, dg, dm);
      [-1, 1].forEach((side) => this.bk.add(roofKey, worldUV(box(1.45, 0.16, 2.1, side * 0.55, 2.0, 0.15, 0, 0, -side * 0.75).toNonIndexed(), 3), dm));
    }
    // Chimney.
    if (hash01(seed, 6.8) > 0.35) {
      const chx = (hash01(seed, 6.9) > 0.5 ? 1 : -1) * Lx * 0.28, chz = -Sz * 0.18, chH = rise * 0.8 + 1.6;
      const g = box(0.9, chH, 0.9, chx, chH / 2 + rise * 0.15, chz);
      this.bk.addW("brick", g, 2, rm);
      this.bk.add("stone", box(1.1, 0.2, 1.1, chx, rise * 0.15 + chH + 0.1, chz), rm);
      if (this.chimneys.length < 40 && hash01(seed, 7.1) > 0.4) { const v = new THREE.Vector3(chx, rise * 0.15 + chH + 0.5, chz).applyMatrix4(rm); this.chimneys.push([v.x, v.y, v.z]); }
    }
    // Front door, step and lantern.
    const doorX = (hash01(seed, 7.2) - 0.5) * Math.max(0, w - 3);
    this.bk.add("door", box(1.25, 2.3, 0.14, doorX, SLAB + 1.15, d / 2 + 0.07), m);
    this.bk.add("darkWood", box(1.6, 0.22, 0.2, doorX, SLAB + 2.4, d / 2 + 0.1), m);
    [-1, 1].forEach((s) => this.bk.add("darkWood", box(0.18, 2.4, 0.18, doorX + s * 0.72, SLAB + 1.2, d / 2 + 0.1), m));
    this.bk.addW("kerb", box(1.8, 0.18, 0.7, doorX, SLAB + 0.09, d / 2 + 0.35), 2, m);
    this.bk.add("brass", box(0.1, 0.1, 0.08, doorX + 0.4, SLAB + 1.1, d / 2 + 0.16), m);
    this.bk.add("glow", box(0.24, 0.34, 0.24, doorX + 1.05, SLAB + 2.3, d / 2 + 0.3), m);
    this.bk.add("iron", box(0.06, 0.06, 0.3, doorX + 1.05, SLAB + 2.55, d / 2 + 0.15), m);
    if (opts.shop) {
      this.bk.add(["awningR", "awningB", "awningG", "awningY"][seed % 4], box(w * 0.86, 0.08, 1.7, 0, SLAB + 3.05, d / 2 + 0.8, 0, 0.36), m);
      this.bk.add("iron", box(0.06, 0.06, 1.1, w / 2 - 0.7, SLAB + 3.7, d / 2 + 0.55), m);
      this.bk.add("signs", signCell(box(0.06, 0.8, 0.8, w / 2 - 0.7, SLAB + 3.25, d / 2 + 0.75).toNonIndexed(), seed % SHOP_COUNT), m);
      if (hash01(seed, 7.3) > 0.5) { this.barrel(...xz(m, -w / 2 + 0.8, d / 2 + 0.7)); } else this.crate(...xyz(m, -w / 2 + 0.8, SLAB, d / 2 + 0.7), 0.7, hash01(seed, 7.4));
    } else if (opts.y == null && hash01(seed, 7.5) > 0.5) {
      // A planter by the door.
      const [px, pz] = xz(m, doorX - 1.3, d / 2 + 0.5);
      this.bk.add("wood", box(0.7, 0.5, 0.7, px, SLAB + 0.25, pz));
      this.bk.add("bush", new THREE.IcosahedronGeometry(0.45, 1).translate(px, SLAB + 0.8, pz));
      this.bk.add(FLOWERS[seed % 5], new THREE.IcosahedronGeometry(0.18, 0).translate(px + 0.15, SLAB + 1.15, pz));
    }
    // A corner turret with a pointed roof on grand levels.
    if (opts.turret) {
      const tr = 1.3, th = top + 1.5, tx = w / 2 + 0.2, tz = d / 2 + 0.2;
      this.bk.addW("stone", cyl(tr, tr, th - 3, tx, 3 + (th - 3) / 2, tz, 12), 3, m);
      this.bk.add("iron", cyl(tr * 0.5, tr * 0.9, 3, tx, 1.5 + SLAB, tz, 8), m);
      this.bk.add("slate", new THREE.ConeGeometry(tr * 1.25, 3.6, 12).translate(tx, th + 1.8, tz), m);
      this.bk.add("brass", new THREE.SphereGeometry(0.18, 8, 6).translate(tx, th + 3.7, tz), m);
      this.bk.add("glow", box(0.5, 0.8, 0.2, tx, th - 1.5, tz + tr), m);
      const v = new THREE.Vector3(tx, th + 3.7, tz).applyMatrix4(m);
      this.cloth.flag(v.x, v.y + 0.6, v.z, 1.2, 0.7, ry, BANNER_COLOURS[seed % BANNER_COLOURS.length]);
      this.bk.add("iron", cyl(0.04, 0.04, 1.4, v.x, v.y + 0.5, v.z, 4));
    }
    if (opts.y == null) {
      this.rect(cx, cz, w, d, ry);
      this.cameraColumns.push({ x: cx, z: cz, w, d, ry, h: top + HOUSE_ROOF_H });
    }
  }

  /* ── Blocks ── */
  slab(cx: number, cz: number, top: "flag" | "grass") {
    this.bk.addW("kerb", box(B, SLAB, B, cx, SLAB / 2, cz), 2);
    this.bk.addW(top, box(B - 0.6, 0.02, B - 0.6, cx, SLAB + 0.005, cz), top === "grass" ? 8 : 4);
  }
  edgeLamps(cx: number, cz: number, skip?: (x: number, z: number) => boolean) {
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const x = cx + sx * (HALF - 0.6), z = cz + sz * (HALF - 0.6); if (!skip?.(x, z)) this.lamp(x, z); });
  }
  terrace(i: number, j: number) {
    const cx = i * P, cz = j * P, n = (i + 20) * 61 + (j + 20), s = this.s;
    this.slab(cx, cz, "flag");
    const d = 7, inset = 2.4;
    const storeys = (k: number) => s.storeys[0] + Math.floor(hash01(n * 13 + k, 8.1) * (s.storeys[1] - s.storeys[0] + 1));
    [-1, 1].forEach((side) => {
      let x = -HALF + inset, k = 0;
      while (x < HALF - inset - 0.5) {
        let w = 5 + hash01(n * 7 + k + side * 50, 8.2) * 2.4;
        if (HALF - inset - (x + w) < 4) w = HALF - inset - x;
        const hx = cx + x + w / 2, hz = cz + side * (HALF - inset - d / 2);
        this.house(hx, hz, side < 0 ? Math.PI : 0, w - 0.05, d, storeys(k + side * 10), n * 17 + k + side * 9, { stoneBase: s.stoneBase, turret: s.turrets && k === 0 && hash01(n, 8.3) > 0.55, shop: hash01(n * 3 + k, 8.4) > 0.75 });
        x += w; k++;
      }
    });
    [-1, 1].forEach((side) => this.house(cx + side * (HALF - inset - d / 2), cz, side > 0 ? Math.PI / 2 : -Math.PI / 2, 4.6, d, storeys(30 + side), n * 23 + side, { stoneBase: s.stoneBase, gableFront: true }));
    this.tree(cx, SLAB, cz, 0.7, n);
    this.edgeLamps(cx, cz);
  }
  cottages(i: number, j: number) {
    const cx = i * P, cz = j * P, n = (i + 20) * 61 + (j + 20), s = this.s;
    this.slab(cx, cz, "grass");
    // Flagstone footpath ring.
    [[0, -(HALF - 1.1), B, 2.2], [0, HALF - 1.1, B, 2.2], [-(HALF - 1.1), 0, 2.2, B - 4.4], [HALF - 1.1, 0, 2.2, B - 4.4]].forEach(([x, z, w, d]) => this.bk.addW("flag", box(w, 0.03, d, cx + x, SLAB + 0.02, cz + z), 4));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], q) => {
      const w = 6 + hash01(n + q, 8.5), d = 5.6, hx = cx + sx * 5.6, hz = cz + sz * 4.6;
      const st = s.storeys[0] + (hash01(n * 5 + q, 8.6) > 0.5 ? 1 : 0);
      this.house(hx, hz, sz < 0 ? Math.PI : 0, w, d, Math.min(st, s.storeys[1]), n * 29 + q, { gableFront: hash01(n + q, 8.7) > 0.5 });
      // Front garden fence with a gap at the gate, flowers and a back-garden tree.
      const fz = cz + sz * (HALF - 2.4), gx = hx;
      this.fence(cx + sx * 1.2, fz, gx - 1, fz); this.fence(gx + 1, fz, cx + sx * (HALF - 2.4), fz);
      this.flowers(hx - sx * 2, SLAB, cz + sz * (HALF - 3.3), 2.6, 1, 8, n + q);
      this.tree(cx + sx * 9.5, SLAB, cz + sz * 0.6, 0.8 + hash01(n + q, 8.8) * 0.3, n * 3 + q);
      if (s.gardenRulers && q % 2 === 0) this.rulerPost(cx + sx * 2.4, cz + sz * 1.2, 4 + hash01(n + q, 8.9) * 3, q);
    });
    this.lamp(cx - HALF + 0.6, cz - HALF + 0.6); this.lamp(cx + HALF - 0.6, cz + HALF - 0.6);
  }
  park(i: number, j: number) {
    const cx = i * P, cz = j * P, n = (i + 20) * 61 + (j + 20);
    this.slab(cx, cz, "grass");
    this.bk.addW("flag", box(3, 0.03, B - 0.6, cx, SLAB + 0.02, cz), 4);
    this.bk.addW("flag", box(B - 0.6, 0.03, 3, cx, SLAB + 0.02, cz), 4);
    // A round bandstand in the middle.
    this.bk.addW("kerb", cyl(4, 4.2, 0.6, cx, SLAB + 0.3, cz, 16), 2);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; this.bk.add("paint", cyl(0.12, 0.12, 3.4, cx + Math.sin(a) * 3.6, SLAB + 2.3, cz + Math.cos(a) * 3.6, 6)); }
    this.bk.add("clay", new THREE.ConeGeometry(BANDSTAND_ROOF_R, 2.4, 16).translate(cx, SLAB + 5.2, cz));
    this.bk.add("brass", new THREE.SphereGeometry(0.3, 8, 6).translate(cx, SLAB + 6.5, cz));
    this.circles.push([cx, cz, 4.4]);
    // Its roof, so the follow camera stops outside the bandstand instead of among its posts.
    this.cameraColumns.push({ x: cx, z: cz, w: BANDSTAND_ROOF_R * 2, d: BANDSTAND_ROOF_R * 2, h: SLAB + BANDSTAND_TOP });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], q) => {
      this.tree(cx + sx * 7.5, SLAB, cz + sz * 7.5, 1 + hash01(n + q, 9.1) * 0.3, n * 7 + q);
      this.tree(cx + sx * 9.8, SLAB, cz + sz * 4, 0.8, n * 11 + q);
      this.bed(cx + sx * 4.5, cz + sz * 9.5, 3.4, 1.2, n + q);
      this.bench(cx + sx * 3, cz + sz * 6, sz > 0 ? Math.PI : 0);
    });
    this.edgeLamps(cx, cz);
  }
  civic(i: number, j: number) {
    const cx = i * P, cz = j * P, n = (i + 20) * 61 + (j + 20), s = this.s;
    this.slab(cx, cz, "flag");
    const kind = Math.floor(hash01(n, 9.2) * 3);
    const face = j >= 0 ? 0 : i === 0 ? 0 : i < 0 ? Math.PI / 2 : -Math.PI / 2;
    const w = 16, d = 11, st = s.storeys[1];
    const m = new THREE.Matrix4().makeRotationY(face).setPosition(cx, 0, cz);
    for (let k = 0; k < st; k++) { const g = wallBox(w, STOREY * 1.25, d, 5, 4, k, n % 4); g.translate(0, SLAB + k * STOREY * 1.25 + STOREY * 0.625, 0); this.bk.add("wallS", g, m); }
    const top = SLAB + st * STOREY * 1.25;
    this.bk.addW("stone", box(w + 0.8, 0.5, d + 0.8, 0, top + 0.25, 0), 4, m);
    // Columned portico.
    for (let k = 0; k < 6; k++) this.bk.addW("kerb", cyl(0.38, 0.45, top - 0.5, -6.25 + k * 2.5, SLAB + (top - 0.5) / 2, d / 2 + 2.2, 12), 2, m);
    this.bk.addW("stone", box(w, 0.6, 3.4, 0, top - 0.2, d / 2 + 1.6), 4, m);
    const ped = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, 2.4)]), { depth: 0.6, bevelEnabled: false }).translate(0, top + 0.1, d / 2 + 2.6);
    this.bk.addW("kerb", ped, 2, m);
    this.bk.addW("kerb", box(w, 0.25, 1, 0, SLAB + 0.12, d / 2 + 3.6), 2, m);
    if (kind === 0) {
      // Observatory dome with a telescope poking out.
      this.bk.add("copper", new THREE.SphereGeometry(4.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, top + 0.5, -1), m);
      this.bk.add("brass", cyl(0.5, 0.8, 5, 2, top + 4.4, -1, 12).rotateZ(0), new THREE.Matrix4().makeRotationX(-0.7).premultiply(new THREE.Matrix4().makeTranslation(0, 0, 0)).premultiply(m));
    } else if (kind === 1) {
      // Bell tower.
      this.bk.addW("stone", box(4, 10, 4, -w / 2 + 2.5, top + 5, -d / 2 + 2.5), 4, m);
      this.bk.add("glow", box(4.05, 1.6, 4.05, -w / 2 + 2.5, top + 7.6, -d / 2 + 2.5), m);
      this.bk.add("slate", new THREE.ConeGeometry(3.4, 6, 4).rotateY(Math.PI / 4).translate(-w / 2 + 2.5, top + 13, -d / 2 + 2.5), m);
    } else {
      // Hall with a slate roof and clock cupola.
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2 - 0.4, 0), new THREE.Vector2(d / 2 + 0.4, 0), new THREE.Vector2(0, 4.5)]), { depth: w + 0.4, bevelEnabled: false }).translate(0, 0, -(w + 0.4) / 2).rotateY(Math.PI / 2).translate(0, top + 0.5, 0);
      this.bk.addW("slate", g, 3, m);
      this.bk.addW("kerb", box(2.4, 2.4, 2.4, 0, top + 5.5, 0), 2, m);
      this.bk.add("copper", new THREE.ConeGeometry(1.9, 2.6, 8).translate(0, top + 8, 0), m);
    }
    const v = new THREE.Vector3(0, top + 2.5, 0).applyMatrix4(m);
    this.cloth.flag(v.x, v.y + 6, v.z, 2.2, 1.3, face, BANNER_COLOURS[n % BANNER_COLOURS.length]);
    this.bk.add("iron", cyl(0.06, 0.06, 7, v.x, v.y + 3.5, v.z, 4));
    this.rect(cx, cz, w + 0.6, d + 0.6, face);
    this.rect(...xz(m, 0, d / 2 + 2.2), w, 1.2, face, 0.2);
    this.cameraColumns.push({ x: cx, z: cz, w, d, ry: face, h: top + LANDMARK_ROOF_H });
    [[-1, 1], [1, 1]].forEach(([sx]) => this.tree(...xyz(m, sx * 10, SLAB, d / 2 + 4), 0.8, n + sx));
    this.edgeLamps(cx, cz);
  }
  square() {
    this.slab(0, 0, "flag");
    this.circles.push([0, 0, 5.8]);
    [-6, 0, 6].forEach((z, k) => { this.stall(-9.6, z, Math.PI / 2, k); this.stall(9.6, z, -Math.PI / 2, k + 3); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], q) => {
      const x = sx * 8.6, z = sz * 9.6;
      this.bk.addW("kerb", cyl(1.3, 1.4, 0.7, x, SLAB + 0.35, z, 14), 2);
      this.tree(x, SLAB + 0.7, z, 0.85, 400 + q);
      this.circles.push([x, z, 1.6]);
      this.bench(sx * 4.5, sz * 9.2, sz > 0 ? Math.PI : 0);
    });
    this.edgeLamps(0, 0);
    const corners: V3[] = [[-11.4, 5.4, -11.4], [11.4, 5.4, -11.4], [11.4, 5.4, 11.4], [-11.4, 5.4, 11.4]];
    corners.forEach((a, k) => this.cloth.bunting(a, [0, 7.6, 0], ["#ef4444", "#facc15", "#3b82f6", "#22c55e", "#a855f7"], 1.4 + k * 0.1));
    this.barrel(-7.4, -10); this.barrel(-6.6, -10.4); this.crate(7, SLAB, 10.2, 0.8, 0.3); this.crate(7.9, SLAB, 10.4, 0.7, 0.8); this.crate(7.4, SLAB + 0.8, 10.3, 0.6, 0.2);
  }
  /** A stone milestone telling how far it is to a place (a real-world distance to read). */
  milestone(x: number, z: number, ry: number, k: number) {
    this.bk.addW("kerb", box(0.9, 1.2, 0.5, x, SLAB + 0.6, z, ry), 2);
    this.bk.addW("kerb", new THREE.CylinderGeometry(0.45, 0.45, 0.5, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(ry + Math.PI / 2).translate(x, SLAB + 1.2, z), 2);
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, SLAB, z);
    this.bk.add("milestones", milestoneCell(new THREE.PlaneGeometry(0.8, 0.8).toNonIndexed(), k).translate(0, 0.75, 0.26), m);
  }
  green() {
    const cz = P;
    this.milestone(-2.8, cz + 9.5, 0, 0); this.milestone(2.2, -10.2, 0, 1);
    this.circles.push([-2.8, cz + 9.5, 0.8], [2.2, -10.2, 0.8]);
    this.slab(0, cz, "grass");
    this.bk.addW("flag", box(4, 0.03, B - 0.6, 0, SLAB + 0.02, cz), 4);
    [[-1], [1]].forEach(([sx], q) => {
      this.bed(sx * 5.5, cz - 6, 3, 2, q + 70); this.bed(sx * 5.5, cz + 6, 3, 2, q + 72);
      this.tree(sx * 9.5, SLAB, cz - 7, 1.1, 500 + q); this.tree(sx * 9.8, SLAB, cz + 2, 0.9, 510 + q); this.tree(sx * 8.5, SLAB, cz + 9.5, 1, 520 + q);
      this.bench(sx * 4.2, cz, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    });
    if (this.s.gardenRulers) { this.rulerPost(-7.5, cz + 1, 7, 0.3); this.rulerPost(-6.4, cz + 3, 5, 0.6); this.rulerPost(7.6, cz - 2, 6, -0.4); }
    this.edgeLamps(0, cz);
  }
  high(j: number) {
    const cz = j * P, garden = this.s.gardenRulers;
    this.slab(0, cz, garden ? "grass" : "flag");
    this.bk.addW(garden ? "flag" : "cobble", box(8, 0.03, B - 0.6, 0, SLAB + 0.02, cz), garden ? 4 : 3);
    if (garden) {
      // Ground and Level 1: a garden walk with giant rulers, hedges and flowers instead of shops.
      [-1, 1].forEach((sx) => {
        this.bed(sx * 9.6, cz - 6, 2.6, 6, j * 5 + sx + 40); this.bed(sx * 9.6, cz + 6, 2.6, 6, j * 5 + sx + 43);
        this.rulerPost(sx * 7.6, cz + (sx > 0 ? -2 : 3), 4.5 + ((j + sx + 9) % 3) * 1.4, sx * 0.4 + j);
      });
    }
    this.bk.add("rulerRoad", box(0.9, 0.02, B - 0.6, 0, SLAB + 0.04, cz));
    for (let k = 0; k < 3; k++) {
      const z = cz - 8 + k * 8;
      [-1, 1].forEach((sx) => {
        this.bk.addW("kerb", box(2, 0.6, 2, sx * 6.2, SLAB + 0.3, z), 2);
        this.tree(sx * 6.2, SLAB + 0.6, z, 0.75, 600 + j * 10 + k + sx);
        this.circles.push([sx * 6.2, z, 1.4]);
        this.lamp(sx * 4.6, z + 4, { ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, colour: BANNER_COLOURS[(k + j + (sx > 0 ? 1 : 0) + 12) % BANNER_COLOURS.length] });
        this.bed(sx * 10, z, 1.4, 4.4, k + j * 3 + sx);
      });
    }
    [-1, 1].forEach((sx) => { this.bench(sx * 7.8, cz + 4, sx > 0 ? -Math.PI / 2 : Math.PI / 2); });
    for (let k = 0; k < 3; k++) { const z = cz - 4 + k * 8; this.cloth.bunting([-4.6, SLAB + 7.2, z], [4.6, SLAB + 7.2, z], ["#ef4444", "#facc15", "#3b82f6", "#22c55e", "#a855f7", "#fb923c"], 0.7); }
    if (j === -2) { this.stall(-9.4, cz - 4, Math.PI / 2, 5); this.stall(9.4, cz + 4, -Math.PI / 2, 6); }
    if (this.s.colonnade) {
      // Academy colonnades along both sides of the high street.
      [-1, 1].forEach((sx) => {
        for (let k = 0; k < 7; k++) this.bk.addW("kerb", cyl(0.45, 0.55, 8, sx * 11.2, SLAB + 4, cz - 10.5 + k * 3.5, 12), 2);
        this.bk.addW("stone", box(1.6, 1.6, B, sx * 11.2, SLAB + 8.8, cz), 4);
        for (let k = 0; k < 6; k++) this.bk.addW("kerb", new THREE.TorusGeometry(1.5, 0.3, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(sx * 11.2, SLAB + 7.9, cz - 8.75 + k * 3.5), 2);
        this.rects.push({ minX: sx * 11.2 - 0.9, maxX: sx * 11.2 + 0.9, minZ: cz - HALF, maxZ: cz + HALF });
        // The row of pillars and its beam, so the follow camera stops in front of the colonnade, not among its pillars.
        this.cameraColumns.push({ x: sx * 11.2, z: cz, w: 1.6, d: B, h: SLAB + 9.6 });
      });
    }
  }
  district(i: number) {
    const [bi, bj] = DISTRICTS[i].block, cx = bi * P, cz = bj * P;
    this.slab(cx, cz, "flag");
    // Hedge around the plaza with an opening at the gate (facing the high street).
    const e = HALF - 0.9, inner = -Math.sign(bi);
    this.hedge(cx - e, cz - e, cx + e, cz - e); this.hedge(cx - e, cz + e, cx + e, cz + e);
    this.hedge(cx - inner * e, cz - e, cx - inner * e, cz + e);
    this.hedge(cx + inner * e, cz - e, cx + inner * e, cz - 3.4); this.hedge(cx + inner * e, cz + 3.4, cx + inner * e, cz + e);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], q) => { this.bed(cx + sx * 8.4, cz + sz * 8.4, 2.6, 2.6, i * 4 + q); this.lamp(cx + sx * 8.4, cz + sz * 5.4); });
  }
  finale() {
    const cz = FINALE_AT[2], t = this.s.tower;
    this.slab(0, cz, "flag");
    const half = Math.min(HALF, (t.w * 1.9) / 2);
    this.rects.push({ minX: -half, maxX: half, minZ: cz - half, maxZ: cz + half });
    if (t.wings) this.rects.push({ minX: -(t.w / 2 + 9.5), maxX: t.w / 2 + 9.5, minZ: cz - t.w * 0.4, maxZ: cz + t.w * 0.4 + 1 });
    [-1, 1].forEach((sx) => { this.bed(sx * 9.6, cz + 9.6, 2.4, 2.4, 90 + sx); this.lamp(sx * 6, cz + 11.2); });
  }

  /* ── Streets, river, bridges, the country beyond ── */
  streets() {
    const [i0, i1, j0, j1] = this.s.grid;
    const x0 = (i0 - 0.5) * P - 4, x1 = (i1 + 0.5) * P + 4, zN = (j0 - 0.5) * P - 4, zS = (j1 + 0.5) * P + 4;
    this.bk.addW("cobble", box(x1 - x0, 0.04, RIVER_Z - RIVER_HALF - zN, (x0 + x1) / 2, -0.02, (zN + RIVER_Z - RIVER_HALF) / 2), 3);
    if (zS > RIVER_Z + RIVER_HALF) this.bk.addW("cobble", box(x1 - x0, 0.04, zS - RIVER_Z - RIVER_HALF, (x0 + x1) / 2, -0.02, (zS + RIVER_Z + RIVER_HALF) / 2), 3);
    // The country road south from the green.
    this.bk.addW("dirt", box(9, 0.04, 400, 0, -0.03, zS + 200), 4);
    // Crossings: pale stripes at every junction near the centre.
    for (let i = i0 - 1; i <= i1; i++) for (let j = j0 - 1; j <= j1; j++) {
      if (j === 0) continue;
      const x = (i + 0.5) * P, z = (j + 0.5) * P;
      for (let q = -2; q <= 2; q++) { this.bk.add("paint", box(0.6, 0.02, 2.4, x + q * 1.2, 0.01, z - 5.6)); this.bk.add("paint", box(2.4, 0.02, 0.6, x - 5.6, 0.01, z + q * 1.2)); }
    }
    // River walls along both banks, and stone bridges.
    [RIVER_Z - RIVER_HALF - 0.4, RIVER_Z + RIVER_HALF + 0.4].forEach((z) => this.bk.addW("stone", box(1200, 2.6, 0.8, 0, -1.15, z), 4));
    const xs = bridgeXs(this.s);
    xs.forEach((bx) => {
      const w = bx === 0 ? 8 : 7.2;
      this.bk.addW("stone", box(w, 0.5, RIVER_HALF * 2 + 2, bx, SLAB - 0.25, RIVER_Z), 3);
      this.bk.addW(bx === 0 ? "flag" : "cobble", box(w - 0.8, 0.03, RIVER_HALF * 2 + 2, bx, SLAB + 0.01, RIVER_Z), bx === 0 ? 4 : 3);
      [-1, 1].forEach((s) => {
        this.bk.addW("kerb", box(0.5, 1, RIVER_HALF * 2 + 2, bx + s * (w / 2 - 0.25), SLAB + 0.5, RIVER_Z), 2);
        this.bk.addW("stone", new THREE.TorusGeometry(RIVER_HALF - 0.2, 0.5, 6, 18, Math.PI).rotateY(Math.PI / 2).scale(1, 0.5, 1).translate(bx + s * (w / 2 - 0.6), -0.2, RIVER_Z), 3);
      });
      if (bx === 0) { this.lamp(-3.4, RIVER_Z - RIVER_HALF - 0.6); this.lamp(3.4, RIVER_Z - RIVER_HALF - 0.6); this.lamp(-3.4, RIVER_Z + RIVER_HALF + 0.6); this.lamp(3.4, RIVER_Z + RIVER_HALF + 0.6); }
    });
    // Railings along the banks between the bridges.
    const spans: [number, number][] = [];
    const sorted = [...xs].sort((a, b) => a - b);
    sorted.forEach((bx, k) => { if (k < sorted.length - 1) spans.push([bx + 4, sorted[k + 1] - 4]); });
    spans.forEach(([lo, hi]) => [RIVER_Z - RIVER_HALF - 0.4, RIVER_Z + RIVER_HALF + 0.4].forEach((z) => {
      for (let x = lo; x <= hi; x += 1.6) this.bk.add("iron", box(0.07, 1.1, 0.07, x, SLAB + 0.55, z));
      this.bk.add("iron", box(hi - lo, 0.08, 0.08, (lo + hi) / 2, SLAB + 1.1, z));
      this.bk.add("iron", box(hi - lo, 0.05, 0.05, (lo + hi) / 2, SLAB + 0.6, z));
    }));
  }
  /** Levels 4–6: a crenellated stone town wall with round towers, a gatehouse on the south road and a gap for the river. */
  townWall() {
    const [i0, i1, j0, j1] = this.s.grid;
    const x0 = (i0 - 0.5) * P - 7, x1 = (i1 + 0.5) * P + 7, zN = (j0 - 0.5) * P - 7, zS = (j1 + 0.5) * P + 7, H = 6;
    const run = (ax: number, az: number, bx: number, bz: number) => {
      const len = Math.hypot(bx - ax, bz - az); if (len < 1) return;
      const ry = Math.atan2(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      this.bk.addW("stone", box(1.8, H, len, mx, H / 2, mz, ry), 4);
      for (let t = 1; t < len; t += 2) { const x = ax + ((bx - ax) * t) / len, z = az + ((bz - az) * t) / len; this.bk.addW("stone", box(1.8, 0.9, 0.9, x, H + 0.45, z, ry), 4); }
    };
    const gaps = (a: number, b: number, at: number[], half: number) => { const cuts = at.filter((c) => c > a && c < b).sort((p, q) => p - q); const out: [number, number][] = []; let s0 = a; cuts.forEach((c) => { out.push([s0, c - half]); s0 = c + half; }); out.push([s0, b]); return out; };
    gaps(x0, x1, [0], 6).forEach(([a, b]) => run(a, zS, b, zS));
    run(x0, zN, x1, zN);
    [x0, x1].forEach((x) => gaps(zN, zS, [RIVER_Z], RIVER_HALF + 2).forEach(([a, b]) => run(x, a, x, b)));
    const tower = (x: number, z: number, r: number, h: number) => {
      this.bk.addW("stone", cyl(r, r * 1.08, h, x, h / 2, z, 14), 4);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; this.bk.addW("stone", box(0.9, 1, 0.9, x + Math.sin(a) * r * 0.9, h + 0.5, z + Math.cos(a) * r * 0.9, a), 4); }
      this.bk.add("slate", new THREE.ConeGeometry(r * 1.15, r * 1.9, 14).translate(x, h + 1 + r * 0.95, z));
      this.bk.add("glow", box(0.5, 1, 0.2, x, h * 0.6, z + r));
      this.cloth.flag(x, h + 1 + r * 1.9 + 0.8, z, 1.6, 0.9, 0.4, BANNER_COLOURS[Math.abs(Math.round(x + z)) % BANNER_COLOURS.length]);
      this.bk.add("iron", cyl(0.05, 0.05, 1.8, x, h + 1 + r * 1.9 + 0.4, z, 4));
    };
    [[x0, zN], [x1, zN], [x0, zS], [x1, zS]].forEach(([x, z]) => tower(x, z, 3.4, H + 4));
    for (let x = x0 + 64; x < x1 - 20; x += 64) { if (Math.abs(x) > 12) { tower(x, zN, 2.6, H + 2.5); tower(x, zS, 2.6, H + 2.5); } }
    for (let z = zN + 64; z < zS - 20; z += 64) { if (Math.abs(z - RIVER_Z) > 12) { tower(x0, z, 2.6, H + 2.5); tower(x1, z, 2.6, H + 2.5); } }
    // Gatehouse over the south road.
    [-1, 1].forEach((sx) => tower(sx * 7.5, zS, 3, H + 6));
    this.bk.addW("stone", box(12, 3, 2.4, 0, H + 2.4, zS), 4);
    this.bk.addW("stone", new THREE.TorusGeometry(5.2, 0.8, 8, 20, Math.PI).translate(0, H - 0.6, zS + 1.25), 4);
  }
  country() {
    const [i0, i1, j0, j1] = this.s.grid;
    const x0 = (i0 - 0.5) * P - 6, x1 = (i1 + 0.5) * P + 6, zN = (j0 - 0.5) * P - 6, zS = (j1 + 0.5) * P + 6;
    // Trees and pines scattered over the hills around the town.
    for (let k = 0; k < 260; k++) {
      const a = hash01(k, 12.1) * Math.PI * 2, r = 30 + Math.pow(hash01(k, 12.2), 0.8) * 260;
      const x = (x0 + x1) / 2 + Math.sin(a) * ((x1 - x0) / 2 + r), z = (zN + zS) / 2 - Math.cos(a) * ((zS - zN) / 2 + r);
      if (Math.abs(z - RIVER_Z) < 9 || (Math.abs(x) < 8 && z > zS)) continue;
      const y = terrainHeight(x, z, this.s);
      if (hash01(k, 12.3) > 0.45) this.pine(x, y - 0.3, z, 1.4 + hash01(k, 12.4) * 1.4); else this.tree(x, y - 0.3, z, 1.3 + hash01(k, 12.5), k + 900, 0);
    }
    // Hedgerows and stone walls lining the country road.
    for (let z = zS + 6; z < zS + 180; z += 12) { [-1, 1].forEach((s) => { this.bk.addW("hedge", box(1, 1.2, 10, s * 6, terrainHeight(s * 6, z, this.s) + 0.4, z + 5), 2); }); }
    // A stone aqueduct striding over the far hills (Level 3 and Level 6 art).
    if (this.s.aqueduct) {
      const a: [number, number] = [x0 - 320, zN - 120], b: [number, number] = [x0 + 40, zN - 300];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / 12), ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
      let top = 0;
      for (let k = 0; k <= n; k++) top = Math.max(top, terrainHeight(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, this.s));
      top += 12;
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n, g = terrainHeight(x, z, this.s) - 2, h = top - g;
        this.bk.addW("stone", box(2.4, h, 3, x, g + h / 2, z, ry), 4);
        if (k < n) {
          const mx = (x + a[0] + ((b[0] - a[0]) * (k + 1)) / n) / 2, mz = (z + a[1] + ((b[1] - a[1]) * (k + 1)) / n) / 2;
          this.bk.addW("stone", new THREE.TorusGeometry(4.8, 0.9, 6, 12, Math.PI).rotateY(ry + Math.PI / 2).translate(mx, top - 5.5, mz), 4);
        }
      }
      this.bk.addW("stone", box(3.4, 1.6, len + 3, (a[0] + b[0]) / 2, top + 0.8, (a[1] + b[1]) / 2, ry), 4);
    }
    // Village houses dotted on the hills beyond (distant life).
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + 0.2, r = Math.max(x1 - x0, zS - zN) / 2 + 70 + hash01(k, 12.6) * 80;
      const x = Math.sin(a) * r, z = (zN + zS) / 2 - Math.cos(a) * r;
      if (Math.abs(z - RIVER_Z) < 14) continue;
      const y = terrainHeight(x, z, this.s);
      this.house(x, z, Math.atan2(-x, -z + (zN + zS) / 2), 6, 6, 1 + (k % 2), 3000 + k, { gableFront: true, y: y - 0.2 });
      this.bk.addW("stone", box(7, 2, 7, x, y - 0.9, z), 3);
    }
  }

  build(): Built {
    const s = this.s;
    blocksOf(s).forEach(([i, j]) => {
      const kind = blockKind(i, j, s);
      if (kind === "square") this.square();
      else if (kind === "green") this.green();
      else if (kind === "high") this.high(j);
      else if (kind === "finale") this.finale();
      else if (kind === "district") this.district(DISTRICTS.findIndex((d) => d.block[0] === i && d.block[1] === j));
      else if (kind === "terrace") this.terrace(i, j);
      else if (kind === "cottages") this.cottages(i, j);
      else if (kind === "park") this.park(i, j);
      else this.civic(i, j);
    });
    this.streets();
    this.country();
    if (this.s.stoneBase) this.townWall();
    // Bunting strung across the streets between corner lamps near the middle of town.
    const lit = new Set<BlockKind>(["terrace", "park", "civic", "square", "green", "high"]);
    blocksOf(s).forEach(([i, j]) => {
      if (Math.abs(i) > 2 || j < -3 || j === 0 || !lit.has(blockKind(i, j, s)) || !lit.has(blockKind(i, j + 1, s)) || j + 1 > s.grid[3]) return;
      if (blockKind(i, j, s) === "high") return;
      const sx = hash01(i * 7 + j, 13.1) > 0.5 ? 1 : -1, x = i * P + sx * (HALF - 0.6);
      this.cloth.bunting([x, SLAB + 5, j * P + HALF - 0.6], [x, SLAB + 5, (j + 1) * P - HALF + 0.6], ["#f59e0b", "#7c3aed", "#ef4444", "#10b981"], 1.1);
    });
    const walkBlocks = blocksOf(s).filter(([i, j]) => ["square", "green", "high", "terrace", "cottages", "park"].includes(blockKind(i, j, s)) && Math.abs(i) <= 2 && j >= -3);
    return { geos: this.bk.build(), cloth: this.cloth.build(), rects: this.rects, circles: this.circles, cameraColumns: this.cameraColumns, chimneys: this.chimneys, lamps: this.lamps, gardens: this.gardens, walkBlocks };
  }
}

const xz = (m: THREE.Matrix4, x: number, z: number): [number, number] => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z]; };
const xyz = (m: THREE.Matrix4, x: number, y: number, z: number): [number, number, number] => { const v = new THREE.Vector3(x, y, z).applyMatrix4(m); return [v.x, y, v.z]; };

/** A wall box UV-mapped onto the 4×4 window-bay sheet: whole bays across each face, one storey high. */
export function wallBox(w: number, h: number, d: number, nb: number, nd: number, row: number, bayOff: number) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = ((p.getY(i) / h + 0.5) + row) / 4;
    if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, (((p.getX(i) / w + 0.5) * nb * Math.sign(n.getZ(i)) + bayOff)) / 4, v);
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, (((p.getZ(i) / d + 0.5) * nd * -Math.sign(n.getX(i)) + bayOff)) / 4, v);
    else uv.setXY(i, 0.01, 0.01);
  }
  return g;
}
function gableUV(g: THREE.BufferGeometry, row: number, bayOff: number) {
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) / 3 + 0.5 + bayOff) / 4, (p.getY(i) / STOREY + row) / 4);
}

export function buildTown(level: MeasureLevel) { return new TownBuilder(LEVEL_SPECS[level], level).build(); }

/** Rolling hills: flat under the town, a channel for the river, rising toward the horizon. */
export function terrainHeight(x: number, z: number, s: Spec) {
  const [i0, i1, j0, j1] = s.grid;
  const x0 = (i0 - 0.5) * P - 8, x1 = (i1 + 0.5) * P + 8, zN = (j0 - 0.5) * P - 8, zS = (j1 + 0.5) * P + 8;
  const dx = Math.max(0, x0 - x, x - x1), dz = Math.max(0, zN - z, z - zS), d = Math.hypot(dx, dz);
  const n = Math.sin(x * 0.012) * Math.cos(z * 0.015) * 0.5 + Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027 + 0.7) * 0.3 + 0.6;
  let h = THREE.MathUtils.smoothstep(d, 10, 160) * (10 + n * 40) + THREE.MathUtils.smoothstep(d, 160, 420) * 50 * n;
  const river = Math.abs(z - RIVER_Z);
  h = THREE.MathUtils.lerp(-1.6, h, THREE.MathUtils.smoothstep(river, RIVER_HALF + 1, RIVER_HALF + 14));
  if (Math.abs(x) < 7 && z > zS) h = Math.min(h, 0); // the country road
  return h;
}
