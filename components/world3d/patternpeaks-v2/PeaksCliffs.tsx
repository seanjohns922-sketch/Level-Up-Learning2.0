"use client";
// the cliffs of Pattern Peaks ARE the town. Terraced rows of carved doorways climb the
// valley walls, joined by zig-zag stairs, with walkways, railings, balconies and chimneys venting from the rock.
// Chain bridges cross the valley, forge-lit cave mouths glow at street level, and chunky low-poly outcrops,
// overhangs (with pines), cracks and moss break up the rock. The valley floor gets forge sheds, ore piles,
// anvils, crates, a waterwheel and lanterns. Everything is merged (Bake) or instanced, so it stays iPad-friendly.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { hash01, rememberBuilds } from "@/components/world3d/three-build-utils";
import { Bake, Baked, M4, MOODS, uvBox, usePeaksMats } from "./PeaksKit";
import { addClutter, addHangingLantern, addHome, addLamp, addObelisk, addRailing, addRubble, addBrazier, chimneyBehind, framer, type Home } from "./peaksBuild";
import { DISTRICTS, MOUNDS, RIVER, RIVER_HALF, ROADS, distToPolyline, heightAt, isSteep, walkHeight, type GateStyle, type Spec, type V2, type V3 } from "./peaksLayout";
import { Smoke, Sparks } from "./PeaksLife";

const TIER: Record<GateStyle, number> = { mine: 0, carved: 1, grand: 2, kingdom: 3 };

/* ───────────── Where the cliff town goes ───────────── */

/** A straight run along a valley wall: `a`→`c` is a line on the valley floor, `face` the way the doors face. */
type Run = { a: V2; c: V2; face: number; rows: number[][]; keepOut?: (x: number, z: number) => boolean };
const RUNS: Run[] = [
  // East wall: the main cliff street, growing a row a year.
  { a: [39, 106], c: [39, 44], face: -Math.PI / 2, rows: [[7], [7, 19], [7, 19, 31], [7, 19, 31, 43]], keepOut: (x, z) => Math.hypot(x - 45.2, z - 60) < 9 },
  // West wall, above the two ledges that are already there.
  { a: [-42, 58], c: [-42, -8], face: Math.PI / 2, rows: [[], [30], [30, 41], [30, 41, 52]] },
  // Either side of the young mine's portal (later years carve the great gate front here instead).
  { a: [-45, -5], c: [-15, -5], face: 0, rows: [[8], [], [], []] },
  { a: [15, -5], c: [45, -5], face: 0, rows: [[8], [], [], []], keepOut: (x) => Math.abs(x - 40) < 6 },
];
// The young mine's rope bridge; later years keep the view up the valley to the Great Door clear.
const BRIDGES_BY_TIER: { z: number; y: number }[][] = [
  [{ z: 44, y: 12 }],
  [],
  [],
  [],
];
const CAVES: { a: V2; face: number }[] = [{ a: [-40, 100], face: Math.PI / 2 }, { a: [-40, 94], face: Math.PI / 2 }];
const SEG = 7.5;

/** March from a valley point into the rock (against `f`) until the ground rises above `y`. */
function marchTo(x: number, z: number, fx: number, fz: number, y: number, max = 60): number | null {
  for (let d = 0; d < max; d += 0.3) if (heightAt(x - fx * d, z - fz * d) > y) return d;
  return null;
}

type Plan = { geos: Record<string, THREE.BufferGeometry>; smoke: V3[]; sparks: V3[]; keep: V3[]; rects: [number, number, number, number][]; circles: [number, number, number][] };
/** The cliff town for a level, built once and shared by the scene and the walking physics. */
export const cliffPlan = rememberBuilds(buildCliffTown);

