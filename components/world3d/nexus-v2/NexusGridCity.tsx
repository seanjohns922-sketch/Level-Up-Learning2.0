"use client";
// Number Nexus as a real city on a street grid that GROWS with the student.
// Ground is a small village, Level 1 a town, Level 2 a town centre, Level 3 the city, Level 4 adds
// skyways, Level 5 the Core Fortress and Level 6 the mega city with the Great Spire. Same place,
// same plaza and boulevard every year, so the child sees "my city grew".
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CameraColumn } from "@/components/world3d/CameraObstacle";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { personInView } from "@/lib/world3d/camera-clearance";
import {
  Drones, GreatSpire, HoloPanel, HoverRings, LightBeams, type PanelSpec, LightBeam, NexusPlaza, NexusSky, NX, TowerField, circuitTexture, ringTowers, type Tower, type TowerKind, type V3,
} from "./NexusKit";
import { CalcCore, CountingTower, CrystalGarden, FogCloud, FogGuardian, NightLights, NumberBridge, TapAvatar, TrailStone, type StoneLook } from "./NexusWorlds";
import { Arena, Beacon, Billboards, BuildingSite, CityFog, Fleet, FoodCarts, GateSet, Monorail, Park, PowerUps, StreetFurniture, TrafficLights, WayPath, type BannerState, type FleetHandle, type FogSite } from "./NexusCityLife";

const GOLD = "#ffd36a";
export const WEEKS = 12;

/* ───────────── Levels: the same city, growing every year ───────────── */

export const NEXUS_LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type NexusLevel = (typeof NEXUS_LEVELS)[number];
export const levelLabel = (l: NexusLevel) => (l === "Prep" ? "Ground" : `Level ${l.slice(5)}`);
type Finale = "crystal" | "smallSpire" | "spire" | "fortress" | "megaSpire";
type Spec = { title: string; grid: [number, number, number, number]; h: [number, number]; cars: number; hover: number; drones: number; skyway: boolean; trail: boolean; finale: Finale; citizens: number; skyline: number; beams: number; small: number; buses: number; crane: boolean; arena: boolean; monorail: boolean };
export const LEVEL_SPECS: Record<NexusLevel, Spec> = {
  Prep: { title: "Number Nexus Village", grid: [-2, 2, -5, 1], h: [5, 11], cars: 3, hover: 0, drones: 2, skyway: false, trail: true, finale: "crystal", citizens: 12, skyline: 0, beams: 2, small: 0.85, buses: 1, crane: false, arena: false, monorail: false },
  "Year 1": { title: "Number Nexus Town", grid: [-3, 3, -5, 2], h: [7, 18], cars: 8, hover: 0, drones: 3, skyway: false, trail: true, finale: "crystal", citizens: 16, skyline: 24, beams: 3, small: 0.6, buses: 2, crane: true, arena: false, monorail: false },
  "Year 2": { title: "Number Nexus Town Centre", grid: [-4, 4, -6, 2], h: [10, 34], cars: 14, hover: 6, drones: 5, skyway: false, trail: false, finale: "smallSpire", citizens: 18, skyline: 44, beams: 4, small: 0.35, buses: 3, crane: true, arena: false, monorail: false },
  "Year 3": { title: "Number Nexus City", grid: [-5, 5, -6, 3], h: [14, 70], cars: 20, hover: 14, drones: 8, skyway: false, trail: false, finale: "spire", citizens: 18, skyline: 70, beams: 6, small: 0.2, buses: 4, crane: true, arena: true, monorail: true },
  "Year 4": { title: "Skyway City", grid: [-5, 5, -6, 3], h: [18, 86], cars: 24, hover: 20, drones: 9, skyway: true, trail: false, finale: "spire", citizens: 18, skyline: 80, beams: 6, small: 0.15, buses: 4, crane: true, arena: true, monorail: true },
  "Year 5": { title: "The Core City", grid: [-6, 6, -7, 3], h: [22, 100], cars: 26, hover: 24, drones: 10, skyway: true, trail: false, finale: "fortress", citizens: 20, skyline: 90, beams: 7, small: 0.1, buses: 5, crane: true, arena: true, monorail: true },
  "Year 6": { title: "Number Nexus Megacity", grid: [-6, 6, -7, 4], h: [26, 125], cars: 28, hover: 28, drones: 12, skyway: true, trail: false, finale: "megaSpire", citizens: 20, skyline: 100, beams: 9, small: 0.08, buses: 6, crane: true, arena: true, monorail: true },
};

/* ───────────── Grid and districts (the realm's five districts, 12 weeks) ───────────── */

export const P = 36;
const B = 26, HALF = B / 2;
/** The city blocks' top (footpaths and the plaza stand this high). */
export const SLAB = 0.3;
const key = (i: number, j: number) => `${i},${j}`;
const PLAZA = key(0, 0);
const BOULEVARD = new Set([key(0, -1), key(0, -2), key(0, -3)]);
const FINALE_BLOCK = key(0, -4);
export const FINALE_AT: V3 = [0, SLAB, -4 * P];

/** Where each of the realm's districts sits in the city. Ids match lib/world3d/number-nexus-level3-state.ts; `weeks` lays out the Fog. */
export type GridDistrict = { id: string; colour: string; block: [number, number]; weeks: [number, number] };
export const GRID_DISTRICTS: GridDistrict[] = [
  { id: "counting-district", colour: "#2dd4bf", block: [-1, -1], weeks: [1, 3] },
  { id: "number-bridge", colour: "#38bdf8", block: [1, -1], weeks: [4, 6] },
  { id: "calculation-core", colour: "#a78bfa", block: [-1, -2], weeks: [7, 9] },
  { id: "mastery-sector", colour: "#fb923c", block: [1, -2], weeks: [10, 11] },
  { id: "legend-tower", colour: GOLD, block: [0, -4], weeks: [12, 12] },
];
const DISTRICT_BLOCKS = new Set(GRID_DISTRICTS.map((d) => key(...d.block)));
/** The Legend Tower gate stands at the finale block. */
export const FINALE_DISTRICT = GRID_DISTRICTS.length - 1;

/** Banner text for a district's weeks: "WEEKS 1–3" or "WEEK 12". */
export const weeksBannerLabel = (weeks: readonly number[]) => (weeks.length > 1 ? `WEEKS ${weeks[0]}–${weeks[weeks.length - 1]}` : `WEEK ${weeks[0]}`);

