"use client";
// The whole Statistica valley for one level, built from the kit, the terrain,
// the landmarks and the Fog. Static things are merged into a few meshes; moving life is instanced.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import type { CameraColumn } from "@/components/world3d/CameraObstacle";
import { packCameraPosts, type CameraPosts } from "@/lib/world3d/camera-obstacles";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { TapAvatar } from "@/components/world3d/nexus-v2/NexusWorlds";
import { hash01 } from "@/components/world3d/three-build-utils";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { personInView } from "@/lib/world3d/camera-clearance";
import { BakedShadows, Birds, Butterflies, KitClock, KitMeshes, Pennant, ST, Sparkles, StatLights, StatSky, type Kit } from "./StatKit";
import { archBridge, boulder, cottage, finial, hall, lampPost, lantern, leafArch, ledgePlatform, pavilion, plankBridge, pointOn, polyLength, reeds, shrub, skyBridge, spire, stairway, terraceWall, tree, treeCameraPosts, urn, type TreeKind } from "./StatBuild";
import { Gorge, GorgeMist, Waterfalls, cliffFlora, riverGeometry } from "./StatTerrain";
import { Beacon, FogGuardian, FogOfForgetting, GuidePath, LostDataPiece, type FogZone } from "./StatFog";
import { DriftingLeaves, LeapingFish } from "./StatLife";
import { CrystalColumns, DistrictGate, GreatHall, LeafBoat, StarDome, TallyWall, TrailStone, WaterWheel } from "./StatLandmarks";
import {
  BASTION, CHART_POOL, DAIS, DISTRICTS, FINALE_AT, ISLAND, ISLAND_BRIDGE, LEDGES, LEVEL_SPECS, LOST_DATA, RIVER_HALF, SITES, SKY_BRIDGES, SPAWN, TRAIL6, TRAIL_FINDS, WATER_Y, WEEKS,
  bridgeDeck, bridgesFor, arrivalFor, fallsFor, valleyProgressFromWeeks, groundAt, ledgeWidth, springsFor, landHeight, makePhysics, pathDist, pathsFor, riverX, terrainFor, wallDist, wallPoint,
  type Box2, type Fall, type Physics, type Spring, type Ledge, type Path, type Site, type Spec, type StatLevel, type Terrain, type V3,
  type GateLook, type StoneLook, type ValleyProgress,
} from "./StatLayout";

const font = "ui-rounded, system-ui, sans-serif";
const GATE_SIGN: Record<GateLook, string> = { completed: "RESTORED ✓", current: "OPEN NOW", available: "OPEN", locked: "🔒 IN THE FOG" };

/* ───────────── The plan for a level (computed once per level) ───────────── */

/** A tree on the valley floor; `undergrowth` trees get a shrub or boulder beside them now and then. */
type TreeSpot = { x: number; y: number; z: number; kind: TreeKind; size: number; seed: number; lanterns: number; undergrowth: boolean };

export type Plan = {
  s: Spec; terrain: Terrain; falls: Fall[]; springs: Spring[]; paths: Path[]; sites: Site[]; ledges: Ledge[]; physics: ReturnType<typeof makePhysics>;
  /** The valley-floor trees (scattered, the Data Groves and the Lantern Glade), placed once so the camera's stand-ins match. */
  trees: TreeSpot[];
  cameraColumns: CameraColumn[];
  /** The follow camera's stand-ins for the trees: too many to tag one by one, so packed as upright posts. */
  cameraPosts: CameraPosts;
  landmarks: { tally: { at: V3; ry: number }; wheel: { at: V3; ry: number } };
};

/** Rough heights for the follow camera's stand-in boxes: a storey, a roof, the observatory and the Great Hall at scale 1. */
const STOREY_H = 3.4, ROOF_H = 3.5, OBSERVATORY_H = 16, GREAT_HALL_H = 18;