function buildCliffTown(spec: Spec): Plan {
  const b = new Bake(), tier = TIER[spec.gate];
  const glow: V3[] = [], smoke: V3[] = [], sparks: V3[] = [], keep: V3[] = [], rects: Plan["rects"] = [], circles: Plan["circles"] = [];
  const rail = (["timber", "stone", "stone", "chain"] as const)[tier];
  let seed = 600;

  RUNS.forEach((run) => {
    const rows = run.rows[tier]; if (!rows.length) return;
    const fx = Math.sin(run.face), fz = Math.cos(run.face);
    const R = Math.hypot(run.c[0] - run.a[0], run.c[1] - run.a[1]), ux = (run.c[0] - run.a[0]) / R, uz = (run.c[1] - run.a[1]) / R;
    const n = Math.floor(R / SEG), segLen = R / n;
    const base = (s: number): V2 => [run.a[0] + ux * s, run.a[1] + uz * s];
    rows.forEach((y, k) => {
      // Depth of the rock face along the run (smoothed so the row reads as one carved street).
      const raw = Array.from({ length: n }, (_, i) => { const [x, z] = base((i + 0.5) * segLen); return marchTo(x, z, fx, fz, y + 2.5); });
      const depth = raw.map((d, i) => { const near = [raw[i - 1], d, raw[i + 1]].filter((v): v is number => v != null); return d == null || !near.length ? null : near.reduce((t, v) => t + v, 0) / near.length - 0.55; });
      const W = k === 0 && tier > 0 ? 3.4 : 3.8;
      // Stairs climb to the next row at alternating ends; the row below keeps those two bays free of doors.
      const stairAtEnd = k % 2 === 0, hasStair = k < rows.length - 1;
      depth.forEach((d, i) => {
        if (d == null) return;
        const [bx, bz] = base((i + 0.5) * segLen), px = bx - fx * d, pz = bz - fz * d;
        if (run.keepOut?.(px, pz)) return;
        const put = framer(b, px, 0, pz, run.face), L = segLen + 0.7;
        // The terrace: a walkway with a retaining wall down to the ground (timber trestles in the young mine).
        const fxw = px + fx * W, fzw = pz + fz * W, floor = Math.min(heightAt(fxw, fzw), heightAt(px + fx * W * 0.5, pz + fz * W * 0.5)) - 1;
        const H = y - floor;
        if (H > 0.6) {
          if (tier === 0) {
            put("timber", uvBox(L, 0.3, W, [2, 2]), 0, y - 0.15, W / 2);
            [-L / 2 + 0.4, 0, L / 2 - 0.4].forEach((lx) => put("timber", uvBox(0.38, H, 0.38, [2, 2]), lx, y - H / 2, W - 0.35));
            put("timber", uvBox(L, 0.36, 0.36, [2, 2]), 0, y - 0.55, W - 0.35);
            if (H > 3) put("timber", uvBox(0.22, Math.hypot(L / 2, H - 1) * 0.95, 0.22, [2, 2]), -L / 4, y - H / 2, W - 0.35, 0, 0, Math.atan2(L / 2, H - 1));
          } else {
            put("stone", uvBox(L, H, W, [4, 4]), 0, y - H / 2, W / 2);
            put("cobble", uvBox(L - 0.1, 0.1, W - 0.4, [2, 2]), 0, y + 0.05, W / 2 - 0.1);
            put("darkStone", uvBox(L + 0.1, 0.5, 0.6), 0, y - 0.3, W + 0.05);
            if (H > 3.4) put("carved", uvBox(L - 1.6, Math.min(3.2, H - 2), 0.22, [6, 6]), 0, y - 0.9 - Math.min(3.2, H - 2) / 2, W + 0.06);
            for (let lx = -L / 2 + 1; lx < L / 2; lx += 2.4) put("darkStone", uvBox(0.6, 1.1, 0.7), lx, y - 1.1, W + 0.2);
            // Forge light glowing out of arched openings at street level.
            if (floor < 1 && H > 5 && i % 3 === 1) {
              put("glowForge", new THREE.PlaneGeometry(2.4, 3.2), 0, floor + 1 + 1.6, W + 0.07);
              put("darkStone", uvBox(3.4, 0.6, 0.5), 0, floor + 1 + 3.5, W + 0.2);
              [-1.45, 1.45].forEach((lx) => put("darkStone", uvBox(0.5, 3.4, 0.5), lx, floor + 1 + 1.7, W + 0.2));
              sparks.push([px + fx * (W + 1), floor + 2.5, pz + fz * (W + 1)]);
            }
          }
          if (floor < 1.5) {
            // Ground-level terraces block the way (the runs are axis-aligned, so a box is exact).
            const lx = Math.cos(run.face), lz = -Math.sin(run.face), xs = [px - lx * L / 2, px + lx * L / 2, fxw - lx * L / 2, fxw + lx * L / 2], zs = [pz - lz * L / 2, pz + lz * L / 2, fzw - lz * L / 2, fzw + lz * L / 2];
            rects.push([Math.min(...xs) - 0.4, Math.max(...xs) + 0.4, Math.min(...zs) - 0.4, Math.max(...zs) + 0.4]);
          }
        }
        // Railing along the walkway edge.
        const ex = px + fx * (W - 0.25), ez = pz + fz * (W - 0.25), lxv = Math.cos(run.face), lzv = -Math.sin(run.face);
        addRailing(b, [ex - lxv * L / 2, ez - lzv * L / 2], [ex + lxv * L / 2, ez + lzv * L / 2], () => y, rail, 2.4);
        // A home carved into the cliff, unless a stair passes here.
        keep.push([px, y + 3, pz]);
        if (hasStair && (stairAtEnd ? i >= n - 2 : i < 2)) return;
        const s = seed++, storeys = tier > 0 && hash01(s, 9) < 0.35 ? 2 : 1;
        const h: Home = { x: px, y, z: pz, ry: run.face, w: segLen - 1.5, storeys, seed: s, forge: hash01(s, 4) < 0.25, gold: spec.gold, chimney: chimneyBehind(px, y, pz, run.face, storeys) };
        addHome(b, h, glow, smoke, sparks);
        put("roughRock", new THREE.DodecahedronGeometry(1, 0).scale((segLen - 1) / 2, 1.4, 1.8), 0, y + 4.4 * storeys + 1.6, -1.6, hash01(s, 3));
        if (storeys === 1) keep.push([px, y + 7, pz]);
      });
      // The stair up to the next row, hugging the rock.
      if (!hasStair) return;
      const rise = rows[k + 1] - y, steps = Math.ceil(rise / 0.7), s0 = stairAtEnd ? R - 2 * segLen + 1 : 2 * segLen - 1, s1 = stairAtEnd ? R - 0.6 : 0.6;
      for (let j = 0; j < steps; j++) {
        const t = (j + 0.5) / steps, hgt = y + (rise * (j + 1)) / steps, [bx, bz] = base(s0 + (s1 - s0) * t), d = marchTo(bx, bz, fx, fz, hgt);
        if (d == null) continue;
        const cx = bx - fx * (d - 1.6), cz = bz - fz * (d - 1.6), run1 = Math.abs(s1 - s0) / steps + 0.1;
        const put = framer(b, cx, 0, cz, run.face);
        if (tier === 0) { put("timber", uvBox(run1, 0.32, 2.6, [2, 2]), 0, hgt - 0.16, 0); if (j % 3 === 0) put("timber", uvBox(0.26, 4, 0.26, [2, 2]), 0, hgt - 2, 1.1); }
        else put(j % 2 ? "stone" : "darkStone", uvBox(run1, 4.5, 2.6, [4, 4]), 0, hgt - 2.25, 0);
        if (j % 4 === 0) keep.push([cx, hgt, cz]);
      }
    });
  });

  // Chain bridges across the valley (a rope bridge in the young mine).
  BRIDGES_BY_TIER[tier].forEach(({ z, y }) => {
    const dw = marchTo(-20, z, 1, 0, y + 0.4, 70), de = marchTo(20, z, -1, 0, y + 0.4, 70);
    if (dw == null || de == null) return;
    const xw = -20 - dw + 0.6, xe = 20 + de - 0.6, span = xe - xw, sag = span * 0.035;
    const deck = (t: number) => y - sag * 4 * t * (1 - t);
    const at = (t: number) => xw + span * t;
    const planks = Math.ceil(span / 0.78);
    for (let k = 0; k < planks; k++) {
      const t = (k + 0.5) / planks, slope = (deck(t + 0.001) - deck(t)) / (span * 0.001);
      b.add("timber", uvBox(0.62, 0.14, 2.8, [2, 2]), M4(at(t), deck(t), z, 0, 0, Math.atan(slope)));
    }
    const ropeKey = tier === 0 ? "rope" : "iron", hang = Math.ceil(span / 2.4);
    for (let k = 0; k < hang; k++) {
      const t0 = k / hang, t1 = (k + 1) / hang, x0 = at(t0), x1 = at(t1);
      [-1.45, 1.45].forEach((oz) => {
        [1.25, 0.6].forEach((lift) => {
          const y0 = deck(t0) + lift, y1 = deck(t1) + lift;
          b.add(ropeKey, uvBox(Math.hypot(x1 - x0, y1 - y0) + 0.04, 0.09, 0.09), M4((x0 + x1) / 2, (y0 + y1) / 2, z + oz, 0, 0, Math.atan2(y1 - y0, x1 - x0)));
        });
        b.add(ropeKey, uvBox(0.07, 1.25, 0.07), M4(x0, deck(t0) + 0.62, z + oz));
      });
      if (k % 5 === 2) addHangingLantern(b, x0, deck(t0) + 1.25, z + 1.45, 0.35);
    }
    // Anchors: stone piers with braziers (timber posts in the mine).
    [xw, xe].forEach((x, s) => {
      const out = s === 0 ? -1 : 1;
      if (tier === 0) { [-1.5, 1.5].forEach((oz) => b.add("timber", uvBox(0.45, 3.4, 0.45, [2, 2]), M4(x, y + 1.2, z + oz))); }
      else {
        b.add("stone", uvBox(3.2, 3, 4.6, [4, 4]), M4(x + out * 1.2, y - 1.4, z));
        [-1.9, 1.9].forEach((oz) => { b.add("pillar", uvBox(0.9, 4.2, 0.9), M4(x, y + 2.1, z + oz)); sparks.push(addBrazier(b, x, y + 4.2, z + oz)); });
      }
      keep.push([x, y, z]);
    });
  });

  // Forge-lit cave mouths at street level.
  CAVES.slice(0, tier === 0 ? 1 : 2).forEach(({ a, face }, k) => {
    const fx = Math.sin(face), fz = Math.cos(face), d = marchTo(a[0], a[1], fx, fz, 2.5); if (d == null) return;
    const px = a[0] - fx * (d - 0.4), pz = a[1] - fz * (d - 0.4), y = walkHeight(px + fx * 2, pz + fz * 2), put = framer(b, px, y, pz, face);
    put("c:paint", uvBox(4.4, 5.4, 3), 0, 2.7, -1.6, 0, 0, 0, "#140a06");
    put("glowForge", new THREE.PlaneGeometry(3.6, 4.6), 0, 2.4, -0.15);
    put("lava", new THREE.PlaneGeometry(3.4, 1.6).rotateX(-Math.PI / 2), 0, 0.1, -0.9);
    [-1, 1].forEach((s) => put("roughRock", new THREE.DodecahedronGeometry(1, 0).scale(1.5, 3.4, 1.8), s * 2.9, 2.9, 0.1, hash01(k, s + 2)));
    put("roughRock", new THREE.DodecahedronGeometry(1, 0).scale(4, 1.4, 1.9), 0, 6, 0.1, hash01(k, 7));
    if (tier === 0) { [-1.9, 1.9].forEach((lx) => put("timber", uvBox(0.4, 4.8, 0.4, [2, 2]), lx, 2.4, 0.4)); put("timber", uvBox(4.4, 0.45, 0.5, [2, 2]), 0, 4.9, 0.4); }
    sparks.push([px + fx * 1.2, y + 1.5, pz + fz * 1.2]);
    smoke.push([px - fx * 0.5, y + 7.5, pz - fz * 0.5]);
    keep.push([px, y + 3, pz]);
  });

  buildGateWardens(b, tier, circles);
  buildValleyFloor(b, tier, smoke, sparks, circles);
  return { geos: b.build(), smoke, sparks, keep, rects, circles };
}