export function gridGate(i: number): { at: V3; ry: number } {
  const [bi, bj] = GRID_DISTRICTS[i].block;
  if (bi === 0) return { at: [0, SLAB, bj * P + HALF - 1.5], ry: 0 };
  return { at: [bi * P - Math.sign(bi) * (HALF - 1.5), SLAB, bj * P], ry: bi < 0 ? Math.PI / 2 : -Math.PI / 2 };
}
/** A spot on the street just outside a district's gate (where a student returning from a lesson appears). */
export function besideGate(i: number): V3 {
  const [bi] = GRID_DISTRICTS[i].block, { at } = gridGate(i);
  return bi === 0 ? [at[0], 0.75, at[2] + 6] : [at[0] - Math.sign(bi) * 6, 0.75, at[2]];
}
const landmarkAt = (i: number): V3 => { const [bi, bj] = GRID_DISTRICTS[i].block; return [bi * P + Math.sign(bi) * 2, SLAB, bj * P]; };

/** Ground and Level 1: twelve stepping stones up the boulevard. */
export const TRAIL12: V3[] = Array.from({ length: WEEKS }, (_, k) => [(k % 2 ? 1 : -1) * 2.6, SLAB, -20 - k * 8.6]);

export const GRID_SPAWN: V3 = [0, 0.75, 20];
export const gridBounds = (s: Spec) => ({ minX: (s.grid[0] - 0.4) * P, maxX: (s.grid[1] + 0.4) * P, minZ: (s.grid[2] - 0.4) * P, maxZ: (s.grid[3] + 0.4) * P });
/** Five lost power-ups to find: beside the boulevard on the trail levels, round the city blocks after that. */
export function powerUpSpots(level: NexusLevel): { at: V3; type: number }[] {
  if (LEVEL_SPECS[level].trail) return [[-6, -28], [6, -50], [-6, -74], [6, -96], [-6, -120]].map(([x, z], type) => ({ at: [x, SLAB, z] as V3, type }));
  return ([[-2, -1, 1, 1], [2, -3, -1, 1], [-1, 1, -1, -1], [1, -5, -1, 1], [-2, -4, 1, -1]] as const).map(([i, j, sx, sz], type) => ({ at: [i * P + sx * 11.6, SLAB, j * P + sz * 5.5] as V3, type }));
}

/** Where the student heads next: a district's gate, the finale (post-test) or, on the trail levels, a week's stone. */
export type WayGoal = { kind: "district"; index: number } | { kind: "finale" } | { kind: "stone"; index: number };
export type Way = { at: V3; beacon: V3; colour: string; path: [number, number][] };
export function wayTarget(goal: WayGoal | null): Way | null {
  if (!goal) return null;
  if (goal.kind === "stone") { const st = TRAIL12[goal.index]; return { at: st, beacon: st, colour: GOLD, path: [] }; }
  const i = goal.kind === "finale" ? FINALE_DISTRICT : goal.index, d = GRID_DISTRICTS[i];
  if (i === FINALE_DISTRICT) return { at: gridGate(i).at, beacon: FINALE_AT, colour: GOLD, path: [[4.5, 20], [4.5, FINALE_AT[2] + HALF + 3]] };
  const [bi, bj] = d.block, sg = Math.sign(bi);
  return { at: gridGate(i).at, beacon: landmarkAt(i), colour: d.colour, path: [[sg * 4.5, 20], [sg * 4.5, bj * P + 11.8], [sg * 20.5, bj * P + 11.8], [sg * 20.5, bj * P + 1]] };
}

/** What the city shows of the student's progress. */
export type CityProgress = {
  /** Weeks fully cleared: the Fog, the sky and the guardian thin out as this grows. */
  weeksCleared: number;
  /** The level's post-test is passed. */
  victory: boolean;
  /** One per GRID_DISTRICTS entry, in the same order. `done` is the share of its weeks cleared (0–1). */
  districts: { label: string; weeksLabel: string; look: BannerState; done: number }[];
  /** Ground and Level 1: one per week. */
  stones: StoneLook[];
  goal: WayGoal | null;
  /** Ground and Level 1: the stone the explorer stands on. */
  standAt: number;
};

/** The Fog's regions: each district's patch clears over its weeks; the north (the Legend) clears when the level is passed. */
const fogSites = (s: Spec): FogSite[] => [
  ...GRID_DISTRICTS.slice(0, 4).map((d) => ({ x: d.block[0] * P, z: d.block[1] * P, from: d.weeks[0], to: d.weeks[1] })),
  { x: 0, z: FINALE_AT[2] - 20, from: s.trail ? 12 : 13, to: s.trail ? 12 : 13, weight: 0.75 },
];

/* Special blocks: the park (every level), the building site (Level 1+) and Nexus Arena (Level 3+). */
const PARK: [number, number] = [-2, 0], SITE: [number, number] = [-3, -3], ARENA: [number, number] = [3, -1];
const special = (k: string, s: Spec) => k === key(...PARK) || (s.crane && k === key(...SITE)) || (s.arena && k === key(...ARENA));
const CARTS: { at: V3; ry: number }[] = [{ at: [-7, 0, 29], ry: Math.PI / 2 }, { at: [7, 0, 29], ry: -Math.PI / 2 }, { at: [-7, 0, 43], ry: Math.PI / 2 }, { at: [7, 0, 43], ry: -Math.PI / 2 }];
const HOVER_RINGS: { at: V3; r: number; colour?: string }[] = [{ at: [0, 24, -40], r: 3.4 }, { at: [0, 28, -80], r: 3, colour: NX.cyan }, { at: [-40, 34, -30], r: 3.6 }];
const CITY_BEAMS: V3[] = [[-126, 0, -126], [126, 0, -90], [-90, 0, -198], [90, 0, -198], [-162, 0, 0], [162, 0, -18], [-60, 0, -240], [60, 0, -240], [0, 0, -280]];
const SQUARE_BOARD = [{ at: [0, SLAB, 47] as V3, ry: Math.PI, w: 14 }];

function blocksOf(s: Spec) {
  const out: [number, number][] = [];
  for (let i = s.grid[0]; i <= s.grid[1]; i++) for (let j = s.grid[2]; j <= s.grid[3]; j++) out.push([i, j]);
  return out;
}
const SOUTH_SQUARE = key(0, 1);
const reserved = (k: string, s: Spec) => k === PLAZA || k === SOUTH_SQUARE || BOULEVARD.has(k) || k === FINALE_BLOCK || special(k, s) || (!s.trail && DISTRICT_BLOCKS.has(k));