export function planFor(level: StatLevel): Plan {
  const s = LEVEL_SPECS[level], terrain = terrainFor(s), falls = fallsFor(s), springs = springsFor(s), paths = pathsFor(s);
  const sites = SITES.filter((v) => v.tier <= s.tier), ledges = LEDGES.filter((v) => v.tier <= s.tier);
  const [tx, tz] = wallPoint(-1, -40, 2.4), tally = { at: [tx, groundAt(terrain, tx + 3, tz), tz] as V3, ry: Math.PI / 2 };
  const wheel = { at: [riverX(-46) - RIVER_HALF + 1.4, WATER_Y - 0.3, -46] as V3, ry: Math.PI / 2 };
  const boxes: Box2[] = [{ x: tx + 0.6, z: tz, ry: Math.PI / 2, w: 15, d: 3.2 }];
  const circles: [number, number, number][] = [];
  // The follow camera's stand-ins for the buildings (the valley is merged into a few big meshes).
  const cameraColumns: CameraColumn[] = [];
  const column = (x: number, z: number, w: number, d: number, h: number, ry = 0, y = groundAt(terrain, x, z)) => cameraColumns.push({ x, z, w, d, h, ry, y });
  sites.forEach((v) => {
    // Sites on a cliff shelf carry their own floor height.
    const y = v.y || groundAt(terrain, v.x, v.z);
    if (v.kind === "hall") {
      boxes.push({ x: v.x + Math.sin(v.ry) * 0.9, z: v.z + Math.cos(v.ry) * 0.9, ry: v.ry, w: v.w + 1.4, d: v.d + 3 });
      column(v.x, v.z, v.w, v.d, v.storeys * STOREY_H + ROOF_H, v.ry, y);
    } else if (v.kind === "house") {
      boxes.push({ x: v.x, z: v.z, ry: v.ry, w: v.w + 0.8, d: v.d + 0.8 });
      column(v.x, v.z, v.w, v.d, STOREY_H + ROOF_H, v.ry, y);
    } else if (v.kind === "pavilion") circles.push([v.x, v.z, v.r + 1.3]);
    else {
      circles.push([v.x, v.z, v.r * 1.9 + 0.3]);
      column(v.x, v.z, v.r * 1.6, v.r * 1.6, v.h, 0, y);
    }
  });
  const dome = DISTRICTS[2].centre;
  circles.push([dome[0], dome[2], 7.6]);
  column(dome[0], dome[2], 11, 11, OBSERVATORY_H);
  // The Great Hall: the nave, its wings and the two front spires (all scaled with the level).
  const sc = s.hallScale, [fx, , fz] = FINALE_AT;
  boxes.push({ x: fx, z: fz - 4 * sc, ry: 0, w: 17 * sc, d: 21 * sc });
  column(fx, fz - 4 * sc, 17 * sc, 21 * sc, GREAT_HALL_H * sc);
  if (s.tier >= 2) boxes.push({ x: fx - 12 * sc, z: fz - 6 * sc, ry: 0, w: 9 * sc, d: 11 * sc });
  if (s.tier >= 3) boxes.push({ x: fx + 12 * sc, z: fz - 6 * sc, ry: 0, w: 9 * sc, d: 11 * sc });
  [-1, 1].forEach((q) => circles.push([fx + q * 9 * sc, fz + 3 * sc, 3 * sc]));
  [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach((i) => circles.push([CHART_POOL.x + i * 2.3 * Math.cos(-0.5), CHART_POOL.z - i * 2.3 * Math.sin(-0.5), 1.1]));
  DISTRICTS.forEach((d) => [-1, 1].forEach((q) => circles.push([d.gate[0] + q * 3.2 * Math.cos(d.gateRy), d.gate[2] - q * 3.2 * Math.sin(d.gateRy), 0.8])));
  const physics = makePhysics(s, terrain, boxes, circles);
  const trees = [...floorTrees(s, terrain, paths, sites, physics), ...gladeTrees(s, terrain)];
  const cameraPosts = packCameraPosts(trees.flatMap((t) => treeCameraPosts(t.x, t.y, t.z, t.kind, t.size)));
  return { s, terrain, falls, springs, paths, sites, ledges, physics, trees, cameraColumns, cameraPosts, landmarks: { tally, wheel } };
}

/* ───────────── Static valley dressing ───────────── */

/** A strip of flagstones draped over the ground along a path, with edge stones and lamp posts. */
function pathStrip(k: Kit, p: Path, height: (x: number, z: number) => number, seed: number) {
  const len = polyLength(p.pts), n = Math.max(2, Math.ceil(len / 1.2));
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, z] = pointOn(p.pts, i / n), [x2, z2] = pointOn(p.pts, Math.min(1, (i + 0.5) / n)), [x0, z0] = pointOn(p.pts, Math.max(0, (i - 0.5) / n));
    const dx = x2 - x0, dz = z2 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    [-1, 1].forEach((sd) => { const px = x + nx * sd * p.w / 2, pz = z + nz * sd * p.w / 2; pos.push(px, height(px, pz) + 0.2, pz); });
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); /* counter-clockwise seen from above, so the top face renders */ }
    if (i % 2 === 0) [-1, 1].forEach((sd) => { const px = x + nx * sd * (p.w / 2 + 0.1), pz = z + nz * sd * (p.w / 2 + 0.1); k.box("stone", [0.28, 0.3, 2.45], [px, height(px, pz) + 0.12, pz], hash01(i * 2 + sd + seed, 3) > 0.5 ? "#b9b3a6" : "#a7a194", Math.atan2(dx, dz)); });
    if (i % 13 === 6) { const sd = (i / 13) % 2 ? 1 : -1, px = x + nx * sd * (p.w / 2 + 0.9), pz = z + nz * sd * (p.w / 2 + 0.9); if (wallDist(px, pz) > 2 && Math.abs(px - riverX(pz)) > RIVER_HALF + 0.5) lampPost(k, px, pz, height(px, pz), Math.atan2(-nx * sd, -nz * sd) - Math.PI / 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  k.geo("flag", g, [0, 0, 0], "#ffffff");
}

function riverDressing(k: Kit, plan: Plan) {
  const t = plan.terrain;
  riverGeometry(t.pools).forEach((g) => k.geo("water", g, [0, 0, 0], "#ffffff"));
  // Pebbly banks, boulders in the stream, reeds, and stepping stones.
  for (let z = -218; z < 120; z += 2.2) {
    const x = riverX(z);
    [-1, 1].forEach((sd) => {
      const n = Math.round(z * 10) + sd;
      if (hash01(n, 1) > 0.45) boulder(k, x + sd * (RIVER_HALF + 0.4 + hash01(n, 2) * 1.6), -0.6, z + hash01(n, 3) * 2, 0.35 + hash01(n, 4) * 0.5, n, false);
      if (hash01(n, 5) > 0.72) { const rx = x + sd * (RIVER_HALF + 1.6 + hash01(n, 6) * 1.2); if (pathDist(plan.paths, rx, z) > 1.5) reeds(k, rx, groundAt(t, rx, z) - 0.1, z, n); }
    });
    if (hash01(Math.round(z * 10), 7) > 0.86) boulder(k, x + (hash01(Math.round(z * 10), 8) - 0.5) * RIVER_HALF * 1.4, -1.1, z, 0.9 + hash01(Math.round(z * 10), 9), Math.round(z), true);
  }
  // Rocky island with its plank footbridge.
  for (let r = 0; r < 10; r++) { const a = (r / 10) * Math.PI * 2; boulder(k, ISLAND.x + Math.cos(a) * (ISLAND.r + 0.3), -0.4, ISLAND.z + Math.sin(a) * (ISLAND.r + 0.3), 0.8 + hash01(r, 11) * 0.6, r + 40, r % 3 === 0); }
  plankBridge(k, ISLAND_BRIDGE.x0, ISLAND_BRIDGE.x1, ISLAND_BRIDGE.z, ISLAND_BRIDGE.half, 0.5);
  // Pool rims of tumbled rock.
  t.pools.forEach((p, i) => { for (let r = 0; r < 12; r++) { const a = (r / 12) * Math.PI * 2 + i; if (hash01(r + i * 20, 12) > 0.35) boulder(k, p.x + Math.cos(a) * (p.r + 0.8), -0.5, p.z + Math.sin(a) * (p.r + 0.8), 0.6 + hash01(r + i * 20, 13) * 0.9, r + i * 20, true); } });
  bridgesFor(plan.s).forEach((b, i) => archBridge(k, b.x0, b.x1, b.z, b.half, (x) => bridgeDeck(b, x), i));
}

function shelvesAndStairs(k: Kit, plan: Plan) {
  const t = plan.terrain;
  t.shelves.forEach((s, si) => {
    const ramp = t.ramps.find((r) => r.side === s.side && r.hB === s.h), gap = ramp ? [Math.min(ramp.zB - 1.5, ramp.zB + 4), Math.max(ramp.zB - 1.5, ramp.zB + 4)] : [0, 0];
    const front: [number, number][] = [];
    for (let z = s.z0; z <= s.z1 + 0.01; z += (s.z1 - s.z0) / Math.ceil((s.z1 - s.z0) / 4)) front.push(wallPoint(s.side, z, s.w + 0.3));
    front.slice(1).forEach((b, i) => {
      const a = front[i];
      if (s.h <= 10) terraceWall(k, a, b, s.h, si);
      else for (let q = 0; q <= 1; q += 0.25) { const x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q; if (z > gap[0] && z < gap[1]) continue; k.cyl("stone", 0.06, 0.09, 0.9, [x, s.h + 0.45, z], "#f4efe5", 5); }
      if (s.h > 10 && !(a[1] > gap[0] && a[1] < gap[1])) k.beam("stone", [a[0], s.h + 0.95, a[1]], [b[0], s.h + 0.95, b[1]], 0.08, "#f4efe5", 5);
    });
    // Lantern trees on every shelf.
    for (let q = 0; q < 3; q++) { const [x, z] = wallPoint(s.side, s.z0 + 3 + q * ((s.z1 - s.z0 - 6) / 2), 2.5); if (q !== 1 || s.h <= 10) tree(k, x, s.h, z, (["autumn", "birch", "pine"] as TreeKind[])[(q + si) % 3], 0.85, si * 10 + q, 2); }
  });
  t.ramps.forEach((r, i) => {
    const e = (r.eIn + r.eOut) / 2, len = Math.abs(r.zB - r.zA) * 1.05;
    stairway(k, (u) => { const z = r.zA + (r.zB - r.zA) * u, [x] = wallPoint(r.side, z, e); return { x, z, y: r.hA + (r.hB - r.hA) * u }; }, len, r.eOut - r.eIn, i * 7);
  });
  t.rectRamps.forEach((r, i) => stairway(k, (u) => ({ x: (r.x0 + r.x1) / 2, z: r.zA + (r.zB - r.zA) * u, y: r.hA + (r.hB - r.hA) * u }), Math.abs(r.zB - r.zA), r.x1 - r.x0, 50 + i));
  // The dais under the Great Hall: a stone platform ringed with a balustrade.
  t.pads.forEach((p) => {
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2, x = p.x + Math.cos(ang) * (p.r + 0.3), z = p.z + Math.sin(ang) * (p.r + 0.3);
      if (z > p.z + p.r - 3 && Math.abs(x - (t.rectRamps[0].x0 + t.rectRamps[0].x1) / 2) < 3.4) continue;
      k.cyl("stone", 0.07, 0.1, 0.9, [x, p.h + 0.45, z], "#f4efe5", 5);
      if (a % 4 === 0) k.cyl("stone", 0.22, 0.22, 1.2, [x, p.h + 0.6, z], "#efe9dc", 8);
    }
    k.cyl("flag", p.r - 0.2, p.r, 0.12, [p.x, p.h + 0.02, p.z], "#ffffff", 48);
  });
}