/** What frames the gate when you look up the valley from the spawn. */
/** Level 3 only: the young mine (later years carve the Great Door: PeaksDelve). */
function buildGateWardens(b: Bake, tier: number, circles: Plan["circles"]) {
  if (tier !== 0) return;
  {
    // Mine headframes either side of the portal: timber towers with winding wheels and rope down the shaft.
    [-1, 1].forEach((s) => {
      const x = s * 16.5, z = -9, H = 17;
      [-1.4, 1.4].forEach((ox) => [-1.4, 1.4].forEach((oz) => b.add("timber", uvBox(0.5, H, 0.5, [2, 2]), M4(x + ox, H / 2, z + oz))));
      for (let y = 3; y < H; y += 3.4) { b.add("timber", uvBox(3.3, 0.3, 0.3, [2, 2]), M4(x, y, z + 1.4)); b.add("timber", uvBox(0.3, 0.3, 3.3, [2, 2]), M4(x + 1.4 * s, y, z)); b.add("timber", uvBox(0.2, 4.2, 0.2, [2, 2]), M4(x, y + 1.7, z + 1.45, 0, 0, 0.78)); }
      b.add("timber", uvBox(4, 0.5, 4, [2, 2]), M4(x, H, z));
      b.add("timber", new THREE.TorusGeometry(1.7, 0.2, 5, 16), M4(x, H + 1.9, z, Math.PI / 2));
      for (let k = 0; k < 4; k++) b.add("timber", uvBox(0.14, 3.3, 0.14, [2, 2]), M4(x, H + 1.9, z, Math.PI / 2, 0, (k * Math.PI) / 4));
      b.add("rope", uvBox(0.08, H, 0.08), M4(x - s * 1.6, H / 2 + 1, z));
      addHangingLantern(b, x, H - 0.3, z + 1.6, 0.6);
      circles.push([x, z, 2.4]);
    });
    // The outline of the great door the miners plan to carve, chalked in glowing runes on the rock.
    const F = -12.45;
    [-1, 1].forEach((s) => { b.add("stone", uvBox(1, 13, 0.4), M4(s * 7.2, 14.5, F)); b.add("glowEmerald", uvBox(0.16, 12, 0.16), M4(s * 6.4, 14.5, F + 0.22)); });
    for (let k = 0; k < 3; k++) b.add("stone", uvBox(15.4 - k * 4, 0.9, 0.4), M4(0, 21.4 + k * 0.9, F));
    b.add("glowEmerald", uvBox(12.8, 0.16, 0.16), M4(0, 20.6, F + 0.22));
    b.add("brass", new THREE.OctahedronGeometry(1.1, 0).scale(1, 1.3, 0.4), M4(0, 25.6, F + 0.3));
  }
}

