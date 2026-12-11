"use client";
// Chance Hollow, an enchanted forest that GROWS with the student. One calm
// lantern trail follows the river up the inside bank, past three week stops in order, over the north
// bridge to the ledge under the cliff tower, which is in view from the very first step. The forest
// stands back behind an open riverside meadow. Level 3 is a small hamlet; Level 4 adds a mill;
// Level 5 links the treehouses with rope walkways; Level 6 is a grand forest realm with a cliff citadel.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { CameraColumn } from "@/components/world3d/CameraObstacle";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { WORLD_FOLLOW_CAMERA } from "@/components/world3d/SharedWorldPlayer";
import { ExplorerAvatar } from "@/components/world3d/ExplorerAvatar";
import { hash01 } from "@/components/world3d/three-build-utils";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { CHANCE_HOLLOW_DISTRICTS, CHANCE_HOLLOW_LEVEL_4_DISTRICTS, CHANCE_HOLLOW_LEVEL_5_DISTRICTS, CHANCE_HOLLOW_LEVEL_6_DISTRICTS } from "@/lib/world3d/chance-hollow-world-state";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { personInView } from "@/lib/world3d/camera-clearance";
import { Baked, Baker, ChanceSky, ChimneySmoke, Fireflies, FloatingDice, FogPuffs, HollowLights, Water, useChanceMaterials, CH, type V3 } from "./ChanceKit";
import { buildCrystals, buildHouse, type House } from "./ChanceBuildings";
import { ChanceGate, DistanceCull, ChanceWords, CoinFountain, DiceTower, Fireworks, FogGuardian, FortuneWheel, GateSign, LostDie, LuckyTree, Petals, type GateLook } from "./ChanceLandmarks";
import {
  BRIDGE_S, Beacon, CLEARINGS, CliffWall, useRockMaterial, EllipseBoat, Forest, GlowTrail, LEDGE, LightShafts, NORTH_BRIDGE, PATH, PATH_HALF, Paths, RIVER, RiverRing, SPAWN, SPAWN_S, Terrain, VILLAGE, Waterwheel,
  bankPoint, bannerTexture, bridgeHeight, cliffFace, forestClearance, inVista, pathDist, pointAt, riverDist, terrainHeight, walkDist, type Giant, type V2,
} from "./ChanceForest";
import { CLIMB, CLIMB_BACK, CLIMB_FLIGHTS, CLIMB_FOOT, TOWER, TOWER_DOOR, flightBand, inClimbCut } from "./chance-layout";
import { FROG_POND, creekCrossings, forestDist, lockedStubs, onJetty, openCreeks, openGlades, openPools, trailEntrances, type Glade } from "./chance-forest-network";
import { ChanceTowerLife, TOWER_PARTS, TOWER_TOP, buildChanceTower, buildClimb, buildClimbGate } from "./ChanceTower";
import { FireflyClusters, ForestWater, PlaceSign, buildCrossing, buildGlade, buildPoolEdge } from "./ChanceGlades";
import { STAIRS_LEVEL, TOWER_LEVEL, WALK_MARGIN, onBridgeDeck, walkHeight, walkableGround } from "./chance-walk";

export { CLEARINGS, LEDGE, SPAWN };
/** Facing at the spawn: up the river, with the trail ahead-right and the tower ahead-left. */
export const SPAWN_YAW = (() => {
  const { dir } = pointAt(PATH, SPAWN_S + 10), tx = 0 - SPAWN[0], tz = -182 - SPAWN[2], tl = Math.hypot(tx, tz);
  const vx = dir[0] * 1.6 + tx / tl, vz = dir[1] * 1.6 + tz / tl;
  return Math.atan2(-vx, -vz);
})();
export const WEEKS = 6;
export const CH_LEVELS = ["Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type ChanceLevel = (typeof CH_LEVELS)[number];
export const levelLabel = (l: ChanceLevel) => `Level ${l.slice(5)}`;
export const levelNum = (l: ChanceLevel) => Number(l.slice(5));
export { STAIRS_LEVEL, TOWER_LEVEL };

type Spec = {
  title: string; cottages: number; treehouses: number; walkways: boolean; cliff: number; falls: number[]; mill: boolean;
  aurora: number; dice: number; lanternGap: number; growth: number; sky: { top: string; horizon: string }; haze: string;
};
export const LEVEL_SPECS: Record<ChanceLevel, Spec> = {
  "Year 3": { title: "Chance Hollow Hamlet", cottages: 3, treehouses: 1, walkways: false, cliff: 46, falls: [46], mill: false, aurora: 0, dice: 4, lanternGap: 14, growth: 0, sky: { top: "#0c2a35", horizon: "#3f9c8f" }, haze: "#1d4a45" },
  "Year 4": { title: "Chance Hollow Village", cottages: 4, treehouses: 2, walkways: false, cliff: 52, falls: [46, -50], mill: true, aurora: 0, dice: 6, lanternGap: 13, growth: 1, sky: { top: "#0b2236", horizon: "#3a8a9a" }, haze: "#1c4352" },
  "Year 5": { title: "Chance Hollow Forest Town", cottages: 5, treehouses: 3, walkways: true, cliff: 58, falls: [46, -50], mill: true, aurora: 0.35, dice: 8, lanternGap: 12, growth: 2, sky: { top: "#171538", horizon: "#5b5a9a" }, haze: "#2a3062" },
  "Year 6": { title: "The Chance Realm", cottages: 6, treehouses: 4, walkways: true, cliff: 64, falls: [46, -50, 74], mill: true, aurora: 1, dice: 10, lanternGap: 11, growth: 3, sky: { top: "#120f30", horizon: "#3f4a96" }, haze: "#252c60" },
};

/* ───────────── Districts ───────────── */

export type District = { id: string; name: string; colour: string; weeks: [number, number]; index: number; reward: string };
/** A district as drawn: its gate look and how far its landmark has come back to life (0..1). */
export type DistrictView = District & { look: GateLook; progress: number };
const REWARDS = ["the Fortune Wheel spins again", "dice tumble down the Dice Tower", "the Coin Fountain flows and flips"];

/** The hollow has one clearing per district, in week order. */
export function toDistricts(source: readonly { id: string; label: string; accent: string; weeks: readonly number[] }[]): District[] {
  return source.slice(0, CLEARINGS.length).map((d, i) => ({ id: d.id, name: d.label, colour: d.accent, weeks: [d.weeks[0], d.weeks[d.weeks.length - 1]], index: i, reward: REWARDS[i] }));
}
export function districtsFor(level: ChanceLevel): District[] {
  return toDistricts(level === "Year 6" ? CHANCE_HOLLOW_LEVEL_6_DISTRICTS : level === "Year 5" ? CHANCE_HOLLOW_LEVEL_5_DISTRICTS : level === "Year 4" ? CHANCE_HOLLOW_LEVEL_4_DISTRICTS : CHANCE_HOLLOW_DISTRICTS);
}
/** Gate look when progress is just "weeks finished in order" (the preview's sliders). */
export function districtState(d: District, weeks: number, victory: boolean): GateLook {
  if (victory || weeks >= d.weeks[1]) return "completed";
  if (weeks + 1 >= d.weeks[0]) return "current";
  return "locked";
}
export const districtProgress = (d: District, weeks: number, victory: boolean) => (victory ? 1 : THREE.MathUtils.clamp((weeks - (d.weeks[0] - 1)) / (d.weeks[1] - d.weeks[0] + 1), 0, 1));
export const sequentialDistrictViews = (ds: District[], weeks: number, victory: boolean): DistrictView[] => ds.map((d) => ({ ...d, look: districtState(d, weeks, victory), progress: districtProgress(d, weeks, victory) }));

/** Where the explorer presses E for a district: just outside its gate, on the spur. */
export function gateTarget(i: number): V3 {
  const c = CLEARINGS[i], dx = c.junction[0] - c.gate[0], dz = c.junction[1] - c.gate[1], l = Math.hypot(dx, dz);
  return [c.gate[0] + (dx / l) * 2.6, 0, c.gate[1] + (dz / l) * 2.6];
}

/** Where the HUD compass, the beacon and the glowing trail lead. */
export type Goal = { label: string; colour: string; at: V3; trail: V2[]; beacon: V3 };
export function districtGoal(d: District): Goal {
  const c = CLEARINGS[d.index];
  return { label: d.name, colour: d.colour, at: gateTarget(d.index), trail: [...PATH.slice(0, c.seg + 1), c.junction, c.gate], beacon: [c.x, 0, c.z] };
}
/** The Fog's seal on the ledge under the cliff: the post-test (Levels 3 to 5). */
export const SEAL_GOAL: Goal = { label: "The Fog's seal", colour: "#c084fc", at: [LEDGE.x, 0, LEDGE.z], trail: [...PATH, [LEDGE.x, LEDGE.z]], beacon: [LEDGE.x, 0, LEDGE.z - 3] };
/** The walk up the climb: along each flight's middle, round the landings, out at the top to the tower door. */
const CLIMB_ROUTE: V2[] = (() => {
  const out: V2[] = [CLIMB_FOOT];
  CLIMB_FLIGHTS.forEach(([x0, x1], k) => {
    const { zf, zb } = flightBand(k), mid = (zf + zb) / 2 - 0.2, turn = (x: number) => (Math.abs(x) >= CLIMB.landing ? Math.sign(x) * (CLIMB.landing + 1.1) : x);
    out.push([turn(x0), mid], [turn(x1), mid]);
  });
  out.push([CLIMB_FLIGHTS[CLIMB_FLIGHTS.length - 1][1] - 0.6, CLIMB_BACK - 1], TOWER_DOOR);
  return out;
})();
/** At Level 6 the seal (the post-test) waits at the Chance Tower's door, up the climb. */
export const TOWER_SEAL_GOAL: Goal = { label: "The Chance Tower", colour: "#ffd36a", at: [TOWER_DOOR[0], 0, TOWER_DOOR[1]], trail: [...PATH, [LEDGE.x, LEDGE.z], ...CLIMB_ROUTE], beacon: [TOWER_DOOR[0], 0, TOWER_DOOR[1]] };
/** The post-test's place for a level: the ledge seal, or the tower at Level 6. */
export const sealGoalFor = (level: ChanceLevel): Goal => (levelNum(level) >= TOWER_LEVEL ? TOWER_SEAL_GOAL : SEAL_GOAL);

/** Where to go next: this week's district gate, or the seal (ledge or tower) once every week is done. */
export function nextGoal(level: ChanceLevel, weeks: number, victory: boolean): Goal | null {
  if (victory) return null;
  const d = districtsFor(level).find((candidate) => districtState(candidate, weeks, false) === "current");
  return d ? districtGoal(d) : sealGoalFor(level);
}

/** Five golden dice dropped along the trail (alternating edges, never in the middle), the last one on the ledge. */
export const LOST_DICE_SPOTS: V2[] = [
  ...[0.12, 0.36, 0.62, 0.9].map((f, k): V2 => { const { p, dir } = pointAt(PATH, SPAWN_S + (BRIDGE_S - SPAWN_S) * f), o = k % 2 ? 2 : -2; return [p[0] - dir[1] * o, p[1] + dir[0] * o]; }),
  [LEDGE.x + 5, LEDGE.z + 1],
];
export function lostDice(level: ChanceLevel): V3[] {
  const H = LEVEL_SPECS[level].cliff;
  return LOST_DICE_SPOTS.map(([x, z]) => [x, (Math.abs(x) < 4 && z < NORTH_BRIDGE.z0 && z > NORTH_BRIDGE.z1 ? bridgeHeight(z) : terrainHeight(H, x, z)) + 1.3, z]);
}

/** The Lucky Tree stands at the back of the start green, away from the view up the river. */
export const LUCKY_TREE: V2 = (() => { const dx = VILLAGE.x - SPAWN[0], dz = VILLAGE.z - SPAWN[2], l = Math.hypot(dx, dz); return [VILLAGE.x + (dx / l) * 2, VILLAGE.z + (dz / l) * 2]; })();
/** Where the explorer may go: the hollow, the jetty and (Level 6) up to the tower plaza. */
export const boundsFor = (level?: ChanceLevel) => ({ minX: -70, maxX: 84, minZ: level && levelNum(level) >= TOWER_LEVEL ? TOWER.z - TOWER.plaza - 1 : -182, maxZ: 44 });

/* ───────────── The plan: cottages, giant trees and treehouses, decided once per level ───────────── */

export type Lantern = { x: number; z: number; ry: number; colour: string };
export type Plan = { houses: House[]; giants: Giant[]; treehouses: Giant[]; lanterns: Lantern[]; blockers: [number, number, number][]; mill: { house: House; wheel: V3; ry: number } | null };

/** The heading (yaw) that looks from `from` towards `to`. */
export const yawTowards = (from: V3, to: V3) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));