const BIG: TowerKind[] = ["setback", "cyl", "glass", "box", "glass", "setback", "lshape"];
const SMALL: TowerKind[] = ["apart", "podium", "box", "lshape", "podium", "apart"];
const TOWN_BIG: TowerKind[] = ["box", "lshape", "apart", "glass", "podium"];
const WIN_ANY = [0, 1, 2, 4, 6, 0, 1, 2];
const turn = (x: number, z: number, q: number): [number, number] => [[x, z], [z, -x], [-x, -z], [-z, x]][q & 3] as [number, number];

/** Buildings on each block: many types and heights, turned to face different streets, shops at street level. */
function blockTowers(s: Spec): Tower[] {
  const out: Tower[] = [];
  const maxRing = Math.max(-s.grid[0], s.grid[1], -s.grid[2], s.grid[3]);
  const bigPool = s.small > 0.5 ? TOWN_BIG : BIG;
  blocksOf(s).forEach(([i, j]) => {
    const k = key(i, j);
    if (reserved(k, s)) return;
    const n = (i + 20) * 61 + (j + 20);
    const cx = i * P, cz = j * P;
    const rf = THREE.MathUtils.clamp((Math.max(Math.abs(i), Math.abs(j + 1.5)) - 0.5) / Math.max(1, maxRing - 0.5), 0, 1);
    const south = j > 0 ? 0.6 : 1;
    const hh = (q: number, lo = 0.35, hi = 1) => Math.max(s.h[0] * 0.55, (s.h[0] + (s.h[1] - s.h[0]) * (0.2 + 0.8 * rf) * (lo + (hi - lo) * Math.pow(hash01(n * 7 + q, 32), 1.3))) * south);
    const kindOf = (q: number, pool: TowerKind[]) => pool[Math.floor(hash01(n * 13 + q, 42) * pool.length)];
    const rot = Math.floor(hash01(n, 44) * 4);
    const add = (lx: number, lz: number, w: number, d: number, h: number, lry: number, kind: TowerKind, q: number) => {
      const [x, z] = turn(lx, lz, rot);
      out.push({
        x: cx + x, z: cz + z, w, d, h, ry: lry + (rot * Math.PI) / 2, kind,
        win: kind === "glass" ? 3 : kind === "apart" ? 5 : WIN_ANY[Math.floor(hash01(n * 17 + q, 43) * WIN_ANY.length)],
        spire: (kind === "box" || kind === "setback" || kind === "glass" || kind === "cyl") && hash01(n * 11 + q, 35) < (s.small > 0.5 ? 0.35 : 0.45),
        panel: hash01(n * 5 + q, 33) < 0.3 ? Math.floor(hash01(n * 3 + q, 34) * 7) : undefined,
        accent: Math.floor(hash01(n + q, 36) * 3) as 0 | 1 | 2,
      });
    };
    const r = hash01(n, 31);
    if (r < s.small) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], q) => { const w = 7.4 + hash01(n * 3 + q, 45) * 1.8; add(sx * 5.4, sz * 5.4, w, 7.4 + hash01(n * 3 + q, 46) * 1.8, hh(q, 0.25, 1.15) * 0.85, sz > 0 ? 0 : Math.PI, kindOf(q, SMALL), q); });
    } else if (r < s.small + (1 - s.small) * 0.28) {
      const kind = kindOf(0, bigPool), w = kind === "cyl" ? 17 : kind === "setback" ? 19 : 15 + hash01(n, 37) * 3;
      add(0, 0, w, kind === "cyl" ? 17 : kind === "glass" ? 13 : w * 0.9, hh(0, 0.6, 1.1) * 1.2, 0, kind, 0);
    } else if (r < s.small + (1 - s.small) * 0.52) {
      add(0, -5.4, 18, 9, hh(0, 0.6, 1.15), Math.PI, kindOf(0, bigPool), 0);
      add(0, 5.4, 18, 9, hh(1, 0.15, 0.45), 0, kindOf(1, SMALL), 1);
    } else if (r < s.small + (1 - s.small) * 0.76) {
      add(3.5, -3.5, 13, 13, hh(0, 0.7, 1.2) * 1.3, Math.PI, kindOf(0, bigPool), 0);
      add(-6, 6, 7, 7, hh(1, 0.12, 0.4), 0, kindOf(1, SMALL), 1);
    } else {
      [-6.8, 0, 6.8].forEach((x, q) => add(x, 6.6, 5.8, 5.6, 6 + hash01(n * 5 + q, 47) * 4, 0, "podium", q + 2));
      add(0, -4.6, 17, 8.6, hh(0, 0.5, 1.1), Math.PI, kindOf(0, bigPool), 0);
    }
  });
  if (s.skyline) out.push(...ringTowers({ seed: 9, count: s.skyline, rMin: 250, rMax: 330, hMin: s.h[1] * 0.6, hMax: s.h[1] * 1.3, spireChance: 0.55, panelChance: 0, wMin: 14, wMax: 24 }).map((t) => ({ ...t, z: t.z - 50 })));
  return out;
}
export function useGridTowers(level: NexusLevel) { return useMemo(() => blockTowers(LEVEL_SPECS[level]), [level]); }

/** Towers close enough to the streets to matter for walking and for the follow camera. */
const nearbyTowers = (towers: Tower[]) => towers.filter((t) => Math.hypot(t.x, t.z + 50) < 240);

/** The follow camera's stand-ins for the towers (their merged meshes are one big block each). */
export function gridCameraColumns(towers: Tower[]): CameraColumn[] {
  return nearbyTowers(towers).map((t) => ({ x: t.x, z: t.z, w: t.w, d: t.d, h: t.h, y: SLAB, ry: t.ry ?? 0 }));
}