function buildSites(k: Kit, plan: Plan) {
  const lite = plan.s.tier >= 5;
  plan.sites.forEach((v) => {
    if (v.kind === "hall") hall(k, v.x, v.y, v.z, v.ry, v.w, v.d, v.storeys, v.seed, { balcony: v.balcony, tower: v.tower, lite });
    else if (v.kind === "pavilion") pavilion(k, v.x, v.y, v.z, v.r, v.seed);
    else if (v.kind === "spire") spire(k, v.x, v.y, v.z, v.h, v.r, v.seed);
    else cottage(k, v.x, v.y, v.z, v.ry, v.w, v.d, v.seed);
    // A little garden: urns and a lantern tree beside every building on the valley floor.
    if (v.kind !== "spire") { const a = v.seed * 1.7, r = v.kind === "pavilion" ? v.r + 3.2 : 9; const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (wallDist(x, z) > 4 && Math.abs(x - riverX(z)) > RIVER_HALF + 2 && pathDist(plan.paths, x, z) > 1.2) urn(k, x, groundAt(plan.terrain, x, z), z, v.seed); }
  });
  plan.ledges.forEach((l, i) => {
    const [x, z] = wallPoint(l.side, l.z, -0.8), ry = l.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    k.at(x, l.y, z, ry, () => {
      const w = ledgeWidth(l), d = l.kind === "hall" ? 12 : l.size * 2.6 + 5;
      ledgePlatform(k, w, d);
      if (l.kind === "hall") hall(k, 0, 0, d / 2 - 2.5, 0, l.size, 7, 2, 80 + i, { lite: true, balcony: false, tower: i % 2 === 0 });
      else if (l.kind === "pavilion") pavilion(k, 0, 0, d / 2 - 1, l.size, 90 + i);
      else spire(k, 0, 0, d / 2 - 1.2, 10 + l.size * 4, l.size, 95 + i, true);
      // Zig-zag cliff stair down from the ledge.
      for (let s = 0; s < 14; s++) k.box("stone", [1.4, 0.3, 1.1], [w / 2 + 0.5 + (s % 7) * 0.4 * (s < 7 ? 1 : -1) + (s >= 7 ? 2.8 : 0), -0.6 - s * 0.45, 0.2], "#e4ddcc");
    });
  });
  SKY_BRIDGES.filter((b) => b.tier <= plan.s.tier).forEach((b) => { const [xa] = wallPoint(-1, b.z, -1.5), [xb] = wallPoint(1, b.z, -1.5); skyBridge(k, xa, xb, b.z, b.y); });
}

