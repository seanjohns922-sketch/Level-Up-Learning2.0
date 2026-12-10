// BMX Track play (mockup): the course the bike rides, built from the same loop, roller heights and
// banking the catalogue model draws its dirt with, so the ride follows exactly the track you see.
// Level 1 (Dirt Jumps) is a straight line of jumps in the model; the play adds a dirt loop back round.
// Levels 3 and 4 add tabletop jumps on the straightest stretches, and a start hill with a lane down it.
import * as THREE from "three";
import { curveSides, type V3 } from "@/components/world3d/premium-items/CatalogueKit";
import type { PlayLevel } from "./play-kit";

/** The model's loops (CatalogueSportShopItems BMX_LOOPS), copied so the ride matches them. */
const MODEL_LOOPS: Record<2 | 3 | 4, readonly V3[]> = {
  2: [[-5, 0, -3.6], [0, 0, -4.4], [5, 0, -3.6], [6.6, 0, 0], [5, 0, 3.6], [0, 0, 4.4], [-5, 0, 3.6], [-6.6, 0, 0]],
  3: [[-4, 0, -3.6], [2, 0, -3.8], [6.6, 0, -3.0], [8.2, 0, 0.6], [6.8, 0, 4.6], [2.0, 0, 5.4], [-1.0, 0, 3.8], [-4.4, 0, 5.4], [-7.6, 0, 4.2], [-8.2, 0, 0.4], [-7.0, 0, -2.8]],
  4: [[-4, 0, -3.6], [2, 0, -3.9], [6.8, 0, -3.2], [8.6, 0, 0.6], [7.2, 0, 4.9], [2.2, 0, 5.8], [-1.0, 0, 4.0], [-4.4, 0, 5.8], [-8.0, 0, 4.5], [-8.7, 0, 0.4], [-7.2, 0, -3.0]],
};
/** Level 1: down the model's line of three jumps, then round the back on a dirt loop of its own. */
const JUMP_LINE_LOOP: readonly V3[] = [[-7.5, 0, 0], [-5, 0, 0], [-2.5, 0, 0], [0, 0, 0], [2.5, 0, 0], [5, 0, 0], [7.5, 0, 0], [10.4, 0, -2.6], [7.5, 0, -5.4], [0, 0, -5.8], [-7.5, 0, -5.4], [-10.4, 0, -2.6]];
/** The model's three dirt jumps on level 1: centre x, height (half-ellipsoids 1.8 long and 1.4 wide). */
const DOMES = [[-4.5, 0.7], [0, 0.95], [4.5, 1.2]] as const;
/** The model's start hill (levels 3 and 4): where it stands and how long its slope runs. */
export const HILL = { x: -1, z: -5.8, run: 2.8, w: 3.4 } as const;
const SAMPLES = 320;
/** Level 1's own dirt loop: raised clear of the model's lawn and jump strip, so the surfaces never fight. */
export const JUMP_LINE_HEIGHT = 0.14;

const rollers = (count: number, size: number) => (u: number) => 0.35 + size * Math.pow(Math.sin(u * Math.PI * 2 * count) * 0.5 + 0.5, 2);

export type Jump = { from: number; up: number; top: number; down: number; h: number };
export type Course = {
  level: PlayLevel;
  curve: THREE.CatmullRomCurve3;
  length: number;
  points: THREE.Vector3[];
  sides: THREE.Vector3[];
  tangents: THREE.Vector3[];
  heights: number[];
  tilts: number[];
  /** Half widths of the packed riding line and of the whole dirt. */
  ride: number;
  outer: number;
  jumps: Jump[];
  /** Height of the start hill's top (levels 3 and 4), or 0 when there is no hill. */
  hill: number;
  /** Where a lap starts and ends, as a fraction round the loop. */
  lapAt: number;
  /** Where the rider waits for the lights, facing which way, and the lane down the hill if there is one. */
  start: { x: number; z: number; heading: number; lane: THREE.CatmullRomCurve3 | null };
};

/** A distance along the loop (metres from u = 0) to the extra height a jump adds there. */
function jumpLift(jumps: Jump[], s: number, length: number) {
  for (const j of jumps) {
    let k = s - j.from;
    if (k < -length / 2) k += length;
    if (k < 0 || k > j.up + j.top + j.down) continue;
    if (k < j.up) { const a = k / j.up; return j.h * a * a * (1.6 - 0.6 * a); }
    if (k < j.up + j.top) return j.h;
    return j.h * (1 - (k - j.up - j.top) / j.down);
  }
  return 0;
}