/** Walkable test and ground height (footpaths are a step up from the road). */
export function makeGridPhysics(level: NexusLevel, towers: Tower[]) {
  const s = LEVEL_SPECS[level];
  const rects = nearbyTowers(towers).map((t) => {
    const quarter = Math.round((t.ry ?? 0) / (Math.PI / 2)) % 2 !== 0;
    const w = quarter ? t.d : t.w, d = quarter ? t.w : t.d;
    return { minX: t.x - w / 2 - 0.7, maxX: t.x + w / 2 + 0.7, minZ: t.z - d / 2 - 0.7, maxZ: t.z + d / 2 + 0.7 };
  });
  const finaleR = s.finale === "fortress" ? 14 : s.finale === "crystal" ? 4 : 11;
  const circles: [number, number, number][] = [
    [0, 0, 2.6], [FINALE_AT[0], FINALE_AT[2], finaleR], [PARK[0] * P, PARK[1] * P, 3.4], ...CARTS.map((c) => [c.at[0], c.at[2], 1.5] as [number, number, number]),
    ...(s.arena ? [[ARENA[0] * P, ARENA[1] * P, 12.8] as [number, number, number]] : []),
    ...(s.trail ? [] : GRID_DISTRICTS.slice(0, 4).map((_, i) => { const l = landmarkAt(i); return [l[0], l[2], 8] as [number, number, number]; })),
  ];
  if (s.crane) rects.push({ minX: SITE[0] * P - 11, maxX: SITE[0] * P + 11, minZ: SITE[1] * P - 11, maxZ: SITE[1] * P + 11 });
  const canStandAt = (x: number, z: number) => !rects.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) && !circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
  const groundHeightAt = (x: number, z: number) => {
    const i = Math.round(x / P), j = Math.round(z / P);
    return i >= s.grid[0] && i <= s.grid[1] && j >= s.grid[2] && j <= s.grid[3] && Math.abs(x - i * P) <= HALF && Math.abs(z - j * P) <= HALF ? SLAB : 0;
  };
  return { canStandAt, groundHeightAt };
}

/* ───────────── Streets ───────────── */

/** Paint every geometry in a list one colour (vertex colours), so different parts can share a draw call. */
function tintAll(list: THREE.BufferGeometry[], colour: string) {
  const c = new THREE.Color(colour);
  list.forEach((g) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); });
  return list;
}

function asphaltTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#121c20"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 4000; k++) { const v = 18 + Math.floor(hash01(k, 51) * 22); g.fillStyle = `rgb(${v},${v + 6},${v + 9})`; g.fillRect(hash01(k, 52) * w, hash01(k, 53) * h, 2, 2); }
  }, { repeat: [60, 60], anisotropy: 8 });
}

/** Footpath paving: 2 m slabs with joints and a little colour variation. */
function paverTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const n = 4, c = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 62 + Math.floor(hash01(y * n + x, 57) * 16); g.fillStyle = `rgb(${v},${v + 8},${v + 11})`; g.fillRect(x * c, y * c, c, c); }
    g.fillStyle = "#283236"; for (let k = 0; k <= n; k++) { g.fillRect(k * c - 2, 0, 4, h); g.fillRect(0, k * c - 2, w, 4); }
    for (let k = 0; k < 500; k++) { g.fillStyle = hash01(k, 58) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; g.fillRect(hash01(k, 59) * w, hash01(k, 60) * h, 2, 2); }
  }, { repeat: [6.5, 6.5], anisotropy: 8 });
}

/** Roads, raised footpaths with concrete kerbs, zebra crossings, lane lines, street lamps and street signs. */
function Streets({ s }: { s: Spec }) {
  const built = useMemo(() => {
    const slabs: THREE.BufferGeometry[] = [], lots: THREE.BufferGeometry[] = [], kerbs: THREE.BufferGeometry[] = [], leds: THREE.BufferGeometry[] = [], dashes: THREE.BufferGeometry[] = [], zebra: THREE.BufferGeometry[] = [], poles: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [], signs: THREE.BufferGeometry[] = [];
    const box = (list: THREE.BufferGeometry[], sz: V3, p: V3) => list.push(new THREE.BoxGeometry(...sz).translate(...p));
    const flat = (list: THREE.BufferGeometry[], w: number, d: number, p: V3) => list.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(...p));
    const [i0, i1, j0, j1] = s.grid, LOT = B - 6;
    blocksOf(s).forEach(([i, j]) => {
      const cx = i * P, cz = j * P;
      box(slabs, [B, SLAB, B], [cx, SLAB / 2, cz]);
      lots.push(new THREE.PlaneGeometry(LOT, LOT).rotateX(-Math.PI / 2).translate(cx, SLAB + 0.006, cz));
      box(kerbs, [B + 0.3, 0.36, 0.3], [cx, 0.18, cz - HALF]); box(kerbs, [B + 0.3, 0.36, 0.3], [cx, 0.18, cz + HALF]);
      box(kerbs, [0.3, 0.36, B + 0.3], [cx - HALF, 0.18, cz]); box(kerbs, [0.3, 0.36, B + 0.3], [cx + HALF, 0.18, cz]);
      flat(leds, LOT, 0.1, [cx, SLAB + 0.02, cz - LOT / 2]); flat(leds, LOT, 0.1, [cx, SLAB + 0.02, cz + LOT / 2]);
      flat(leds, 0.1, LOT, [cx - LOT / 2, SLAB + 0.02, cz]); flat(leds, 0.1, LOT, [cx + LOT / 2, SLAB + 0.02, cz]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const lx = cx + sx * (HALF - 1.1), lz = cz + sz * (HALF - 1.1);
        box(poles, [0.22, 6.5, 0.22], [lx, SLAB + 3.25, lz]);
        box(poles, [0.16, 0.16, 1.8], [lx, SLAB + 6.4, lz + sz * 0.8]);
        box(heads, [0.7, 0.18, 0.9], [lx, SLAB + 6.3, lz + sz * 1.6]);
        box(signs, [1.5, 0.34, 0.05], [lx + sx * 0.75, SLAB + 3.6, lz]); box(signs, [0.05, 0.34, 1.5], [lx, SLAB + 3.2, lz + sz * 0.75]);
      });
    });
    for (let j = j0 - 1; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let d = -2; d <= 2; d++) flat(dashes, 2.2, 0.2, [i * P + d * 4.6, 0.02, (j + 0.5) * P]);
    for (let i = i0 - 1; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let d = -2; d <= 2; d++) flat(dashes, 0.2, 2.2, [(i + 0.5) * P, 0.02, j * P + d * 4.6]);
    for (let i = i0 - 1; i <= i1; i++) for (let j = j0 - 1; j <= j1; j++) {
      const x = (i + 0.5) * P, z = (j + 0.5) * P;
      for (let q = -3; q <= 3; q++) {
        flat(zebra, 0.75, 3, [x + q * 1.3, 0.025, z - 7.6]); flat(zebra, 0.75, 3, [x + q * 1.3, 0.025, z + 7.6]);
        flat(zebra, 3, 0.75, [x - 7.6, 0.025, z + q * 1.3]); flat(zebra, 3, 0.75, [x + 7.6, 0.025, z + q * 1.3]);
      }
      [-1, 1].forEach((sd) => { flat(zebra, 9.6, 0.3, [x, 0.025, z + sd * 5.6]); flat(zebra, 0.3, 9.6, [x + sd * 5.6, 0.025, z]); });
    }
    const merge = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return g; };
    const tint = (list: THREE.BufferGeometry[], colour: string) => { const c = new THREE.Color(colour); list.forEach((g) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); }); return list; };
    // Same-material parts share one draw call each (vertex colours): painted lines and lights, and the kerbs, poles and signs.
    return {
      slabs: merge(slabs), lots: merge(lots),
      lines: merge([...tint(leds, NX.teal), ...tint(dashes, "#b8963c"), ...tint(zebra, "#a9b8bb"), ...tint(heads, NX.warm)]),
      hard: merge([...tint(kerbs, "#8d999d"), ...tint(poles, "#1a2b30"), ...tint(signs, "#22a052")]),
    };
  }, [s]);
  const tex = useMemo(() => ({ asphalt: asphaltTexture(), circuit: circuitTexture([1, 1]), pavers: paverTexture() }), []);
  useEffect(() => () => { Object.values(built).forEach((g) => g.dispose()); }, [built]);
  useEffect(() => () => { tex.asphalt.dispose(); tex.circuit.dispose(); tex.pavers.dispose(); }, [tex]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -50]}><planeGeometry args={[900, 900]} /><meshStandardMaterial map={tex.asphalt} roughness={0.75} metalness={0.25} /></mesh>
      <mesh geometry={built.slabs}><meshStandardMaterial map={tex.pavers} roughness={0.8} metalness={0.1} /></mesh>
      <mesh geometry={built.lots}><meshStandardMaterial map={tex.circuit} emissiveMap={tex.circuit} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.38} metalness={0.5} /></mesh>
      <mesh geometry={built.lines}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh geometry={built.hard}><meshStandardMaterial vertexColors metalness={0.35} roughness={0.6} /></mesh>
    </group>
  );
}