/** Where the valley-floor trees stand: scattered over the floor, clear of paths, water, gates and buildings, plus the Data Groves. */
function floorTrees(s: Spec, t: Terrain, paths: Path[], sites: Site[], physics: Physics): TreeSpot[] {
  const arrive = arrivalFor(s), out: TreeSpot[] = [];
  const blocked = (x: number, z: number, pad: number) => {
    if (wallDist(x, z) < 3 + pad * 0.3) return true;
    if (Math.abs(x - riverX(z)) < RIVER_HALF + 2 + pad) return true;
    if (pathDist(paths, x, z) < 1 + pad) return true;
    if (!physics.canStandAt(x, z)) return true;
    if (t.ramps.some((r) => { const zl = Math.min(r.zA, r.zB) - 2, zh = Math.max(r.zA, r.zB) + 2, e = wallDist(x, z); return z > zl && z < zh && e > r.eIn - 2 && e < r.eOut + 2; })) return true;
    if (DISTRICTS.some((d) => Math.hypot(x - d.gate[0], z - d.gate[2]) < 6)) return true;
    if (Math.hypot(x - CHART_POOL.x, z - CHART_POOL.z) < CHART_POOL.r + 4) return true;
    if (Math.hypot(x - arrive.at[0], z - arrive.at[2]) < 10 || Math.hypot(x - arrive.at[0] - Math.sin(arrive.yaw) * 10, z - arrive.at[2] - Math.cos(arrive.yaw) * 10) < 7 || Math.hypot(x - SPAWN[0], z - SPAWN[2]) < 6) return true;
    return sites.some((v) => Math.hypot(x - v.x, z - v.z) < (v.kind === "hall" ? 11 : v.kind === "house" ? 6 : 5));
  };
  const count = 120 + s.tier * 15;
  for (let i = 0; i < count * 3 && i < 2000; i++) {
    const x = -48 + hash01(i, 61) * 96, z = -225 + hash01(i, 62) * 300;
    if (blocked(x, z, 1.4)) continue;
    const n = hash01(i, 63), nearWall = wallDist(x, z) < 12;
    const kind: TreeKind = nearWall ? (n < 0.6 ? "pine" : "birch") : (["autumn", "autumn", "maple", "birch", "pine", "willow"] as TreeKind[])[Math.floor(n * 6)];
    if (kind === "willow" && Math.abs(x - riverX(z)) > RIVER_HALF + 8) continue;
    out.push({ x, y: groundAt(t, x, z), z, kind, size: 0.85 + hash01(i, 64) * 0.55, seed: i, lanterns: kind === "autumn" && hash01(i, 65) > 0.6 ? 2 : 0, undergrowth: true });
  }
  // The Data Groves: a dense golden grove full of hanging lanterns.
  const g = DISTRICTS[0].centre;
  for (let i = 0; i < 26; i++) {
    const a = hash01(i, 71) * Math.PI * 2, r = 5 + Math.sqrt(hash01(i, 72)) * 14, x = g[0] + Math.cos(a) * r, z = g[2] + Math.sin(a) * r;
    if (blocked(x, z, 0.6)) continue;
    out.push({ x, y: groundAt(t, x, z), z, kind: i % 4 === 0 ? "birch" : "autumn", size: 1 + hash01(i, 73) * 0.4, seed: 300 + i, lanterns: 3, undergrowth: false });
  }
  return out;
}

/** Level 2 up, the Lantern Glade at the valley mouth: two pairs of lantern trees either side of the walk. */
const gladeX = (z: number) => -19 - (30 - z) * 0.08;
const GLADE_Z = [50, 42], GLADE_HALF = 5.2;
function gladeTrees(s: Spec, t: Terrain): TreeSpot[] {
  if (s.tier < 2) return [];
  return GLADE_Z.flatMap((z, i) => {
    const xl = gladeX(z) - GLADE_HALF, xr = gladeX(z) + GLADE_HALF;
    return [
      { x: xl, y: groundAt(t, xl, z), z, kind: i % 2 ? "maple" : "autumn", size: 1.1, seed: 700 + i, lanterns: 4, undergrowth: false },
      { x: xr, y: groundAt(t, xr, z), z, kind: i % 2 ? "autumn" : "birch", size: 1.05, seed: 710 + i, lanterns: 4, undergrowth: false },
    ];
  });
}

