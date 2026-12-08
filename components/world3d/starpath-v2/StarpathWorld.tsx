"use client";
// Starpath as a sky archipelago that GROWS with the student. Ground is a little
// landing of floating islands with stepping stones; Level 1 a village; Level 2 a town with glass
// bridges and districts; Level 3 the observatory town; Level 4 crystal heights; Level 5 the prism
// city; Level 6 the Star Citadel under its great dome. Same plaza and Star Well every year.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { CameraObstacleColumns, type CameraColumn } from "@/components/world3d/CameraObstacle";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { hash01 } from "@/components/world3d/three-build-utils";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { CAMERA_CLEARANCE, blocksFollowView, pickNearestDrawn } from "@/lib/world3d/camera-clearance";
import { getStarpathDistrictDefinitions } from "@/lib/world3d/starpath-world-state";
import { FogGuardian, TapAvatar } from "@/components/world3d/nexus-v2/NexusWorlds";
import {
  Baked, Baker, CloudPuffs, CloudSea, Constellations, FloatingRocks, PLANAR, Planets, ShootingStars, SkyLanterns, SkySkiffs, SkyTramCabins, StarFalls, StarGate, StarMotes, StarSky,
  bakeGateFrame, bakeTramLine,
  bakeBanner, bakeBench, bakeFestoon, bakeStall, bakeSkiff, bakeBridge, bakeCottage, bakeCrystalCluster, bakeCrystalSpire, bakeIsland, bakeLamp, bakeMushrooms, bakePlanter, bakeRailArc,
  bakeStarInlay, bakeTelescope, bakeTower, bakeTree, starMaterials, tiledBox, type GateLook, type V3,
} from "./StarpathKit";
import { GateBanner, IslandStatus, StarTrail, WeekBeacon, WeekSignpost, bakeSignpost, stateColour, type SignArm } from "./StarpathWayfinding";
import { Beacon, CompassSundial, FogBank, FogField, LostShapeGlows, bakeFountainBase, bakeMoonPadBase, bakeShapeOrbitBase, bakeStarMapBase, bakeStarWellBase, bakeSundialBase, LostShape, ShapeOrbit, StarCitadel, StarMap, StarStone, StarWell, SymmetryFountain, MoonPad, StarTiles, FloatingPrisms, type FinaleKind, type StoneState } from "./StarpathLandmarks";

export const WEEKS = 8;

/* ───────────── Levels: the same sky islands, growing every year ───────────── */

export const STAR_LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type StarLevel = (typeof STAR_LEVELS)[number];
export const levelLabel = (l: StarLevel) => (l === "Prep" ? "Ground" : `Level ${l.slice(5)}`);
export type Spec = {
  title: string; g: number; trail: boolean; plazaR: number; distR: number; k: number; towerH: [number, number]; towerShare: number; spires: number;
  aurora: number; hamlets: number; skiffs: number; citizens: number; decor: number; finale: FinaleKind; finaleScale: number; telescopes: boolean; armillary: number; loops: boolean; arch: boolean;
};
export const LEVEL_SPECS: Record<StarLevel, Spec> = {
  Prep: { title: "Starpath Landing", g: 0, trail: true, plazaR: 12, distR: 0, k: 1, towerH: [5, 7], towerShare: 0, spires: 0, aurora: 0, hamlets: 0, skiffs: 1, citizens: 9, decor: 4, finale: "crystal", finaleScale: 0.9, telescopes: false, armillary: 0, loops: false, arch: false },
  "Year 1": { title: "Starpath Village", g: 1, trail: true, plazaR: 13, distR: 0, k: 1, towerH: [6, 9], towerShare: 0.3, spires: 0, aurora: 0.2, hamlets: 0, skiffs: 2, citizens: 11, decor: 6, finale: "citadel", finaleScale: 0.5, telescopes: true, armillary: 0, loops: false, arch: false },
  "Year 2": { title: "Starpath Town", g: 2, trail: false, plazaR: 17, distR: 15, k: 1, towerH: [7, 11], towerShare: 0.35, spires: 0, aurora: 0.3, hamlets: 2, skiffs: 3, citizens: 16, decor: 8, finale: "citadel", finaleScale: 0.65, telescopes: true, armillary: 0.6, loops: false, arch: false },
  "Year 3": { title: "Observatory Town", g: 3, trail: false, plazaR: 18, distR: 16, k: 1.05, towerH: [8, 14], towerShare: 0.45, spires: 0, aurora: 0.7, hamlets: 4, skiffs: 4, citizens: 18, decor: 10, finale: "citadel", finaleScale: 0.8, telescopes: true, armillary: 0.8, loops: false, arch: false },
  "Year 4": { title: "Crystal Heights", g: 4, trail: false, plazaR: 19, distR: 17, k: 1.1, towerH: [9, 17], towerShare: 0.5, spires: 0.25, aurora: 0.8, hamlets: 6, skiffs: 5, citizens: 20, decor: 12, finale: "citadel", finaleScale: 1.05, telescopes: true, armillary: 0.9, loops: true, arch: true },
  "Year 5": { title: "Prism City", g: 5, trail: false, plazaR: 20, distR: 18, k: 1.15, towerH: [10, 21], towerShare: 0.55, spires: 0.4, aurora: 0.9, hamlets: 7, skiffs: 6, citizens: 22, decor: 14, finale: "citadel", finaleScale: 1.3, telescopes: true, armillary: 1, loops: true, arch: true },
  "Year 6": { title: "The Star Citadel", g: 6, trail: false, plazaR: 21, distR: 19, k: 1.2, towerH: [12, 25], towerShare: 0.6, spires: 0.5, aurora: 1, hamlets: 8, skiffs: 8, citizens: 24, decor: 16, finale: "dome", finaleScale: 1.35, telescopes: true, armillary: 1.1, loops: true, arch: true },
};

/* ───────────── Districts and progress ───────────── */

const REWARDS = ["the shapes fly back into orbit", "the star map lights up", "the symmetry fountain flows again", "the star compass turns"];
/** The level's districts: the live game's names, colours and two-week groups, in gate order. */
export function districtsFor(level: StarLevel) {
  return getStarpathDistrictDefinitions(level).map((d, i) => ({ id: d.id, name: d.label, colour: d.accent, weeks: d.weeks as [number, number], motif: d.motif, reward: REWARDS[i] }));
}
export function districtState(i: number, weeks: number, victory: boolean): GateLook {
  const a = i * 2 + 1, b = i * 2 + 2;
  if (victory || weeks >= b) return "completed";
  if (weeks + 1 >= a) return "current";
  return "locked";
}
export const districtProgress = (i: number, weeks: number, victory: boolean) => (victory ? 1 : THREE.MathUtils.clamp((weeks - i * 2) / 2, 0, 1));
export const districtForWeek = (week: number) => THREE.MathUtils.clamp(Math.ceil(week / 2) - 1, 0, 3);
/** Where the student should head next: this week's district, the finale once all 8 weeks are done, or nowhere after victory. */
export const goalFor = (weeks: number, victory: boolean): number | "finale" | null => (victory ? null : weeks >= WEEKS ? "finale" : districtForWeek(weeks + 1));

