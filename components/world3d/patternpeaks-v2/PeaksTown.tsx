"use client";
// Pattern Peaks, a dwarf kingdom delved into a mountain, that GROWS with the student.
// Level 3: a little mining settlement in the valley, with a timber portal into a raw cavern propped with timber.
// Level 4: the Great Door carved into the mountain face, and a hall of stone pillars behind it.
// Level 5: a stronghold of deep pillared halls, with ledges of doors cut high into the walls.
// Level 6: a mountain kingdom with gold, obelisks and a giant forge.
// The valley, the halls, the galleries and the districts stay in the same places every year.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CameraColumn } from "@/components/world3d/CameraObstacle";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { hash01, rememberBuilds } from "@/components/world3d/three-build-utils";
import { FogGuardian } from "@/components/world3d/nexus-v2/NexusWorlds";
import { Bake, Baked, Birds, DistantPeaks, M4, MOODS, MistSea, PeaksLights, PeaksSky, PeaksTerrain, Snowfall, scaleUV, uvBox, usePeaksMats, useFlowingTextures } from "./PeaksKit";
import {
  addBattlement, addBrazier, addClutter, addCliffTower, addCrystalCluster, addCrystalVein, addHangingLantern, addHome, addLamp, addRailing, addRails, addRubble, addScaffold,
  addSteps, addStoneBridge, chimneyBehind, framer, type Home,
} from "./peaksBuild";
import { PeaksCliffs, cliffPlan, pineGeometry } from "./PeaksCliffs";
import { BalanceGate, Beacon, DistrictArch, Flags, GreatForge, MILL, MinePortal, Observatory, PatternCubes, RuleForge, SequenceStair, Waterfalls } from "./PeaksLandmarks";
import { GreatDoor, RoofCaps, buildApproach, buildChasm, buildHall, useDelve } from "./PeaksDelve";
import { BRAZIER_Z, PILLAR_X, PILLAR_Z, doorObstacles, pillarSize } from "./peaksDelveMap";
import { Dust, Fireflies, FogWisps, GlowRoute, LightShafts, LostTiles, MineCarts, River, Smoke, Sparks, Townsfolk, railDeck } from "./PeaksLife";
import {
  BRIDGES, CARVES, CHASM, DISTRICTS, FORGE_ENTRANCE, FORGE_HEART, HALL, LEVEL_SPECS, MOUNDS, PP, RAILS, ROADS, TARGETS, WEEKS,
  carveAt, distToPolyline, heightAt, isSteep, walkHeight, withinCarves, type PeaksLevel, type PeaksProgress, type Spec, type V2, type V3,
} from "./peaksLayout";

/* ───────────── Where the homes go: doors cut into the cliffs ───────────── */

