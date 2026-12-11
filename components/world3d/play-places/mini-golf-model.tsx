"use client";
// Mini Golf (play places mockup): the big course as it stands in the world. The plot grows with the
// level (up to 70 × 56 m at Level 4) and is laid out in themed zones you can pick out from above:
// the Windmill Farm and the City by the gate, Pirate Cove round its lagoon, the Dino Jungle, Glow Golf
// in space and the Volcano at the back. Felt and walls are built from the same course data the ball
// bounces off (mini-golf-course), and every still part bakes into a few draws per zone; trees, posts,
// rocks and bulbs are instanced; only the moving obstacles animate.
import { useEffect, useMemo } from "react";
import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, ShapeUtils, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Bead } from "@/components/world3d/premium-items/CatalogueKit";
import { Baker, BakedLooks, Instances, Scatter, type Kind, type V3 } from "./mini-golf-bake";
import {
  BALL_R, CUP_R, FELT_TOP, LOOP_R, PIPE_R, WALL_HALF, WALL_HIGH, WINDMILL_TOWER, feltShapes, feltY, inBox, insideOutline, loopSide, onFelt, wallRuns,
  type Box2, type GolfHole, type Vec2, type ZoneKey,
} from "./mini-golf-course";
import { FULL_PLOT, PLOTS, holesAt, type GolfLevel } from "./mini-golf-holes";
import { Movers } from "./mini-golf-movers";
import type { PlayModelProps } from "./play-kit";
import { NEON, WARM, ZONES, ZONE_GROUND, ZONE_OPENS, plant, type Ctx, type DecorKey } from "./mini-golf-zones";

export { NEON };
/** The place's footprint: the Level 4 plot (smaller levels fence off part of it, from the front). */
export const GOLF_PLOT = FULL_PLOT;
/** Where the explorer comes in: just outside the gate. */
export const GOLF_START: Vec2 = [0, PLOTS[4].max[1] + 1.5];

/* ───────── How each zone's holes look ───────── */
type Style = { felts: readonly string[]; wall: string; neon: readonly string[] | null; flags: readonly string[]; tee: string; post: "post" | "hydrant" | "egg" | "rock" | "basalt"; block: string };
const STYLES: Record<ZoneKey, Style> = {
  farm: { felts: ["#43b14f", "#3aa548"], wall: "#c98a52", neon: null, flags: ["#ff5e57", "#ffcc33", "#4c8dff"], tee: "#1e6b34", post: "post", block: "#e8c35a" },
  city: { felts: ["#3f86d9", "#3a7bd0"], wall: "#f2efe8", neon: null, flags: ["#ffcc33", "#ff5e57", "#22c3b3"], tee: "#24538f", post: "hydrant", block: "#ff9f45" },
  pirate: { felts: ["#1fa58f", "#1a9a86"], wall: "#8a5a33", neon: null, flags: ["#14161c", "#ff5e57", "#ffcc33"], tee: "#136b5d", post: "rock", block: "#8d8f94" },
  jungle: { felts: ["#2f8f3a", "#3a9a3c"], wall: "#6b4a2b", neon: null, flags: ["#ff9f45", "#ffcc33", "#ff5e57", "#9a63ff"], tee: "#1e5a26", post: "egg", block: "#8d8a72" },
  space: { felts: ["#2b2f86", "#4a2a8a", "#1f5f8a", "#5a2a7a"], wall: "#1d1f2e", neon: [NEON.cyan, NEON.pink, NEON.sun, NEON.lime], flags: [NEON.pink, NEON.cyan, NEON.lime, NEON.sun], tee: "#14182a", post: "rock", block: "#3a3f6a" },
  volcano: { felts: ["#7b4a3a"], wall: "#2b2522", neon: [NEON.orange], flags: ["#ffcc33"], tee: "#4a2a20", post: "basalt", block: "#2b2522" },
};
/** A hole's felt, walls, neon trim and flag colour. */
export function holeStyle(hole: GolfHole, index: number) {
  const style = STYLES[hole.zone ?? "farm"];
  return { ...style, felt: style.felts[index % style.felts.length], neonColour: style.neon ? style.neon[index % style.neon.length] : null, flag: style.flags[index % style.flags.length] };
}