/** The valley-floor trees, with shrubs and boulders scattered among them. */
function nature(k: Kit, plan: Plan) {
  const t = plan.terrain;
  plan.trees.forEach(({ x, y, z, kind, size, seed, lanterns, undergrowth }) => {
    tree(k, x, y, z, kind, size, seed, lanterns);
    if (!undergrowth) return;
    if (hash01(seed, 66) > 0.5) shrub(k, x + 2.2, groundAt(t, x + 2.2, z + 1), z + 1, seed);
    if (hash01(seed, 67) > 0.8) boulder(k, x - 2, groundAt(t, x - 2, z), z - 1.5, 0.6 + hash01(seed, 68) * 0.8, seed);
  });
}

/** Cliff-top forest: dense pines in clumps with autumn crowns and grey outcrops, so the uplands read
 *  as wild woodland rather than lawn. */
function rimTrees(k: Kit, plan: Plan) {
  const wet = (side: number, z: number) => plan.falls.some((f) => f.side === side && Math.abs(f.z - z) < f.width + 4);
  for (let i = 0; i < 480; i++) {
    const side = (i % 2 ? 1 : -1) as -1 | 1, clump = Math.floor(i / 6), z = -270 + hash01(clump, 81) * 420 + (hash01(i, 85) - 0.5) * 14;
    const e = -8 - Math.pow(hash01(clump, 82), 1.3) * 66 - hash01(i, 86) * 8;
    if (e > -16 && wet(side, z)) continue;
    const [x] = wallPoint(side, z, e), y = landHeight(plan.terrain, x, z) - 0.5, n = hash01(i, 84);
    tree(k, x, y, z, n > 0.84 ? "autumn" : n > 0.76 ? "birch" : "pine", 1.3 + hash01(i, 83) * 1.4, 500 + i, 0, true);
    if (hash01(i, 87) > 0.86) boulder(k, x + 3, landHeight(plan.terrain, x + 3, z + 2) - 0.6, z + 2, 1.4 + hash01(i, 88) * 2.2, i, true);
  }
  // A ragged fringe of pines and grey outcrops right along the cliff lip.
  for (let i = 0; i < 200; i++) {
    const side = (i % 2 ? 1 : -1) as -1 | 1, z = -250 + (Math.floor(i / 2) / 100) * 360 + (hash01(i, 89) - 0.5) * 3, e = -7.5 - hash01(i, 90) * 8.5;
    if (wet(side, z)) continue;
    const [x] = wallPoint(side, z, e), y = landHeight(plan.terrain, x, z) - 0.5;
    if (hash01(i, 91) > 0.7) boulder(k, x, y, z, 1.6 + hash01(i, 92) * 2.4, i + 3000, true);
    else tree(k, x, y, z, hash01(i, 93) > 0.85 ? "autumn" : "pine", 1.1 + hash01(i, 94) * 1.2, 1600 + i, 0, true);
  }
}

/** What greets you at the valley mouth grows level by level, so every level arrives somewhere new. */
function arrival(k: Kit, plan: Plan) {
  const tier = plan.s.tier;
  // Level 2 up, the Lantern Glade: its lantern trees (built with the other floor trees) with garlands strung over the walk.
  if (tier >= 2) GLADE_Z.forEach((z) => {
    const xl = gladeX(z) - GLADE_HALF, xr = gladeX(z) + GLADE_HALF;
    for (let g = 0; g <= 8; g++) { const u = g / 8, gx = xl + (xr - xl) * u, gy = 5.2 - Math.sin(u * Math.PI) * 0.9; k.geo("glow", new THREE.OctahedronGeometry(0.13, 0), [gx, gy, z], g % 2 ? "#ffd27a" : "#ffb35c"); if (g) k.beam("metal", [xl + (xr - xl) * (u - 1 / 8), 5.2 - Math.sin((u - 1 / 8) * Math.PI) * 0.9 + 0.1, z], [gx, gy + 0.1, z], 0.015, ST.iron, 3); }
  });
  // Level 3 up, the Terraced Falls: stone basins stepping down under the broad east fall.
  if (tier >= 3) {
    const f = plan.falls.find((v) => v.side === 1 && v.z === 46);
    if (f) [0, 1, 2].forEach((b) => { const [x, z] = wallPoint(1, f.z, 1.5 + b * 1.6); k.geo("stone", new THREE.CylinderGeometry(5.2 - b * 0.9, 5.6 - b * 0.9, 0.7, 24), [x, 9 - b * 3.4, z], "#e8e1d2", [0, 0, 0], [0.55, 1, 1]); k.geo("water", new THREE.CircleGeometry(4.9 - b * 0.9, 24).rotateX(-Math.PI / 2), [x, 9.38 - b * 3.4, z], "#ffffff", [0, 0, 0], [0.55, 1, 1]); });
  }
  // Level 6, the Sanctuary Gate: a high leaf arch between the twin spires, hung with lanterns.
  if (tier >= 6) {
    const z = 26, xa = -24, xb = -13.2, mid = (xa + xb) / 2, span = xb - xa;
    k.at(mid, 14, z, 0, () => {
      k.box("stone", [span, 0.7, 1.2], [0, 0, 0], "#f3eee4");
      k.box("metal", [span, 0.08, 1.26], [0, 0.38, 0], ST.gold);
      leafArch(k, span - 1.2, -6.4, 7, "#faf6ee");
      leafArch(k, span - 3.4, -3.2, 9, "#faf6ee");
      for (let l = -2; l <= 2; l++) lantern(k, l * 1.9, -0.3, 0, 1.4 + Math.abs(l) * 0.35);
      k.at(0, 0.4, 0, 0, () => finial(k, 0, 2.4));
    });
  }
}