type Slot = { x: number; y: number; z: number; ry: number; storeys: number; maxW: number };
/** Walk outward from a floor point until the rock rises: that is where the front of a home goes. */
function wallFrom(x: number, z: number, dx: number, dz: number, y0: number, maxD = 14): V2 | null {
  for (let d = 0; d < maxD; d += 0.2) { const px = x + dx * d, pz = z + dz * d; if (heightAt(px, pz) > y0 + 2.5) return [px - dx * 0.55, pz - dz * 0.55]; }
  return null;
}
function lineSlots(out: Slot[], x0: number, z0: number, x1: number, z1: number, face: number, y: number, storeys: number, spacing = 9.5, march = false) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(len / spacing));
  const fx = Math.sin(face), fz = Math.cos(face);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n; let x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    if (march) { const w = wallFrom(x, z, -fx, -fz, y); if (!w) continue; [x, z] = w; }
    out.push({ x, y: march ? heightAt(x + fx * 1.5, z + fz * 1.5) : y, z, ry: face, storeys, maxW: Math.min(7.5, (len / n) - 2.2) });
  }
}
/** Every possible home spot, most important first (the valley and the ledges, then the bays, then the halls). */
/** Homes round each rocky knoll, doors facing the nearest street. */
const MOUND_FACES: number[][] = [[0.3, 1.8, -1.6], [0.2, 2.6, -1.4], [-1.2, 0.4, 2.4], [-1.7, 1.3, -0.4], [0.6, 2.5, -1.9], [-1.5, 0.2, 2.2]];
function moundSlots(): Slot[][] {
  return MOUNDS.map(([mx, mz, r], i) => MOUND_FACES[i].flatMap((a) => {
    const fx = Math.sin(a), fz = Math.cos(a), sx = mx + fx * (r + 3), sz = mz + fz * (r + 3), y = heightAt(sx, sz), w = wallFrom(sx, sz, -fx, -fz, y, r + 3);
    return w ? [{ x: w[0], y, z: w[1], ry: a, storeys: 1, maxW: 6.2 }] : [];
  }));
}
function homeSlots(spec: Spec): Slot[] {
  const s: Slot[] = [], m = moundSlots();
  // Knolls first (the heart of the settlement), interleaved with the west cliff homes.
  const w0: Slot[] = []; lineSlots(w0, -46.45, -3, -46.45, 37, Math.PI / 2, 0, 1, 9.2);
  [m[0][0], m[1][0], w0[2], m[2][0], m[3][0], w0[0], m[0][1], m[1][1], m[4][0], m[5][0], w0[4], m[2][1], m[3][1], m[1][2], w0[1], w0[3], m[0][2], m[4][1], m[5][1], m[3][2], m[4][2], m[5][2], m[2][2]].forEach((x) => { if (x) s.push(x); });
  lineSlots(s, -50.75, -4, -50.75, 38, Math.PI / 2, 9, 1, 9.2);
  lineSlots(s, -55.15, 14, -55.15, 34, Math.PI / 2, 18, 2, 10);
  lineSlots(s, -72, 63.25, -52, 63.25, 0, 0, 2, 10);
  lineSlots(s, -70, 88.75, -50, 88.75, Math.PI, 0, 2, 10);
  lineSlots(s, 52, 37, 72, 37, Math.PI, 0, 1, 10, true);
  lineSlots(s, -40, 70, -40, 104, Math.PI / 2, 0, 1, 11, true);
  lineSlots(s, 50, 13, 66, 13, 0, 0, 1, 10, true);
  if (spec.hallDoors) {
    for (const zc of [-47, -61, -75, -117, -131]) { s.push({ x: -33.35, y: 0, z: zc, ry: Math.PI / 2, storeys: 2, maxW: 7.5 }); s.push({ x: 33.35, y: 0, z: zc, ry: -Math.PI / 2, storeys: 2, maxW: 7.5 }); }
    lineSlots(s, -88, -186, -88, -226, Math.PI / 2, 0, 2, 11, true);
    lineSlots(s, -30, -190, -30, -226, -Math.PI / 2, 0, 2, 11, true);
    lineSlots(s, 44, -196, 44, -232, Math.PI / 2, 26, 1, 11, true);
  }
  return s;
}
/** A level's homes, planned once per level (the same array every time, so what is built from it can be remembered too). */
export const planHomes = rememberBuilds(planLevelHomes);
function planLevelHomes(spec: Spec): Home[] {
  const homes: Home[] = [];
  homeSlots(spec).forEach((sl, k) => {
    if (homes.length >= spec.homes) return;
    const seed = 100 + k, w = Math.max(4.8, Math.min(sl.maxW, 5.4 + hash01(seed, 2) * 2.4));
    homes.push({ x: sl.x, y: sl.y, z: sl.z, ry: sl.ry, w, storeys: sl.storeys, seed, forge: hash01(seed, 4) < 0.22, gold: spec.gold, chimney: chimneyBehind(sl.x, sl.y, sl.z, sl.ry, sl.storeys) });
  });
  return homes;
}

/* ───────────── The static world for a level (one bake → a few dozen draw calls) ───────────── */

function groundRibbon(b: Bake, key: string, pts: V2[], width: number, kerbs: boolean, tile = 4) {
  const samples: V2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 1.2));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) samples.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const edge = (side: number) => samples.map(([x, z], k) => {
    const [px, pz] = samples[Math.max(0, k - 1)], [qx, qz] = samples[Math.min(samples.length - 1, k + 1)];
    const dx = qx - px, dz = qz - pz, l = Math.hypot(dx, dz) || 1, ex = x + (-dz / l) * side * width / 2, ez = z + (dx / l) * side * width / 2;
    return [ex, walkHeight(ex, ez), ez] as V3;
  });
  const L = edge(-1), R = edge(1), pos: number[] = [], uv: number[] = [];
  let dist = 0;
  for (let k = 0; k < samples.length - 1; k++) {
    const seg = Math.hypot(samples[k + 1][0] - samples[k][0], samples[k + 1][1] - samples[k][1]);
    const q = [[...L[k], 0, dist], [...R[k], 1, dist], [...R[k + 1], 1, dist + seg], [...L[k + 1], 0, dist + seg]];
    // Skip pieces over the river or the chasm (the bridges carry the road there).
    if (q.some((v) => v[1] < -1)) { dist += seg; continue; }
    [0, 1, 2, 0, 2, 3].forEach((i) => { pos.push(q[i][0], q[i][1] + 0.07, q[i][2]); uv.push((q[i][3] * width) / tile, q[i][4] / tile); });
    dist += seg;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  b.add(key, g);
  if (kerbs) [L, R].forEach((e) => {
    for (let k = 0; k < e.length - 1; k++) {
      const a = e[k], c = e[k + 1], len = Math.hypot(c[0] - a[0], c[2] - a[2]);
      if (len < 0.05 || a[1] < -1 || c[1] < -1) continue;
      b.add("darkStone", uvBox(0.35, 0.22, len + 0.02), M4((a[0] + c[0]) / 2, Math.max(a[1], c[1]) + 0.1, (a[2] + c[2]) / 2, Math.atan2(c[0] - a[0], c[2] - a[2])));
    }
  });
}