/** Valley floor: forge sheds, anvils, ore piles, crates and lanterns along the paths. */
function buildValleyFloor(b: Bake, tier: number, smoke: V3[], sparks: V3[], circles: Plan["circles"]) {
  const free = (x: number, z: number, r: number) =>
    !isSteep(x, z) && heightAt(x, z) > -0.4 &&
    ROADS.every((rd) => distToPolyline(x, z, rd.pts) > rd.width / 2 + r + 0.6) &&
    MOUNDS.every(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) > mr + r + 1.5) &&
    distToPolyline(x, z, RIVER) > RIVER_HALF + r + 1.5 &&
    DISTRICTS.every((d) => Math.hypot(x - d.entrance[0], z - d.entrance[2]) > r + 8) &&
    Math.hypot(x + 9, z - 86) > r + 6 && Math.hypot(x - 9.5, z - 82) > r + 5;
  // Forge sheds: three stone walls, a lean-to roof, a glowing hearth, a chimney and an anvil out front.
  const sheds: [number, number, number][] = [[12, 62, Math.PI / 2], [-14, 38, -Math.PI / 2], [14, 16, Math.PI / 2], [-16, 100, Math.PI / 2], [26, 88, -Math.PI / 2]];
  sheds.slice(0, 3 + Math.min(tier, 2)).forEach(([x, z, ry], k) => {
    if (!free(x, z, 3.4)) return;
    const y = walkHeight(x, z), put = framer(b, x, y, z, ry);
    put("stone", uvBox(5.6, 3.4, 0.6, [4, 4]), 0, 1.7, -2.2);
    [-1, 1].forEach((s) => put("stone", uvBox(0.6, 3.4, 4.6, [4, 4]), s * 2.6, 1.7, -0.2));
    put("timber", uvBox(6.4, 0.3, 5.4, [2, 2]), 0, 3.7, -0.1, 0, 0.16);
    put("stone", uvBox(2.2, 1, 1.4, [4, 4]), -1, 0.5, -1.3);
    put("glowForge", new THREE.PlaneGeometry(1.8, 1).rotateX(-Math.PI / 2), -1, 1.02, -1.3);
    put("stone", uvBox(1.1, 4.4, 1.1, [4, 4]), -1.4, 4.2, -2);
    put("iron", uvBox(0.9, 0.35, 0.42), 0.6, 0.95, 1.7); put("iron", uvBox(0.4, 0.75, 0.32), 0.6, 0.4, 1.7);
    put("iron", uvBox(0.12, 0.12, 0.9), 0.9, 1.2, 1.7, 0.5);
    addClutter(b, x + Math.cos(ry) * 3.6, y, z - Math.sin(ry) * 3.6, 70 + k);
    smoke.push([x - Math.cos(ry) * 1.4 - Math.sin(ry) * 2, y + 6.6, z + Math.sin(ry) * 1.4 - Math.cos(ry) * 2]);
    sparks.push([x - Math.cos(ry) * 1 - Math.sin(ry) * 1.3, y + 1.3, z + Math.sin(ry) * 1 - Math.cos(ry) * 1.3]);
    circles.push([x, z, 3.4]);
  });
  // Ore heaps by the rails (gold and crystal glinting in the rock), crates, anvils.
  const heaps: V2[] = [[24, 54], [-28, 62], [8, 40], [-8, 22], [26, 72], [-28, 84], [-8, 58], [28, 34]];
  heaps.forEach(([x, z], k) => {
    if (!free(x, z, 2.2)) return;
    const y = walkHeight(x, z);
    for (let j = 0; j < 9; j++) {
      const a = hash01(k * 13 + j, 1) * Math.PI * 2, r = hash01(k * 13 + j, 2) * 1.6, s = 0.5 + (1 - r / 1.6) * 0.6;
      b.add(j % 4 === 0 ? (k % 2 ? "gold" : "crystal") : "roughRock", new THREE.DodecahedronGeometry(s, 0), M4(x + Math.cos(a) * r, y + s * 0.6 + (1.6 - r) * 0.35, z + Math.sin(a) * r, a, j));
    }
    b.add("iron", uvBox(0.1, 1.4, 0.1), M4(x + 1.9, y + 0.7, z, 0, 0, 0.4));
    addClutter(b, x - 2.6, y, z + 1, 90 + k);
    circles.push([x, z, 2]);
  });
  // Lanterns along every valley path.
  ROADS.forEach((rd, ri) => {
    if (rd.kind !== "cobble") return;
    for (let i = 0; i < rd.pts.length - 1; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (let t = 5; t < len - 2; t += 10) {
        const side = (Math.floor(t / 10) + ri) % 2 ? 1 : -1, nx = -(bz - az) / len, nz = (bx - ax) / len;
        const x = ax + ((bx - ax) * t) / len + nx * side * (rd.width / 2 + 0.9), z = az + ((bz - az) * t) / len + nz * side * (rd.width / 2 + 0.9);
        if (ri === 0 || isSteep(x, z) || walkHeight(x, z) < -0.4 || distToPolyline(x, z, RIVER) < RIVER_HALF + 1) continue;
        addLamp(b, x, walkHeight(x, z), z, 3);
      }
    }
  });
  // A stone lantern avenue up the main street to the door stair (the kingdom has patterned obelisks nearer it).
  if (tier === 3) for (let z = 58; z > 16; z -= 14) [-9.5, 9.5].forEach((x) => { addObelisk(b, x, walkHeight(x, z), z, 11, true); circles.push([x, z, 1.4]); });
  if (tier > 0) for (let z = 84; z > 16; z -= 12) {
    if (tier === 3 && z < 62) break;
    [-6.2, 6.2].forEach((x) => {
      const y = walkHeight(x, z);
      b.add("darkStone", uvBox(1.8, 0.6, 1.8), M4(x, y + 0.3, z));
      b.add("pillar", uvBox(1.1, 4.6, 1.1), M4(x, y + 2.9, z));
      b.add("darkStone", uvBox(1.6, 0.4, 1.6), M4(x, y + 5.4, z));
      b.add("glowWarm", uvBox(0.8, 1, 0.8), M4(x, y + 6.1, z));
      b.add("darkStone", new THREE.ConeGeometry(1.1, 0.9, 4), M4(x, y + 7.05, z, Math.PI / 4));
      circles.push([x, z, 1]);
    });
  }
  addRubble(b, 33, walkHeight(33, 98), 98, 1.6, 120);
}