export function buildCourse(level: PlayLevel): Course {
  const loop = level === 1 ? JUMP_LINE_LOOP : MODEL_LOOPS[level];
  const curve = new THREE.CatmullRomCurve3(loop.map((p) => new THREE.Vector3(...p)), true, "catmullrom", 0.5);
  const big = level >= 3;
  const height = level === 1 ? () => JUMP_LINE_HEIGHT : level === 2 ? rollers(6, 0.4) : rollers(5, 0.5);
  // Level 1's loop is flat dirt (no berms); the bigger tracks bank like the model.
  const bank = level === 1 ? 0 : big ? 0.35 : 0.2;
  const { sides, points, tangents } = curveSides(curve, SAMPLES);
  const heights: number[] = [], tilts: number[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    heights.push(height(i / SAMPLES));
    // The model's banking: the outside of a turn rises.
    const turn = i > 0 ? sides[i - 1].clone().cross(sides[i]).y : 0;
    tilts.push(bank * Math.max(-1, Math.min(1, turn * 20)));
  }
  const length = curve.getLength();
  const course: Course = {
    level, curve, length, points, sides, tangents, heights, tilts,
    ride: level === 1 ? 0.8 : big ? 0.9 : 0.8, outer: level === 1 ? 1.2 : big ? 1.3 : 1.2,
    jumps: [], hill: level === 3 ? 2.6 : level === 4 ? 3.4 : 0, lapAt: 0,
    start: { x: 0, z: 0, heading: 0, lane: null },
  };
  const nearestU = (x: number, z: number) => surface(course, x, z).u;
  if (big) {
    // The lane: down the slope, a sweep left across the infield edge and onto the back straight.
    const joinU = nearestU(5, -3.5);
    const join = curve.getPointAt(joinU), dir = curve.getTangentAt(joinU);
    course.start = {
      x: HILL.x, z: HILL.z - HILL.run / 2 + 0.75, heading: 0,
      lane: new THREE.CatmullRomCurve3([
        new THREE.Vector3(HILL.x, 0, HILL.z - HILL.run / 2 + 0.75), new THREE.Vector3(HILL.x, 0, HILL.z + 0.6),
        new THREE.Vector3(HILL.x + 0.5, 0, -3.1), new THREE.Vector3(HILL.x + 2.0, 0, -2.75),
        join.clone().addScaledVector(dir, -1.6), join,
      ], false, "catmullrom", 0.5),
    };
    course.lapAt = (joinU + 1.5 / length) % 1;
    course.jumps = placeJumps(course, level === 3 ? 2 : 3, joinU);
  } else {
    const lapU = level === 1 ? nearestU(-7, 0) : 0;
    course.lapAt = lapU;
    const back = (lapU - 1.8 / length + 1) % 1, p = curve.getPointAt(back), t = curve.getTangentAt(back);
    course.start = { x: p.x, z: p.z, heading: Math.atan2(t.x, t.z), lane: null };
  }
  return course;
}

/** Tabletops on the straightest stretches, clear of the start and of each other. */
function placeJumps(course: Course, count: number, avoidU: number): Jump[] {
  const { length, tilts } = course;
  // A jump needs its own length straight, plus room to land.
  const span = 5.0, step = length / SAMPLES, need = Math.ceil((span + 4) / step);
  const scored: { i: number; bend: number }[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    let bend = 0;
    for (let k = -6; k < need; k++) bend = Math.max(bend, Math.abs(tilts[(i + k + SAMPLES) % SAMPLES]));
    const gap = Math.abs(((i / SAMPLES - avoidU + 1.5) % 1) - 0.5);
    if (gap > 6 / length && gap < 0.5) scored.push({ i, bend: bend + (gap < 9 / length ? 0.2 : 0) });
  }
  scored.sort((a, b) => a.bend - b.bend);
  const chosen: number[] = [];
  for (const s of scored) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.min(Math.abs(c - s.i), SAMPLES - Math.abs(c - s.i)) * step > span + 5)) chosen.push(s.i);
  }
  return chosen.map((i) => ({ from: i * step, up: 1.8, top: 1.4, down: 2.0, h: 0.5 }));
}