/** Everything the world shows of a student's progress. */
export type StarProgress = {
  /** Gate look of each district, in gate order. */
  districts: GateLook[];
  /** How far each district's landmark has come back to life, 0 to 1. */
  restored: number[];
  /** The Ground and Level 1 stepping stones, one per week. */
  stones: StoneState[];
  weeksCleared: number;
  /** The week being worked on, 1 to 8. */
  currentWeek: number;
  /** A district index, the finale (post-test), or nothing once the level is complete. */
  goal: number | "finale" | null;
  victory: boolean;
};

/** Progress as if the first `weeks` weeks were finished in order. */
export function sequentialProgress(weeks: number, victory: boolean): StarProgress {
  const current = Math.min(weeks, WEEKS - 1);
  return {
    districts: [0, 1, 2, 3].map((i) => districtState(i, weeks, victory)),
    restored: [0, 1, 2, 3].map((i) => districtProgress(i, weeks, victory)),
    stones: Array.from({ length: WEEKS }, (_, k) => (weeks >= WEEKS || k < weeks ? "done" : k === current ? "current" : "locked")),
    weeksCleared: weeks,
    currentWeek: current + 1,
    goal: goalFor(weeks, victory),
    victory,
  };
}

/* ───────────── Layout: islands joined by glass bridges ───────────── */

export type Island = { at: V3; r: number; kind: "plaza" | "district" | "mid" | "finale" | "decor" | "hamlet" | "dock"; d?: number; parent?: number };
export type Bridge = { a: number; b: number; w: number; pa: V3; pb: V3 };
export type Layout = { signpost: V3; pads: V3[]; beacon: V3; trams: [V3, V3][]; islands: Island[]; bridges: Bridge[]; stones: V3[]; spawn: V3; gates: { at: V3; ry: number }[]; finale: Island; pickups: V3[]; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };

const angleTo = (a: V3, b: V3) => Math.atan2(b[2] - a[2], b[0] - a[0]);

export function makeLayout(s: Spec): Layout {
  const k = s.k, islands: Island[] = [];
  islands.push({ at: [0, 0, 0], r: s.plazaR, kind: "plaza" });
  let stones: V3[] = [];
  if (s.trail) {
    const z0 = -(s.plazaR + 5);
    stones = Array.from({ length: WEEKS }, (_, i) => [(i % 2 ? 1 : -1) * 2.6, 0.2 + i * 0.22, z0 - i * 7.2] as V3);
    islands.push({ at: [0, 2.2, z0 - 7 * 7.2 - 13], r: 10, kind: "finale" });
    islands.push({ at: [0, -0.4, s.plazaR + 14], r: 6.5, kind: "dock", parent: 0 });
    const side: [number, number, number, number][] = [[-23, -1, -16, 9], [24, -2, -30, 8.5], [-25, 1.5, -46, 9.5], [26, 0.5, -58, 9.5], [-27, 3, -72, 8], [28, 4, -84, 8]];
    side.slice(0, s.decor).forEach(([x, y, z, r]) => islands.push({ at: [x, y, z], r, kind: "decor" }));
  } else {
    const P = (x: number, y: number, z: number): V3 => [x * k, y, z * k];
    islands.push({ at: P(-54, 0.8, -36), r: s.distR, kind: "district", d: 0 });
    islands.push({ at: P(54, 0.8, -36), r: s.distR, kind: "district", d: 1 });
    islands.push({ at: P(0, 1.4, -80), r: 12, kind: "mid" });
    islands.push({ at: P(-54, 2.2, -120), r: s.distR, kind: "district", d: 2 });
    islands.push({ at: P(54, 2.2, -120), r: s.distR, kind: "district", d: 3 });
    const finR = s.finale === "dome" ? 27 : 16 + s.g * 1.3;
    islands.push({ at: P(0, 3.2, -172), r: finR, kind: "finale" });
    islands.push({ at: [0, -0.4, s.plazaR + 14], r: 6.5, kind: "dock", parent: 0 });
    const hr = 7.5 + s.g * 0.3, near = (i: number, dx: number, dy: number, dz: number): Island => { const p = islands[i]; return { at: [p.at[0] + dx, p.at[1] + dy, p.at[2] + dz], r: hr, kind: "hamlet", parent: i }; };
    const hamlets = [
      near(0, -(s.plazaR + 17), -0.6, s.plazaR * 0.35), near(0, s.plazaR + 17, -0.6, s.plazaR * 0.35),
      near(1, -(s.distR + 15), 0.6, 8), near(2, s.distR + 15, 0.6, 8),
      near(4, -(s.distR + 15), 1, -6), near(5, s.distR + 15, 1, -6),
      near(6, -(finR + 17), -1, 14), near(6, finR + 17, -1, 14),
    ];
    hamlets.slice(0, s.hamlets).forEach((h) => islands.push(h));
    for (let i = 0; i < s.decor; i++) {
      const a = (i / s.decor) * Math.PI * 2 + hash01(i, 201) * 0.25, R = (150 + hash01(i, 202) * 70) * k;
      islands.push({ at: [Math.sin(a) * R, -4 + hash01(i, 203) * 22, -85 * k - Math.cos(a) * R * 0.85], r: 8 + hash01(i, 204) * 7 + s.g * 0.6, kind: "decor" });
    }
  }
  const bridges: Bridge[] = [];
  const join = (a: number, b: number, w = 4.4) => {
    const A = islands[a], B = islands[b], ang = angleTo(A.at, B.at), dx = Math.cos(ang), dz = Math.sin(ang);
    bridges.push({ a, b, w, pa: [A.at[0] + dx * (A.r - 0.8), A.at[1], A.at[2] + dz * (A.r - 0.8)], pb: [B.at[0] - dx * (B.r - 0.8), B.at[1], B.at[2] - dz * (B.r - 0.8)] });
  };
  if (!s.trail) {
    join(0, 1); join(0, 2); join(0, 3, 5.5); join(3, 4); join(3, 5); join(3, 6, 5.5);
    if (s.loops) { join(1, 4); join(2, 5); }
  }
  islands.forEach((isl, i) => { if (isl.parent != null) join(isl.parent, i, isl.kind === "dock" ? 5 : 3.6); });
  const finale = islands.find((i) => i.kind === "finale")!;
  const gates = islands.filter((i) => i.kind === "district").map((isl) => {
    const idx = islands.indexOf(isl), br = bridges.find((b) => b.b === idx && (b.a === 0 || b.a === 3))!;
    const from = islands[br.a].at, ang = angleTo(isl.at, from);
    return { at: [isl.at[0] + Math.cos(ang) * (isl.r - 3.4), isl.at[1], isl.at[2] + Math.sin(ang) * (isl.r - 3.4)] as V3, ry: Math.atan2(Math.cos(ang), Math.sin(ang)) };
  });
  const pickupNear = (i: number, off: number, rr = 1.9): V3 => {
    const isl = islands[i], br = bridges.find((b) => b.a === i || b.b === i);
    const base = br ? (br.a === i ? angleTo(isl.at, islands[br.b].at) : angleTo(isl.at, islands[br.a].at)) : 0;
    return [isl.at[0] + Math.cos(base + off) * (isl.r - rr), isl.at[1] + 1.4, isl.at[2] + Math.sin(base + off) * (isl.r - rr)];
  };
  const pickups: V3[] = s.trail
    ? [[-7, 2, stones[1][2]], [7.5, 2.4, stones[3][2]], [-7.5, 2.8, stones[5][2]], [7, 3, stones[6][2] - 3], [0, 2.5, s.plazaR - 4.5]]
    : [pickupNear(0, 0.34), pickupNear(1, -0.36), s.hamlets >= 3 ? pickupNear(islands.findIndex((i) => i.kind === "hamlet" && i.parent === 1), 0, 7.5 + s.g * 0.3) : pickupNear(3, 1.4, 3.2), pickupNear(2, 0.36), pickupNear(5, -0.36)];
  // Cable cars (Level 3+): offset to one side of the bridges, pylons near the island edges.
  const trams: [V3, V3][] = [];
  if (!s.trail && s.g >= 3) {
    const pairs: [number, number][] = [[0, 1], [0, 2], [3, 4], [3, 5]];
    if (s.g >= 5) pairs.push([0, 3]);
    pairs.forEach(([i, j]) => {
      const A = islands[i], B = islands[j], ang = angleTo(A.at, B.at), dx = Math.cos(ang), dz = Math.sin(ang), px = -dz * 5.2, pz = dx * 5.2;
      trams.push([[A.at[0] + dx * (A.r - 3.2) + px, A.at[1], A.at[2] + dz * (A.r - 3.2) + pz], [B.at[0] - dx * (B.r - 3.2) + px, B.at[1], B.at[2] - dz * (B.r - 3.2) + pz]]);
    });
  }
  const ext = 115 * k;
  // Moon-bounce pads on the plaza, just ahead of where you arrive.
  const pr = s.plazaR * 0.5;
  const pads: V3[] = s.trail ? [] : [Math.PI / 2 - 0.55, Math.PI / 2 + 0.55].map((a) => [Math.cos(a) * pr, 0, Math.sin(a) * pr] as V3);
  const midIsl = islands.find((i) => i.kind === "mid");
  const beacon: V3 = midIsl ? [midIsl.at[0] - (midIsl.r - 4.6), midIsl.at[1], midIsl.at[2]] : [0, 0, 0];
  // The week signpost stands just ahead of the spawn, on the right, so it is the first thing you see.
  const signpost: V3 = s.trail ? [4.2, 0, s.plazaR - 6.5] : [Math.cos(1.25) * 6.9, 0, Math.sin(1.25) * 6.9];
  return { signpost, pads, beacon, trams, islands, bridges, stones, spawn: [0, 0.75, s.plazaR - 7], gates, finale, pickups, bounds: { minX: -ext, maxX: ext, minZ: finale.at[2] - finale.r - 4, maxZ: s.plazaR + 22 } };
}