function ValleyStatic({ plan }: { plan: Plan }) {
  const h = plan.physics.groundHeightAt;
  return (
    <>
      <Gorge terrain={plan.terrain} falls={plan.falls} springs={plan.springs} />
      <KitMeshes name="river" build={(k) => { riverDressing(k, plan); plan.paths.forEach((p, i) => pathStrip(k, p, h, i * 31)); shelvesAndStairs(k, plan); }} />
      <KitMeshes name="sites" build={(k) => buildSites(k, plan)} />
      <KitMeshes name="nature" build={(k) => nature(k, plan)} />
      <KitMeshes name="arrival" build={(k) => arrival(k, plan)} />
      <KitMeshes name="rim" shadows={false} build={(k) => { rimTrees(k, plan); cliffFlora(k, plan.falls, plan.springs, plan.ledges, plan.s.tier); }} />
    </>
  );
}

/* ───────────── People (the existing explorer, in different outfits) ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#d4a017", "#a67c0e"], ["#7c2d12", "#5a1f0c"], ["#6b7280", "#4b5563"]];
const TOPS = ["hoodie", "tshirt", "jumper", "polo", "jacket"] as const;
const BOTTOMS = ["joggers", "shorts", "jeans", "trackpants", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const SHIRTS = ["#e85d63", "#79b85a", "#f2bc45", "#8b5cf6", "#59add1", "#ec4899", "#14b8a6", "#f97316"];
/** A citizen's look, from their number (also Dot, the villager in the realm quests). */
export function citizenOutfit(n: number): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  return { ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length], shirt: SHIRTS[n % SHIRTS.length], shirtTrim: "#ffffff", pants: ["#111827", "#1e3a8a", "#374151", "#78350f"][n % 4], hat: n % 5 === 0 ? "cap" : n % 7 === 0 ? "beanie" : "none", hatColor: SHIRTS[(n + 3) % SHIRTS.length] };
}

type Route = [number, number][];
/** Position along a route walked there and back; `ry` always faces the direction of travel. */
export function routeAt(r: Route, s: number) {
  const segs = r.slice(1).map((b, i) => Math.hypot(b[0] - r[i][0], b[1] - r[i][1])), total = segs.reduce((a, b) => a + b, 0);
  let d = ((s % (2 * total)) + 2 * total) % (2 * total); const back = d > total; if (back) d = 2 * total - d;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const t = Math.min(1, d / segs[i]), a = r[i], b = r[i + 1];
      // Walking a→b faces atan2(dx, dz); walking back faces the other way.
      const ry = back ? Math.atan2(a[0] - b[0], a[1] - b[1]) : Math.atan2(b[0] - a[0], b[1] - a[1]);
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ry };
    }
    d -= segs[i];
  }
  return { x: r[0][0], z: r[0][1], ry: 0 };
}

const CITIZEN_DRAW_DIST = 22;
const BLOB_GEO = new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: "#2b2418", transparent: true, opacity: 0.32, depthWrite: false });
/** A soft dark disc under a person: the sun's shadow map is baked once, so moving people get this instead. */
export function BlobShadow({ at }: { at?: V3 }) {
  return <mesh geometry={BLOB_GEO} material={BLOB_MAT} position={at ?? [0, -0.68, 0]} renderOrder={1} />;
}
function Citizen({ n, route, speed, offset, lane, idle, height }: { n: number; route?: Route; speed: number; offset: number; lane: number; idle?: { at: V3; face: number }; height: (x: number, z: number) => number }) {
  const group = useRef<THREE.Group>(null);
  const moving = useRef(!idle);
  const look = useMemo(() => citizenOutfit(n), [n]);
  useFrame(({ clock, camera }) => {
    const g = group.current; if (!g) return;
    if (route) {
      const p = routeAt(route, clock.elapsedTime * speed + offset);
      // Keep to the right-hand side of the path in the direction of travel.
      const ox = -Math.cos(p.ry) * lane, oz = Math.sin(p.ry) * lane;
      g.position.set(p.x + ox, height(p.x + ox, p.z + oz) + 0.73, p.z + oz);
      g.rotation.y = p.ry;
    }
    // Each person is dozens of small meshes: only draw the ones near enough to see (iPad draw-call budget).
    // Anyone strolling right up against the follow camera, or standing in front of the explorer, steps out of view.
    g.visible = personInView(camera.position, g.position, CITIZEN_DRAW_DIST);
  });
  return (
    <group ref={group} position={idle ? [idle.at[0], idle.at[1] + 0.73, idle.at[2]] : [0, -50, 0]} rotation={[0, idle ? idle.face : 0, 0]}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={moving} /></group>
      <BlobShadow />
    </group>
  );
}