/** Back from a lesson in district `index`: the spot on the spur just outside its gate. */
export function returnSpot(index: number): V3 {
  const { gate, junction } = CLEARINGS[index], dx = junction[0] - gate[0], dz = junction[1] - gate[1], l = Math.hypot(dx, dz);
  return [gate[0] + (dx / l) * 6, SPAWN[1], gate[1] + (dz / l) * 6];
}

/** Lantern posts stay this far from the spawn, so none stands right beside a student who has just arrived. */
const LANTERN_SPAWN_CLEAR = 9;
/**
 * The first views a student gets: from the spawn up the trail, and from outside each gate on the
 * way back from a lesson there, facing the gate (its weeks not done yet) or the next stop (or the seal after the last).
 */
const START_VIEWS = [
  { at: SPAWN, yaw: SPAWN_YAW },
  ...CLEARINGS.flatMap(({ gate }, i) => {
    const at = returnSpot(i), next = i + 1 < CLEARINGS.length ? gateTarget(i + 1) : SEAL_GOAL.at;
    return [{ at, yaw: yawTowards(at, [gate[0], 0, gate[1]]) }, { at, yaw: yawTowards(at, next) }];
  }),
];
/**
 * A lantern post blocks a start view when it looms large in the frame: anywhere across most of the
 * frame while close to the camera (which sits the follow distance behind the explorer), or in the
 * middle of the frame out to a little past the explorer. Angles are from the camera's heading.
 */
const VIEW_NEAR = 10, VIEW_NEAR_HALF_ANGLE = 0.75, VIEW_REACH = WORLD_FOLLOW_CAMERA.distance + 10, VIEW_HALF_ANGLE = 0.3;
const blocksStartView = (x: number, z: number) => START_VIEWS.some(({ at, yaw }) => {
  // The explorer looks along (-sin yaw, -cos yaw); the camera is behind them on that line.
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), back = WORLD_FOLLOW_CAMERA.distance;
  const rx = x - (at[0] - fx * back), rz = z - (at[2] - fz * back), along = rx * fx + rz * fz;
  if (along <= 0) return false;
  const distance = Math.hypot(rx, rz), angle = Math.abs(Math.atan2(rx * fz - rz * fx, along));
  return distance < VIEW_NEAR ? angle < VIEW_NEAR_HALF_ANGLE : distance < VIEW_REACH && angle < VIEW_HALF_ANGLE;
});

/**
 * Where a lantern post may move to get out of a start view, nearest first: a few steps along the
 * trail (metres), then across to the trail's other side.
 */
const LANTERN_MOVES = [
  ...[0, 2.5, -2.5, 5, -5, 7.5, -7.5].map((along) => ({ along, across: 1 })),
  ...[0, 2.5, -2.5, 5, -5].map((along) => ({ along, across: -1 })),
];

/**
 * Lantern posts along the trail, alternating sides, just outside the edging stones. A post that
 * would stand in a start view moves a few steps along the trail or across it, out of the way (staying solid).
 */