/* ───────────── Baking the whole static world for a level ───────────── */

type Obstacle = [number, number, number];
/** Rough heights for the follow camera's stand-in boxes: a cottage at scale 1, and a district landmark. */
const COTTAGE_H = 7;
const LANDMARK_H = 16;
function slotFree(a: number, gaps: number[], half: number) { return gaps.every((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) > half); }

export function bakeLevel(s: Spec, L: Layout) {
  const b = new Baker(), obstacles: Obstacle[] = [], cameraColumns: CameraColumn[] = [];
  /** A building: solid to walk into, and the follow camera stops in front of it. */
  const building = (p: V3, r: number, h: number) => {
    obstacles.push([p[0], p[2], r]);
    cameraColumns.push({ x: p[0], z: p[2], w: r * 1.6, d: r * 1.6, h, y: p[1] });
  };
  const faceIn = (a: number) => Math.atan2(-Math.cos(a), -Math.sin(a));
  const [h0, h1] = s.towerH;
  L.islands.forEach((isl, idx) => {
    const { at, r } = isl;
    bakeIsland(b, at, r, idx * 13 + 5, isl.kind === "decor" ? 1.4 : 1.15);
    const gaps = L.bridges.filter((br) => br.a === idx || br.b === idx).map((br) => angleTo(at, L.islands[br.a === idx ? br.b : br.a].at));
    if (s.trail && isl.kind === "plaza") gaps.push(-Math.PI / 2);
    if (s.trail && isl.kind === "finale") gaps.push(Math.PI / 2);
    const plaza = isl.kind === "plaza";
    if (isl.kind === "decor") {
      // Skyline islands: a tall tower or crystal spire, cottages and trees.
      const n = 2 + (idx % 3);
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2 + idx, rr = q === 0 ? 0 : r * 0.55, p: V3 = [at[0] + Math.cos(a) * rr, at[1], at[2] + Math.sin(a) * rr];
        if (q === 0) { if (hash01(idx, 211) < s.spires) bakeCrystalSpire(b, p, h1 * (1.2 + hash01(idx, 212)), a); else bakeTower(b, p, h0 + (h1 - h0) * hash01(idx, 213) + 4, 1.1, a, idx); }
        else if (hash01(idx * 7 + q, 214) < s.towerShare) bakeTower(b, p, h0 + (h1 - h0) * hash01(idx * 7 + q, 215), 0.9, faceIn(a), idx + q);
        else bakeCottage(b, p, 0.9 + s.g * 0.04, faceIn(a) + Math.PI, idx + q);
      }
      for (let q = 0; q < 4; q++) { const a = q * 1.7 + idx; bakeTree(b, [at[0] + Math.cos(a) * r * 0.78, at[1], at[2] + Math.sin(a) * r * 0.78], 0.9, idx + q); }
      for (let q = 0; q < 6; q++) { const a = (q / 6) * Math.PI * 2 + 0.3; bakeLamp(b, [at[0] + Math.cos(a) * (r - 1), at[1], at[2] + Math.sin(a) * (r - 1)], 2.6); }
      return;
    }
    // Rail all round, open at the bridges.
    const gapHalf = (w: number) => (w / 2 + 0.9) / r;
    const cuts = gaps.map((g) => [g - gapHalf(4.6), g + gapHalf(4.6)] as [number, number]).sort((x, y) => x[0] - y[0]);
    if (!cuts.length) bakeRailArc(b, at, r - 0.5, 0, Math.PI * 2);
    else cuts.forEach((c, q) => { const next = cuts[(q + 1) % cuts.length]; let end = next[0]; while (end <= c[1]) end += Math.PI * 2; bakeRailArc(b, at, r - 0.5, c[1], end); });
    // Lanterns either side of each opening, banners on district islands.
    gaps.forEach((g, q) => [-1, 1].forEach((side) => {
      const a = g + side * (gapHalf(4.6) + 0.04);
      bakeLamp(b, [at[0] + Math.cos(a) * (r - 1.1), at[1], at[2] + Math.sin(a) * (r - 1.1)], 3.2);
      obstacles.push([at[0] + Math.cos(a) * (r - 1.1), at[2] + Math.sin(a) * (r - 1.1), 0.4]);
      if (isl.kind === "district" || plaza) { const a2 = g + side * (gapHalf(4.6) + 0.16); bakeBanner(b, [at[0] + Math.cos(a2) * (r - 1.4), at[1], at[2] + Math.sin(a2) * (r - 1.4)], faceIn(g) + Math.PI, 4.4 + (q % 2) * 0.4); }
    }));
    // Golden inlay: the path ring and lines from each opening to the centre.
    const rp = isl.kind === "plaza" ? r * 0.55 : r * 0.62;
    if (isl.kind !== "dock" && isl.kind !== "finale") b.add("mosaic", new THREE.CircleGeometry(isl.kind === "plaza" ? 5.2 : rp - 1.7, 48), [at[0], at[1] + 0.012, at[2]], [-Math.PI / 2, 0, 0]);
    if (isl.kind !== "dock") bakeStarInlay(b, [at[0], at[1], at[2]], plaza ? 3.8 : isl.kind === "hamlet" ? 1.6 : 2.2, 8);
    [rp - 1.6, rp + 1.6].forEach((rr) => b.add("inlay", new THREE.TorusGeometry(rr, 0.05, 3, 56), [at[0], at[1] + 0.02, at[2]], [Math.PI / 2, 0, 0], [1, 1, 0.3]));
    gaps.forEach((g) => [-1, 1].forEach((side) => {
      const len = r - rp - 1.6, mid = rp + 1.6 + len / 2, px = -Math.sin(g) * side * 1.6, pz = Math.cos(g) * side * 1.6;
      b.add("inlay", new THREE.BoxGeometry(len, 0.03, 0.08), [at[0] + Math.cos(g) * mid + px, at[1] + 0.02, at[2] + Math.sin(g) * mid + pz], [0, -g, 0]);
    }));
    if (plaza && !s.trail) gaps.push(Math.PI / 2); // keep the spawn side clear of houses
    if (plaza && s.trail) gaps.push(Math.PI / 2);
    // Houses and towers round the rim.
    if (isl.kind === "plaza" || isl.kind === "district") {
      const ringR = r - 3.4, n = Math.max(4, Math.round((Math.PI * 2 * ringR) / 8.5));
      const placed: number[] = [];
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2 + idx * 0.37;
        if (!slotFree(a, gaps, gapHalf(4.6) + 3.1 / ringR)) {
          if (slotFree(a, gaps, gapHalf(4.6) + 0.12)) {
            if (plaza && q % 2 === 0 && L.pads.every((pd) => Math.hypot(pd[0] - (at[0] + Math.cos(a) * (r - 4.2)), pd[2] - (at[2] + Math.sin(a) * (r - 4.2))) > 6.5)) { const sp: V3 = [at[0] + Math.cos(a) * (r - 4.2), at[1], at[2] + Math.sin(a) * (r - 4.2)]; bakeStall(b, sp, faceIn(a), q); obstacles.push([sp[0], sp[2], 1.9]); }
            else bakeMushrooms(b, [at[0] + Math.cos(a) * (r - 1.6), at[1], at[2] + Math.sin(a) * (r - 1.6)], q + idx);
          }
          continue;
        }
        const p: V3 = [at[0] + Math.cos(a) * ringR, at[1], at[2] + Math.sin(a) * ringR], seed = idx * 31 + q;
        placed.push(a);
        const roll = hash01(seed, 221);
        if (roll < s.spires * 0.5 && plaza) { bakeCrystalSpire(b, p, h1 * 1.1, a); building(p, 2.9, h1 * 1.1); }
        else if (roll < s.towerShare) { const th = h0 + (h1 - h0) * hash01(seed, 222); bakeTower(b, p, th, 1, faceIn(a), seed); building(p, 2.6, th); }
        else { const sc = 1 + s.g * 0.05; bakeCottage(b, p, sc, faceIn(a), seed); building(p, 3 + s.g * 0.15, COTTAGE_H * sc); }
        // A tree and crystals between houses.
        const ta = a + Math.PI / n;
        if (slotFree(ta, gaps, gapHalf(4.6) + 0.2)) {
          const tp: V3 = [at[0] + Math.cos(ta) * (r - 2.3), at[1], at[2] + Math.sin(ta) * (r - 2.3)];
          if (q % 2) { bakeTree(b, tp, 0.85, seed); obstacles.push([tp[0], tp[2], 0.6]); } else bakeCrystalCluster(b, tp, 0.9, seed);
          bakeMushrooms(b, [at[0] + Math.cos(ta) * (r - 1.2), at[1], at[2] + Math.sin(ta) * (r - 1.2)], seed);
        }
      }
      // Strings of little lights between neighbouring houses.
      const step = (Math.PI * 2) / n, fr = ringR - 2.6;
      placed.forEach((a0, q) => {
        const a1 = placed[(q + 1) % placed.length], da = ((a1 - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (placed.length < 2 || da > step * 1.6) return;
        bakeFestoon(b, [at[0] + Math.cos(a0) * fr, at[1] + 4.4, at[2] + Math.sin(a0) * fr], [at[0] + Math.cos(a1) * fr, at[1] + 4.4, at[2] + Math.sin(a1) * fr], 0.9, 11);
      });
    }
    // Plaza garden: benches, planters and trees round the Star Well, a gap at every path.
    if (plaza) {
      const gr = 6.3, n = 10;
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2 + Math.PI / n;
        if (!slotFree(a, [...gaps, -Math.PI / 2], 0.38)) continue;
        const p: V3 = [Math.cos(a) * gr, 0, Math.sin(a) * gr], kind = q % 3;
        if (kind === 0) { bakeTree(b, p, 1, q); obstacles.push([p[0], p[2], 0.7]); }
        else if (kind === 1) { bakeBench(b, p, faceIn(a) + Math.PI); obstacles.push([p[0], p[2], 1.1]); }
        else { bakePlanter(b, p, faceIn(a) + Math.PI / 2, q); obstacles.push([p[0], p[2], 1.3]); }
      }
      if (s.telescopes) [0.9, 2.4].forEach((a, q) => { const p: V3 = [Math.cos(a) * (r - 6.6), 0, Math.sin(a) * (r - 6.6)]; if (slotFree(a, gaps, 0.5)) { bakeTelescope(b, p, -a + q); obstacles.push([p[0], p[2], 0.7]); } });
      if (s.arch && !s.trail) {
        const zN = -(r - 2.2);
        [-1, 1].forEach((sx) => { bakeCrystalSpire(b, [sx * 6.4, 0, zN], 14 + s.g, 0); building([sx * 6.4, 0, zN], 2.9, 14 + s.g); });
        b.add("spire", new THREE.TorusGeometry(6.4, 0.7, 6, 32, Math.PI), [0, 15.2 + s.g, zN], [0, 0, 0], [1, 0.8, 1]);
        b.add("gold", new THREE.TorusGeometry(6.4, 0.18, 4, 32, Math.PI), [0, 15.2 + s.g, zN + 0.75], [0, 0, 0], [1, 0.8, 1]);
        b.add("crystalIce", new THREE.OctahedronGeometry(1.2, 0), [0, 20.6 + s.g, zN], [0, 0, 0], [1, 1.6, 1]);
      }
    }
    if (isl.kind === "hamlet") {
      const far = gaps[0] + Math.PI;
      [-0.85, 0.85].forEach((o, q) => {
        const a = far + o, p: V3 = [at[0] + Math.cos(a) * (r - 3.1), at[1], at[2] + Math.sin(a) * (r - 3.1)], seed = idx * 17 + q;
        if (hash01(seed, 241) < s.towerShare) { bakeTower(b, p, s.towerH[0] + 2, 0.9, faceIn(a), seed); obstacles.push([p[0], p[2], 2.4]); }
        else { bakeCottage(b, p, 0.92, faceIn(a), seed); obstacles.push([p[0], p[2], 2.9]); }
      });
      const tp: V3 = [at[0] + Math.cos(far) * (r - 2.2), at[1], at[2] + Math.sin(far) * (r - 2.2)];
      bakeTree(b, tp, 1, idx); obstacles.push([tp[0], tp[2], 0.7]);
      [1.7, -1.7].forEach((o, q) => {
        const a = gaps[0] + o, p: V3 = [at[0] + Math.cos(a) * (r - 2.4), at[1], at[2] + Math.sin(a) * (r - 2.4)];
        if (q) { bakeBench(b, p, faceIn(a) + Math.PI); obstacles.push([p[0], p[2], 1.1]); } else { bakePlanter(b, p, faceIn(a) + Math.PI / 2, idx); obstacles.push([p[0], p[2], 1.3]); }
        bakeCrystalCluster(b, [at[0] + Math.cos(a + 0.5) * (r - 1.3), at[1], at[2] + Math.sin(a + 0.5) * (r - 1.3)], 0.7, idx + q);
      });
      b.add("plinth", new THREE.CylinderGeometry(1.1, 1.3, 0.4, 8), [at[0], at[1] + 0.2, at[2]]);
    }
    if (isl.kind === "dock") {
      // The sky dock: moored skiffs, crates, a ticket stall and mooring posts.
      bakeStall(b, [at[0] - 3.2, at[1], at[2] + 1], Math.PI / 2, 7); obstacles.push([at[0] - 3.2, at[2] + 1, 1.9]);
      [[2.6, 1.6], [3.4, 0.6], [2.9, 2.6]].forEach(([x, z], q) => { b.add("wood", tiledBox(0.9, 0.9, 0.9, [1, 1]), [at[0] + x, at[1] + 0.45 + (q === 2 ? 0.9 : 0), at[2] + z - (q === 2 ? 1 : 0)], [0, q * 0.4, 0]); });
      obstacles.push([at[0] + 3, at[2] + 1.4, 1.4]);
      [-1, 1].forEach((sx) => { const p: V3 = [at[0] + sx * (r - 1.2), at[1], at[2] + r - 2]; b.add("copper", new THREE.CylinderGeometry(0.18, 0.22, 1.4, 8), [p[0], p[1] + 0.7, p[2]]); b.add("gold", new THREE.SphereGeometry(0.22, 8, 6), [p[0], p[1] + 1.5, p[2]]); });
      bakeSkiff(b, [at[0] + r + 2.6, at[1] - 0.4, at[2] + 1], 0.2);
      bakeSkiff(b, [at[0] - r - 2.6, at[1] - 0.2, at[2] + 2.5], Math.PI - 0.2);
    }
    if (isl.kind === "mid") {
      bakeTower(b, L.beacon, 10 + s.g * 1.6, 1.15, Math.PI / 2, 3); building(L.beacon, 2.9, 10 + s.g * 1.6);
      bakeStarInlay(b, at, 4.5, 8);
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * Math.PI * 2 + 0.5;
        if (!slotFree(a, gaps, 0.5)) continue;
        const p: V3 = [at[0] + Math.cos(a) * (r - 3), at[1], at[2] + Math.sin(a) * (r - 3)];
        if (q % 2) { bakeTree(b, p, 1, q + 40); obstacles.push([p[0], p[2], 0.7]); } else { bakeBench(b, p, faceIn(a) + Math.PI); obstacles.push([p[0], p[2], 1.1]); }
      }
    }
    if (isl.kind === "district") {
      // Telescopes looking at the sky near the landmark.
      if (s.telescopes) { const a = (isl.d ?? 0) * 1.3 + 2.2; if (slotFree(a, gaps, 0.6)) { const p: V3 = [at[0] + Math.cos(a) * rp, at[1], at[2] + Math.sin(a) * rp]; bakeTelescope(b, p, a); obstacles.push([p[0], p[2], 0.7]); } }
      building(at, 5.4, LANDMARK_H);
    }
    if (isl.kind === "plaza") obstacles.push([0, 0, 3.6], [L.signpost[0], L.signpost[2], 0.9]);
    if (isl.kind === "finale") building(at, isl.r * 0.62, LANDMARK_H * 2);
  });
  L.trams.forEach(([a, c]) => { obstacles.push([a[0], a[2], 1.3], [c[0], c[2], 1.3]); bakeTramLine(b, a, c, 13 + s.g); });
  // Static parts of the gates, landmarks, bounce pads and signpost share the level's materials (no extra draw calls).
  L.gates.forEach((g) => bakeGateFrame(b, g.at, g.ry));
  L.islands.forEach((isl) => { if (isl.kind === "district") [bakeShapeOrbitBase, bakeStarMapBase, bakeFountainBase, bakeSundialBase][isl.d ?? 0](b, isl.at); });
  L.pads.forEach((p) => bakeMoonPadBase(b, p));
  if (!s.trail) bakeSignpost(b, L.signpost);
  bakeStarWellBase(b, [0, 0, 0]);
  L.bridges.forEach((br) => bakeBridge(b, br.pa, br.pb, br.w, br.w > 5 ? "lamp" : "lampIce"));
  // Little floating pebbles between the stepping stones (Ground, Level 1).
  L.stones.slice(0, -1).forEach((a, i) => {
    const c = L.stones[i + 1];
    for (let q = 1; q <= 3; q++) { const t = q / 4; b.add(s.g ? "glass" : "sand", new THREE.CylinderGeometry(0.55, 0.45, 0.22, 7), [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], [0, q, 0]); }
  });
  if (L.stones.length) {
    const first = L.stones[0], last = L.stones[L.stones.length - 1];
    for (let q = 1; q <= 2; q++) b.add(s.g ? "glass" : "sand", new THREE.CylinderGeometry(0.6, 0.5, 0.22, 7), [first[0] * (1 - q / 3), first[1] * (q / 3), (s.plazaR - 0.5) + (first[2] - s.plazaR + 0.5) * (q / 3)], [0, q, 0]);
    const fz = L.finale.at[2] + L.finale.r - 0.5;
    for (let q = 1; q <= 2; q++) b.add(s.g ? "glass" : "sand", new THREE.CylinderGeometry(0.6, 0.5, 0.22, 7), [last[0] * (1 - q / 3), last[1] + (L.finale.at[1] - last[1]) * (q / 3), last[2] + (fz - last[2]) * (q / 3)], [0, q, 0]);
  }
  return { geos: b.build(PLANAR), obstacles, cameraColumns };
}