/* ───────────── Traffic ───────────── */

const CAR_COLOURS = ["#e8edf0", "#3b82f6", "#ef4444", "#f6c453", "#22d3c5", "#64748b", "#a78bfa"];
const BUS_COLOURS = ["#14b8a6", "#f59e0b", "#3b82f6"];

/** Street traffic, drawn as two instanced fleets (cars and buses) so the whole road network costs ~10 draw calls. */
function Traffic({ s }: { s: Spec }) {
  const [i0, i1, j0, j1] = s.grid;
  const carFleet = useRef<FleetHandle | null>(null), busFleet = useRef<FleetHandle | null>(null);
  const cars = useMemo(() => Array.from({ length: s.cars + s.buses }, (_, n) => {
    const alongX = n % 2 === 0;
    const line = alongX ? j0 - 1 + Math.floor(hash01(n, 61) * (j1 - j0 + 2)) : i0 - 1 + Math.floor(hash01(n, 62) * (i1 - i0 + 2));
    const bus = n < s.buses;
    return { alongX, road: (line + 0.5) * P, dir: hash01(n, 63) > 0.5 ? 1 : -1, speed: bus ? 5 + hash01(n, 64) * 2 : 7 + hash01(n, 64) * 5, offset: hash01(n, 65) * 1000, colour: bus ? BUS_COLOURS[n % 3] : CAR_COLOURS[n % CAR_COLOURS.length], bus, slot: bus ? n : n - s.buses };
  }), [s.cars, s.buses, i0, i1, j0, j1]);
  const carColours = useMemo(() => cars.filter((c) => !c.bus).map((c) => c.colour), [cars]);
  const busColours = useMemo(() => cars.filter((c) => c.bus).map((c) => c.colour), [cars]);
  useFrame(({ clock }) => {
    cars.forEach((c) => {
      const fleet = (c.bus ? busFleet : carFleet).current; if (!fleet) return;
      const a = c.alongX ? (i0 - 0.5) * P : (j0 - 0.5) * P, b = c.alongX ? (i1 + 0.5) * P : (j1 + 0.5) * P, len = b - a;
      const t = (((clock.elapsedTime * c.speed + c.offset) % len) + len) % len, pos = c.dir > 0 ? a + t : b - t;
      // Australia: keep left.
      if (c.alongX) fleet.set(c.slot, pos, 0, c.road - c.dir * 2.4, c.dir > 0 ? 0 : Math.PI);
      else fleet.set(c.slot, c.road + c.dir * 2.4, 0, pos, c.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    });
    carFleet.current?.commit(); busFleet.current?.commit();
  });
  return <><Fleet kind="car" colours={carColours} handle={carFleet} /><Fleet kind="bus" colours={busColours} handle={busFleet} /></>;
}

const SKYWAY_ROADS = { x: [-1.5 * P], z: [-1.5 * P, 1.5 * P] };
const HOVER_COLOURS = ["#d9e2e6", "#e2b04a", "#38bdf8", "#7c8a93"];
function HoverTraffic({ s }: { s: Spec }) {
  const fleet = useRef<FleetHandle | null>(null);
  const cars = useMemo(() => Array.from({ length: s.hover }, (_, n) => {
    const onSkyway = s.skyway && n % 3 === 0;
    const alongX = n % 2 === 1;
    const road = onSkyway ? (alongX ? SKYWAY_ROADS.x[0] : SKYWAY_ROADS.z[n % 2]) : (Math.floor(hash01(n, 71) * 8) - 3.5) * P;
    return { alongX, road, y: onSkyway ? 15.6 : 16 + (n % 3) * 5, lane: onSkyway ? 2 : 0, dir: n % 4 < 2 ? 1 : -1, speed: 14 + hash01(n, 72) * 8, offset: hash01(n, 73) * 900 };
  }), [s.hover, s.skyway]);
  const colours = useMemo(() => cars.map((_, n) => HOVER_COLOURS[n % 4]), [cars]);
  useFrame(({ clock }) => {
    const f = fleet.current; if (!f) return;
    cars.forEach((c, n) => {
      const len = 460, t = (((clock.elapsedTime * c.speed + c.offset) % len) + len) % len, pos = (c.dir > 0 ? t : len - t) - len / 2;
      if (c.alongX) f.set(n, pos, c.y, c.road - c.dir * c.lane, c.dir > 0 ? 0 : Math.PI); else f.set(n, c.road + c.dir * c.lane, c.y, pos - 50, c.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    });
    f.commit();
  });
  return <Fleet kind="hover" colours={colours} handle={fleet} />;
}

/** Level 4+: raised roads above the streets, held on pillars at the kerbs (from the Level 4 skyway art). */
function Skyways({ s }: { s: Spec }) {
  const [i0, i1, j0, j1] = s.grid;
  const built = useMemo(() => {
    const deck: THREE.BufferGeometry[] = [], rails: THREE.BufferGeometry[] = [], pillars: THREE.BufferGeometry[] = [];
    const decks: { at: V3; size: V3; alongX: boolean }[] = [
      ...SKYWAY_ROADS.x.map((z) => ({ at: [((i0 + i1) / 2) * P, 14.5, z] as V3, size: [(i1 - i0 + 1) * P, 0.8, 9] as V3, alongX: true })),
      ...SKYWAY_ROADS.z.map((x) => ({ at: [x, 14.5, ((j0 + j1) / 2) * P] as V3, size: [9, 0.8, (j1 - j0 + 1) * P] as V3, alongX: false })),
    ];
    decks.forEach((d) => {
      const len = d.alongX ? d.size[0] : d.size[2], [x, y, z] = d.at;
      deck.push(new THREE.BoxGeometry(...d.size).translate(x, y, z));
      [-1, 1].forEach((q) => rails.push(new THREE.BoxGeometry(...(d.alongX ? [len, 0.5, 0.16] : [0.16, 0.5, len]) as V3).translate(x + (d.alongX ? 0 : q * 4.4), y + 0.7, z + (d.alongX ? q * 4.4 : 0))));
      for (let m = 0; m < Math.floor(len / P); m++) {
        const t = -len / 2 + (m + 0.5) * P;
        [-1, 1].forEach((q) => pillars.push(new THREE.BoxGeometry(1, 14, 1).translate(x + (d.alongX ? t : q * 5.4), y - 7.4, z + (d.alongX ? q * 5.4 : t))));
      }
    });
    const merge = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return g; };
    return { solid: merge([...tintAll(deck, "#132a30"), ...tintAll(pillars, NX.metal)]), rails: merge(rails) };
  }, [i0, i1, j0, j1]);
  useEffect(() => () => { built.solid.dispose(); built.rails.dispose(); }, [built]);
  return (
    <group>
      <mesh geometry={built.solid}><meshStandardMaterial vertexColors metalness={0.6} roughness={0.4} /></mesh>
      <mesh geometry={built.rails}><meshBasicMaterial color={NX.cyan} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── People on the footpaths (the existing explorer, in different outfits) ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#d4a017", "#a67c0e"], ["#7c2d12", "#5a1f0c"], ["#6b7280", "#4b5563"]];
const TOPS = ["hoodie", "tshirt", "jumper", "polo", "jacket"] as const;
const BOTTOMS = ["joggers", "shorts", "jeans", "trackpants", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const SHIRTS = ["#ef4444", "#22c55e", "#f59e0b", "#8b5cf6", "#0ea5e9", "#ec4899", "#14b8a6", "#f97316"];

/** A citizen's look, from their number (also Rivet, the villager in the realm quests). */
export function citizenOutfit(n: number): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  return { ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length], shirt: SHIRTS[n % SHIRTS.length], shirtTrim: "#ffffff", pants: ["#111827", "#1e3a8a", "#374151", "#78350f"][n % 4], hat: n % 5 === 0 ? "cap" : n % 7 === 0 ? "beanie" : "none", hatColor: SHIRTS[(n + 3) % SHIRTS.length] };
}

function Citizen({ n, block, speed, offset, idle, face, onRef }: { n: number; block: [number, number]; speed: number; offset: number; idle?: V3; face?: number; onRef: (n: number, g: THREE.Group | null) => void }) {
  const group = useRef<THREE.Group | null>(null);
  const moving = useRef(!idle);
  const look = useMemo(() => citizenOutfit(n), [n]);
  useFrame(({ clock }) => {
    const g = group.current; if (!g || idle) return;
    const R = HALF - 1.6, L = R * 8, s = (((clock.elapsedTime * speed + offset) % L) + L) % L, side = Math.floor(s / (2 * R)), t = (s % (2 * R)) - R;
    const [cx, cz] = [block[0] * P, block[1] * P];
    // Heading for walking forwards round the block; people going the other way turn round (they used to walk backwards).
    const pts: [number, number, number][] = [[cx + t, cz - R, Math.PI / 2], [cx + R, cz + t, 0], [cx - t, cz + R, -Math.PI / 2], [cx - R, cz - t, Math.PI]];
    const [x, z, ry] = pts[side];
    g.position.set(x, SLAB + 0.73, z); g.rotation.y = ry + (speed < 0 ? Math.PI : 0);
  });
  return (
    <group ref={(g) => { group.current = g; onRef(n, g); }} visible={false} position={idle ? [idle[0], SLAB + 0.73, idle[2]] : [0, -50, 0]} rotation={[0, idle ? face ?? Math.atan2(-idle[0], -idle[2]) : 0, 0]}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={moving} /></group>
    </group>
  );
}

/** Each explorer model is ~34k triangles and dozens of meshes, so only the nearest few are drawn (iPad budget). */
const NPC_MAX = 3, NPC_NEAR = 25, NPC_NEAR_FLY = 40;
function Citizens({ s, player }: { s: Spec; player?: React.MutableRefObject<{ x: number; z: number }> }) {
  const groups = useRef(new Map<number, THREE.Group>());
  const onRef = useMemo(() => (n: number, g: THREE.Group | null) => { if (g) groups.current.set(n, g); else groups.current.delete(n); }, []);
  const near = useMemo(() => [] as { g: THREE.Group; d: number }[], []);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const px = player ? player.current.x : camera.position.x, pz = player ? player.current.z : camera.position.z, lim = player ? NPC_NEAR : NPC_NEAR_FLY;
    camera.getWorldDirection(fwd);
    near.length = 0;
    // Only people in front of the camera count, so the few we can afford to draw are ones the player sees
    // (and not anyone right up against it, who would seem to be walked through, or in front of the explorer).
    groups.current.forEach((g) => {
      g.visible = false;
      const d = Math.hypot(g.position.x - px, g.position.z - pz), ahead = (g.position.x - camera.position.x) * fwd.x + (g.position.z - camera.position.z) * fwd.z;
      if (d < lim && ahead > 0 && personInView(camera.position, g.position)) near.push({ g, d });
    });
    near.sort((a, b) => a.d - b.d);
    for (let k = 0; k < Math.min(NPC_MAX, near.length); k++) near[k].g.visible = true;
  });
  const people = useMemo(() => {
    const near = blocksOf(s).filter(([i, j]) => Math.abs(i) <= 2 && j >= -3 && j <= 1 && key(i, j) !== PLAZA && !DISTRICT_BLOCKS.has(key(i, j)));
    const walkers = Array.from({ length: Math.max(0, s.citizens - 5) }, (_, n) => ({ n, block: near[Math.floor(hash01(n, 81) * near.length)], speed: (1.3 + hash01(n, 82) * 0.6) * (n % 2 ? 1 : -1), offset: hash01(n, 83) * 200 }));
    const idle = Array.from({ length: 5 }, (_, k) => { const a = (k / 5) * Math.PI * 2 + 0.4; return { n: 40 + k, block: [0, 0] as [number, number], speed: 0, offset: 0, idle: [Math.sin(a) * 9.5, 0, Math.cos(a) * 9.5] as V3 }; });
    // Queues at the food carts and families in the park.
    const extra: { at: V3; face: number }[] = [
      { at: [-4.6, 0, 29], face: -Math.PI / 2 }, { at: [4.6, 0, 43.4], face: Math.PI / 2 }, { at: [-4.4, 0, 43], face: -Math.PI / 2 },
      { at: [PARK[0] * P + 4.2, 0, 1.4], face: -Math.PI / 2 }, { at: [PARK[0] * P - 1.4, 0, -4.4], face: 0 },
    ];
    return [...walkers, ...idle, ...extra.map((e, k) => ({ n: 50 + k, block: [0, 0] as [number, number], speed: 0, offset: 0, idle: e.at, face: e.face }))];
  }, [s]);
  return <>{people.map((p) => <Citizen key={p.n} {...p} onRef={onRef} />)}</>;
}