function lanternPosts(level: ChanceLevel): Lantern[] {
  const gap = LEVEL_SPECS[level].lanternGap, L = levelNum(level), out: Lantern[] = [];
  const postAt = (st: number, side: number) => { const { p, dir } = pointAt(PATH, st); return { x: p[0] - dir[1] * (PATH_HALF + 1.2) * side, z: p[1] + dir[0] * (PATH_HALF + 1.2) * side, dir, side }; };
  const clearSpot = (x: number, z: number) => Math.abs(riverDist(x, z)) >= RIVER.half + 1.5 && !CLEARINGS.some((c) => Math.hypot(x - c.gate[0], z - c.gate[1]) < 7) && Math.hypot(x - SPAWN[0], z - SPAWN[2]) >= LANTERN_SPAWN_CLEAR && forestDist(L, x, z) > 1.5;
  for (let st = 2, k = 0; st < BRIDGE_S - 2; st += gap, k++) {
    const side = k % 2 ? 1 : -1, home = postAt(st, side);
    if (!clearSpot(home.x, home.z)) continue;
    const post = LANTERN_MOVES.map(({ along, across }) => postAt(st + along, side * across)).find((q) => clearSpot(q.x, q.z) && !blocksStartView(q.x, q.z));
    if (!post) continue;
    out.push({ x: post.x, z: post.z, ry: Math.atan2(-post.dir[1] * post.side, post.dir[0] * post.side) + Math.PI, colour: L >= 5 && k % 3 === 0 ? "#f0a8ff" : "#ffc46b" });
  }
  return out;
}

/** Hamlet cottages sit round the back of the start green (south and west), never between the trail and the tower. */
const HAMLET_ANGLES: Record<number, number[]> = { 3: [120, 165, 210], 4: [105, 140, 175, 210], 5: [95, 125, 155, 185, 215], 6: [90, 117, 144, 171, 198, 225] };

export function makePlan(level: ChanceLevel): Plan {
  const s = LEVEL_SPECS[level], L = levelNum(level);
  const houses: House[] = [], blockers: [number, number, number][] = [];
  const free = (x: number, z: number, r: number) => !blockers.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < r + br)
    && !CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r + 3) && Math.abs(riverDist(x, z)) > RIVER.half + r + 2 && Math.hypot(x - LUCKY_TREE[0], z - LUCKY_TREE[1]) > r + 6;
  const addHouse = (x: number, z: number, faceX: number, faceZ: number, n: number) => {
    const w = 6.2 + hash01(n, 1) * 1.8, d = 6.4 + hash01(n, 2) * 1;
    houses.push({ x, z, ry: Math.atan2(faceX - x, faceZ - z), w, d, floors: L >= 5 && hash01(n, 3) > 0.5 ? 2 : 1 + (hash01(n, 4) > 0.6 ? 1 : 0), style: "cottage", seed: n });
    blockers.push([x, z, Math.max(w, d) / 2 + 0.6]);
  };
  // The hamlet: a few cottages just outside the start green, facing in.
  HAMLET_ANGLES[L].slice(0, s.cottages).forEach((deg, k) => { const a = (deg * Math.PI) / 180; addHouse(VILLAGE.x + Math.cos(a) * (VILLAGE.r + 4.5), VILLAGE.z + Math.sin(a) * (VILLAGE.r + 4.5), VILLAGE.x, VILLAGE.z, 11 + k * 7); });
  // Mill on the inside bank just behind the start, wheel in the river (Level 4 up).
  let mill: Plan["mill"] = null;
  if (s.mill) {
    const a = Math.PI * 0.27, [hx, hz] = bankPoint(a, 13), [wx, wz] = bankPoint(a, 5.6), tx = Math.cos(a) * RIVER.rx, tz = -Math.sin(a) * RIVER.rz;
    const house: House = { x: hx, z: hz, ry: Math.atan2(VILLAGE.x - hx, VILLAGE.z - hz), w: 7, d: 7, floors: 2, style: "stone", seed: 77 };
    mill = { house, wheel: [wx, 0, wz], ry: Math.atan2(tx, tz) };
    blockers.push([hx, hz, 5]);
  }
  // Giants: a loose row along the far edge of the riverside meadow (the forest wall on your left),
  // and a few round the start green. None stand near the trail.
  const giants: Giant[] = [];
  const grow = 1 + s.growth * 0.07;
  // Giants keep clear of every forest trail and creek, so they never stand on one that opens later.
  const network = forestClearance(TOWER_LEVEL);
  const tryGiant = (x: number, z: number, sc: number, n: number) => {
    const r = 3.6 * sc;
    if (walkDist(x, z) < r + 6 || pathDist(x, z) < 16 || !free(x, z, r) || inVista(x, z) || giants.some((g) => Math.hypot(g.x - x, g.z - z) < (g.s + sc) * 4.5) || network.trails(x, z) < r + 2 || network.water(x, z) < r + 1) return;
    giants.push({ x, z, s: sc, ry: hash01(n, 3) * 6, n });
  };
  for (let st = SPAWN_S + 24, k = 0; st < BRIDGE_S - 6; st += 13, k++) {
    const { p, dir } = pointAt(PATH, st);
    let nx = dir[1], nz = -dir[0];
    if (riverDist(p[0] + nx, p[1] + nz) > riverDist(p[0] - nx, p[1] - nz)) { nx = -nx; nz = -nz; }
    let off = 18; while (off < 60 && inVista(p[0] + nx * off, p[1] + nz * off)) off += 1;
    off += 3 + hash01(k, 1) * 5;
    tryGiant(p[0] + nx * off, p[1] + nz * off, (0.8 + hash01(k, 2) * 0.35) * grow, k);
  }
  for (let k = 0; k < 7; k++) { const a = Math.PI * (0.4 + (k / 6) * 0.9); tryGiant(VILLAGE.x + Math.cos(a) * (VILLAGE.r + 14), VILLAGE.z + Math.sin(a) * (VILLAGE.r + 14), (0.85 + hash01(k, 9) * 0.3) * grow, 400 + k); }
  // Treehouses go in consecutive giants of the meadow row, so the rope walkways can link them.
  const row = giants.filter((g) => g.n < 300);
  const first = Math.max(0, Math.min(1, row.length - s.treehouses));
  const treehouses = row.slice(first, first + s.treehouses);
  treehouses.forEach((g) => { g.house = true; });
  giants.forEach((g) => blockers.push([g.x, g.z, 3.4 * g.s]));
  return { houses, giants, treehouses, lanterns: lanternPosts(level), blockers, mill };
}
export function usePlan(level: ChanceLevel) { return useMemo(() => makePlan(level), [level]); }

/** Rough heights for the follow camera's stand-in boxes: a storey, a roof and a giant's trunk at scale 1. */
const STOREY_H = 3.6, ROOF_H = 4, GIANT_TRUNK_H = 14;

/**
 * The follow camera's stand-ins for the solid buildings and giant trunks (the village is merged
 * into a few big meshes and the forest is instanced, so neither can stop the camera itself).
 */
export function chanceCameraColumns(level: ChanceLevel, plan: Plan): CameraColumn[] {
  const H = LEVEL_SPECS[level].cliff, L = levelNum(level);
  const houses = [...plan.houses, ...(plan.mill ? [plan.mill.house] : [])].map((h) => ({ x: h.x, z: h.z, w: h.w, d: h.d, ry: h.ry, h: h.floors * STOREY_H + ROOF_H, y: terrainHeight(H, h.x, h.z) }));
  const trunks = plan.giants.map((g) => ({ x: g.x, z: g.z, w: 3.4 * g.s, d: 3.4 * g.s, h: GIANT_TRUNK_H * g.s, y: terrainHeight(H, g.x, g.z) }));
  const tower = { x: TOWER.x, z: TOWER.z, w: TOWER.r * 2, d: TOWER.r * 2, h: TOWER_TOP, y: H };
  // On the climb: the rock walls either side of the cut (the flights themselves lift the camera over their rock).
  const climb: CameraColumn[] = L < TOWER_LEVEL ? [] : [-1, 1].map((side) => ({ x: side * (CLIMB.half + CLIMB.walls) / 2, z: (CLIMB.front + CLIMB_BACK) / 2, w: CLIMB.walls - CLIMB.half, d: CLIMB.front - CLIMB_BACK + 2, h: H + 2, y: -1.2 }));
  // The big glade trees.
  const gladeTrees = openGlades(L).filter((g) => g.landmark === "owl-tree" || g.landmark === "old-oak").map((g) => ({ x: g.at[0], z: g.at[1], w: 3.6, d: 3.6, h: 12, y: terrainHeight(H, g.at[0], g.at[1]) }));
  return [...houses, ...trunks, tower, ...climb, ...gladeTrees];
}