/* ───────── Geometry built from the course data ───────── */
/** Clips a (possibly concave) outline to one grid cell. */
function clipToCell(outline: readonly Vec2[], x0: number, z0: number, x1: number, z1: number) {
  let poly: Vec2[] = [...outline];
  const edges: [(p: Vec2) => boolean, (a: Vec2, b: Vec2) => Vec2][] = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= z0, (a, b) => [a[0] + ((b[0] - a[0]) * (z0 - a[1])) / (b[1] - a[1]), z0]],
    [(p) => p[1] <= z1, (a, b) => [a[0] + ((b[0] - a[0]) * (z1 - a[1])) / (b[1] - a[1]), z1]],
  ];
  for (const [inside, cross] of edges) {
    const out: Vec2[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      if (inside(q)) { if (!inside(p)) out.push(cross(p, q)); out.push(q); }
      else if (inside(p)) out.push(cross(p, q));
    });
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}

/** The felt of one shape: cut into small cells so ramps, humps, dips and the bridge arch can bend it. */
function feltGeometry(hole: GolfHole, shape: readonly Vec2[], cell = 0.45) {
  const xs = shape.map((p) => p[0]), zs = shape.map((p) => p[1]);
  const positions: number[] = [];
  for (let x = Math.min(...xs); x < Math.max(...xs) - 1e-6; x += cell) {
    for (let z = Math.min(...zs); z < Math.max(...zs) - 1e-6; z += cell) {
      const poly = clipToCell(shape, x, z, x + cell, z + cell);
      if (poly.length < 3) continue;
      const contour = poly.map((p) => new Vector2(p[0], p[1]));
      for (const tri of ShapeUtils.triangulateShape(contour, [])) {
        // Wind each triangle to face up.
        const [a, b, c] = tri.map((k) => poly[k]);
        const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
        for (const p of up ? [a, b, c] : [a, c, b]) positions.push(p[0], feltY(hole, p[0], p[1]), p[1]);
      }
    }
  }
  const loose = new BufferGeometry();
  loose.setAttribute("position", new Float32BufferAttribute(positions, 3));
  // Shared corners, so humps and ramps shade smoothly.
  const geometry = mergeVertices(loose, 1e-4);
  loose.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Chunky walls along wall runs, following the felt up ramps and over the bridge. `half` is half the
 * wall's thickness; the top sits `high` above the felt; `from` is where the wall starts (0 = ground).
 */
function wallGeometry(hole: GolfHole, runs: readonly [Vec2, Vec2][], half: number, high: number, from: (top: number) => number = () => 0) {
  const positions: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const [p, q] of runs) {
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    // Run a little past each end so corners close up.
    const start = -half, end = len + half, n = Math.max(1, Math.ceil((end - start) / 0.35));
    const at = (s: number) => [p[0] + ux * s, p[1] + uz * s] as const;
    const topAt = (s: number) => { const [x, z] = at(Math.max(0, Math.min(len, s))); return feltY(hole, x, z) + high; };
    for (let i = 0; i < n; i++) {
      const s0 = start + ((end - start) * i) / n, s1 = start + ((end - start) * (i + 1)) / n;
      const [x0, z0] = at(s0), [x1, z1] = at(s1), t0 = topAt(s0), t1 = topAt(s1), b0 = from(t0), b1 = from(t1);
      const L0: V3 = [x0 + nx * half, t0, z0 + nz * half], R0: V3 = [x0 - nx * half, t0, z0 - nz * half];
      const L1: V3 = [x1 + nx * half, t1, z1 + nz * half], R1: V3 = [x1 - nx * half, t1, z1 - nz * half];
      quad(L0, R0, R1, L1); // top
      quad([L0[0], b0, L0[2]], L0, L1, [L1[0], b1, L1[2]]); // one side
      quad(R0, [R0[0], b0, R0[2]], [R1[0], b1, R1[2]], R1); // the other
      if (i === 0) quad([R0[0], b0, R0[2]], R0, L0, [L0[0], b0, L0[2]]);
      if (i === n - 1) quad(L1, R1, [R1[0], b1, R1[2]], [L1[0], b1, L1[2]]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The edges left open (a jump's lip): a skirt from the felt down to the ground. */
function openRuns(hole: GolfHole): [Vec2, Vec2][] {
  const walled = wallRuns(hole);
  const runs: [Vec2, Vec2][] = [];
  for (const shape of feltShapes(hole)) shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    if (!walled.some(([p, q]) => (p === a && q === b))) runs.push([a, b]);
  });
  return runs;
}

/** A half tube over the felt between two points, inside and out (a tunnel, a log, a cave). */
function archGeometry(a: Vec2, b: Vec2, r: number, y: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const outer = new CylinderGeometry(r, r, len, 18, 1, true, 0, Math.PI).toNonIndexed();
  const inner = new CylinderGeometry(r - 0.06, r - 0.06, len, 18, 1, true, 0, Math.PI).toNonIndexed();
  // Turn the inner skin inside out so it shows from within.
  const pos = inner.attributes.position.array as Float32Array, nor = inner.attributes.normal.array as Float32Array;
  for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; const u = nor[i + 3 + k]; nor[i + 3 + k] = nor[i + 6 + k]; nor[i + 6 + k] = u; }
  for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  for (const g of [outer, inner]) { g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.rotateY(-yaw); g.translate((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); g.deleteAttribute("uv"); }
  return [outer, inner];
}

/* ───────── Hole numbers ───────── */
const DIGITS: Record<number, string> = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcfgd" };
const ACROSS: V3 = [0.3, 0.07, 0.04], UPRIGHT: V3 = [0.07, 0.3, 0.04];
const SEGMENTS: Record<string, [V3, V3]> = {
  a: [ACROSS, [0, 0.32, 0]], g: [ACROSS, [0, 0, 0]], d: [ACROSS, [0, -0.32, 0]],
  f: [UPRIGHT, [-0.15, 0.16, 0]], b: [UPRIGHT, [0.15, 0.16, 0]], e: [UPRIGHT, [-0.15, -0.16, 0]], c: [UPRIGHT, [0.15, -0.16, 0]],
};
/** A sign on a post with the hole's number in chunky segments, facing the tee. */
function holeSign(b: Baker, n: number, x: number, z: number, face: number, colour: string, glow: boolean, night: boolean) {
  const c = Math.cos(face), s = Math.sin(face), digits = String(n).split("").map(Number), w = 0.5 + digits.length * 0.42;
  b.box("paint", [0.12, 1.3, 0.12], [x, 0.65, z], glow ? "#2a2f45" : "#8f5a2e");
  b.box(glow && night ? "glow" : "paint", [w, 1.0, 0.1], [x, 1.55, z], colour, [0, face, 0]);
  digits.forEach((digit, k) => {
    const dx = (k - (digits.length - 1) / 2) * 0.42;
    for (const seg of DIGITS[digit]) {
      const [size, [sx, sy]] = SEGMENTS[seg], ox = dx + sx, oz = 0.07;
      b.box(glow ? "glow" : "paint", size, [x + ox * c + oz * s, 1.55 + sy, z - ox * s + oz * c], "#ffffff", [0, face, 0]);
    }
  });
}

/* ───────── One hole ───────── */
type HoleCtx = { night: boolean; sign: (hole: GolfHole) => [number, number, number] };
function buildHole(b: Baker, hole: GolfHole, index: number, number: number, ctx: HoleCtx) {
  const look = holeStyle(hole, index), { night } = ctx;
  const glowing = look.neonColour !== null;
  const runs = wallRuns(hole);
  for (const shape of feltShapes(hole)) b.raw("felt", feltGeometry(hole, shape), look.felt);
  b.raw("paint", wallGeometry(hole, runs, WALL_HALF, WALL_HIGH), look.wall);
  if (look.neonColour) b.raw("glow", wallGeometry(hole, runs, 0.035, WALL_HIGH + 0.02, (top) => top - 0.02), look.neonColour);
  const open = openRuns(hole);
  if (open.length) b.raw("paint", wallGeometry(hole, open, 0.03, 0), look.wall);
  // Tee mat, cup, flag.
  const [tx, tz] = hole.tee, aim = Math.atan2(hole.cup[0] - tx, hole.cup[1] - tz);
  b.box("felt", [0.8, 0.02, 0.6], [tx, feltY(hole, tx, tz) + 0.012, tz], look.tee, [0, aim, 0]);
  const [cx, cz] = hole.cup, cy = feltY(hole, cx, cz);
  b.cyl("felt", CUP_R + 0.05, 0.01, [cx, cy + 0.02, cz], "#ffffff", { seg: 18 });
  b.cyl("felt", CUP_R, 0.01, [cx, cy + 0.026, cz], "#0d1014", { seg: 18 });
  b.cyl("paint", 0.025, 1.6, [cx, cy + 0.8, cz], "#ffffff", { seg: 6 });
  b.box(glowing ? "glow" : "paint", [0.03, 0.36, 0.56], [cx, cy + 1.42, cz + 0.28], look.flag);
  const [sx, sz, face] = ctx.sign(hole);
  holeSign(b, number, sx, sz, face, look.flag, glowing, night);
  // Blocks and posts, in the zone's style.
  for (const { min, max } of hole.blocks ?? []) {
    const x = (min[0] + max[0]) / 2, z = (min[1] + max[1]) / 2, w = max[0] - min[0], d = max[1] - min[1], y = feltY(hole, x, z);
    b.box("paint", [w, 0.42, d], [x, y + 0.21, z], look.block);
    if (hole.zone === "farm") for (const t of [-0.25, 0.25]) b.box("paint", w > d ? [0.04, 0.43, d + 0.01] : [w + 0.01, 0.43, 0.04], w > d ? [x + t * w, y + 0.21, z] : [x, y + 0.21, z + t * d], "#b8913a");
  }
  for (const { at, r } of hole.posts ?? []) {
    const [x, z] = at, y = feltY(hole, x, z);
    if (look.post === "egg") { b.ball("paint", r, [x, y + r * 1.25, z], "#f1e6c8", [1, 1.35, 1]); b.ball("paint", r * 0.25, [x + r * 0.7, y + r * 1.5, z + r * 0.4], "#9a7048"); }
    else if (look.post === "rock" || look.post === "basalt") b.rock(r * 1.15, [x, y + r * 0.55, z], hole.zone === "space" ? "#7a6aa8" : look.post === "basalt" ? "#2b2522" : "#8d8f94", [1, 0.9, 1], [0, x, 0]);
    else if (look.post === "hydrant") { b.cyl("paint", r, 0.5, [x, y + 0.25, z], "#e8402f", { seg: 12 }); b.ball("paint", r * 0.9, [x, y + 0.52, z], "#e8402f"); b.cyl("paint", r * 0.4, r * 2.6, [x, y + 0.32, z], "#c8cdd4", { seg: 8, rot: [0, 0, Math.PI / 2] }); }
    else { b.cyl("paint", r, 0.5, [x, y + 0.25, z], "#ff5e57", { seg: 12 }); b.ball("paint", r * 0.75, [x, y + 0.56, z], "#ffffff"); }
  }
  // Water (over the felt for a pond, down in the gap for a jump), lava, a bridge.
  for (const box of hole.water ?? []) {
    const { min, max } = box, x = (min[0] + max[0]) / 2, z = (min[1] + max[1]) / 2, onTop = onFelt(hole, x, z);
    b.box("water", [max[0] - min[0] - 0.04, 0.02, max[1] - min[1] - 0.04], [x, onTop ? FELT_TOP + 0.02 : 0.08, z], "#ffffff");
    if (!onTop) b.pad(min[0], min[1], max[0], max[1], 0.05, "#1d6f8f");
    b.cyl("paint", 0.25, 0.01, [min[0] + (max[0] - min[0]) * 0.3, (onTop ? FELT_TOP : 0.06) + 0.035, min[1] + (max[1] - min[1]) * 0.35], "#3f9a3a", { seg: 9 });
  }
  for (const { min, max } of hole.lava ?? []) {
    const x = (min[0] + max[0]) / 2, z = (min[1] + max[1]) / 2;
    b.box("glow", [max[0] - min[0] - 0.04, 0.02, max[1] - min[1] - 0.04], [x, FELT_TOP + 0.02, z], NEON.orange);
    b.box("glow", [(max[0] - min[0]) * 0.5, 0.025, (max[1] - min[1]) * 0.4], [x - (max[0] - min[0]) * 0.1, FELT_TOP + 0.025, z], "#ffd23a");
    for (let i = 0; i < 2; i++) b.rock(0.12, [min[0] + (max[0] - min[0]) * (0.25 + i * 0.5), FELT_TOP + 0.035, min[1] + (max[1] - min[1]) * (0.3 + i * 0.4)], "#6a3a24", [1.6, 0.3, 1.2]);
  }
  if (hole.bridge) {
    const { min, max } = hole.bridge, n = Math.round((max[1] - min[1]) / 0.3), x = (min[0] + max[0]) / 2;
    for (let i = 0; i < n; i++) {
      const z = min[1] + ((i + 0.5) * (max[1] - min[1])) / n, y = feltY(hole, x, z), tilt = Math.atan2(feltY(hole, x, z + 0.1) - feltY(hole, x, z - 0.1), 0.2);
      b.box("paint", [max[0] - min[0], 0.04, 0.26], [x, y + 0.005, z], i % 2 ? "#c98a52" : "#d49a62", [-tilt, 0, 0]);
    }
  }
  // The windmill's tower (its sails are in the movers).
  if (hole.windmill) {
    const [x, z] = hole.windmill, y = feltY(hole, x, z);
    b.cyl("paint", WINDMILL_TOWER, 2.7, [x, y + 1.35, z], "#f4efe6", { seg: 8, top: 0.78 });
    b.cone("paint", WINDMILL_TOWER * 1.02, 1.1, [x, y + 3.25, z], "#ff5e57", 8);
    for (const s of [1, -1]) b.box("paint", [0.76, 0.46, 0.2], [x, y + 0.23, z + s * (WINDMILL_TOWER - 0.02)], "#14181c");
    b.box(lit(night), [0.42, 0.42, 0.05], [x, y + 1.6, z + WINDMILL_TOWER * 0.86], night ? WARM : "#bfe4ff");
    b.box("paint", [0.3, 0.3, 0.3], [x, y + 1.95, z + WINDMILL_TOWER + 0.05], "#8f5a2e");
  }
  if (hole.loop) buildLoop(b, hole, night);
  if (hole.tunnel) {
    const [a, c] = hole.tunnel, log = hole.zone === "jungle";
    const [outer, inner] = archGeometry(a, c, 1.15, FELT_TOP);
    b.raw("paint", outer, log ? "#7a5230" : "#9aa0a6");
    b.raw("paint", inner, log ? "#c9a06a" : "#6a6f78");
    for (const p of [a, c]) b.ring("paint", 1.16, 0.08, [p[0], FELT_TOP, p[1]], log ? "#e0b884" : "#c98a52", [0, Math.PI / 2, 0], Math.PI);
    if (log) for (let i = 0; i < 3; i++) b.blob(0.3, [a[0] + (c[0] - a[0]) * (0.25 + i * 0.25), FELT_TOP + 1.15, a[1] + (c[1] - a[1]) * (0.25 + i * 0.25) + 0.3], "#4fb446", [1.4, 0.5, 1]);
  }
  for (const jump of hole.jumps ?? []) {
    // Warning posts at the lip and a striped kicker face.
    const [lx, lz] = jump.lip, [dx, dz] = jump.dir, side = jump.half + 0.05, y = feltY(hole, lx - dx * 0.01, lz - dz * 0.01);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box("paint", [0.16, 0.16, 0.16], [lx - dz * side * s - dx * 0.1, y + 0.1 + k * 0.17, lz + dx * side * s - dz * 0.1], k % 2 ? "#14161c" : "#ffcc33");
    for (let k = 0; k < 3; k++) {
      const back = 0.3 + k * 0.6, px = lx - dx * back, pz = lz - dz * back, py = feltY(hole, px, pz);
      b.box("felt", [dz ? jump.half * 1.6 : 0.18, 0.01, dz ? 0.18 : jump.half * 1.6], [px, py + 0.012, pz], "#ffffff");
    }
  }
  for (const pipe of hole.pipes ?? []) {
    const space = hole.zone === "space";
    for (const [p, glow] of [[pipe.from, true], [pipe.to, false]] as const) {
      const y = feltY(hole, p[0], p[1]);
      if (glow) b.cyl("felt", PIPE_R, 0.01, [p[0], y + 0.012, p[1]], "#05060a", { seg: 16 });
      if (space) { b.ring("glow", PIPE_R + 0.06, 0.035, [p[0], y + 0.03, p[1]], glow ? NEON.pink : NEON.cyan, [Math.PI / 2, 0, 0]); b.ring("glow", PIPE_R + 0.2, 0.025, [p[0], y + 0.03, p[1]], NEON.cyan, [Math.PI / 2, 0, 0]); }
      else if (glow) b.ring("paint", PIPE_R + 0.05, 0.05, [p[0], y + 0.02, p[1]], "#3a2f2a", [Math.PI / 2, 0, 0]);
    }
  }
  for (const mover of hole.movers ?? []) {
    if (mover.kind === "slider") {
      // A booth at each end of the gate's run.
      const z = (mover.box.min[1] + mover.box.max[1]) / 2, xs = hole.outline.map((p) => p[0]), y = feltY(hole, (Math.min(...xs) + Math.max(...xs)) / 2, z);
      for (const x of [Math.min(...xs) - 0.35, Math.max(...xs) + 0.35]) { b.box("paint", [0.5, 0.9, 0.7], [x, y + 0.45, z], "#ffcc33"); b.box("paint", [0.54, 0.12, 0.74], [x, y + 0.95, z], "#14161c"); }
    } else {
      // A frame of two trunks and a branch to hang the coconut from.
      const [x, z] = mover.at, top = feltY(hole, x, z) + 0.26 + mover.len, w = 1.6;
      for (const s of [-1, 1]) b.cyl("paint", 0.14, top + 0.2, mover.axis === "z" ? [x, (top + 0.2) / 2, z + s * w] : [x + s * w, (top + 0.2) / 2, z], "#7a5230", { seg: 7 });
      b.cyl("paint", 0.12, w * 2 + 0.4, [x, top, z], "#7a5230", { seg: 7, rot: mover.axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2] });
      for (const s of [-1, 1]) b.blob(0.6, mover.axis === "z" ? [x, top + 0.4, z + s * w] : [x + s * w, top + 0.4, z], "#3c9a3c", [1.2, 0.8, 1.2]);
    }
  }
}

const lit = (night: boolean) => (night ? "glow" : "paint") as "glow" | "paint";

/** Two glowing rails round the loop-the-loop, just outside the ball's path, with ties and a frame. */
function buildLoop(b: Baker, hole: GolfHole, night: boolean) {
  const [lx, lz] = hole.loop!, base = feltY(hole, lx, lz) + BALL_R, R = LOOP_R + BALL_R + 0.03;
  const point = (u: number, side: number) => { const a = u * Math.PI * 2; return new Vector3(lx + loopSide(u) + side, base + LOOP_R - R * Math.cos(a), lz - R * Math.sin(a)); };
  for (const [side, colour] of [[-0.11, NEON.pink], [0.11, NEON.cyan]] as const) {
    b.raw(night ? "glow" : "paint", new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => point(-0.06 + (1.12 * i) / 32, side))), 64, 0.035, 5, false), colour);
  }
  for (let i = 0; i < 16; i++) { const u = 0.05 + (0.9 * i) / 15, p = point(u, 0); b.box("paint", [0.3, 0.04, 0.06], [p.x, p.y, p.z], "#2a2f45", [-u * Math.PI * 2, 0, 0]); }
  for (const s of [-1, 1]) b.box("paint", [0.1, base + LOOP_R, 0.1], [lx + s * 0.5, (base + LOOP_R) / 2, lz], "#2a2f45");
  b.box("paint", [1.1, 0.1, 0.12], [lx, base + LOOP_R, lz], "#2a2f45");
}

