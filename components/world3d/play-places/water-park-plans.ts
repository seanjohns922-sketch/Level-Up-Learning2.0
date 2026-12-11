// Water Park plans (play places mockup): where each level's tower, pool and slides stand, and the ways
// the explorer walks. Pure numbers, so the ride and the model share them and a script can check them.
// Units are metres; +z is the street side, the explorer arrives from the front right.
import type { V3 } from "./roller-coaster-ride-kit";

type Level = 1 | 2 | 3 | 4;
export const SUN = "#ffcc33", NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff";
export const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", orange: "#ff9f45", green: "#4cc76a" };

export type SlidePlan = { name: string; colour: string; r: number; points: V3[] };
/** `lift`: tall towers have a lift up the back instead of stairs. */
export type Tower = { x: number; z: number; w: number; h: number; colour: string; roof: string; lift?: boolean };
export type Pool = { x: number; z: number; w: number; d: number; wall: number };
export type ParkPlan = {
  /** The ground in use at this level: centre (x, z) and size (width, depth). */
  area: { centre: [number, number]; size: [number, number] };
  tower: Tower;
  pool: Pool;
  /** Largest x first (left to right as seen from the street). */
  slides: SlidePlan[];
  /** Where the explorer arrives, and the way round to the foot of the stairs (or the lift door). */
  walkIn: V3[];
  /** The spot in the water by the ladder, and where the explorer stands after climbing out. */
  ladder: { swim: V3; out: V3 };
  /** The way from the ladder back round to the foot of the stairs (or the lift door). */
  walkBack: V3[];
};

/** A spiral down round a centre, from angle `start` to `end` (radians), `top` to `bottom`. */
export function helix(cx: number, cz: number, r: number, top: number, bottom: number, start: number, end: number): V3[] {
  const n = Math.max(6, Math.round(Math.abs(end - start) / 0.4));
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = start + (end - start) * t; return [cx + Math.cos(a) * r, top - (top - bottom) * t, cz + Math.sin(a) * r]; });
}