export function useLevel(level: StarLevel) {
  return useMemo(() => {
    const s = LEVEL_SPECS[level], layout = makeLayout(s);
    return { s, layout, ...bakeLevel(s, layout) };
  }, [level]);
}

/** How far (metres) a bridge's walkable deck reaches past each end onto its island. */
const BRIDGE_OVERLAP = 1.5;

/** Walkable test and ground height: islands, bridges, minus houses and landmarks. */
export function makePhysics(L: Layout, obstacles: Obstacle[]) {
  const walk = L.islands.filter((i) => i.kind !== "decor");
  const onBridge = (x: number, z: number) => {
    for (const br of L.bridges) {
      const dx = br.pb[0] - br.pa[0], dz = br.pb[2] - br.pa[2], len2 = dx * dx + dz * dz;
      const t = ((x - br.pa[0]) * dx + (z - br.pa[2]) * dz) / len2, overlap = BRIDGE_OVERLAP / Math.sqrt(len2);
      // Each end runs a little onto its island, so there is no gap to stall in where deck meets ground.
      if (t < -overlap || t > 1 + overlap) continue;
      const px = br.pa[0] + dx * t, pz = br.pa[2] + dz * t;
      if (Math.hypot(x - px, z - pz) < br.w / 2 - 0.45) return br.pa[1] + (br.pb[1] - br.pa[1]) * THREE.MathUtils.clamp(t, 0, 1);
    }
    return null;
  };
  const islandAt = (x: number, z: number, pad: number) => walk.find((i) => Math.hypot(x - i.at[0], z - i.at[2]) < i.r - pad);
  const canStandAt = (x: number, z: number) => (!!islandAt(x, z, 1.15) || onBridge(x, z) !== null) && !obstacles.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r);
  const groundHeightAt = (x: number, z: number) => { const i = islandAt(x, z, 0); if (i) return i.at[1]; return onBridge(x, z) ?? 0; };
  return { canStandAt, groundHeightAt };
}