/* ───────── Where things can stand ───────── */
function distanceToSegment(x: number, z: number, a: Vec2, b: Vec2) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function distanceToFelt(holes: readonly GolfHole[], x: number, z: number) {
  let best = Infinity;
  for (const hole of holes) for (const shape of feltShapes(hole)) {
    if (insideOutline(shape, x, z)) return 0;
    shape.forEach((a, i) => { best = Math.min(best, distanceToSegment(x, z, a, shape[(i + 1) % shape.length])); });
  }
  return best;
}
/** Hash noise in 0..1, the same every time for the same spot. */
const noise = (x: number, z: number, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/* ───────── The whole course ───────── */
type Built = { zones: { key: DecorKey; looks: ReturnType<Baker["build"]> }[]; scatter: Scatter };

function buildCourse(level: GolfLevel, night: boolean): Built {
  const plot = PLOTS[level], holes = holesAt(level), glowLevel = level === 4;
  const keys: DecorKey[] = ["entrance", "farm", "city", "pirate", "jungle", "space", "volcano"];
  const bakers = Object.fromEntries(keys.map((key) => [key, new Baker()])) as Record<DecorKey, Baker>;
  const scatter = new Scatter();
  const claimed: Box2[] = [];
  // The explorer's walks: in through the gate, then from each cup to the next tee.
  const walks: [Vec2, Vec2][] = holes.map((hole, i) => [i === 0 ? GOLF_START : holes[i - 1].cup, hole.tee]);
  const inPlot = (x: number, z: number, margin = 0) => x >= plot.min[0] + margin && x <= plot.max[0] - margin && z >= plot.min[1] + margin && z <= plot.max[1] - margin;
  const ctx: Ctx = {
    level, night, inPlot,
    claim: (box) => { claimed.push(box); },
    free: (x, z, r, tall = false) =>
      inPlot(x, z, r + 0.5) && distanceToFelt(holes, x, z) > r + 0.45 &&
      !claimed.some((box) => inBox({ min: [box.min[0] - r, box.min[1] - r], max: [box.max[0] + r, box.max[1] + r] }, x, z)) &&
      !(tall && walks.some(([a, c]) => distanceToSegment(x, z, a, c) < r + 0.5)),
  };

  // Ground: the plot's lawn, each zone's ground over it.
  bakers.entrance.pad(plot.min[0], plot.min[1], plot.max[0], plot.max[1], 0.03, glowLevel && night ? "#3a6a3a" : "#74c95a");
  for (const { zone, box, colour } of ZONE_GROUND) {
    const x0 = Math.max(box.min[0], plot.min[0]), z0 = Math.max(box.min[1], plot.min[1]), x1 = Math.min(box.max[0], plot.max[0]), z1 = Math.min(box.max[1], plot.max[1]);
    bakers[zone].pad(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, 0.045, colour);
  }

  // The holes, numbered in playing order at this level.
  const signSpot = (hole: GolfHole): [number, number, number] => {
    const [tx, tz] = hole.tee, aim = Math.atan2(hole.cup[0] - tx, hole.cup[1] - tz), ax = Math.sin(aim), az = Math.cos(aim);
    for (const [side, back] of [[1.45, 0.3], [-1.45, 0.3], [1.9, -0.6], [-1.9, -0.6], [0, -1.6]] as const) {
      const x = tx + az * side - ax * back, z = tz - ax * side - az * back;
      if (distanceToFelt(holes, x, z) > 0.35 && inPlot(x, z, 0.4)) { claimed.push({ min: [x - 0.5, z - 0.3], max: [x + 0.5, z + 0.3] }); return [x, z, aim + Math.PI]; }
    }
    return [tx + az * 1.45, tz - ax * 1.45, aim + Math.PI];
  };
  holes.forEach((hole) => buildHole(bakers[hole.zone ?? "farm"], hole, COURSE_INDEX.get(hole) ?? 0, holes.indexOf(hole) + 1, { night, sign: signSpot }));

  // Each zone's scenery (big pieces first, so planting can keep clear of them).
  for (const key of keys) if (ZONE_OPENS[key] <= level) ZONES[key](bakers[key], scatter, ctx);

  // The fence, with a gap for the gate.
  const fence = glowLevel ? "#2a2f45" : "#f4efe6";
  const posts = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.4));
    for (let i = 0; i <= n; i++) scatter.add("post", [x0 + ((x1 - x0) * i) / n, 0.5, z0 + ((z1 - z0) * i) / n], [0.14, 1.0, 0.14], [0, 0, 0], fence);
    for (const y of [0.78, 0.4]) bakers.entrance.box("paint", [Math.abs(x1 - x0) + 0.07, 0.08, Math.abs(z1 - z0) + 0.07], [(x0 + x1) / 2, y, (z0 + z1) / 2], fence);
  };
  posts(plot.min[0], plot.min[1], plot.max[0], plot.min[1]);
  posts(plot.min[0], plot.min[1], plot.min[0], plot.max[1]);
  posts(plot.max[0], plot.min[1], plot.max[0], plot.max[1]);
  posts(plot.min[0], plot.max[1], -2.4, plot.max[1]);
  posts(2.4, plot.max[1], plot.max[0], plot.max[1]);

  // Planting in the spare ground of each zone.
  for (const { zone, box } of ZONE_GROUND) {
    for (let x = box.min[0] + 1.2; x < box.max[0]; x += 2.3) for (let z = box.min[1] + 1.2; z < box.max[1]; z += 2.3) {
      const px = x + (noise(x, z) - 0.5) * 1.4, pz = z + (noise(x, z, 1) - 0.5) * 1.4;
      if (!inBox(box, px, pz) || !ctx.free(px, pz, 1.0, true)) continue;
      plant(scatter, zone, px, pz, noise(px, pz, 2));
    }
  }
  // Bulbs strung round the fence after dark (always at Glow Golf).
  if (night || glowLevel) {
    const colours = glowLevel ? [NEON.cyan, NEON.pink, NEON.sun, NEON.lime] : [WARM];
    let k = 0;
    for (let x = plot.min[0] + 0.6; x < plot.max[0]; x += 1.2) if (Math.abs(x) > 2.6) scatter.add("bulb", [x, 1.12, plot.max[1]], [0.07, 0.07, 0.07], [0, 0, 0], colours[k++ % colours.length]);
  }
  return { zones: keys.map((key) => ({ key, looks: bakers[key].build() })), scatter };
}
const COURSE_INDEX = new Map<GolfHole, number>(holesAt(4).map((hole, i) => [hole, i]));