/**
 * Walkable test and ground height. Smooth to walk: only real solids collide (house walls, the
 * Lucky Tree's stone ring, the landmarks, gate pillars and giant trunks). Ferns, mushrooms, logs,
 * flower beds and crates never block. The shared player glides round whatever is in the way.
 */
export function makePhysics(level: ChanceLevel, plan: Plan) {
  const H = LEVEL_SPECS[level].cliff, L = levelNum(level);
  const houses = [...plan.houses, ...(plan.mill ? [plan.mill.house] : [])].map((h) => ({ x: h.x, z: h.z, c: Math.cos(h.ry), s: Math.sin(h.ry), hw: h.w / 2 + 0.25, hd: h.d / 2 + 0.25, r: Math.hypot(h.w, h.d) / 2 + 0.3 }));
  const circles: [number, number, number][] = [
    [LUCKY_TREE[0], LUCKY_TREE[1], 4.8],
    ...CLEARINGS.map((c, i): [number, number, number] => [c.x, c.z, i === 2 ? 6.3 : 5.2]),
    // Gate pillars either side of each gateway.
    ...CLEARINGS.flatMap((c): [number, number, number][] => [-1, 1].map((side) => [c.gate[0] + Math.cos(c.ry) * 4 * side, c.gate[1] - Math.sin(c.ry) * 4 * side, 1.4])),
    // Lantern posts: slim, but solid, so the explorer walks round them rather than through them.
    ...plan.lanterns.map((lantern): [number, number, number] => [lantern.x, lantern.z, 0.5]),
    // Giant trunks near enough to the walkable ground to matter: trunk only, not the canopy.
    ...plan.giants.filter((g) => Math.min(walkDist(g.x, g.z), forestDist(L, g.x, g.z)) < WALK_MARGIN + 3 * g.s).map((g): [number, number, number] => [g.x, g.z, 2.1 * g.s]),
    // The solid parts of the open glades' landmarks (the hollow log and the mushroom ring are walk-through).
    ...openGlades(L).flatMap(gladeSolids),
  ];
  /** `gateLocked(i)` says whether district i's gate is still shut (a locked gateway is solid). */
  const canStandAt = (x: number, z: number, gateLocked: (i: number) => boolean = () => false) => {
    if (!walkableGround(L, x, z)) return false;
    // Bridges, the climb and the jetty have nothing solid on them.
    if (onBridgeDeck(x, z) || (L >= STAIRS_LEVEL && inClimbCut(x, z)) || onJetty(x, z)) return true;
    if (circles.some(([cx, cz, r]) => Math.abs(x - cx) < r && Math.abs(z - cz) < r && Math.hypot(x - cx, z - cz) < r)) return false;
    if (houses.some((h) => { const dx = x - h.x, dz = z - h.z; if (Math.abs(dx) > h.r || Math.abs(dz) > h.r) return false; return Math.abs(dx * h.c - dz * h.s) < h.hw && Math.abs(dx * h.s + dz * h.c) < h.hd; })) return false;
    return !CLEARINGS.some((c, i) => gateLocked(i) && Math.hypot(x - c.gate[0], z - c.gate[1]) < 3.4);
  };
  const groundHeightAt = (x: number, z: number) => walkHeight(L, H, x, z);
  return { canStandAt, groundHeightAt };
}

/** The solid parts of a glade's landmark: trunks, the well, the den mound and the standing stones. */
function gladeSolids(g: Glade): [number, number, number][] {
  const [x, z] = g.at;
  switch (g.landmark) {
    case "wishing-well": return [[x, z, 1.9]];
    case "spinner-stones": return [[x, z, 1.4], ...Array.from({ length: 6 }, (_, k): [number, number, number] => { const a = (k / 6) * Math.PI * 2 + 0.3; return [x + Math.sin(a) * 4.4, z + Math.cos(a) * 4.4, 0.75]; })];
    case "fox-den": return [[x, z - 1, 2.6]];
    case "owl-tree": return [[x, z, 2.1]];
    case "old-oak": return [[x, z, 2.5]];
    case "mushrooms": return [[x, z, 0.7]];
    default: return [];
  }
}

/* ───────────── Builders for the static village ───────────── */

function buildLanternPost(b: Baker, x: number, y: number, z: number, ry: number, colour: string) {
  b.at([x, y, z], ry, () => {
    b.box("timber", [0.22, 3.4, 0.22], [0, 1.7, 0], { c: "#5a3a22" });
    b.box("timber", [0.14, 0.14, 1.1], [0, 3.2, 0.45], { c: "#5a3a22" });
    b.box("metal", [0.03, 0.35, 0.03], [0, 2.98, 0.9], { c: "#26262e" });
    b.box("glow", [0.3, 0.42, 0.3], [0, 2.55, 0.9], { c: colour });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => b.box("metal", [0.05, 0.5, 0.05], [sx * 0.17, 2.55, 0.9 + sz * 0.17], { c: "#26262e" }));
    b.box("metal", [0.42, 0.05, 0.42], [0, 2.3, 0.9], { c: "#26262e" });
    b.box("metal", [0.06, 0.06, 0.4], [0, 2.55, 0.9], { c: "#26262e" });
    b.cone("metal", 0.36, 0.3, 4, [0, 2.95, 0.9], { r: [0, Math.PI / 4, 0], c: "#26262e" });
    b.blob("moss", 0.25, [0, 3.45, 0], { c: "#3f8a4a", detail: 0 });
  });
}

function buildTreehouse(b: Baker, g: Giant, y0: number, n: number) {
  const roof = ["#c9795a", "#9c7aa6", "#6fa3a0", "#b4344d", "#d08a62"][n % 5], wall = ["#efe3c8", "#f2d4d0", "#d8ead9", "#e3d8f0"][n % 4];
  b.at([g.x, y0, g.z], g.ry, () => {
    b.cyl("timber", 4.4, 4.4, 0.4, 14, [0, 9, 0], { c: "#8a5a32" });
    b.torus("timber", 4.3, 0.18, [0, 8.75, 0], { r: [Math.PI / 2, 0, 0], seg: 20, c: "#5a3a22" });
    for (let k = 0; k < 4; k++) b.at([0, 0, 0], (k / 4) * Math.PI * 2 + 0.4, () => b.box("timber", [0.26, 0.26, 3.1], [0, 7.65, 2.75], { r: [-0.83, 0, 0], c: "#5a3a22" }));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; if (Math.abs(Math.sin(a / 2 - Math.PI / 2)) < 0.2) continue; b.box("timber", [0.12, 1.1, 0.12], [Math.sin(a) * 4.2, 9.75, Math.cos(a) * 4.2], { c: "#6a4528" }); }
    b.torus("timber", 4.2, 0.07, [0, 10.3, 0], { r: [Math.PI / 2, 0, 0], seg: 24, c: "#6a4528" });
    // The hut, wrapped round the trunk, with a round lit window.
    b.box("plaster", [3.4, 2.6, 2.6], [0, 10.5, 2.5], { c: wall, tile: 1.5 });
    b.box("timber", [3.5, 0.2, 2.7], [0, 9.3, 2.5], { c: "#6a4528" });
    [-1.65, 1.65].forEach((x) => b.box("timber", [0.16, 2.6, 0.16], [x, 10.5, 3.8], { c: "#6a4528" }));
    b.at([0, 11.8, 2.5], 0, () => b.roof(3.6, 2.6, 0, 0.75, roof, "plaster", wall, 0.45));
    b.blob("moss", 0.8, [0.8, 12.6, 2.2], { c: "#4f9a55", detail: 0, s: [1.3, 0.4, 1] });
    b.cyl("glow", 0.42, 0.42, 0.06, 10, [0.8, 10.7, 3.82], { r: [Math.PI / 2, 0, 0], c: "#ffc46b" });
    b.torus("timber", 0.45, 0.06, [0.8, 10.7, 3.84], { seg: 12, c: "#3a2516" });
    b.box("timber", [0.9, 1.7, 0.1], [-0.8, 10.1, 3.82], { c: "#7a4a2a" });
    // A hanging lantern and bunting.
    b.box("glow", [0.34, 0.44, 0.34], [-3.2, 10.9, -2.6], { c: "#ff9ad5" });
    for (let k = 0; k < 6; k++) b.add("cloth", new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.Matrix4().compose(new THREE.Vector3(-2 + k * 0.8, 12.2 - Math.sin((k / 5) * Math.PI) * 0.3, -1.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI)), new THREE.Vector3(1, 1, 0.2)), ["#e8417a", "#f5a524", "#22b8c9", "#8b3fd1"][k % 4]);
    // Spiral stair up the trunk.
    for (let k = 0; k < 20; k++) b.at([0, 0, 0], Math.PI + k * 0.36, () => b.box("timber", [0.6, 0.12, 1.4], [0, 0.45 * (k + 1), 3.2 - Math.min(1, k / 8) * 0.9], { c: k % 2 ? "#8a5a32" : "#7a4a2a" }));
  }, g.s);
}

