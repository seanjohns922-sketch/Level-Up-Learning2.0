// Mini Golf (play places mockup): the big course, as plain data. Eighteen holes in six themed zones on
// a plot that grows with each level (x along the street, +z towards it; the gate is at the front
// middle). Level 1 opens the Windmill Farm and the City either side of the gate (6 holes), Level 2 adds Pirate Cove (9),
// Level 3 the Dino Jungle (12), and Level 4, Glow Golf, the space zone, a dino stampede and the
// volcano finale (18). Holes are played in the order listed, skipping any not open yet.
import { loopWalls, type Box2, type GolfHole, type Vec2 } from "./mini-golf-course";

export type GolfLevel = 1 | 2 | 3 | 4;

/** The fenced plot at each level, growing out from the front (the street side stays put). */
export const PLOTS: Record<GolfLevel, Box2> = {
  1: { min: [-20, 6], max: [20, 28] },
  2: { min: [-26, -8], max: [26, 28] },
  3: { min: [-31, -18], max: [31, 28] },
  4: { min: [-35, -28], max: [35, 28] },
};
/** The biggest plot (the place's footprint in the world). */
export const FULL_PLOT = [PLOTS[4].max[0] - PLOTS[4].min[0], PLOTS[4].max[1] - PLOTS[4].min[1]] as const;
export const plotSize = (level: GolfLevel) => [PLOTS[level].max[0] - PLOTS[level].min[0], PLOTS[level].max[1] - PLOTS[level].min[1]] as const;

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
/** A many-sided circle (a bowl's edge). */
const circle = (x: number, z: number, r: number, n = 20): Vec2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r] as const);