export function BigMiniGolf({ level, night }: PlayModelProps) {
  const built = useMemo(() => buildCourse(level, night), [level, night]);
  useEffect(() => () => built.zones.forEach(({ looks }) => Object.values(looks).forEach((g) => g?.dispose())), [built]);
  const holes = useMemo(() => holesAt(level), [level]);
  return (
    <group>
      {built.zones.map(({ key, looks }) => <BakedLooks key={key} looks={looks} night={night} />)}
      {[...built.scatter.items].map(([kind, items]) => <Instances key={kind} kind={kind as Kind} items={items} shadows={kind !== "post"} />)}
      <Movers holes={holes} glow={level === 4} night={night} />
    </group>
  );
}

/* ───────── Light parts other places borrow (Bowling) ───────── */
/** A plain box: 12 triangles, for posts, rails and small trim. */
export function Box({ size, pos, color, glow = 0, rot }: { size: V3; pos: V3; color: string; glow?: number; rot?: V3 }) {
  return <mesh position={pos} rotation={rot} castShadow receiveShadow><boxGeometry args={size} /><Mat color={color} glow={glow} /></mesh>;
}

/** A row of low-poly bulbs hanging in a curve between two points. */
export function BulbString({ from, to, n, sag, colours, night, r = 0.06 }: { from: V3; to: V3; n: number; sag: number; colours: readonly string[]; night: boolean; r?: number }) {
  return <group>{Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return <Bead key={i} pos={[from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t]} r={r} color={colours[i % colours.length]} glow={night ? 3 : 0.6} />;
  })}</group>;
}