/** A flat tiled floor (the hall and the gate passage), cut round the chasm. */
function tiledFloor(b: Bake, x0: number, x1: number, z0: number, z1: number, y = 0.05) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  scaleUV(g, (x1 - x0) / 8, (z1 - z0) / 8);
  b.add("floorTile", g, M4((x0 + x1) / 2, y, (z0 + z1) / 2));
}

const GALLERY_FRAMES: { a: V2; b: V2; half: number }[] = [
  { a: [36, -146], b: [72, -146], half: 4.4 },
  { a: [76, -151], b: [76, -186], half: 4.4 },
  { a: [-34, -151], b: [-48, -169], half: 5.4 },
];

/** A level's static world, baked once per level (its homes follow from its spec). */
const buildWorld = rememberBuilds(bakeWorld);
function bakeWorld(spec: Spec, homes: Home[]) {
  const b = new Bake();
  const glow: V3[] = [], smoke: V3[] = [], sparks: V3[] = [], flags: V3[] = [], braziers: V3[] = [];
  const stone = spec.pillars !== "timber";

  // Homes in the cliffs.
  homes.forEach((h) => addHome(b, h, glow, smoke, sparks));

  // Streets: cobbles in the valley, plank walks in the galleries, patterned tiles inside the mountain.
  ROADS.forEach((r) => { if (r.kind !== "tile" || r.pts[0][0] < -20) groundRibbon(b, r.kind === "plank" ? "timber" : r.kind === "tile" ? "floorTile" : "cobble", r.pts, r.width, r.kind === "cobble", r.kind === "tile" ? 8 : r.kind === "plank" ? 2 : 4); });
  tiledFloor(b, HALL.minX + 0.5, HALL.maxX - 0.5, CHASM.maxZ, HALL.maxZ + 0.5);
  tiledFloor(b, HALL.minX + 0.5, HALL.maxX - 0.5, HALL.minZ + 0.5, CHASM.minZ);
  buildApproach(b, ["mine", "carved", "grand", "kingdom"].indexOf(spec.gate));
  // Ledges: railings (battlements in the strongholds), stairs and lamps.
  const ledge = (a: V2, c: V2) => (spec.walls ? addBattlement(b, a, c, walkHeight) : addRailing(b, a, c, walkHeight, stone ? "stone" : "timber"));
  ledge([-46.95, 39.5], [-46.95, -5]);
  ledge([-51.45, 35.5], [-51.45, 12.5]);
  addRailing(b, [-46.95, 57], [-46.95, 40.5], walkHeight, stone ? "stone" : "timber");
  addRailing(b, [-51.45, -5.5], [-51.45, 11.5], walkHeight, stone ? "stone" : "timber");
  addSteps(b, [-48.8, 58.6], [-48.8, 40], 1.85, walkHeight);
  addSteps(b, [-53.2, -6.2], [-53.2, 12], 1.75, walkHeight);
  addRailing(b, [-77.6, 66], [-77.6, 63.4], walkHeight, "stone"); addRailing(b, [-77.6, 63.2], [-74, 63.2], walkHeight, "stone");
  for (const z of [32, 18, 4]) addLamp(b, -49.6, 9, z, 2.8);
  for (const z of [30, 16]) addLamp(b, -54.2, 18, z, 2.6);

  // Valley street lamps and the market by the road.
  for (let z = 104; z > 16; z -= 15) addLamp(b, z % 2 ? 4.6 : -4.6, walkHeight(4.6, z), z);
  [[-9, 84, 0.2], [-10, 92, -0.1], [9.5, 82, 3.0]].forEach(([x, z, ry], k) => {
    const y = walkHeight(x, z), put = framer(b, x, y, z, ry);
    put("timber", uvBox(3.6, 1.0, 1.6, [2, 2]), 0, 0.5, 0);
    [-1.6, 1.6].forEach((lx) => [-0.7, 0.7].forEach((lz) => put("timber", uvBox(0.14, 2.6, 0.14, [2, 2]), lx, 1.3, lz)));
    put("c:paint", uvBox(4.2, 0.14, 2.4), 0, 2.7, 0.1, 0, 0.18, 0, ["#9a3412", "#065f46", "#5b21b6"][k]);
    for (let i = 0; i < 6; i++) put(i % 2 ? "crystal" : "c:paint", new THREE.DodecahedronGeometry(0.22, 0), -1.3 + i * 0.52, 1.15, 0.2, 0, 0, 0, ["#f59e0b", "#ef4444", "#84cc16"][i % 3]);
    addClutter(b, x + 2.8, y, z + 1.2, 7 + k);
  });
  // Clutter and boulders round the valley.
  [[-40, 20], [-41, 6], [-14, 60], [14, 66], [36, 44], [56, 34], [64, 18], [-56, 80], [-66, 70], [-36, 96]].forEach(([x, z], k) => addClutter(b, x, walkHeight(x, z), z, 20 + k));
  [[-30, 104, 2.2], [22, 100, 1.8], [-58, 86, 1.6], [62, 38, 2], [-20, 8, 1.4]].forEach(([x, z, r], k) => addRubble(b, x, walkHeight(x, z), z, r, 40 + k));
  // Crystal clusters at cliff feet.
  for (let k = 0; k < spec.crystals; k++) {
    const c = CARVES[k % CARVES.length];
    for (let tries = 0; tries < 30; tries++) {
      const x = (hash01(k * 31 + tries, 3) - 0.5) * 200, z = 112 - hash01(k * 31 + tries, 4) * 360, d = carveAt(c, x, z).d;
      if (d > -1.6 || d < -3.2 || distToPolyline(x, z, ROADS.flatMap((r) => r.pts)) < 5 || isSteep(x, z)) continue;
      addCrystalCluster(b, x, walkHeight(x, z), z, 0.8 + hash01(k, 5) * 1.4, k * 7, k % 3 === 0);
      break;
    }
  }

  // Bridges.
  addStoneBridge(b, BRIDGES[0].a, BRIDGES[0].b, BRIDGES[0].half, BRIDGES[0].y, true);
  buildChasm(b, spec, braziers);
  addStoneBridge(b, BRIDGES[1].a, BRIDGES[1].b, BRIDGES[1].half, BRIDGES[1].y);
  addStoneBridge(b, BRIDGES[2].a, BRIDGES[2].b, BRIDGES[2].half, BRIDGES[2].y);
  addStoneBridge(b, BRIDGES[3].a, BRIDGES[3].b, BRIDGES[3].half, BRIDGES[3].y);

  // Mine-cart rails, the old mine portal and its spoil heap.
  RAILS.forEach((r) => addRails(b, r, heightAt, railDeck));
  {
    const put = framer(b, 45.2, 0, 60, -Math.PI / 2);
    put("roughRock", uvBox(9, 9, 3, [13, 13]), 0, 4.5, -1.6);
    put("glowForge", new THREE.PlaneGeometry(4.6, 5.4), 0, 2.7, 0.0);
    [-2.6, 2.6].forEach((lx) => put("timber", uvBox(0.7, 6, 0.7, [2, 2]), lx, 3, 0.4));
    put("timber", uvBox(6.4, 0.8, 0.9, [2, 2]), 0, 6.2, 0.4);
    addHangingLantern(b, 45.6 - 0.8, 6.1, 57.6, 0.8);
    addRubble(b, 41, 0, 68, 2.4, 61);
  }

  // The Great Hall: colossal pillars, beams, lanterns, molten channels and ledges of doors high on the walls.
  buildHall(b, spec, braziers);

  // Gallery frames: timber in the young mine, stepped stone later, lanterns all the way.
  GALLERY_FRAMES.forEach(({ a, b: c, half }) => {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = Math.atan2(c[0] - a[0], c[1] - a[1]), cs = Math.cos(ry), sn = Math.sin(ry);
    for (let t = 0; t <= len; t += 8) {
      const x = a[0] + ((c[0] - a[0]) * t) / len, z = a[1] + ((c[1] - a[1]) * t) / len, y = walkHeight(x, z);
      const key = spec.pillars === "timber" || spec.pillars === "small" ? "timber" : "stone";
      [-1, 1].forEach((s) => b.add(key, uvBox(0.9, 7.2, 0.9, key === "timber" ? [2, 2] : [4, 4]), M4(x + cs * s * half, y + 3.6, z - sn * s * half, ry)));
      b.add(key, uvBox(half * 2 + 1.8, 1, 1.1, key === "timber" ? [2, 2] : [4, 4]), M4(x, y + 7.6, z, ry));
      if (key === "stone") b.add("darkStone", uvBox(half * 2 - 0.6, 0.7, 1.0), M4(x, y + 6.9, z, ry));
      addHangingLantern(b, x, y + 7.1, z, 1.4);
      if ((t / 8) % 2 === 1) addCrystalVein(b, [x + cs * (half + 0.4), y + 4 + hash01(t, 3) * 2, z - sn * (half + 0.4)], ry + Math.PI / 2, 5, Math.round(t * 3), t % 3 === 0);
    }
  });

  // The Summit Lab plateau and the forge bowl: lamps, stones and crystals.
  [[48, -200], [76, -204], [50, -232], [78, -230]].forEach(([x, z]) => addLamp(b, x, walkHeight(x, z), z));
  [[-40, -186], [-76, -186], [-36, -224], [-82, -222]].forEach(([x, z]) => braziers.push(addBrazier(b, x, walkHeight(x, z), z, true)));

  // Strongholds: cliff towers. Young mine: scaffolds on the cliffs.
  const towerSpots: [number, number, number, number][] = [[-56.2, 18, 24, Math.PI / 2], [64, 0, 38.5, Math.PI], [-62, 0, 63.6, 0], [-58, 0, -176.5, 0]];
  towerSpots.slice(0, spec.towers).forEach(([x, y, z, ry]) => addCliffTower(b, x, y, z, ry, 26, flags, spec.gold));
  if (spec.scaffold) { addScaffold(b, -46.2, 0, 44, Math.PI / 2, 6, 8); addScaffold(b, -60, 0, 63.6, 0, 8, 10); addScaffold(b, 60, 0, 38.8, Math.PI, 7, 9); }

  return { geos: b.build(), glow, smoke, sparks, flags, braziers };
}