/* ───────────── Finales: the crystal (Ground, L1), spires (L2–4, L6) and the Core Fortress (L5) ───────────── */

function RealmCrystal({ lit }: { lit: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.6; });
  return (
    <group position={FINALE_AT}>
      <mesh position={[0, 1, 0]}><cylinderGeometry args={[4, 4.8, 2, 8]} /><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh>
      <mesh ref={ref} position={[0, 6, 0]} scale={[1.8, 3, 1.8]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color={NX.pale} emissive={lit ? NX.teal : "#1b3236"} emissiveIntensity={lit ? 2.4 : 0.3} flatShading toneMapped={!lit} /></mesh>
      {lit ? <LightBeam at={[0, 0, 0]} width={2} /> : null}
    </group>
  );
}

function CoreFortress({ lit }: { lit: number }) {
  const tiers: [number, number, number][] = [[34, 14, 30], [26, 12, 22], [18, 10, 15]];
  let y = 0;
  return (
    <group position={FINALE_AT}>
      {tiers.map(([w, h, d], k) => { const cy = y + h / 2; y += h; return (
        <group key={k}>
          <mesh position={[0, cy, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color={NX.dark} metalness={0.7} roughness={0.35} /></mesh>
          <mesh position={[0, y - 0.1, 0]}><boxGeometry args={[w + 0.3, 0.2, d + 0.3]} /><meshBasicMaterial color={lit > 0.5 ? NX.teal : "#244a50"} toneMapped={false} /></mesh>
          {[-1, 0, 1].map((q) => <HoloPanel key={q} at={[q * w * 0.3, cy, d / 2 + 0.3]} kind={(k * 3 + q + 7) % 7} width={Math.min(7, h * 0.6)} />)}
        </group>
      ); })}
      <mesh position={[0, y + 8, 0]}><coneGeometry args={[3, 16, 8]} /><meshStandardMaterial color={NX.dark} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, y + 2, 0]}><octahedronGeometry args={[2.2, 0]} /><meshStandardMaterial color={NX.pale} emissive={NX.teal} emissiveIntensity={0.4 + lit * 2.4} flatShading toneMapped={false} /></mesh>
      <LightBeam at={[0, y, 0]} width={1.4} colour={lit > 0.5 ? NX.pale : "#3b2a63"} />
    </group>
  );
}