export const COURSE: readonly GolfHole[] = [
  /* ── Windmill Farm (Level 1, right of the gate) ── */
  {
    name: "Hello Hump", zone: "farm", opens: 1, par: 2,
    outline: rect(2.6, 13.6, 5, 26.4), tee: [3.8, 25.6], cup: [3.8, 14.4],
    rises: [{ kind: "mound", at: [3.8, 20.2], r: 1.5, h: 0.28 }],
  },
  {
    name: "The Windmill", zone: "farm", opens: 1, par: 3,
    outline: rect(7, 8.6, 9.4, 26.4), tee: [8.2, 25.6], cup: [8.2, 9.4], windmill: [8.2, 17.4],
    posts: [{ at: [7.55, 12.2], r: 0.2 }, { at: [8.85, 12.2], r: 0.2 }],
  },
  {
    name: "Hay Bale Dogleg", zone: "farm", opens: 1, par: 3,
    outline: [[11.4, 7], [13.8, 7], [13.8, 24], [19.4, 24], [19.4, 26.4], [11.4, 26.4]], tee: [12.6, 7.8], cup: [18.4, 25.2],
    walls: [[[11.4, 25.0], [12.8, 26.4]]],
    blocks: [{ min: [12.7, 13], max: [13.8, 13.8] }, { min: [11.4, 17.6], max: [12.5, 18.4] }],
  },
  /* ── The City (Level 1, left of the gate) ── */
  {
    name: "Round the Block", zone: "city", opens: 1, par: 3,
    outline: [[-5, 26.4], [-2.6, 26.4], [-2.6, 15.4], [-12.6, 15.4], [-12.6, 17.8], [-5, 17.8]], tee: [-3.8, 25.6], cup: [-11.6, 16.6],
    walls: [[[-2.6, 16.8], [-4.0, 15.4]]],
    rises: [{ kind: "ramp", from: [-8, 15.4], to: [-8, 17.8], h: 0.16 }],
    posts: [{ at: [-8.6, 16.2], r: 0.2 }],
  },
  {
    name: "Boom Gates", zone: "city", opens: 1, par: 3,
    outline: rect(-16.8, 11.4, -14.4, 26.4), tee: [-15.6, 25.6], cup: [-15.6, 12.4],
    movers: [
      { kind: "slider", box: { min: [-16.2, 19.6], max: [-15.0, 20.2] }, axis: "x", travel: 0.6, speed: 1.3 },
      { kind: "slider", box: { min: [-16.2, 15.6], max: [-15.0, 16.2] }, axis: "x", travel: 0.6, speed: 1.3, phase: Math.PI },
    ],
  },
  {
    name: "Road Jump", zone: "city", opens: 1, par: 3,
    outline: rect(-14.4, 7, -8.8, 9.4), islands: [rect(-6.4, 7, -2.6, 9.4)], open: [[[-8.8, 9.4], [-8.8, 7]]],
    tee: [-13.6, 8.2], cup: [-3.6, 8.2],
    jumps: [{ lip: [-8.8, 8.2], dir: [1, 0], half: 1.3, h: 0.32, run: 2.2, reach: 5.4 }],
    road: [{ min: [-8.8, 6.6], max: [-6.4, 9.8] }],
  },
  /* ── Pirate Cove (Level 2) ── */
  {
    name: "Plank Walk", zone: "pirate", opens: 2, par: 3,
    outline: [[9.6, 4.8], [12, 4.8], [12, -5], [18.6, -5], [18.6, -7.4], [9.6, -7.4]], tee: [10.8, 4], cup: [17.6, -6.2],
    water: [{ min: [9.6, -1.8], max: [10.2, 1.4] }, { min: [11.4, -1.8], max: [12, 1.4] }],
    bridge: { min: [10.2, -1.8], max: [11.4, 1.4] },
    walls: [[[10.2, -1.8], [10.2, 1.4]], [[11.4, -1.8], [11.4, 1.4]], [[9.6, -6.2], [10.8, -7.4]]],
    rises: [{ kind: "arch", box: { min: [10.2, -2], max: [11.4, 1.6] }, h: 0.22 }],
  },
  {
    name: "Cannonball Jump", zone: "pirate", opens: 2, par: 3,
    outline: rect(21.6, 0.4, 24, 5.4), islands: [rect(21.6, -7.4, 24, -1.8)], open: [[[24, 0.4], [21.6, 0.4]]],
    tee: [22.8, 4.6], cup: [22.8, -6.4],
    jumps: [{ lip: [22.8, 0.4], dir: [0, -1], half: 1.3, h: 0.3, run: 2, reach: 5.4 }],
    water: [{ min: [21.6, -1.8], max: [24, 0.4] }],
  },
  {
    name: "Shipwreck Shortcut", zone: "pirate", opens: 2, par: 3,
    outline: rect(-24.6, -6.4, -9.6, 4.4), tee: [-10.8, -3.9], cup: [-23.2, -3.9],
    blocks: [{ min: [-20.6, -3.0], max: [-13.6, 1.6] }],
    // The short way runs along the water's edge, and the felt leans towards the water.
    water: [{ min: [-20.6, -6.4], max: [-13.6, -4.8] }],
    rises: [{ kind: "ramp", from: [-17, -4.8], to: [-17, -3.0], h: 0.13 }],
    walls: [[[-24.6, 3.2], [-23.4, 4.4]], [[-24.6, -5.2], [-23.4, -6.4]], [[-10.8, 4.4], [-9.6, 3.2]], [[-10.8, -6.4], [-9.6, -5.2]]],
  },
  /* ── Dino Stampede (Level 4, down the left side) ── */
  {
    name: "Dino Stampede", zone: "jungle", opens: 4, par: 3,
    outline: rect(-34.2, -9.6, -31.8, 8.4), tee: [-33, 7.6], cup: [-33, -8.6],
    rises: [{ kind: "mound", at: [-33, 3], r: 1.2, h: 0.24 }, { kind: "mound", at: [-33, -0.6], r: 1.2, h: 0.24 }],
    posts: [{ at: [-33.6, -4.2], r: 0.25 }, { at: [-32.4, -4.2], r: 0.25 }, { at: [-33, -6.2], r: 0.25 }],
  },
  /* ── Dino Jungle (Level 3) ── */
  {
    name: "Hollow Log", zone: "jungle", opens: 3, par: 4,
    outline: [[-29.4, -17.4], [-27, -17.4], [-27, -11.6], [-8.6, -11.6], [-8.6, -9.2], [-29.4, -9.2]], tee: [-28.2, -16.6], cup: [-9.8, -10.4],
    walls: [[[-29.4, -10.4], [-28.2, -9.2]]],
    tunnel: [[-21, -10.4], [-15, -10.4]],
    rises: [{ kind: "mound", at: [-12.4, -10.4], r: 1.0, h: 0.16 }],
  },
  {
    name: "Swinging Coconuts", zone: "jungle", opens: 3, par: 3,
    outline: rect(-6.4, -15.6, 8.6, -13.2), tee: [-5.6, -14.4], cup: [7.6, -14.4],
    movers: [
      { kind: "pendulum", at: [0, -14.4], axis: "z", len: 2.4, swing: 0.5, r: 0.32, speed: 1.6 },
      { kind: "pendulum", at: [4, -14.4], axis: "z", len: 2.4, swing: 0.5, r: 0.32, speed: 1.6, phase: Math.PI / 2 },
    ],
  },
  {
    name: "Temple Steps", zone: "jungle", opens: 3, par: 3,
    outline: rect(11, -12.6, 29.6, -10.2), tee: [11.8, -11.4], cup: [28.6, -11.4],
    rises: [{ kind: "ramp", from: [15.4, -11.4], to: [17.2, -11.4], h: 0.28 }, { kind: "ramp", from: [21.6, -11.4], to: [23.4, -11.4], h: 0.28 }],
    posts: [{ at: [19.4, -12.0], r: 0.26 }, { at: [25.6, -10.8], r: 0.26 }],
  },
  /* ── Glow Golf in space (Level 4) ── */
  {
    name: "Rocket Loop", zone: "space", opens: 4, par: 3,
    outline: rect(31.8, -16.4, 34.2, 4.4), tee: [33, 3.6], cup: [33, -15.4], loop: [33, 0.4], walls: loopWalls(33, 0.4),
  },
  {
    name: "Asteroid Belt", zone: "space", opens: 4, par: 3,
    outline: rect(16.6, -21.2, 31.4, -18.8), tee: [17.4, -20], cup: [30.4, -20],
    posts: [{ at: [21.2, -19.5], r: 0.35 }, { at: [24.2, -20.6], r: 0.4 }, { at: [27.2, -19.4], r: 0.32 }],
    rises: [{ kind: "mound", at: [22.7, -20], r: 0.9, h: 0.16 }, { kind: "mound", at: [28.8, -20.4], r: 0.8, h: 0.14 }],
  },
  {
    name: "Moon Crater", zone: "space", opens: 4, par: 3,
    outline: rect(16.6, -27.2, 31.4, -24.2), tee: [30.6, -25.7], cup: [18.4, -25.7],
    rises: [
      { kind: "ramp", from: [24, -27.2], to: [24, -24.2], h: 0.12 },
      { kind: "mound", at: [18.4, -25.7], r: 1.8, h: 0.3 }, { kind: "mound", at: [18.4, -25.7], r: 0.9, h: -0.38 },
    ],
  },
  {
    name: "Wormhole Hairpin", zone: "space", opens: 4, par: 3,
    outline: [[3.6, -18.8], [6, -18.8], [6, -24.6], [12, -24.6], [12, -18.8], [14.4, -18.8], [14.4, -27.2], [3.6, -27.2]], tee: [4.8, -19.6], cup: [13.2, -19.8],
    walls: [[[3.6, -26], [4.8, -27.2]], [[13.2, -27.2], [14.4, -26]]],
    pipes: [{ from: [5.25, -22.6], to: [13.2, -22.6], dir: [0, 1], exit: 2.3, maxIn: 2.6, note: "Into the wormhole! Out it pops on the other side." }],
  },
  /* ── The Volcano (Level 4): the finale ── */
  {
    name: "The Volcano", zone: "volcano", opens: 4, par: 4,
    // The lane climbs and narrows to the mouth of the lava tube; the tube comes out in a raised lava bowl.
    outline: [[2.2, -21.6], [2.2, -24.4], [-13, -24.4], [-16.4, -23.5], [-17.4, -23.5], [-17.4, -22.5], [-16.4, -22.5], [-13, -21.6]],
    islands: [circle(-30.4, -23, 3)], tee: [1.4, -23], cup: [-30.4, -23],
    lava: [{ min: [-6.2, -24.4], max: [-3.8, -23.1] }, { min: [-11.2, -22.9], max: [-8.8, -21.6] }],
    rises: [{ kind: "ramp", from: [-13, -23], to: [-16.8, -23], h: 0.85 }, { kind: "mound", at: [-30.4, -23], r: 3, h: -0.55 }],
    pipes: [{ from: [-16.9, -23], to: [-30.4, -20.6], dir: [-1, 0], exit: 3.4, note: "Into the volcano! Round and round the lava bowl..." }],
  },
];

/** The holes open at a level, in playing order. */
export const holesAt = (level: GolfLevel) => COURSE.filter((hole) => (hole.opens ?? 1) <= level);