/** A sagging rope walkway with plank treads and little lanterns. */
function buildWalkway(b: Baker, a: V3, c: V3) {
  const dx = c[0] - a[0], dz = c[2] - a[2], len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), n = Math.ceil(len / 0.55);
  const at = (t: number): V3 => [a[0] + dx * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * 1.4, a[2] + dz * t];
  for (let k = 0; k <= n; k++) { const p = at(k / n); b.at(p, ry, () => b.box("timber", [1.3, 0.08, 0.36], [0, 0, 0], { c: k % 3 ? "#8a5a32" : "#6f4527" })); }
  [-0.7, 0.7].forEach((side) => { for (let k = 0; k < 12; k++) { const p0 = at(k / 12), p1 = at((k + 1) / 12); b.at(p0, ry, () => { const l = Math.hypot(len / 12, p1[1] - p0[1]); b.box("timber", [0.05, 0.05, l], [side, 1, l / 2], { r: [-Math.atan2(p1[1] - p0[1], len / 12), 0, 0], c: "#c9a77a" }); }); } });
  for (let k = 1; k < 4; k++) { const p = at(k / 4); b.at(p, ry, () => b.box("glow", [0.22, 0.3, 0.22], [0.7, 0.6, 0], { c: "#ffc96e" })); }
}

function buildBridge(b: Baker, z0: number, z1: number) {
  const n = 30;
  for (let k = 0; k < n; k++) {
    const za = z0 + ((z1 - z0) * k) / n, zb = z0 + ((z1 - z0) * (k + 1)) / n, ya = bridgeHeight(za), yb = bridgeHeight(zb), l = Math.hypot(zb - za, yb - ya);
    b.box("timber", [5.4, 0.22, l + 0.04], [0, (ya + yb) / 2 - 0.1, (za + zb) / 2], { r: [Math.atan2(yb - ya, Math.abs(zb - za)) * Math.sign(za - zb), 0, 0], c: k % 2 ? "#8a5a32" : "#7a4e2c" });
    if (k % 3 === 0) [-2.6, 2.6].forEach((x) => b.box("timber", [0.18, 1.2, 0.18], [x, ya + 0.5, za], { c: "#5a3a22" }));
  }
  [-2.6, 2.6].forEach((x) => { for (let k = 0; k < 10; k++) { const za = z0 + ((z1 - z0) * k) / 10, zb = z0 + ((z1 - z0) * (k + 1)) / 10, ya = bridgeHeight(za) + 1.1, yb = bridgeHeight(zb) + 1.1, l = Math.hypot(zb - za, yb - ya); b.box("timber", [0.14, 0.14, l + 0.05], [x, (ya + yb) / 2, (za + zb) / 2], { r: [Math.atan2(yb - ya, Math.abs(zb - za)) * Math.sign(za - zb), 0, 0], c: "#6a4528" }); } });
  // Arched timber trusses underneath and stone piers in the water.
  [-2.4, 2.4].forEach((x) => b.torus("timber", Math.abs(z1 - z0) / 2 - 1, 0.25, [x, -1.2, (z0 + z1) / 2], { arc: Math.PI, seg: 14, r: [0, Math.PI / 2, 0], s: [1, 0.35, 1], c: "#5a3a22" }));
  [z0, z1].forEach((z) => [-2.6, 2.6].forEach((x) => { b.box("timber", [0.3, 2.4, 0.3], [x, 1.1, z], { c: "#5a3a22" }); b.box("glow", [0.2, 0.28, 0.2], [x, 2.55, z], { c: "#ffc96e" }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => b.box("metal", [0.04, 0.34, 0.04], [x + sx * 0.12, 2.55, z + sz * 0.12], { c: "#26262e" })); b.cone("metal", 0.26, 0.25, 4, [x, 2.85, z], { r: [0, Math.PI / 4, 0], c: "#26262e" }); }));
}

/* ───────────── Static village: baked into a few draw calls ───────────── */