/* ───────────── The rock itself: outcrops, overhangs with pines, cracks and moss ───────────── */

const MOSS_AXIS = new THREE.Vector3(0, 0.85, 0.52).normalize();
const ROCK_COLS = ["#8f857a", "#7f766c", "#978b7c", "#736a61", "#867b70"].map((c) => new THREE.Color(c));
const MOSS_COLS = ["#5d7b37", "#6a8a3f", "#4f6c31"].map((c) => new THREE.Color(c));
/** A chunky low-poly boulder: a lumpy dodecahedron (36 triangles), flattened at the back, mossy on top. */
function rockGeometry(seed: number) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = Math.round(x * 50) * 7 + Math.round(y * 50) * 131 + Math.round(z * 50) * 1031;
    const r = 0.78 + hash01(key, seed * 17 + 3) * 0.44;
    p.setXYZ(i, x * r, y * r * (y < -0.3 ? 0.7 : 1), z < -0.2 ? z * r * 0.45 : z * r);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal as THREE.BufferAttribute, col = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let t = 0; t < p.count; t += 3) {
    v.set(nrm.getX(t), nrm.getY(t), nrm.getZ(t));
    const mossy = v.dot(MOSS_AXIS) > 0.72 && hash01(t, seed) > 0.45, c = mossy ? MOSS_COLS[t % 3] : ROCK_COLS[Math.floor(hash01(t, seed + 9) * ROCK_COLS.length)];
    for (let j = 0; j < 3; j++) { col[(t + j) * 3] = c.r; col[(t + j) * 3 + 1] = c.g; col[(t + j) * 3 + 2] = c.b; }
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
export function pineGeometry() {
  const b = new Bake();
  b.add("c:paint", new THREE.CylinderGeometry(0.22, 0.32, 2, 6), M4(0, 1, 0), "#5a3d26");
  [[2.2, 3.2, 2.2, "#2f5d3a"], [1.8, 2.8, 3.8, "#356b40"], [1.3, 2.4, 5.2, "#3d7a48"], [0.8, 2.0, 6.4, "#468a52"]].forEach(([r, h, y, c]) => b.add("c:paint", new THREE.ConeGeometry(r as number, h as number, 7, 1, true), M4(0, y as number, 0), c as string));
  return b.build()["c:paint"];
}

function InstancedSet({ geo, mat, items, tints }: { geo: THREE.BufferGeometry; mat: THREE.Material; items: THREE.Matrix4[]; tints?: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = ref.current; if (!im) return;
    items.forEach((m, i) => im.setMatrixAt(i, m));
    tints?.forEach((c, i) => im.setColorAt(i, c));
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [items, tints]);
  return items.length ? <instancedMesh ref={ref} args={[geo, mat, items.length]} frustumCulled={false} /> : null;
}

type RockSets = { rocks: THREE.Matrix4[][]; tints: THREE.Color[][]; slabs: THREE.Matrix4[]; cracks: THREE.Matrix4[]; pines: THREE.Matrix4[] };
/** A level's rocks, scattered once per level (its keep-clear spots and homes follow from its spec). */
const rockSets = rememberBuilds(scatterRock);
function scatterRock(spec: Spec, keep: V3[], homes: Home[]): RockSets {
  const tier = TIER[spec.gate], snow = MOODS[spec.sky].snowLine, gateHalf = tier === 0 ? 11.5 : tier === 1 ? 35 : 44;
  const out: RockSets = { rocks: [[], [], []], tints: [[], [], []], slabs: [], cracks: [], pines: [] };
  const n = new THREE.Vector3(), xa = new THREE.Vector3(), ya = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), basis = new THREE.Matrix4(), sc = new THREE.Matrix4();
  const blocked = (x: number, y: number, z: number) =>
    (Math.abs(x) < gateHalf && z < -4) || (Math.abs(x - 40) < 6 && z < -6) || (x < -74 && x > -87 && z > 62 && z < 90) || (x > 66 && z > 4 && z < 44) ||
    Math.hypot(x - 45.2, z - 60) < 9 ||
    MOUNDS.some(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) < mr + 2.5) ||
    DISTRICTS.some((d) => Math.hypot(x - d.entrance[0], z - d.entrance[2]) < 9) ||
    keep.some(([kx, ky, kz]) => Math.abs(y - ky) < 7.5 && Math.hypot(x - kx, z - kz) < 7) ||
    homes.some((h) => Math.abs(y - h.y - 3) < 6 && Math.hypot(x - h.x, z - h.z) < 6.5);
  let k = 0;
  for (let gx = -124; gx <= 124; gx += 3) for (let gz = -22; gz <= 166; gz += 3) {
    k++;
    const x = gx + (hash01(k, 1) - 0.5) * 2.4, z = gz + (hash01(k, 2) - 0.5) * 2.4, y = heightAt(x, z);
    // Height first: the slope's four extra samples are only needed where a rock could go.
    if (y < (z > 108 ? -70 : 1.2) || y > snow - 6) continue;
    const dx = (heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), dz = (heightAt(x, z + 0.5) - heightAt(x, z - 0.5)), slope = Math.hypot(dx, dz);
    if (slope < 1.0 || blocked(x, y, z)) continue;
    n.set(-dx, 1, -dz).normalize();
    xa.crossVectors(up, n).normalize(); ya.crossVectors(n, xa);
    const roll = (hash01(k, 3) - 0.5) * 0.8, c = Math.cos(roll), s = Math.sin(roll);
    const rx = xa.clone().multiplyScalar(c).addScaledVector(ya, s), ry = ya.clone().multiplyScalar(c).addScaledVector(xa, -s);
    const r = hash01(k, 4);
    if (r < 0.045 && y > 12 && y < snow - 12 && out.slabs.length < 40) {
      // An overhanging ledge of rock with a pine or two on it.
      const yaw = Math.atan2(n.x, n.z), w = 4 + hash01(k, 5) * 3;
      const px = x + n.x * 1.4, pz = z + n.z * 1.4, top = y + 0.9;
      out.slabs.push(new THREE.Matrix4().compose(new THREE.Vector3(px, y, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(w, 1.2, 3.2)));
      [-0.3, 0.3].slice(0, 1 + (hash01(k, 6) > 0.5 ? 1 : 0)).forEach((o, j) => {
        const sx = px + Math.cos(yaw) * o * w + n.x * 0.6, sz2 = pz - Math.sin(yaw) * o * w + n.z * 0.6, s2 = 0.7 + hash01(k + j, 7) * 0.5;
        out.pines.push(new THREE.Matrix4().compose(new THREE.Vector3(sx, top - 0.2, sz2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash01(k, 8) * 6, 0)), new THREE.Vector3(s2, s2, s2)));
      });
      continue;
    }
    if (r < 0.15 && y > 3) {
      const len = 4 + hash01(k, 9) * 9;
      basis.makeBasis(rx, ry, n); sc.makeScale(0.32 + hash01(k, 10) * 0.25, len, 0.6);
      const m = new THREE.Matrix4().multiplyMatrices(basis, sc); m.setPosition(x - n.x * 0.12, y, z - n.z * 0.12);
      out.cracks.push(m);
    }
    if (r > 0.6) continue;
    const size = 1.4 + hash01(k, 11) * 2.6 + Math.min(1.6, y * 0.025);
    basis.makeBasis(rx, ry, n); sc.makeScale(size * (1.1 + hash01(k, 12) * 0.9), size * (0.8 + hash01(k, 13) * 0.6), size * (0.55 + hash01(k, 14) * 0.35));
    const m = new THREE.Matrix4().multiplyMatrices(basis, sc); m.setPosition(x - n.x * size * 0.12, y, z - n.z * size * 0.12);
    const v = k % 3, tint = 0.82 + hash01(k, 15) * 0.3;
    out.rocks[v].push(m); out.tints[v].push(new THREE.Color(tint, tint * (0.97 + hash01(k, 16) * 0.05), tint * 0.95));
  }
  // Sheer walls: stack boulders up every cliff foot so no wall reads as one flat face.
  const dirs = Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);
  k = 50000;
  for (let gx = -100; gx <= 100; gx += 2.6) for (let gz = -22; gz <= 170; gz += 2.6) {
    const y0 = heightAt(gx, gz);
    if (y0 < (gz > 108 ? -140 : -3) || isSteep(gx, gz)) continue;
    for (const [dx, dz] of dirs) {
      if (heightAt(gx + dx * 4, gz + dz * 4) - y0 < 5) continue;
      k++;
      const top = Math.min(heightAt(gx + dx * 8, gz + dz * 8), snow - 6);
      for (let y = Math.max(y0, top - 60) + 1.2 + hash01(k, 20) * 1.5; y < top - 0.5; y += 3.2 + hash01(k + y, 21) * 1.8) {
        const d = marchTo(gx, gz, -dx, -dz, y, 10); if (d == null) break;
        const x = gx + dx * d, z = gz + dz * d;
        if (blocked(x, y, z) || hash01(k + y * 3, 22) > 0.7) continue;
        n.set(-dx, 0.25, -dz).normalize(); xa.crossVectors(up, n).normalize(); ya.crossVectors(n, xa);
        const size = 1.4 + hash01(k + y, 23) * 2;
        basis.makeBasis(xa, ya, n); sc.makeScale(size * (1.2 + hash01(k + y, 24) * 0.8), size * (0.8 + hash01(k + y, 25) * 0.5), size * 0.6);
        const m = new THREE.Matrix4().multiplyMatrices(basis, sc); m.setPosition(x - n.x * size * 0.2, y, z - n.z * size * 0.2);
        const v = Math.floor(hash01(k + y, 26) * 3), tint = 0.8 + hash01(k + y, 27) * 0.28;
        out.rocks[v].push(m); out.tints[v].push(new THREE.Color(tint, tint * 0.98, tint * 0.94));
      }
      break;
    }
  }
  return out;
}