/* ───────────── People (the existing explorer, in different outfits) ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#d4a017", "#a67c0e"], ["#7c2d12", "#5a1f0c"], ["#6b7280", "#4b5563"]];
const TOPS = ["hoodie", "tshirt", "jumper", "polo", "jacket"] as const;
const BOTTOMS = ["joggers", "shorts", "jeans", "trackpants", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const SHIRTS = ["#8b5cf6", "#38bdf8", "#f472b6", "#fbbf24", "#34d399", "#6366f1", "#fb7185", "#f97316"];

/** A citizen's look, from their number (also Nova, the villager in the realm quests). */
export function citizenOutfit(n: number): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  return { ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length], shirt: SHIRTS[n % SHIRTS.length], shirtTrim: "#ffffff", pants: ["#1e1b4b", "#1e3a8a", "#374151", "#4c1d95"][n % 4], hat: n % 5 === 0 ? "cap" : n % 7 === 0 ? "beanie" : "none", hatColor: SHIRTS[(n + 3) % SHIRTS.length] };
}

type Person = { n: number; island: number; mode: "ring" | "bridge" | "idle"; c?: V3; r?: number; a?: V3; b?: V3; speed: number; offset: number; at?: V3; face?: number };

/** iPad budget: each explorer is ~35 draw calls, so only the few nearest the camera are drawn. */
const CITIZEN_DRAW_RANGE = 25, CITIZEN_DRAW_MAX = 2;
type CitizenSlots = { dist: Float32Array; drawn: Uint8Array };