function StaticVillage({ level, plan, colours }: { level: ChanceLevel; plan: Plan; colours: readonly string[] }) {
  const mats = useChanceMaterials();
  const s = LEVEL_SPECS[level], L = levelNum(level), H = s.cliff;
  const rock = useRockMaterial();
  const { geos, rocks, smoke } = useMemo(() => {
    const b = new Baker(), r2 = new Baker();
    const smoke: V3[] = [];
    const th = (x: number, z: number) => terrainHeight(H, x, z);
    plan.houses.forEach((h) => {
      smoke.push(...buildHouse(b, h, th(h.x, h.z) - 0.1, L));
      // A flower bed and a fence in front of every cottage.
      b.at([h.x, th(h.x, h.z), h.z], h.ry, () => {
        for (let k = 0; k < 8; k++) b.blob("moss", 0.22 + hash01(h.seed + k, 1) * 0.12, [-h.w / 2 + 0.5 + (k / 7) * (h.w - 1), 0.2, h.d / 2 + 0.9], { c: k % 3 ? ["#ff7eb6", "#ffd23f", "#c084fc", "#ffffff"][(k + h.seed) % 4] : "#4a9a55", detail: 0 });
        for (let k = 0; k < 6; k++) b.box("timber", [0.1, 0.8, 0.1], [h.w / 2 + 0.4, 0.4, h.d / 2 - k * 1.1], { c: "#7a5a3a" });
        b.box("timber", [0.06, 0.08, 5.6], [h.w / 2 + 0.4, 0.65, h.d / 2 - 2.75], { c: "#7a5a3a" });
      });
    });
    if (plan.mill) {
      const { house: mh, wheel: mw } = plan.mill, dx = mw[0] - mh.x, dz = mw[2] - mh.z;
      smoke.push(...buildHouse(b, mh, th(mh.x, mh.z) - 0.1, L));
      b.box("timber", [0.6, 0.6, Math.hypot(dx, dz)], [(mh.x + mw[0]) / 2, 2.6, (mh.z + mw[2]) / 2], { r: [0, Math.atan2(dx, dz), 0], c: "#5a3a22" });
    }
    plan.treehouses.forEach((g, k) => buildTreehouse(b, g, th(g.x, g.z) - 0.3, k));
    if (s.walkways) for (let k = 0; k < plan.treehouses.length - 1; k++) {
      const a = plan.treehouses[k], c = plan.treehouses[k + 1], d = Math.hypot(a.x - c.x, a.z - c.z);
      if (d > 36) continue;
      const ux = (c.x - a.x) / d, uz = (c.z - a.z) / d;
      buildWalkway(b, [a.x + ux * 4.2 * a.s, th(a.x, a.z) - 0.3 + 9.25 * a.s, a.z + uz * 4.2 * a.s], [c.x - ux * 4.2 * c.s, th(c.x, c.z) - 0.3 + 9.25 * c.s, c.z - uz * 4.2 * c.s]);
    }
    plan.lanterns.forEach((lantern) => buildLanternPost(b, lantern.x, th(lantern.x, lantern.z), lantern.z, lantern.ry, lantern.colour));
    buildBridge(b, NORTH_BRIDGE.z0, NORTH_BRIDGE.z1);
    // Week stops: a low ring of rune stones open at the gate, a few flowers and two crystals.
    CLEARINGS.forEach((c, ci) => {
      const colour = colours[ci];
      for (let k = 0; k < 9; k++) {
        const a = c.ry + Math.PI * 0.25 + (k / 8) * Math.PI * 1.5, x = c.x + Math.sin(a) * (c.r + 0.8), z = c.z + Math.cos(a) * (c.r + 0.8), hgt = 1.6 + hash01(ci * 20 + k, 1) * 1.6;
        b.box("stone", [1, hgt, 0.7], [x, th(x, z) + hgt / 2 - 0.1, z], { r: [0, a, (hash01(k, 2) - 0.5) * 0.15], c: "#9a96ae" });
        b.box("glow", [0.12, 0.5, 0.05], [x - Math.sin(a) * 0.36, th(x, z) + hgt * 0.6, z - Math.cos(a) * 0.36], { r: [0, a, 0], c: colour });
        b.blob("moss", 0.5, [x, th(x, z) + hgt, z], { c: "#4a8f4f", detail: 0, s: [1.2, 0.4, 1] });
      }
      for (let k = 0; k < 8; k++) { const a = hash01(ci * 40 + k, 3) * Math.PI * 2, r = 4 + hash01(ci * 40 + k, 4) * (c.r - 5), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; b.blob("moss", 0.2, [x, th(x, z) + 0.15, z], { c: ["#ff7eb6", "#ffd23f", "#ffffff", "#c084fc"][k % 4], detail: 0 }); }
      [[0.6, 1], [-0.7, 1]].forEach(([da, sc], q) => { const a = c.ry + Math.PI + da, x = c.x + Math.sin(a) * (c.r - 2.5), z = c.z + Math.cos(a) * (c.r - 2.5); buildCrystals(b, x, z, sc, 600 + ci * 3 + q, q ? CH.cyan : CH.magenta, th(x, z)); });
    });
    // Banner masts either side of each week gate (the cloth itself sways, drawn separately).
    CLEARINGS.forEach((_, ci) => bannerSpots(ci).forEach(([x, z, ry]) => b.at([x, th(x, z), z], ry, () => {
      b.cyl("timber", 0.12, 0.16, 11, 6, [0, 5.5, 0], { c: "#5a3a22" });
      b.sphere("gold", 0.3, [0, 11.2, 0]);
      b.cyl("timber", 0.06, 0.06, 2.6, 5, [0, 10.4, 0], { r: [0, 0, Math.PI / 2], c: "#3a2516" });
    })));
    // The ledge under the cliff: flagstones and a stone kerb.
    b.cyl("flag", LEDGE.r + 0.6, LEDGE.r + 0.6, 0.2, 32, [LEDGE.x, th(LEDGE.x, LEDGE.z) + 0.05, LEDGE.z], { tile: 2.5 });
    b.torus("stone", LEDGE.r + 0.6, 0.25, [LEDGE.x, th(LEDGE.x, LEDGE.z) + 0.12, LEDGE.z], { r: [Math.PI / 2, 0, 0], seg: 40, c: "#a6a2b8" });
    // The climb cut into the cliff above the ledge (Level 5 closed behind a gate, Level 6 open), and the Chance Tower on the clifftop.
    if (L >= STAIRS_LEVEL) buildClimb(b, r2, H, L >= TOWER_LEVEL, (x, z) => terrainHeight(H, x, z, true));
    if (L === STAIRS_LEVEL) buildClimbGate(b);
    buildChanceTower(b, H, L >= TOWER_LEVEL);
    // The glades open at this level, the pools, and the crossings where trails meet creeks.
    openGlades(L).forEach((g) => buildGlade(b, g, th));
    openPools(L).forEach((pool, k) => buildPoolEdge(b, pool, th, 70 + k, pool === FROG_POND));
    creekCrossings(L).forEach((c) => buildCrossing(b, c.at, c.trailDir, c.bridge, th));
    // Basalt columns standing proud of the cliff face, capped with moss, with glowing crystals in the rock.
    for (let x = -140; x <= 140; x += 6.5) {
      const n = Math.round(x * 10), f = cliffFace(x), hgt = H * (0.14 + hash01(n, 1) * 0.3), r = 3 + hash01(n, 2) * 2.4, z = f + 3 + hash01(n, 3) * 1.4;
      if (Math.abs(x) < 15 || hash01(n, 13) < 0.35 || s.falls.some((fx) => Math.abs(x - fx) < 10)) continue;
      r2.cyl("darkStone", r * 0.92, r, hgt + 3, 6, [x, hgt / 2 - 1.5, z], { r: [0, hash01(n, 4), 0], c: hash01(n, 5) > 0.5 ? "#b4b0c8" : "#a09cb6", tile: 7 });
      b.blob("moss", r * 1.05, [x, hgt, z], { c: "#4a7a4c", detail: 0, s: [1.1, 0.35, 1.1] });
      if (hash01(n, 8) > 0.6) buildCrystals(b, x + r, z + 0.5, 1.2, n, hash01(n, 9) > 0.5 ? CH.magenta : CH.cyan, H * (0.25 + hash01(n, 10) * 0.35));
      if (Math.abs(x) > 16) r2.blob("darkStone", 2.2 + hash01(n, 12) * 2, [x + 2, 0.2, f + 4.5], { c: "#a09cb6", detail: 0, s: [1.2, 0.7, 1] });
    }
    // Moss and flowering ivy draped over the cliff lip.
    for (let x = -120; x <= 120; x += 2.4) { const f = cliffFace(x), n = Math.round(x * 7); if (hash01(n, 1) < 0.4 || s.falls.some((fx) => Math.abs(x - fx) < 12) || (L >= STAIRS_LEVEL && Math.abs(x) < CLIMB.walls)) continue; b.blob("moss", 1.2 + hash01(n, 2), [x, H - 0.4 - hash01(n, 3) * 2, f + 2], { c: hash01(n, 4) < 0.15 ? "#b45a8c" : "#3f7a49", detail: 0, s: [1.1, 1.6 + hash01(n, 5) * 2, 0.5] }); }
    return { geos: b.build(), rocks: r2.build(), smoke };
  }, [plan, s, L, H, colours]);
  return (
    <>
      <Baked geos={geos} mats={mats} />
      {[...rocks.values()].map((g, k) => <mesh key={k} geometry={g} material={rock} />)}
      <ChimneySmoke spots={smoke} />
      {plan.mill ? <Waterwheel at={[plan.mill.wheel[0], -1.4, plan.mill.wheel[2]]} ry={plan.mill.ry} /> : null}
    </>
  );
}

/* ───────────── People: a few villagers off the trail (friends on the green, one at a door, a treehouse lookout) ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#d4a017", "#a67c0e"], ["#7c2d12", "#5a1f0c"], ["#6b7280", "#4b5563"]];
const TOPS = ["hoodie", "tshirt", "jumper", "polo", "jacket"] as const;
const BOTTOMS = ["joggers", "shorts", "jeans", "trackpants", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const SHIRTS = ["#e8417a", "#22b8c9", "#f5a524", "#8b3fd1", "#3da35d", "#fb7185", "#14b8a6", "#f97316"];
/** A villager's look, from their number (also Pip, the villager in the realm quests). */
export function villagerOutfit(n: number): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  return { ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length], shirt: SHIRTS[n % SHIRTS.length], shirtTrim: "#ffffff", pants: ["#1f2937", "#1e3a8a", "#374151", "#78350f"][n % 4], hat: n % 5 === 0 ? "cap" : n % 7 === 0 ? "beanie" : "none", hatColor: SHIRTS[(n + 3) % SHIRTS.length] };
}

/** Villagers are detailed avatars, so only the ones near the camera are drawn (but not right up against it). */
const NPC_DRAW = 22;
function Person({ n, at, face }: { n: number; at: V3; face: number }) {
  const still = useRef(false), group = useRef<THREE.Group>(null);
  const look = useMemo(() => villagerOutfit(n), [n]);
  useFrame(({ camera }) => { if (group.current) group.current.visible = personInView(camera.position, group.current.position, NPC_DRAW); });
  return (
    <group ref={group} position={[at[0], at[1] + 0.73, at[2]]} rotation={[0, face, 0]}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ExplorerAvatar avatar={look} movingRef={still} /></group>
    </group>
  );
}