function Finale({ s, victory }: { s: Spec; victory: boolean }) {
  if (s.finale === "crystal") return <RealmCrystal lit={victory} />;
  if (s.finale === "fortress") return <CoreFortress lit={victory ? 1 : 0.15} />;
  const scale = s.finale === "smallSpire" ? 0.6 : s.finale === "megaSpire" ? 1.5 : 1;
  return <group position={FINALE_AT} scale={scale}><GreatSpire at={[0, 0, 0]} lit={victory ? 1 : 0.15} /></group>;
}

/* ───────────── Boulevard ───────────── */

const BOULEVARD_PANELS: PanelSpec[] = [-1, -2, -3].flatMap((j) => [-1, 1].flatMap((q) => [-7, 7].map((z) => ({ at: [q * 8, SLAB + 7.2, j * P + z] as V3, ry: q > 0 ? -Math.PI / 2 : Math.PI / 2, width: 3.2, kind: (j * 3 + q + (z > 0 ? 1 : 0) + 9) % 7 }))));
function Boulevard() {
  const built = useMemo(() => {
    const floor: THREE.BufferGeometry[] = [], lines: THREE.BufferGeometry[] = [], posts: THREE.BufferGeometry[] = [], planters: THREE.BufferGeometry[] = [];
    [-1, -2, -3].forEach((j) => {
      const z0 = j * P;
      floor.push(new THREE.PlaneGeometry(7, B).rotateX(-Math.PI / 2).translate(0, SLAB + 0.02, z0));
      [-1, 1].forEach((q) => {
        lines.push(new THREE.BoxGeometry(0.12, 0.05, B).translate(q * 3.5, SLAB + 0.05, z0));
        [-7, 7].forEach((z) => posts.push(new THREE.BoxGeometry(0.5, 6, 0.5).translate(q * 8, SLAB + 3, z0 + z)));
        planters.push(new THREE.BoxGeometry(3, 1, 20).translate(q * 10.5, SLAB + 0.5, z0));
      });
    });
    const merge = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return g; };
    return { solid: merge([...tintAll(floor, "#163036"), ...tintAll(posts, NX.metal), ...tintAll(planters, "#123a3a")]), lines: merge(lines) };
  }, []);
  useEffect(() => () => Object.values(built).forEach((g) => g.dispose()), [built]);
  return (
    <group>
      <mesh geometry={built.solid}><meshStandardMaterial vertexColors roughness={0.45} metalness={0.5} /></mesh>
      <mesh geometry={built.lines}><meshBasicMaterial color={NX.amber} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── The whole city for a level ───────────── */

export function NexusLevelCity({ level, towers, progress, shattering = false, found, onFind, onTapStone, player }: {
  level: NexusLevel; towers: Tower[]; progress: CityProgress; shattering?: boolean; found: boolean[]; onFind: (i: number) => void;
  onTapStone: (i: number) => void; player?: React.MutableRefObject<{ x: number; z: number }>;
}) {
  const s = LEVEL_SPECS[level];
  const { weeksCleared, victory, districts, stones, standAt } = progress;
  const trailDone = s.trail && stones.every((look) => look === "done");
  const cleared = victory ? 1 : (weeksCleared / WEEKS) * (s.trail ? 1 : 0.85);
  const bounds = useMemo(() => gridBounds(s), [s]);
  const sites = useMemo(() => fogSites(s), [s]);
  const spots = useMemo(() => powerUpSpots(level), [level]);
  const way = wayTarget(progress.goal);
  const furnitureSkip = useMemo(() => (i: number, j: number) => { const k = key(i, j); return k === PLAZA || k === SOUTH_SQUARE || BOULEVARD.has(k) || k === FINALE_BLOCK || special(k, s) || (!s.trail && DISTRICT_BLOCKS.has(k)); }, [s]);
  const [i0, i1, j0, j1] = s.grid;
  const gateKey = JSON.stringify(districts.map(({ label, weeksLabel, look }) => [label, weeksLabel, look]));
  // Rebuilt only when a gate's banner changes (the banners and strips are baked).
  const gates = useMemo(() => {
    const banners = JSON.parse(gateKey) as [string, string, BannerState][];
    return GRID_DISTRICTS.map((d, i) => ({ ...gridGate(i), colour: d.colour, name: banners[i][0], weeksLabel: banners[i][1], state: banners[i][2] }));
  }, [gateKey]);
  return (
    <>
      <NexusSky fog={1 - cleared} warm={s.trail} />
      <NightLights cleared={cleared} />
      <Streets s={s} />
      <StreetFurniture grid={s.grid} skip={furnitureSkip} />
      <TrafficLights grid={s.grid} />
      <TowerField towers={towers} extraPanels={BOULEVARD_PANELS} />
      <Billboards towers={towers} extra={SQUARE_BOARD} />
      <Traffic s={s} />
      {s.hover ? <HoverTraffic s={s} /> : null}
      {s.skyway ? <Skyways s={s} /> : null}
      {s.monorail ? <Monorail minX={-2.5 * P} maxX={2.5 * P} minZ={Math.max(j0 - 0.5, -4.5) * P + P} maxZ={Math.min(j1, 1) * P + P / 2} /> : null}
      <Park at={[PARK[0] * P, 0, PARK[1] * P]} />
      {s.arena ? <Arena at={[ARENA[0] * P, 0, ARENA[1] * P]} /> : null}
      {s.crane ? <BuildingSite at={[SITE[0] * P, 0, SITE[1] * P]} /> : null}
      <FoodCarts spots={CARTS} />
      <Citizens s={s} player={player} />
      <group position={[0, SLAB, 0]}><NexusPlaza radius={12} /></group>
      <Boulevard />
      <Drones count={Math.round(s.drones * 1.6)} radius={Math.max(40, (i1 - i0) * P * 0.38)} height={13} centreZ={((j0 + j1) / 2) * P} />
      {s.hover ? <HoverRings rings={HOVER_RINGS} /> : null}
      <LightBeams at={CITY_BEAMS.slice(0, s.beams)} width={1.4} />
      <CityFog bounds={bounds} sites={sites} weeks={victory ? 99 : weeksCleared} />

      {s.trail ? (
        <>
          {TRAIL12.map((at, k) => <TrailStone key={k} at={at} week={k + 1} state={stones[k] ?? "locked"} onTap={() => onTapStone(k)} />)}
          <TapAvatar target={[TRAIL12[standAt][0], SLAB, TRAIL12[standAt][2]]} />
        </>
      ) : (
        <>
          <GateSet gates={gates} />
          <CountingTower at={landmarkAt(0)} lit={Math.round(districts[0].done * 10)} />
          <group position={landmarkAt(1)} scale={0.7}><NumberBridge at={[0, 0, 0]} facing={Math.PI / 2} planks={Math.round(districts[1].done * 10)} /></group>
          <CalcCore at={landmarkAt(2)} on={districts[2].look === "completed"} />
          <CrystalGarden at={landmarkAt(3)} grow={districts[3].done} />
        </>
      )}
      <PowerUps spots={spots} found={found} onFind={onFind} player={player} />
      {way ? <Beacon at={way.beacon} colour={way.colour} /> : null}
      {way && way.path.length ? <WayPath points={way.path} colour={way.colour} /> : null}

      <Finale s={s} victory={victory || trailDone} />
      {!s.trail ? (
        <>
          <group position={[FINALE_AT[0], 7, FINALE_AT[2]]} scale={s.finale === "fortress" ? 3.6 : 2.7}>
            <StrongholdSeal at={[0, 0, 0]} strength={1 - (Math.min(weeksCleared, WEEKS) / WEEKS) * 0.8} shattering={shattering} recovered={victory && !shattering} colour="#a463ff" />
          </group>
          <FogGuardian at={[FINALE_AT[0], 46, FINALE_AT[2]]} strength={1 - Math.min(weeksCleared, WEEKS) / WEEKS} defeated={victory} />
        </>
      ) : null}
      <FogCloud at={FINALE_AT} radius={16} height={20} count={60} size={2.4} seed={77} density={victory || trailDone ? 0 : 1 - (Math.min(weeksCleared, WEEKS) / WEEKS) * 0.5} />
    </>
  );
}