function CliffRock({ spec, keep, homes }: { spec: Spec; keep: V3[]; homes: Home[] }) {
  const m = usePeaksMats();
  const geos = useMemo(() => ({ rocks: [rockGeometry(1), rockGeometry(2), rockGeometry(3)], slab: rockGeometry(4), crack: new THREE.BoxGeometry(1, 1, 1), pine: pineGeometry() }), []);
  useEffect(() => () => { geos.rocks.forEach((g) => g.dispose()); geos.slab.dispose(); geos.crack.dispose(); geos.pine.dispose(); }, [geos]);
  const mats = useMemo(() => ({ rock: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), crack: new THREE.MeshStandardMaterial({ color: "#2a2420", roughness: 1 }) }), []);
  useEffect(() => () => { mats.rock.dispose(); mats.crack.dispose(); }, [mats]);
  const sets = useMemo(() => rockSets(spec, keep, homes), [spec, keep, homes]);
  return (
    <>
      {geos.rocks.map((g, i) => <InstancedSet key={i} geo={g} mat={mats.rock} items={sets.rocks[i]} tints={sets.tints[i]} />)}
      <InstancedSet geo={geos.slab} mat={mats.rock} items={sets.slabs} />
      <InstancedSet geo={geos.crack} mat={mats.crack} items={sets.cracks} />
      <InstancedSet geo={geos.pine} mat={m.paint} items={sets.pines} />
    </>
  );
}