export type Surface = { y: number; u: number; d: number; onDirt: boolean };

/** The ground under a spot: the dirt (with its rollers, banking and jumps), the lawn, the jumps of level 1 and the start hill. */
export function surface(course: Course, x: number, z: number): Surface {
  const { points, sides, heights, tilts, ride, outer } = course;
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const p = points[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d < bestD) { bestD = d; best = i; }
  }
  // Project onto the nearer of the two segments either side of the nearest sample.
  const segment = (i: number) => {
    const a = points[i], b = points[i + 1];
    const ex = b.x - a.x, ez = b.z - a.z, len2 = ex * ex + ez * ez || 1;
    const t = THREE.MathUtils.clamp(((x - a.x) * ex + (z - a.z) * ez) / len2, 0, 1);
    const px = a.x + ex * t, pz = a.z + ez * t;
    return { i, t, dist: (x - px) * (x - px) + (z - pz) * (z - pz), px, pz };
  };
  const before = segment((best - 1 + SAMPLES) % SAMPLES), after = segment(best);
  const seg = before.dist < after.dist ? before : after;
  const i = seg.i, t = seg.t, j = i + 1;
  const sx = sides[i].x + (sides[j].x - sides[i].x) * t, sz = sides[i].z + (sides[j].z - sides[i].z) * t;
  const d = (x - seg.px) * sx + (z - seg.pz) * sz;
  const h = heights[i] + (heights[j] - heights[i]) * t, tilt = tilts[i] + (tilts[j] - tilts[i]) * t;
  const u = (i + t) / SAMPLES;
  const ad = Math.abs(d), sign = Math.sign(d);
  let y: number;
  if (ad <= ride) y = h + 0.07 + tilt * (d / ride);
  else if (ad <= outer) y = h + 0.04 + tilt * (d / outer);
  else {
    const foot = outer + 0.6 + h * 0.8;
    y = ad >= foot ? 0.02 : THREE.MathUtils.lerp(h + 0.04 + tilt * sign, 0.02, (ad - outer) / (foot - outer));
  }
  if (ad <= ride + 0.15 && course.jumps.length) y += jumpLift(course.jumps, u * course.length, course.length);
  // The lawn the model lays (level 1's is smaller), and the plain grass beyond it.
  const lawn = course.level === 1 ? Math.abs(x) < 9 && Math.abs(z) < 3.5 : Math.abs(x) < 9.8 && Math.abs(z) < 7.8;
  y = Math.max(y, lawn ? 0.06 : 0);
  if (course.level === 1) {
    if (Math.abs(z) < 1.2 && Math.abs(x) < 8) y = Math.max(y, 0.09);
    for (const [cx, hy] of DOMES) {
      const k = 1 - ((x - cx) / 1.8) ** 2 - (z / 1.4) ** 2;
      if (k > 0) y = Math.max(y, hy * Math.sqrt(k));
    }
  }
  if (course.hill) y = Math.max(y, hillHeight(course.hill, x, z));
  return { y, u, d, onDirt: ad <= outer + 0.3 || (course.level === 1 && Math.abs(z) < 1.2 && Math.abs(x) < 8) };
}

/** The start hill's slope and deck (as the model's StartHill draws them), or 0 off it. */
export function hillHeight(h: number, x: number, z: number) {
  const lx = x - HILL.x, lz = z - HILL.z, half = HILL.run / 2;
  if (Math.abs(lx) <= HILL.w / 2 && lz >= -half && lz <= half) {
    const angle = Math.atan2(h, HILL.run);
    return h / 2 - lz * (h / HILL.run) + 0.15 / Math.cos(angle);
  }
  if (Math.abs(lx) <= HILL.w / 2 + 0.3 && lz < -half && lz >= -half - 1.9) return h + 0.16;
  return 0;
}

/** True inside the start hill's tall part (the deck and the top of the slope), which the bike rides round rather than up. */
export function inHillBlock(course: Course, x: number, z: number) {
  if (!course.hill) return false;
  const lx = x - HILL.x, lz = z - HILL.z;
  return Math.abs(lx) <= HILL.w / 2 + 0.4 && lz <= 0 && lz >= -HILL.run / 2 - 2.1;
}