function Citizen({ p, index, visible, slotsRef }: { p: Person; index: number; visible: boolean; slotsRef: React.RefObject<CitizenSlots | null> }) {
  const group = useRef<THREE.Group>(null);
  const moving = useRef(p.mode !== "idle");
  const look = useMemo(() => citizenOutfit(p.n), [p.n]);
  useFrame(({ clock, camera }) => {
    const g = group.current, slots = slotsRef.current; if (!g || !slots) return;
    // Hidden while the Fog still covers their island or while in front of the explorer; otherwise drawn only when among the nearest few.
    slots.dist[index] = visible && !blocksFollowView(camera.position, g.position) ? camera.position.distanceToSquared(g.position) : Infinity;
    g.visible = visible && slots.drawn[index] === 1;
    if (!visible) return; // keep walking while hidden, so the distance stays true
    const t = clock.elapsedTime * p.speed + p.offset;
    if (p.mode === "ring" && p.c && p.r) {
      const a = t / p.r;
      g.position.set(p.c[0] + Math.cos(a) * p.r, p.c[1] + 0.73, p.c[2] + Math.sin(a) * p.r);
      g.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(p.speed), Math.cos(a) * Math.sign(p.speed));
    } else if (p.mode === "bridge" && p.a && p.b) {
      const len = Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]), u = ((Math.abs(t) % (2 * len)) + 2 * len) % (2 * len), f = u < len ? u / len : 2 - u / len;
      g.position.set(p.a[0] + (p.b[0] - p.a[0]) * f + (u < len ? 0.9 : -0.9) * Math.cos(Math.atan2(p.b[2] - p.a[2], p.b[0] - p.a[0]) + Math.PI / 2), p.a[1] + (p.b[1] - p.a[1]) * f + 0.73, p.a[2] + (p.b[2] - p.a[2]) * f + (u < len ? 0.9 : -0.9) * Math.sin(Math.atan2(p.b[2] - p.a[2], p.b[0] - p.a[0]) + Math.PI / 2));
      g.rotation.y = Math.atan2(p.b[0] - p.a[0], p.b[2] - p.a[2]) + (u < len ? 0 : Math.PI);
    } else if (p.at) {
      g.position.set(p.at[0], p.at[1] + 0.73 + Math.max(0, Math.sin(clock.elapsedTime * 2.4 + p.n)) * (p.n % 4 === 0 ? 0.35 : 0), p.at[2]);
      g.rotation.y = (p.face ?? 0) + Math.sin(clock.elapsedTime * 0.4 + p.n) * 0.3;
    }
  });
  return (
    <group ref={group}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={moving} /></group>
    </group>
  );
}