/* ───────────── The waterwheel at the foot of the east terraces ───────────── */

const WHEEL: V3 = [39.2, 2.4, 74];
function Waterwheel() {
  const ref = useRef<THREE.Group>(null);
  const geos = useMemo(() => {
    const b = new Bake(), R = 3.3;
    [-0.75, 0.75].forEach((x) => b.add("timber", new THREE.TorusGeometry(R, 0.17, 5, 20).rotateY(Math.PI / 2), M4(x, 0, 0)));
    for (let k = 0; k < 6; k++) b.add("timber", uvBox(0.2, R * 2, 0.2, [2, 2]), M4(0, 0, 0, 0, (k * Math.PI) / 6));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; b.add("timber", uvBox(1.8, 0.12, 0.9, [2, 2]), M4(0, Math.cos(a) * R, Math.sin(a) * R, 0, -a)); }
    b.add("iron", new THREE.CylinderGeometry(0.3, 0.3, 2.2, 8).rotateZ(Math.PI / 2), M4(0, 0, 0));
    return b.build();
  }, []);
  const frame = useMemo(() => {
    const b = new Bake();
    b.add("iron", new THREE.CylinderGeometry(0.22, 0.22, 4.4, 8).rotateZ(Math.PI / 2), M4(WHEEL[0] + 2.4, WHEEL[1], WHEEL[2]));
    [-1.6, 1.6].forEach((oz) => b.add("timber", uvBox(0.5, 3.4, 0.5, [2, 2]), M4(WHEEL[0] - 1.2, 1, WHEEL[2] + oz)));
    b.add("timber", uvBox(0.5, 0.5, 3.8, [2, 2]), M4(WHEEL[0] - 1.2, WHEEL[1], WHEEL[2]));
    return b.build();
  }, []);
  useFrame((_, d) => { if (ref.current) ref.current.rotation.x -= d * 0.6; });
  return (
    <>
      <group ref={ref} position={WHEEL}><Baked geos={geos} /></group>
      <Baked geos={frame} />
    </>
  );
}

/* ───────────── All of it ───────────── */

export function PeaksCliffs({ spec, homes }: { spec: Spec; homes: Home[] }) {
  const plan = useMemo(() => cliffPlan(spec), [spec]);
  return (
    <>
      <Baked geos={plan.geos} />
      <Smoke at={plan.smoke} />
      <Sparks at={plan.sparks} per={6} />
      <CliffRock spec={spec} keep={plan.keep} homes={homes} />
      <Waterwheel />
    </>
  );
}