function StaticWorld({ spec, homes }: { spec: Spec; homes: Home[] }) {
  const built = useMemo(() => buildWorld(spec, homes), [spec, homes]);
  return (
    <>
      <Baked geos={built.geos} />
      <Smoke at={built.smoke} />
      <Sparks at={[...built.sparks, ...built.braziers]} per={8} />
      {built.flags.length ? <Flags at={built.flags} colours={[PP.emerald, PP.violet, PP.gold]} /> : null}
    </>
  );
}

/* ───────────── Pines and boulders on the slopes, grass and flowers on the valley floor ───────────── */

type Inst = { x: number; y: number; z: number; s: number; r: number };
function Instanced({ geo, mat, items }: { geo: THREE.BufferGeometry; mat: THREE.Material; items: Inst[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = ref.current; if (!im) return;
    const d = new THREE.Object3D();
    items.forEach((it, i) => { d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.r, 0); d.scale.setScalar(it.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
  }, [items]);
  return items.length ? <instancedMesh ref={ref} args={[geo, mat, items.length]} /> : null;
}

/** Where a level's pines, boulders, grass and flowers go: placed once per level. */
const natureFor = rememberBuilds(placeNature);
function placeNature(spec: Spec) {
  const pines: Inst[] = [], rocks: Inst[] = [], tufts: Inst[] = [], flowers: Inst[] = [];
  const roads = ROADS.flatMap((r) => r.pts);
  for (let k = 0; k < 30000 && pines.length < (spec.sky === "stars" ? 520 : 760); k++) {
    const x = (hash01(k, 1) - 0.5) * 260, z = 150 - hash01(k, 2) * 420, y = heightAt(x, z);
    // The cheap tests first: the slope's two extra samples are only needed where a pine could go.
    if (y < 12 || y > 95 || Math.hypot(x - 34, z + 178) < 16 || withinCarves(x, z, 3)) continue;
    const dx = heightAt(x + 1, z) - y, dz = heightAt(x, z + 1) - y, slope = Math.hypot(dx, dz);
    if (slope > 1.9) continue;
    pines.push({ x, y: y - 0.3 - slope * 0.9, z, s: 0.8 + hash01(k, 3) * 0.9, r: hash01(k, 4) * 6 });
  }
  for (let k = 0; k < 6000 && rocks.length < 260; k++) {
    const x = (hash01(k, 11) - 0.5) * 240, z = 130 - hash01(k, 12) * 380, y = heightAt(x, z);
    if (y > 100 || withinCarves(x, z, 1.5) || Math.hypot(heightAt(x + 1, z) - y, heightAt(x, z + 1) - y) > 1.2) continue;
    rocks.push({ x, y: y - 0.2, z, s: 0.6 + hash01(k, 13) * 2.4, r: hash01(k, 14) * 6 });
  }
  for (let k = 0; k < 40000 && tufts.length < 2200; k++) {
    const x = -46 + hash01(k, 21) * 92, z = -10 + hash01(k, 22) * 124, y = heightAt(x, z);
    if (y < -2.5 || Math.abs(x - 38) < 6 || distToPolyline(x, z, roads) < 4.5 || isSteep(x, z)) continue;
    (k % 4 ? tufts : flowers).push({ x, y, z, s: 0.7 + hash01(k, 23) * 0.8, r: hash01(k, 24) * 6 });
  }
  return { pines, rocks, tufts, flowers };
}
function Nature({ spec }: { spec: Spec }) {
  const m = usePeaksMats();
  const geos = useMemo(() => ({ pine: pineGeometry(), rock: new THREE.DodecahedronGeometry(1, 0), tuft: new THREE.ConeGeometry(0.18, 0.6, 4).translate(0, 0.3, 0), flower: new THREE.OctahedronGeometry(0.16, 0).translate(0, 0.35, 0) }), []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const items = useMemo(() => natureFor(spec), [spec]);
  const grassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6f9a48", roughness: 0.9 }), []);
  const flowerMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f7d35a", emissive: "#5a4000", emissiveIntensity: 0.3, roughness: 0.6 }), []);
  useEffect(() => () => { grassMat.dispose(); flowerMat.dispose(); }, [grassMat, flowerMat]);
  return (
    <>
      <Instanced geo={geos.pine} mat={m.paint} items={items.pines} />
      <Instanced geo={geos.rock} mat={m.roughRock} items={items.rocks} />
      <Instanced geo={geos.tuft} mat={grassMat} items={items.tufts} />
      <Instanced geo={geos.flower} mat={flowerMat} items={items.flowers} />
    </>
  );
}

/* ───────────── Walking: ground height and what blocks the way ───────────── */

export function makePhysics(level: PeaksLevel, homes: Home[]) {
  const s = LEVEL_SPECS[level];
  const circles: [number, number, number][] = [];
  const pr = s.pillars === "timber" ? 0.9 : pillarSize(s.pillars) / 2 + 1.6;
  PILLAR_Z.forEach((z) => PILLAR_X.forEach((x) => circles.push([x, z, pr])));
  BRAZIER_Z.forEach((z) => [-4.2, 4.2].forEach((x) => circles.push([x, z, 0.8])));
  homes.forEach((h) => { if (h.chimney) circles.push([h.chimney[0], h.chimney[2], 1.1]); });
  [-7.5, 7.5].forEach((x) => circles.push([x, DISTRICTS[2].landmark[2], 3.2]));
  circles.push([DISTRICTS[3].landmark[0], DISTRICTS[3].landmark[2], 9.5]);
  const fs = s.finale === "oldForge" ? 0.62 : s.finale === "gateForge" ? 0.82 : s.finale === "deepForge" ? 1 : 1.3;
  circles.push([FORGE_HEART[0], FORGE_HEART[2] - 12, 9 * fs]);
  [-6.2, 6.2].forEach((x) => [CHASM.maxZ + 1.5, CHASM.minZ - 1.5].forEach((z) => circles.push([x, z, 1.5])));
  [...DISTRICTS.map((d) => ({ at: d.entrance, ry: d.ry })), { at: FORGE_ENTRANCE, ry: Math.PI / 2 }].forEach(({ at, ry }, i) => {
    const span = ARCH_SPAN[i], c = Math.cos(ry), sn = Math.sin(ry);
    [-1, 1].forEach((k) => circles.push([at[0] + k * span * c, at[2] - k * span * sn, 1.5]));
  });
  const cliffs = cliffPlan(s);
  circles.push(...cliffs.circles);
  const door = doorObstacles(s.gate);
  circles.push(...door.circles);
  // The hall's walls: ledges, stairs and doors along them are scenery.
  const rects: [number, number, number, number][] = [[MILL.at[0] - 2.2, 100, MILL.at[2] - 11, MILL.at[2] + 11], ...cliffs.rects, ...door.rects, ...HALL_WALLS];
  if (s.gate === "mine") rects.push([-8.5, -3.9, -31, -12], [3.9, 8.5, -31, -12]);
  const canStandAt = (x: number, z: number) => {
    if (isSteep(x, z)) return false;
    if (circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) return false;
    return !rects.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  };
  return { canStandAt, groundHeightAt: (x: number, z: number) => walkHeight(x, z) + 0.05 };
}
export const WALK_BOUNDS = { minX: -100, maxX: 100, minZ: -248, maxZ: 110 };

/** The Great Hall's side walls (x0, x1, z0, z1). */
const HALL_WALLS: [number, number, number, number][] = [[-36, -30.5, -139, -29], [30.5, 36, -139, -29]];
/** Rough heights for the follow camera's stand-in boxes: hall pillars and walls reach the roof; cliff homes are a few storeys. */
const HALL_H = 40, CLIFF_HOME_H = 12;
/** Cliff-town footprints at least this wide are homes (smaller ones are posts and obelisk bases). */
const CLIFF_HOME_MIN_R = 2;

/**
 * The follow camera's stand-ins for the hall's pillars and walls and the cliff-town homes,
 * which are merged into a few big meshes and so can't stop the camera themselves.
 */
export function peaksCameraColumns(level: PeaksLevel): CameraColumn[] {
  const s = LEVEL_SPECS[level], cliffs = cliffPlan(s);
  const side = s.pillars === "timber" ? 1.2 : pillarSize(s.pillars);
  const fromRect = ([x0, x1, z0, z1]: readonly number[], h: number): CameraColumn => {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    return { x, z, w: x1 - x0, d: z1 - z0, h, y: walkHeight(x, z) };
  };
  return [
    ...PILLAR_Z.flatMap((z) => PILLAR_X.map((x) => ({ x, z, w: side, d: side, h: HALL_H, y: walkHeight(x, z) }))),
    ...HALL_WALLS.map((wall) => fromRect(wall, HALL_H)),
    ...cliffs.rects.map((home) => fromRect(home, CLIFF_HOME_H)),
    ...cliffs.circles.filter(([, , r]) => r >= CLIFF_HOME_MIN_R).map(([x, z, r]) => ({ x, z, w: r * 1.6, d: r * 1.6, h: CLIFF_HOME_H, y: walkHeight(x, z) })),
  ];
}
const ARCH_SPAN = [4.6, 4.2, 6.4, 4.4, 5.6];

/** While walking, landmarks deep in the mountain are only drawn when the camera is near (iPad draw-call budget). */
const LANDMARK_DRAW = 150;
function Near({ at, r, on, children }: { at: V3; r: number; on: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null), v = useMemo(() => new THREE.Vector3(...at), [at]);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = !on || camera.position.distanceToSquared(v) < r * r; });
  return <group ref={ref}>{children}</group>;
}

/* ───────────── The whole stronghold for a level ───────────── */

const CUBE_SEQS: Record<PeaksLevel, (number | string)[][]> = {
  "Year 3": [[2, 4, 6, 8, 10], [3, 5, 7, 9, 11], [1, 2, 4, 8, 16], [1, 3, 5, 7, 9]],
  "Year 4": [[3, 6, 9, 12, 15, 18], [4, 7, 10, 13, 16, 19], [2, 4, 8, 16, 32, 64], [1, 4, 9, 16, 25, 36]],
  "Year 5": [[5, 10, 15, 20, 25, 30, 35], [1, 4, 7, 10, 13, 16, 19], [1, 3, 9, 27, 81, 243, 729], [1, 4, 9, 16, 25, 36, 49]],
  "Year 6": [[1, 3, 6, 10, 15, 21, 28, 36], [2, 5, 11, 23, 47, 95, 191, 383], [1, 1, 2, 3, 5, 8, 13, 21], [1, 8, 27, 64, 125, 216, 343, 512]],
};
const CUBE_AT: { at: V3; ry: number }[] = [{ at: [-72, 24, 76], ry: Math.PI / 2 }, { at: [68, 22, 26], ry: -Math.PI / 2 }, { at: [0, 30, -108], ry: 0 }, { at: [62, 52, -220], ry: 0.4 }];
/** Thin beams of daylight falling through cracks high in the Great Hall's ceiling. */
const SHAFTS: V3[] = [[-6, 55, -52], [9, 55, -122], [-58, 51, -200]];

export function PeaksLevelWorld({ level, homes, progress, found, onFind, playerRef, cull = false }: {
  level: PeaksLevel; homes: Home[]; progress: PeaksProgress; found: boolean[]; onFind: (i: number) => void;
  playerRef?: React.RefObject<{ x: number; z: number }>;
  /** Walking: skip drawing landmarks that are far away inside the mountain. */
  cull?: boolean;
}) {
  const s = LEVEL_SPECS[level];
  const { gates, done, target, finale, victory } = progress;
  const cleared = progress.cleared * 0.85 + (victory ? 0.15 : 0);
  // Fog thins in the district being worked on and lifts once its weeks are done.
  const fog = gates.map((state, i) => (state === "completed" ? 0 : state === "locked" ? 1 : 1 - done[i] * 0.75));
  fog.push(victory ? 0 : 1 - progress.cleared * 0.5);
  useFlowingTextures();
  useDelve(s);
  const md = MOODS[s.sky];
  return (
    <>
      <PeaksSky mood={s.sky} fog={1 - cleared} />
      <PeaksLights mood={s.sky} cleared={cleared} />
      <PeaksTerrain mood={s.sky} />
      <DistantPeaks tint={s.sky === "day" ? "#d6cfc6" : s.sky === "stars" ? "#7d8cb8" : "#9a8fc4"} />
      <MistSea tint={s.sky === "day" ? "#f4f1ff" : s.sky === "stars" ? "#9fb0d8" : "#b7a8dc"} />
      <StaticWorld spec={s} homes={homes} />
      <Nature spec={s} />
      <PeaksCliffs spec={s} homes={homes} />
      <RoofCaps spec={s} />
      <River />
      <Waterfalls />
      {s.gate === "mine" ? <MinePortal /> : <GreatDoor style={s.gate} solved={victory} />}
      <SequenceStair level={level} progress={done[0]} />
      <RuleForge level={level} progress={done[1]} />
      <Near at={DISTRICTS[2].landmark} r={LANDMARK_DRAW} on={cull}><BalanceGate at={DISTRICTS[2].landmark} level={level} progress={done[2]} /></Near>
      <Near at={DISTRICTS[3].landmark} r={LANDMARK_DRAW} on={cull}><Observatory at={DISTRICTS[3].landmark} progress={done[3]} gold={s.gold} /></Near>
      <Near at={FORGE_HEART} r={LANDMARK_DRAW} on={cull}>
        <GreatForge kind={s.finale} at={FORGE_HEART} lit={victory} />
        <DistrictArch at={[FORGE_ENTRANCE[0], 0, FORGE_ENTRANCE[2]]} ry={Math.PI / 2} span={ARCH_SPAN[4]} name="Great Forge" weeks={[WEEKS, WEEKS]} colour="#ff8a2a" state={finale} />
        {/* The Fog guardian and its seal over the Great Forge. */}
        <group position={[FORGE_HEART[0], 16, FORGE_HEART[2]]} scale={2.6}>
          <StrongholdSeal at={[0, 0, 0]} strength={1 - progress.cleared * 0.8} shattering={false} recovered={victory} colour="#a463ff" />
        </group>
        <FogGuardian at={[FORGE_HEART[0], 46, FORGE_HEART[2] - 8]} strength={1 - progress.cleared} defeated={victory} />
      </Near>
      {DISTRICTS.map((d, i) => {
        const state = gates[i];
        return (
          <group key={d.id}>
            <Near at={d.entrance} r={LANDMARK_DRAW} on={cull}>
            <DistrictArch at={[d.entrance[0], walkHeight(d.entrance[0], d.entrance[2]), d.entrance[2]]} ry={d.ry} span={ARCH_SPAN[i]} name={d.name} weeks={d.weeks} colour={d.colour} state={state} />
            <PatternCubes at={CUBE_AT[i].at} ry={CUBE_AT[i].ry} seq={CUBE_SEQS[level][i]} known={Math.max(2, Math.round(done[i] * CUBE_SEQS[level][i].length))} colour={d.colour} />
            </Near>
            {state === "completed" ? <Beacon at={[d.landmark[0], d.landmark[1] + (i === 2 ? 24 : 2), d.landmark[2]]} colour={PP.gold} height={90} width={0.6} /> : null}
          </group>
        );
      })}
      {target >= 0 ? <Beacon at={[TARGETS[target].at[0], walkHeight(TARGETS[target].at[0], TARGETS[target].at[2]), TARGETS[target].at[2]]} colour={TARGETS[target].colour} /> : null}
      <GlowRoute target={target} colour={target >= 0 ? TARGETS[target].colour : "#ffffff"} />
      <Townsfolk count={s.citizens} playerRef={playerRef} />
      <MineCarts count={s.carts} />
      <LightShafts at={SHAFTS} height={60} width={4} tilt={0.18} opacity={s.sky === "stars" ? 0.07 : 0.1} colour={s.sky === "stars" ? "#b8ccff" : "#ffe6b0"} />
      <Dust box={[-30, 30, 1, 28, -150, -30]} count={360} />
      <FogWisps density={fog} />
      <LostTiles found={found} onFind={onFind} playerRef={playerRef} />
      {s.sky !== "day" ? <Fireflies count={s.sky === "stars" ? 320 : 180} colour={s.sky === "stars" ? "#b6ffd9" : "#ffe6a8"} /> : null}
      {s.sky === "stars" || s.sky === "darkStorm" ? <Snowfall count={900} /> : <Birds count={8} />}
      <pointLight position={[-46, 12, 18]} color={md.sunLight} intensity={20} distance={40} decay={1.5} />
    </>
  );
}