function People({ level, plan }: { level: ChanceLevel; plan: Plan }) {
  const s = LEVEL_SPECS[level], H = s.cliff;
  const crowd = useMemo(() => {
    const idle: { n: number; at: V3; face: number }[] = [];
    const g = (x: number, z: number): V3 => [x, terrainHeight(H, x, z), z];
    // Friends chatting on the start green, in front of the Lucky Tree.
    const tx = SPAWN[0] - LUCKY_TREE[0], tz = SPAWN[2] - LUCKY_TREE[1], tl = Math.hypot(tx, tz), ux = tx / tl, uz = tz / tl;
    [[7.5, 1.2], [7.2, -1.1]].forEach(([d, side], k) => { const x = LUCKY_TREE[0] + ux * d - uz * side, z = LUCKY_TREE[1] + uz * d + ux * side; idle.push({ n: 40 + k, at: g(x, z), face: Math.atan2(uz * side, -ux * side) }); });
    // A villager at a cottage door.
    plan.houses.slice(2, 3).forEach((h, k) => { const fx = Math.sin(h.ry), fz = Math.cos(h.ry); idle.push({ n: 50 + k, at: g(h.x + fx * (h.d / 2 + 1.6), h.z + fz * (h.d / 2 + 1.6)), face: h.ry }); });
    // A lookout on a treehouse.
    plan.treehouses.slice(0, 1).forEach((t, k) => { const a = t.ry + Math.PI * 0.75; idle.push({ n: 61 + k, at: [t.x + Math.sin(a) * 3.2 * t.s, terrainHeight(H, t.x, t.z) - 0.3 + 9.2 * t.s, t.z + Math.cos(a) * 3.2 * t.s], face: a }); });
    return idle;
  }, [H, plan]);
  return (
    <>
      {crowd.map((p) => <Person key={p.n} {...p} />)}
    </>
  );
}

/* ───────────── Week banners: two tall masts where each district's spur leaves the path ───────────── */

/** Where the two banner masts stand for district i: either side of its gate, set back from the trail. */
function bannerSpots(i: number): [number, number, number][] {
  const c = CLEARINGS[i], tx = Math.cos(c.ry), tz = -Math.sin(c.ry), bx = Math.sin(c.ry), bz = Math.cos(c.ry);
  return [-1, 1].map((side) => [c.gate[0] + tx * 6.6 * side - bx * 0.5, c.gate[1] + tz * 6.6 * side - bz * 0.5, c.ry]);
}

/** The masts are baked into the village; only the swaying cloth is drawn here (two planes a banner). */
function WeekBanners({ i, d, H }: { i: number; d: DistrictView; H: number }) {
  const flags = useRef<(THREE.Group | null)[]>([]);
  const tex = bannerTexture(`WEEKS ${d.weeks[0]}–${d.weeks[1]}`, d.name, d.colour, d.look);
  useFrame(({ clock }) => flags.current.forEach((m, k) => { if (m) m.rotation.y = Math.sin(clock.elapsedTime * 1.4 + k * 2) * 0.12; }));
  return (
    <>
      {bannerSpots(i).map(([x, z, ry], k) => (
        <group key={k} position={[x, terrainHeight(H, x, z), z]} rotation={[0, ry, 0]}>
          <group ref={(m) => { flags.current[k] = m; }} position={[0, 7.8, 0.12]}>
            {[0, Math.PI].map((r) => <mesh key={r} rotation={[0, r, 0]} position={[0, 0, r ? -0.02 : 0.02]}><planeGeometry args={[2.1, 4.2]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>)}
          </group>
        </group>
      ))}
    </>
  );
}

/* ───────────── The Chance Crystal: a beacon over the castle, the goal you can always see ───────────── */

function CastleCrystal({ at, size, lit }: { at: V3; size: number; lit: boolean }) {
  const gem = useRef<THREE.Mesh>(null), halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (gem.current) { gem.current.rotation.y = clock.elapsedTime * 0.5; gem.current.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.8; }
    if (halo.current) halo.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.6) * 0.12);
  });
  const c = lit ? "#ffd36a" : "#c084fc";
  return (
    <group position={at}>
      <mesh ref={gem} scale={[size, size * 1.7, size]}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
      <mesh ref={halo}><sphereGeometry args={[size * 3.2, 20, 14]} /><meshBasicMaterial color={c} transparent opacity={0.13} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <pointLight color={c} intensity={80} distance={60} decay={1.4} />
    </group>
  );
}

/* ───────────── The whole hollow for a level ───────────── */

/** Fog of Forgetfulness bands: each district's stretch of forest, then the river, the cliff and the castle. */
const FOG_BANDS: [number, number][] = (() => {
  const mid = (i: number) => (CLEARINGS[i].z + CLEARINGS[i + 1].z) / 2;
  return [[SPAWN[2] + 40, mid(0)], [mid(0), mid(1)], [mid(1), -146], [-146, -250]];
})();

/**
 * The whole hollow for a level. `weeks` is how many weeks are cleared (it thins the Fog), `districts`
 * carries each gate's look, and `goal` is where the beacon and glowing trail lead (null once restored).
 */