function Citizens({ s, L, open }: { s: Spec; L: Layout; open: (island: number) => boolean }) {
  const people = useMemo(() => {
    const out: Person[] = [];
    const walkable = L.islands.map((isl, i) => ({ isl, i })).filter(({ isl }) => isl.kind === "plaza" || isl.kind === "district" || isl.kind === "mid" || isl.kind === "hamlet");
    const nWalk = Math.round(s.citizens * 0.5), nBridge = s.trail ? 0 : Math.round(s.citizens * 0.25);
    for (let q = 0; q < nWalk; q++) {
      const pick = q % 3 === 0 || s.trail ? walkable[0] : walkable[q % walkable.length];
      const rr = pick.isl.kind === "plaza" ? pick.isl.r * 0.55 : pick.isl.kind === "hamlet" ? pick.isl.r * 0.45 : pick.isl.r * 0.62;
      out.push({ n: q, island: pick.i, mode: "ring", c: pick.isl.at, r: rr + (hash01(q, 231) - 0.5) * 1.6, speed: (1.2 + hash01(q, 232) * 0.6) * (q % 2 ? 1 : -1), offset: hash01(q, 233) * 100 });
    }
    for (let q = 0; q < nBridge && L.bridges.length; q++) {
      const br = L.bridges[q % L.bridges.length];
      out.push({ n: 100 + q, island: br.b, mode: "bridge", a: br.pa, b: br.pb, speed: 1.3 + hash01(q, 234) * 0.5, offset: hash01(q, 235) * 200 });
    }
    // People standing round the Star Well and at each landmark.
    const idleN = Math.max(3, s.citizens - nWalk - nBridge);
    for (let q = 0; q < idleN; q++) {
      const onPlaza = q < Math.ceil(idleN * 0.6) || s.trail;
      const isl = onPlaza ? L.islands[0] : L.islands.filter((i) => i.kind === "district")[q % 4];
      const idx = L.islands.indexOf(isl), a = (q / idleN) * Math.PI * 2 * 3 + 0.4, rr = onPlaza ? 4.6 : 6.3;
      if (onPlaza && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.5) continue;
      out.push({ n: 200 + q, island: idx, mode: "idle", at: [isl.at[0] + Math.cos(a) * rr, isl.at[1], isl.at[2] + Math.sin(a) * rr], face: Math.atan2(-Math.cos(a), -Math.sin(a)), speed: 0, offset: 0 });
    }
    return out;
  }, [s, L]);
  const slotsRef = useRef<CitizenSlots>(null);
  useFrame(() => {
    const n = people.length;
    if (!slotsRef.current || slotsRef.current.dist.length !== n) slotsRef.current = { dist: new Float32Array(n).fill(Infinity), drawn: new Uint8Array(n) };
    // The nearest few in range; anyone right up against the camera steps out of view rather than being walked through.
    pickNearestDrawn(slotsRef.current.dist, slotsRef.current.drawn, CITIZEN_DRAW_MAX, CAMERA_CLEARANCE.person, CITIZEN_DRAW_RANGE);
  });
  return <>{people.map((p, k) => <Citizen key={p.n} p={p} index={k} slotsRef={slotsRef} visible={open(p.island) && (p.mode !== "bridge" || open(L.bridges.find((b) => b.pa === p.a)?.a ?? 0))} />)}</>;
}

/* ───────────── Lights ───────────── */

export function StarLights({ cleared }: { cleared: number }) {
  const fogColour = useMemo(() => new THREE.Color(), []), clear = useMemo(() => new THREE.Color("#2e2a68"), []);
  const shown = useRef(cleared);
  useFrame(({ scene }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, cleared, 2, delta);
    fogColour.set("#3a1b70").lerp(clear, shown.current);
    if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(fogColour); scene.fog.far = 420 + shown.current * 260; }
  });
  return (
    <>
      <fog attach="fog" args={["#2e2a68", 110, 600]} />
      <hemisphereLight args={["#c3cdff", "#3a2a5e", 0.95]} />
      <ambientLight intensity={0.3} color="#d8d0ff" />
      <directionalLight position={[-50, 80, 40]} intensity={1.25} color="#e6ecff" />
      <directionalLight position={[40, 25, -60]} intensity={0.55} color="#ffb8e0" />
      <pointLight position={[0, 5, 0]} color="#ffcf80" intensity={90} distance={34} decay={1.6} />
    </>
  );
}

/* ───────────── The whole Starpath for a level ───────────── */