const G = 0.08;
export const PARK_PLANS: Record<Level, ParkPlan> = {
  // A splash pad with a kids' slide tower.
  1: {
    area: { centre: [0, 0], size: [26, 22] },
    tower: { x: 5, z: -4.5, w: 2.2, h: 2.6, colour: PLAY.teal, roof: PLAY.red },
    pool: { x: 6.6, z: 3.8, w: 5.4, d: 4.4, wall: 0.42 },
    slides: [{ name: "Wiggle Slide", colour: SUN, r: 0.45, points: [[5, 2.95, -3.3], [5.1, 2.6, -2.2], [6.3, 2.05, -1.2], [7.6, 1.55, 0.2], [7.3, 1.12, 1.6], [6.6, 0.86, 2.9]] }],
    walkIn: [[0, G, 10], [2.4, G, 0], [2.4, G, -6.25]],
    ladder: { swim: [8.6, 0, 5.0], out: [9.9, G, 5.0] },
    walkBack: [[10.2, G, -1], [9.0, G, -7.6], [2.4, G, -7.6]],
  },
  // A taller tower, two slides and a bigger pool.
  2: {
    area: { centre: [0, 0], size: [36, 30] },
    tower: { x: 5, z: -6, w: 3, h: 6.6, colour: PLAY.teal, roof: PLAY.red },
    pool: { x: 5, z: 5.5, w: 11, d: 6.5, wall: 0.5 },
    slides: [
      { name: "Yellow Wave", colour: SUN, r: 0.55, points: [[5.4, 7.05, -4.3], [5.6, 6.3, -2.9], [8.2, 5.0, -2.4], [10.8, 3.7, -0.6], [10.4, 2.4, 1.6], [8.4, 1.05, 4.4]] },
      { name: "Blue Twist", colour: PLAY.blue, r: 0.55, points: [[3.3, 7.05, -6], [1.8, 6.6, -6.2], [-1.0, 5.6, -5.0], [-2.2, 4.5, -2.6], [-1.0, 3.4, -0.6], [1.2, 2.3, 0.6], [2.6, 1.05, 4.0]] },
    ],
    walkIn: [[14, G, 13], [15, G, -10.6], [1.4, G, -10.6], [1.4, G, -8.15]],
    ladder: { swim: [9.0, 0, 7.6], out: [11.4, G, 7.6] },
    walkBack: [[14, G, 7.6], [15, G, -10.6], [1.4, G, -10.6], [1.4, G, -8.15]],
  },
  // A 14 m tower with a lift, a spiral, a racer and a long twister.
  3: {
    area: { centre: [0, 0], size: [48, 40] },
    tower: { x: 4, z: -8, w: 4, h: 14, colour: PLAY.teal, roof: PLAY.red, lift: true },
    pool: { x: 4, z: 7, w: 18, d: 9, wall: 0.5 },
    slides: [
      { name: "Sunny Spiral", colour: SUN, r: 0.55, points: [[6.1, 14.45, -9.4], [8.2, 14.25, -9.4], ...helix(10.4, -6.1, 3.3, 14.0, 3.0, -Math.PI / 2, Math.PI * 4), [13.8, 2.2, -1.6], [12.8, 1.5, 2.4], [11.0, 1.05, 5.0]] },
      { name: "Red Racer", colour: PLAY.red, r: 0.6, points: [[4.0, 14.45, -5.9], [4.0, 13.7, -4.8], [4.1, 9.6, -2.4], [4.2, 6.6, -0.4], [4.3, 5.4, 1.2], [4.3, 3.8, 3.0], [4.3, 1.6, 5.6], [4.3, 1.05, 7.4]] },
      { name: "Blue Twist", colour: PLAY.blue, r: 0.55, points: [[1.9, 14.45, -7.4], [0.8, 14.0, -7.4], [-2.0, 12.8, -6.0], [-5.5, 11.6, -7.5], [-9.0, 10.4, -5.4], [-10.5, 9.2, -1.8], [-8.0, 8.0, 0.8], [-4.6, 6.8, -0.6], [-2.4, 5.6, -3.0], [-1.0, 4.4, -1.0], [-2.4, 3.2, 1.8], [-2.6, 2.0, 4.6], [-1.6, 1.05, 6.8]] },
    ],
    walkIn: [[15, G, -17], [5.6, G, -14.4]],
    ladder: { swim: [11.6, 0, 10.3], out: [11.6, G, 12.6] },
    walkBack: [[18, G, 12.6], [20, G, 10], [20, G, -15], [4, G, -15]],
  },
  // The 22 m mega tower: Mega Drop, a long racer, a big spiral and the Blue Twist snaking over the park.
  4: {
    area: { centre: [0, 0], size: [60, 50] },
    tower: { x: 4, z: -10, w: 5, h: 22, colour: PLAY.purple, roof: NEON_PINK, lift: true },
    pool: { x: 4, z: 9, w: 26, d: 11, wall: 0.5 },
    slides: [
      { name: "Red Racer", colour: PLAY.red, r: 0.6, points: [[5.6, 22.45, -7.3], [5.8, 21.6, -6.1], [8.4, 18.8, -4.4], [13, 16.4, -5.0], [17.5, 14.0, -8.0], [21.5, 11.6, -5.6], [22.4, 9.2, -0.8], [20.6, 7.0, 3.2], [17.6, 4.8, 2.4], [15.4, 3.0, 4.6], [14.4, 1.05, 7.6]] },
      { name: "Mega Drop", colour: NEON_PINK, r: 0.6, points: [[3.4, 22.45, -7.3], [3.4, 22.0, -6.6], [3.4, 14.8, -5.0], [3.4, 7.4, -2.6], [3.4, 3.2, 0.9], [3.4, 1.5, 4.6], [3.4, 1.1, 7.8]] },
      { name: "Blue Twist", colour: NEON_CYAN, r: 0.55, points: [[1.3, 22.45, -7.3], [1.1, 21.7, -6.2], [-1.4, 19.8, -4.0], [-6, 17.8, -1.6], [-11, 15.8, -2.2], [-15, 13.8, 1.0], [-16, 11.8, 5.6], [-13, 9.9, 8.4], [-9.4, 8.4, 6.6], [-10.4, 6.8, 3.0], [-14, 5.4, 4.2], [-14.6, 3.8, 8.6], [-11.6, 2.4, 11.6], [-7.6, 1.5, 11.4], [-5.6, 1.05, 9.8]] },
      { name: "Sunny Spiral", colour: SUN, r: 0.55, points: [[1.3, 22.45, -12.2], [-1.2, 22.2, -12.2], ...helix(-4.2, -8.4, 3.8, 21.9, 3.0, -Math.PI / 2, -Math.PI * 5), [-8.0, 2.2, -4.0], [-7.2, 1.5, 0.8], [-5.6, 1.05, 5.0]] },
    ],
    walkIn: [[16, G, -23], [6.4, G, -19.4]],
    ladder: { swim: [10, 0, 5.0], out: [10, G, 2.0] },
    walkBack: [[9.7, G, -2.0], [9.65, G, -4.4], [9.4, G, -13.6], [6.4, G, -17.0]],
  },
};

/**
 * The lift up the back of a tall tower: its shaft (centre and size), the spot in front of its door, and
 * the way from the car onto the deck at the top.
 */
export function liftPlan({ x, z, w, h }: Tower) {
  const size = 2, back = z - w / 2, shaftZ = back - size / 2 - 0.1;
  return {
    x, z: shaftZ, size,
    foot: [x, G, shaftZ - size / 2 - 0.9] as V3,
    car: [x, G, shaftZ] as V3,
    exit: [[x, h + G, shaftZ], [x, h + G, back + 0.6], [x, h + G, z - 0.2]] as V3[],
  };
}