export function ChanceHollowLevel({ level, plan, weeks, districts, goal, victory, shattering = false, found, onFind, playerRef, overview = false }: {
  overview?: boolean; level: ChanceLevel; plan: Plan; weeks: number; districts: DistrictView[]; goal: Goal | null; victory: boolean; shattering?: boolean;
  found: boolean[]; onFind: (i: number) => void; playerRef?: React.MutableRefObject<{ x: number; z: number }>;
}) {
  const s = LEVEL_SPECS[level], L = levelNum(level), H = s.cliff;
  const mats = useChanceMaterials();
  // Keyed on the colours so a progress refresh never re-bakes the village.
  const colourKey = districts.map((d) => d.colour).join("|");
  const colours = useMemo(() => colourKey.split("|"), [colourKey]);
  const cleared = victory ? 1 : (Math.min(weeks, WEEKS) / WEEKS) * 0.85;
  const blocked = useMemo(() => (x: number, z: number, r: number) => plan.blockers.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < r + br) || Math.hypot(x - LUCKY_TREE[0], z - LUCKY_TREE[1]) < r + 5 || CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r), [plan]);
  const dice = useMemo(() => Array.from({ length: s.dice }, (_, k): V3 => {
    // Floating dice drift high over the meadow side of the trail, never over the path itself.
    const { p, dir } = pointAt(PATH, SPAWN_S + 10 + hash01(k, 401) * (BRIDGE_S - SPAWN_S - 20));
    let side = 10 + hash01(k, 405) * 10;
    if (riverDist(p[0] - dir[1] * side, p[1] + dir[0] * side) > riverDist(p[0] + dir[1] * side, p[1] - dir[0] * side)) side = -side;
    return [p[0] - dir[1] * side, 7 + hash01(k, 403) * 10, p[1] + dir[0] * side];
  }), [s.dice]);
  const shafts = useMemo((): V3[] => {
    const out: V3[] = CLEARINGS.flatMap((c) => [[c.x + 4, 0, c.z + 3], [c.x - 5, 0, c.z - 2]] as V3[]);
    out.push([LUCKY_TREE[0] + 3, 0, LUCKY_TREE[1] + 2]);
    // A moonbeam into every open glade.
    openGlades(L).forEach((g) => { if (g.landmark !== "jetty") out.push([g.at[0] + 1.5, 0, g.at[1] + 1]); });
    return out.map(([x, , z]) => [x, terrainHeight(H, x, z), z]);
  }, [H, L]);
  const lost = useMemo(() => lostDice(level), [level]);
  // How thick each Fog band is: thinner where you are now, gone once a district is cleared.
  const bandState = (k: number) => {
    if (k === 3) return victory ? 0 : 0.55 - Math.min(weeks, WEEKS) / WEEKS * 0.2;
    const d = districts[k];
    if (!d) return 0.55;
    return d.look === "completed" ? 0 : d.look === "current" ? 0.4 - d.progress * 0.3 : 0.55;
  };
  const stairs = L >= STAIRS_LEVEL, towerOpen = L >= TOWER_LEVEL;
  // The seal hovers over the tower door at Level 6; at Level 5 it stands to one side of the ledge, so the locked stair gate shows behind it.
  const sealSpot: { at: V3; scale: number } = towerOpen ? { at: [TOWER.x, H + 11.5, TOWER.z + TOWER.r + 1.4], scale: 0.8 }
    : stairs ? { at: [LEDGE.x - 6.5, terrainHeight(H, LEDGE.x - 6.5, LEDGE.z + 0.5) + 4.6, LEDGE.z + 0.5], scale: 1.6 }
    : { at: [LEDGE.x, terrainHeight(H, LEDGE.x, LEDGE.z) + 5.5, LEDGE.z - 2], scale: 2 };
  const ground = useMemo(() => (x: number, z: number) => terrainHeight(H, x, z, stairs), [H, stairs]);
  const forest = useMemo(() => ({
    creeks: openCreeks(L).map((c) => c.path), pools: openPools(L), entrances: trailEntrances(L).map((e) => e.at),
    stubs: lockedStubs(L).map((st) => ({ at: st.pts[Math.min(3, st.pts.length - 1)], opensAt: st.opensAt })),
  }), [L]);
  return (
    <>
      <ChanceSky fog={1 - cleared} aurora={s.aurora} top={s.sky.top} horizon={s.sky.horizon} />
      <HollowLights cleared={cleared} haze={s.haze} near={overview ? 120 : 90} far={overview ? 1100 : 660} />
      <Terrain H={H} L={L} stairs={stairs} />
      <Paths H={H} L={L} />
      <RiverRing />
      <ForestWater creeks={forest.creeks} pools={forest.pools} ground={ground} />
      <FireflyClusters spots={forest.entrances} ground={ground} />
      <Forest H={H} L={L} giants={plan.giants} mats={mats} blocked={blocked} growth={s.growth} />
      <StaticVillage level={level} plan={plan} colours={colours} />
      <People level={level} plan={plan} />
      <LightShafts spots={shafts} />
      <Fireflies count={360 + L * 70} box={[-90, 90, 0.5, 9, -185, 45]} />
      <Fireflies count={120} box={[-40, 40, 1, 14, -200, -150]} seed={7} colours={["#f0abfc", "#67e8f9"]} size={1.5} />
      <FloatingDice spots={dice} size={1.5} />
      {[[2, 0.85, "#b4344d", -3], [-1.6, -0.6, "#2f6f5e", 2.5], [1.2, 2.2, "#7a3e8f", 3], [-2.2, 4, "#c2771f", -2]].slice(0, L - 1).map(([sp, ph, c, lane], k) => <EllipseBoat key={k} speed={(sp as number) / 90} phase={ph as number} colour={c as string} lane={lane as number} />)}
      {s.falls.map((x) => {
        const f = cliffFace(x);
        return (
          <group key={x}>
            {[[0, 9 + L, 6.6, 0.14], [-(4 + L * 0.4), 4, 6.9, 0.18], [3 + L * 0.5, 3.5, 6.75, 0.11]].map(([dx, w, dz, sp], q) => <Water key={q} at={[x + dx, H / 2 - 1 - q * 2, f + dz]} size={[w, H + 2 - q * 4]} vertical speed={sp} glow={0.8 - q * 0.15} opacity={0.9 - q * 0.15} />)}
            <Water at={[x, H + 0.15, f - 8]} size={[16, 5]} rotationY={Math.PI / 2} speed={0.08} />
            <FogPuffs centre={[x, -1, f + 6]} size={[18, 10]} density={1} count={60} height={9} seed={x} puff={11} colours={["#e6f6fb", "#b9d6e6"]} />
          </group>
        );
      })}

      <group position={[LUCKY_TREE[0], terrainHeight(H, LUCKY_TREE[0], LUCKY_TREE[1]), LUCKY_TREE[1]]}>
        <LuckyTree lit={cleared} mats={mats} level={L} />
        <ChanceWords radius={9.4} lit={cleared > 0.3} playerRef={playerRef} origin={LUCKY_TREE} />
        <group position={[0, 1, 0]}><Petals count={70 + L * 20} radius={8} /></group>
      </group>

      {districts.map((d, i) => {
        const c = CLEARINGS[i], state = d.look, progress = d.progress;
        const Landmark = i === 0 ? FortuneWheel : i === 1 ? DiceTower : CoinFountain;
        return (
          <group key={d.id}>
            <DistanceCull at={[c.gate[0], 0, c.gate[1]]} range={95}>
              <group position={[c.gate[0], terrainHeight(H, c.gate[0], c.gate[1]) - 0.15, c.gate[1]]} rotation={[0, c.ry, 0]}>
                <ChanceGate colour={d.colour} state={state} mats={mats} />
                <GateSign name={d.name} weeks={d.weeks} state={state} colour={d.colour} />
              </group>
              <WeekBanners i={i} d={d} H={H} />
            </DistanceCull>
            <DistanceCull at={[c.x, 0, c.z]} range={55}><Landmark at={[c.x, terrainHeight(H, c.x, c.z) - 0.1, c.z]} ry={c.ry} progress={progress} state={state} mats={mats} /></DistanceCull>
          </group>
        );
      })}
      {goal ? <Beacon at={[goal.beacon[0], ground(goal.beacon[0], goal.beacon[2]), goal.beacon[2]]} colour={goal.colour} /> : null}
      {goal ? <GlowTrail H={H} pts={goal.trail} colour={goal.colour} ground={ground} /> : null}
      {lost.map((p, i) => <DistanceCull key={i} at={p} range={36}><LostDie at={p} collected={found[i]} onCollect={() => onFind(i)} playerRef={playerRef} /></DistanceCull>)}

      {openGlades(L).map((g) => <PlaceSign key={g.id} at={[g.at[0], ground(g.at[0], g.at[1]) + (g.landmark === "old-oak" || g.landmark === "owl-tree" ? 4.5 : 3.6), g.at[1]]} title={g.name} />)}
      {forest.stubs.map((st, k) => <PlaceSign key={k} at={[st.at[0], ground(st.at[0], st.at[1]) + 2.2, st.at[1]]} title="Trail closed" note={`Opens at Level ${st.opensAt}`} colour="#a8a29e" range={16} />)}
      {L === STAIRS_LEVEL ? <PlaceSign at={[CLIMB_FOOT[0], 3.4, CLIMB.front + 1]} title="Cliff stair" note={`Opens at Level ${TOWER_LEVEL}`} colour="#a8a29e" range={34} /> : null}
      {towerOpen ? <PlaceSign at={[CLIMB_FOOT[0], 3.6, CLIMB.front + 1]} title="The Chance Tower" note="Climb the cliff stair" colour="#ffd36a" range={34} /> : null}

      <ChanceTowerLife base={H} lit={towerOpen} mats={mats} />
      {victory && towerOpen ? <Fireworks at={[TOWER.x, H + TOWER_TOP + 18, TOWER.z]} /> : null}
      <CliffWall H={H} cut={stairs} />
      <CastleCrystal at={[TOWER.x, H + TOWER_TOP + 7, TOWER.z]} size={2.6} lit={victory} />
      <group position={sealSpot.at} scale={sealSpot.scale}>
        <StrongholdSeal at={[0, 0, 0]} strength={1 - (Math.min(weeks, WEEKS) / WEEKS) * 0.8} shattering={shattering} recovered={victory && !shattering} colour="#a463ff" />
      </group>
      <group position={[TOWER.x, H + TOWER_PARTS.gallery, TOWER.z - 20]} scale={0.6}><FogGuardian at={[0, 0, 0]} strength={1 - Math.min(weeks, WEEKS) / WEEKS} defeated={victory} /></group>
      {FOG_BANDS.map(([z0, z1], k) => <FogPuffs key={k} centre={[0, terrainHeight(H, 0, (z0 + z1) / 2) * (k === 3 ? 0.4 : 0), (z0 + z1) / 2]} size={[220, z0 - z1]} density={bandState(k)} count={k === 3 ? 360 : 300} height={k === 3 ? 30 : 11} seed={k + 3} puff={k === 3 ? 26 : 18} />)}
    </>
  );
}