export function StarpathLevel({ level, data, progress, shattering, found, onFind, standAt, onTapStone, playerRef, route }: {
  level: StarLevel; data: ReturnType<typeof useLevel>; progress: StarProgress; route: V3[]; shattering: boolean; found: boolean[]; onFind: (i: number) => void;
  standAt: number; onTapStone: (i: number, state: StoneState) => void; playerRef?: React.MutableRefObject<{ x: number; z: number }>;
}) {
  const { s, layout: L, geos } = data;
  const mats = starMaterials();
  const districts = useMemo(() => districtsFor(level), [level]);
  const { districts: gateLooks, restored, stones, weeksCleared: weeks, currentWeek, goal, victory } = progress;
  const cleared = victory ? 1 : (weeks / WEEKS) * 0.85;
  const toFinale = goal === "finale" || victory;
  const distIslands = L.islands.filter((i) => i.kind === "district");
  const open = (island: number) => {
    const isl = L.islands[island];
    if (isl.kind === "plaza") return true;
    if (isl.kind === "district") return gateLooks[isl.d ?? 0] !== "locked";
    if (isl.kind === "mid") return weeks >= 3 || victory || gateLooks.slice(2).some((look) => look !== "locked");
    if (isl.kind === "dock") return true;
    if (isl.kind === "hamlet" && isl.parent != null) return open(isl.parent);
    return victory;
  };
  // Where the Fog bank begins: just past the furthest open place.
  const finaleZ = L.finale.at[2];
  let front: number;
  const lastOpenStone = Math.max(0, stones.findLastIndex((stone) => stone !== "locked"));
  if (s.trail) front = toFinale ? finaleZ + 4 : L.stones[lastOpenStone][2] - 7;
  else if (toFinale) front = finaleZ + L.finale.r * 0.3;
  else front = Math.min(-L.islands[0].r, ...distIslands.filter((i) => gateLooks[i.d ?? 0] !== "locked").map((i) => i.at[2] - i.r - 2));
  const spots = useMemo(() => L.islands.filter((i) => i.kind !== "decor").map((i) => ({ x: i.at[0], z: i.at[2], r: i.r * 0.8, y: i.at[1] })), [L]);
  const prismSpots = useMemo(() => L.islands.filter((i) => i.kind === "hamlet" || i.kind === "decor").slice(0, 12).map((i) => [i.at[0], i.at[1] + 22 + (i.r % 3) * 3, i.at[2]] as V3), [L]);
  const puffs = useMemo(() => L.islands.map((i) => ({ x: i.at[0], z: i.at[2], r: i.r * 1.3 })), [L]);
  // The Fog covers every island at the start and thins island by island; a few wisps stay until the post-test is passed.
  const wisp = victory ? 0 : 0.14;
  const fogOf = (idx: number): number => {
    const isl = L.islands[idx];
    if (isl.kind === "plaza" || isl.kind === "dock") return weeks === 0 ? 1 : wisp * 1.5;
    if (isl.kind === "district") { const d = isl.d ?? 0, st = gateLooks[d]; return st === "completed" ? wisp : st === "current" ? 0.8 - restored[d] * 0.5 : 1; }
    if (isl.kind === "mid") return weeks >= 4 || victory ? wisp : 1 - weeks / 8;
    if (isl.kind === "hamlet" && isl.parent != null) return fogOf(isl.parent);
    if (isl.kind === "finale") return victory ? 0 : 1 - (weeks / WEEKS) * 0.55;
    return victory ? 0 : 0.9 - (weeks / WEEKS) * 0.65;
  };
  // Island fog in two draw calls: the walkable islands, and the skyline (decor) islands with bigger puffs.
  const { fogNear, fogNearIdx, fogFar, fogFarIdx } = useMemo(() => {
    const group = (k: number) => { const isl = L.islands[k], big = isl.kind === "finale" || isl.kind === "district", decor = isl.kind === "decor"; return { at: [isl.at[0], isl.at[1] - 1.5, isl.at[2]] as V3, radius: isl.r + (decor ? 6 : 3), height: big ? 22 : 14, count: decor ? 50 : big ? 130 : isl.kind === "plaza" ? 240 : 80, seed: k + 3 }; };
    const nearIdx = L.islands.map((_, k) => k).filter((k) => L.islands[k].kind !== "decor"), farIdx = L.islands.map((_, k) => k).filter((k) => L.islands[k].kind === "decor");
    return { fogNear: nearIdx.map(group), fogNearIdx: nearIdx, fogFar: farIdx.map(group), fogFarIdx: farIdx };
  }, [L]);
  const arms = useMemo<SignArm[]>(() => {
    if (s.trail) return [];
    const out: SignArm[] = districts.map((d, i) => ({ weeks: `WEEKS ${d.weeks[0]}–${d.weeks[1]}`, name: d.name, state: gateLooks[i], colour: d.colour, toward: L.gates[i].at }));
    out.push({ weeks: "POST-TEST", name: "Star Citadel", state: victory ? "completed" : goal === "finale" ? "current" : "locked", colour: "#c084fc", toward: L.finale.at });
    return out;
  }, [s.trail, districts, gateLooks, goal, victory, L]);
  useFrame(() => {
    if (!playerRef) return;
    L.pickups.forEach((p, i) => { if (!found[i] && Math.hypot(playerRef.current.x - p[0], playerRef.current.z - p[2]) < 2) onFind(i); });
  });
  return (
    <>
      <StarSky fog={1 - cleared} aurora={s.aurora} />
      {s.trail ? null : <CameraObstacleColumns columns={data.cameraColumns} />}
      <StarLights cleared={cleared} />
      <CloudSea fog={1 - cleared} />
      <CloudPuffs spots={puffs} opacity={s.trail ? 0.22 : 0.38} />
      <Constellations fog={1 - cleared} />
      <ShootingStars count={2 + Math.ceil(s.g / 2)} />
      <FloatingRocks count={24 + s.g * 6} centreZ={s.trail ? -40 : -75 * s.k} rMin={s.trail ? 75 : 175 * s.k} rMax={s.trail ? 170 : 300 * s.k} />
      <SkySkiffs count={s.skiffs} centre={[0, 0, s.trail ? -40 : -75 * s.k]} radius={s.trail ? 55 : 95 * s.k} />
      <StarMotes spots={spots} count={120 + s.g * 30} />
      <Planets />
      <SkyTramCabins lines={L.trams} height={13 + s.g} />
      <SkyLanterns spots={spots} count={18 + s.g * 6} />
      <StarFalls spots={puffs.map((p, i) => ({ ...p, r: p.r / 1.3, y: L.islands[i].at[1] }))} count={180 + s.g * 40} />
      {L.pads.map((p, k) => <MoonPad key={k} at={p} />)}
      {s.g >= 5 ? <FloatingPrisms spots={prismSpots} /> : null}
      <StarTiles at={[0, 0, 0]} radius={L.islands[0].r * 0.55} count={Math.round(L.islands[0].r * 1.2)} playerRef={playerRef} />
      <Baked geos={geos} mats={mats} />
      <StarWell at={[0, 0, 0]} grand={s.armillary} />
      <Citizens s={s} L={L} open={open} />

      {s.trail ? (
        <>
          {L.stones.map((at, k) => <StarStone key={k} at={at} week={k + 1} state={stones[k]} glass={s.g > 0} onTap={() => onTapStone(k, stones[k])} />)}
          <TapAvatar target={[L.stones[standAt][0], L.stones[standAt][1] + 0.28, L.stones[standAt][2]]} />
        </>
      ) : (
        <>
          {districts.map((d, i) => {
            const isl = distIslands[i], gate = L.gates[i], state = gateLooks[i], p = restored[i];
            return (
              <group key={d.id}>
                <group position={gate.at} rotation={[0, gate.ry, 0]}>
                  <StarGate colour={d.colour} state={state} />
                  <GateBanner name={d.name} weeks={d.weeks} state={state} colour={d.colour} />
                </group>
                <IslandStatus at={isl.at} r={isl.r} state={state} colour={d.colour} />
                {goal === i ? <WeekBeacon at={isl.at} colour={d.colour} title={`WEEK ${currentWeek}`} sub={d.name.toUpperCase()} height={24 + s.g} /> : null}
                {i === 0 ? <ShapeOrbit at={isl.at} p={p} /> : i === 1 ? <StarMap at={isl.at} p={p} face={Math.PI / 2} /> : i === 2 ? <SymmetryFountain at={isl.at} p={p} /> : <CompassSundial at={isl.at} p={p} />}
              </group>
            );
          })}
          <Beacon at={L.beacon} top={(12.4 + s.g * 1.6) * 1.15} />
          <WeekSignpost at={L.signpost} arms={arms} />
          {route.length ? <StarTrail points={route} colour={goal === "finale" ? "#d8b4fe" : stateColour("current", districts[goal as number].colour)} /> : null}
          {goal === "finale" ? <WeekBeacon at={L.finale.at} colour="#d8b4fe" title="POST-TEST" sub="CLEAR THE LAST OF THE FOG" height={(s.finale === "dome" ? 70 : 50) * s.finaleScale * 0.75} /> : null}
        </>
      )}
      {L.pickups.map((p, i) => <LostShape key={i} at={p} kind={i} collected={found[i]} onCollect={() => onFind(i)} />)}
      <LostShapeGlows spots={L.pickups} found={found} />

      <StarCitadel at={L.finale.at} kind={s.finale} scale={s.finaleScale} lit={victory ? 1 : 0} />
      <group position={[L.finale.at[0], L.finale.at[1] + (s.finale === "crystal" ? 6 : 10) * s.finaleScale, L.finale.at[2]]} scale={s.trail ? 2 : 3.2}>
        <StrongholdSeal at={[0, 0, 0]} strength={1 - (Math.min(weeks, WEEKS) / WEEKS) * 0.8} shattering={shattering} recovered={victory && !shattering} colour="#a463ff" />
      </group>
      <FogGuardian at={[L.finale.at[0], L.finale.at[1] + (s.trail ? 22 : 40), L.finale.at[2]]} strength={1 - weeks / WEEKS} defeated={victory} />
      <FogField groups={fogNear} densities={fogNearIdx.map(fogOf)} size={13} max={s.trail ? 0.3 : 0.42} />
      <FogField groups={fogFar} densities={fogFarIdx.map(fogOf)} size={s.trail ? 14 : 22} max={s.trail ? 0.3 : 0.42} />
      <FogBank fromZ={-L.islands[0].r} toZ={finaleZ - L.finale.r - 30} front={front} halfWidth={s.trail ? 70 : 135 * s.k} cleared={victory} max={s.trail ? 0.1 : 0.3} />
    </>
  );
}