function Citizens({ plan }: { plan: Plan }) {
  const people = useMemo(() => {
    const { s, paths } = plan, height = plan.physics.groundHeightAt;
    const routes: Route[] = paths.filter((p) => polyLength(p.pts) > 20).map((p) => p.pts);
    const walkers = Math.round(s.citizens * 0.65), out: Parameters<typeof Citizen>[0][] = [];
    for (let n = 0; n < walkers; n++) out.push({ n, route: routes[n % routes.length], speed: 1.1 + hash01(n, 801) * 0.5, offset: hash01(n, 802) * 400, lane: 0.6 + hash01(n, 803) * 0.4, height });
    // People standing about: at the Tally Wall, on the bridges, at the pool and the hall.
    const t = plan.landmarks.tally.at;
    const spots: { at: V3; face: number }[] = [
      { at: [t[0] + 6, 0, t[2] - 2], face: -Math.PI / 2 }, { at: [t[0] + 6.5, 0, t[2] + 1.5], face: -Math.PI / 2 - 0.3 },
      { at: [CHART_POOL.x - 9, 0, CHART_POOL.z + 8], face: 2.4 }, { at: [-10, 0, 33], face: 1 }, { at: [-14, 0, -2], face: Math.PI / 2 },
      { at: [DISTRICTS[2].centre[0] + 6, BASTION.h, DISTRICTS[2].centre[2] + 7], face: Math.PI * 0.9 }, { at: [DAIS.x + 5, DAIS.h, DAIS.z + 9], face: Math.PI },
    ];
    spots.slice(0, s.citizens - walkers).forEach((sp, k) => out.push({ n: 40 + k, speed: 0, offset: 0, lane: 0, idle: { at: [sp.at[0], height(sp.at[0], sp.at[2]), sp.at[2]], face: sp.face }, height }));
    return out;
  }, [plan]);
  return <>{people.map((p) => <Citizen key={p.n} {...p} />)}</>;
}

/* ───────────── Moving life ───────────── */

function Life({ plan, cleared }: { plan: Plan; cleared: number }) {
  const { s } = plan;
  const riverPath = useMemo(() => (t: number): V3 => { const span = 260, z = -190 + (((t % span) + span) % span); return [riverX(z) + Math.sin(t * 0.05) * 2.2, WATER_Y, z]; }, []);
  const spots = useMemo<V3[]>(() => [DISTRICTS[0].centre, [-14, 0, 30], [CHART_POOL.x - 6, 0, CHART_POOL.z + 6], [-12, 0, -150], [8, 0, 20], [DISTRICTS[2].centre[0], BASTION.h, DISTRICTS[2].centre[2] + 6]], []);
  const fish = useMemo(() => [-120, -60, -10, 30, -170].map((z, i) => ({ at: [riverX(z) + (i % 2 ? 2 : -2), WATER_Y + 0.05, z] as V3, dir: 1 + i * 0.7 })), []);
  return (
    <>
      {Array.from({ length: s.boats }, (_, i) => <LeafBoat key={i} path={riverPath} offset={i * (260 / s.boats)} speed={1.6 + (i % 2) * 0.5} colour={[ST.coral, ST.gold, ST.teal, ST.violet, "#79b85a"][i % 5]} />)}
      <LeapingFish spots={fish} />
      <DriftingLeaves area={[-45, 45, -200, 60]} count={220 + s.tier * 20} top={24} />
      <Butterflies spots={spots} count={14 + s.tier * 3} />
      <Birds count={10 + s.tier * 2} radius={110} height={50 + s.tier * 3} />
      <Sparkles area={[-40, 10, -60, -20]} count={90} colour={cleared > 0.3 ? "#ffe08a" : "#d9c8ff"} size={0.4} height={6} />
      <Sparkles area={[-45, 45, -210, 60]} count={160} colour="#fff1c1" size={0.3} height={10} />
      {DISTRICTS.map((d, i) => <Pennant key={d.id} at={[d.gate[0] + Math.cos(d.gateRy) * 5, d.gate[1], d.gate[2] - Math.sin(d.gateRy) * 5]} colour={d.colour} height={9} size={1 + i * 0.05} />)}
      <Pennant at={[SPAWN[0] + 7, 0, SPAWN[2] - 10]} colour={ST.coral} height={6} size={0.8} />
      <Pennant at={[SPAWN[0] - 6, 0, SPAWN[2] - 10]} colour={ST.gold} height={6} size={0.8} />
    </>
  );
}

/* ───────────── The whole level ───────────── */

/** Fog zones: the whole valley starts under the Fog; each district clears as its weeks are finished. */
export function fogZones(weeks: number, victory: boolean, s: Spec, gates: ValleyProgress["gates"]): FogZone[] {
  const d = (i: number) => { const { look, fill } = gates[i]; return look === "completed" ? 0 : look === "locked" ? 1 : 0.5 - fill * 0.3; };
  const done = s.trail && weeks >= WEEKS;
  // Level 1 walks a trail through the haze: keep it lighter there so the stones stay readable.
  const k = s.trail ? 0.5 : 1;
  return ([
    { at: [-8, 0, 40], r: 46, density: victory || done || weeks >= 1 ? 0 : 0.55 },
    { at: [-22, 0, -32], r: 34, density: done ? 0 : d(0) },
    { at: [16, 0, -92], r: 32, density: done ? 0 : d(1) },
    { at: [-26, 0, -100], r: 30, density: done ? 0 : d(2) },
    { at: [DISTRICTS[2].centre[0], BASTION.h, DISTRICTS[2].centre[2]], r: 22, density: done ? 0 : d(2) },
    { at: [0, 0, -160], r: 38, density: victory || done ? 0 : weeks >= WEEKS ? 0.12 : weeks >= 4 ? 0.55 : 0.9 },
    { at: [0, 0, -205], r: 34, density: victory || done ? 0 : weeks >= WEEKS ? 0.12 : 0.95 - (weeks / WEEKS) * 0.45 },
    // The east bank and the middle reach, so no part of the valley escapes the Fog.
    { at: [24, 0, 10], r: 30, density: done ? 0 : d(0) },
    { at: [6, 0, -58], r: 26, density: done ? 0 : d(1) },
  ] as FogZone[]).map((z) => ({ ...z, density: z.density * k }));
}

export type ValleyGuide = { route: [number, number][]; at: V3; colour: string; label: string; sub: string };

/** `weeks` is how many weeks are finished; `progress` says how each gate and stone looks (defaults to weeks finished in order). */
export function StatisticaValley({ plan, weeks, victory, shattering, found, onFind, standAt, onTapStone, fly = false, guide, progress: given }: {
  fly?: boolean; plan: Plan; weeks: number; victory: boolean; shattering: boolean; found: boolean[]; onFind: (i: number) => void; standAt: number; onTapStone: (i: number, state: StoneLook) => void; guide: ValleyGuide | null; progress?: ValleyProgress;
}) {
  const { s } = plan;
  const trailDone = s.trail && weeks >= WEEKS;
  const cleared = victory || trailDone ? 1 : weeks / WEEKS;
  const progress = useMemo(() => given ?? valleyProgressFromWeeks(weeks, victory), [given, weeks, victory]);
  const fill = (i: number) => progress.gates[i].fill;
  const zones = useMemo(() => fogZones(weeks, victory, s, progress.gates), [weeks, victory, s, progress]);
  const pieces = useMemo(() => (s.trail ? TRAIL_FINDS : LOST_DATA.map((l) => l.at)).map(([x, y, z]): V3 => [x, Math.max(plan.physics.groundHeightAt(x, z), WATER_Y) + y, z]), [s.trail, plan]);
  return (
    <>
      <KitClock />
      <BakedShadows version={`${weeks}-${victory}`} />
      <StatSky fog={1 - cleared} />
      <StatLights fog={1 - cleared} />
      <ValleyStatic plan={plan} />
      <Waterfalls falls={plan.falls} springs={plan.springs} />
      <GorgeMist />
      <Citizens plan={plan} />
      <Life plan={plan} cleared={cleared} />

      {/* Landmarks, alive as their weeks are finished. */}
      <TallyWall at={plan.landmarks.tally.at} ry={plan.landmarks.tally.ry} progress={fill(0)} />
      <WaterWheel at={plan.landmarks.wheel.at} ry={plan.landmarks.wheel.ry} spin={fill(0) > 0 ? 0.35 + fill(0) * 0.5 : 0} />
      <CrystalColumns at={[CHART_POOL.x, WATER_Y - 0.6, CHART_POOL.z]} ry={-0.5} progress={fill(1)} />
      <StarDome at={DISTRICTS[2].centre} progress={fill(2)} />
      <GreatHall at={FINALE_AT} scale={s.hallScale} tier={s.tier} lit={victory || trailDone} />

      {/* District gates with week banners (Level 2+); Level 1 uses tap stones instead. */}
      {!s.trail ? DISTRICTS.map((d, i) => {
        const { label, weeks: range, look: state } = progress.gates[i];
        return (
          <group key={d.id} position={[d.gate[0], plan.physics.groundHeightAt(d.gate[0], d.gate[2]), d.gate[2]]} rotation={[0, d.gateRy, 0]}>
            <DistrictGate colour={d.colour} state={state} weeks={range} />
            <WorldSignHtml center position={[0, 13.6, 0]} distanceFactor={fly ? 26 : 16}>
              <div style={{ border: `3px solid ${state === "locked" ? "#8b7fa3" : state === "completed" ? "#79b85a" : d.colour}`, borderRadius: 14, background: "rgba(255,250,240,0.95)", color: "#3a1f28", padding: fly ? "3px 9px" : "7px 14px", textAlign: "center", fontFamily: font, fontWeight: 900, pointerEvents: "none", whiteSpace: "nowrap", boxShadow: "0 6px 18px rgba(60,20,40,0.25)" }}>
                <div style={{ fontSize: fly ? 12 : 16 }}>{label}</div>
                {fly ? null : <div style={{ fontSize: 12, color: state === "locked" ? "#6d5f86" : "#a83e4b", marginTop: 2 }}>Weeks {range[0]}–{range[1]} · {GATE_SIGN[state]}</div>}
              </div>
            </WorldSignHtml>
          </group>
        );
      }) : null}

      {s.trail ? (
        <>
          {TRAIL6.map((at, k) => { const state = progress.stones[k]; return <TrailStone key={k} at={[at[0], plan.physics.groundHeightAt(at[0], at[2]) - 0.1, at[2]]} week={k + 1} state={state} onTap={() => onTapStone(k, state)} />; })}
          <TapAvatar target={[TRAIL6[standAt][0], plan.physics.groundHeightAt(TRAIL6[standAt][0], TRAIL6[standAt][2]) + 0.95, TRAIL6[standAt][2]]} />
        </>
      ) : null}
      {pieces.map((at, i) => <LostDataPiece key={i} at={at} label={LOST_DATA[i].label} collected={found[i]} onCollect={() => onFind(i)} />)}

      {guide && !victory && !s.trail ? (
        <>
          <Beacon at={guide.at} colour={guide.colour} label={guide.label} sub={guide.sub} sign={guide.at !== FINALE_AT} />
          <GuidePath pts={guide.route} heightAt={plan.physics.groundHeightAt} />
        </>
      ) : null}

      <FogOfForgetting zones={zones} />
      {!s.trail ? (
        <>
          <group position={[FINALE_AT[0], FINALE_AT[1] + 30 * s.hallScale, FINALE_AT[2]]} scale={2.4 * s.hallScale}>
            <StrongholdSeal at={[0, 0, 0]} strength={1 - (Math.min(weeks, WEEKS) / WEEKS) * 0.8} shattering={shattering} recovered={victory && !shattering} colour="#a463ff" />
          </group>
          <FogGuardian at={[FINALE_AT[0], FINALE_AT[1] + 52 * s.hallScale, FINALE_AT[2] - 8]} strength={1 - weeks / WEEKS} defeated={victory} />
        </>
      ) : null}
    </>
  );
}

