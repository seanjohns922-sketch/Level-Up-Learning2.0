// Roller Coaster tracks (play places mockup): each level's track drawn with a pen that runs straights,
// turns, hills, a helix and a vertical loop, so curves are true arcs and the track closes on itself.
// Also the ride's physics, shared by the ride and the checks. Pure, so it can be tested. Units are metres.
import type { V3 } from "./roller-coaster-ride-kit";

type Level = 1 | 2 | 3 | 4;

/** The pen: where the track has got to, which way it heads (radians, 0 = +x, a quarter turn = +z), and the points so far. */
type Pen = { x: number; y: number; z: number; h: number; points: V3[]; marks: Record<string, V3> };
/** About how far apart the points are along the track. */
const STEP = 3;
/** 0 to 1 with no slope at either end, so pieces join smoothly. */
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
const add = (pen: Pen) => pen.points.push([round(pen.x), round(pen.y), round(pen.z)]);
const round = (n: number) => Math.round(n * 100) / 100;

function pen(x: number, y: number, z: number, heading: number): Pen {
  const p: Pen = { x, y, z, h: heading, points: [], marks: {} };
  add(p);
  return p;
}
/** A straight run to height `y1`, or along a height `profile` (0 to 1 along the run). */
function straight(p: Pen, length: number, y1 = p.y, profile?: (t: number) => number) {
  const n = Math.max(1, Math.round(length / STEP)), x0 = p.x, z0 = p.z, y0 = p.y;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    p.x = x0 + Math.cos(p.h) * length * t;
    p.z = z0 + Math.sin(p.h) * length * t;
    p.y = profile ? profile(t) : y0 + (y1 - y0) * ease(t);
    add(p);
  }
}
/** A hill over a straight: up from here to `peak`, then down to `y1`. */
function hill(p: Pen, length: number, peak: number, y1 = p.y) {
  const y0 = p.y;
  straight(p, length, y1, (t) => (t < 0.5 ? y0 + (peak - y0) * ease(t * 2) : peak + (y1 - peak) * ease(t * 2 - 1)));
}
/** An arc of `degrees` (positive turns right) with radius `r`, to height `y1`; more than 360 makes a helix. */
function turn(p: Pen, r: number, degrees: number, y1 = p.y) {
  const sign = Math.sign(degrees), total = (Math.abs(degrees) * Math.PI) / 180;
  const cx = p.x - Math.sin(p.h) * r * sign, cz = p.z + Math.cos(p.h) * r * sign;
  const rx = p.x - cx, rz = p.z - cz, y0 = p.y, h0 = p.h;
  const n = Math.max(2, Math.round((total * r) / STEP));
  for (let i = 1; i <= n; i++) {
    const a = (total * i * sign) / n, t = i / n;
    p.x = cx + rx * Math.cos(a) - rz * Math.sin(a);
    p.z = cz + rx * Math.sin(a) + rz * Math.cos(a);
    p.y = y0 + (y1 - y0) * ease(t);
    p.h = h0 + a;
    add(p);
  }
}
/**
 * A vertical loop shaped like a real one: a wide, gentle curve in at the bottom tightening to a small
 * radius over the top (so riders are not squashed at the bottom and still pressed in at the top),
 * `height` tall, coming out `shift` metres to the rider's right of the way in (so the way out passes
 * beside it) and a little further on.
 */
function loop(p: Pen, height: number, shift: number) {
  const bottom = 1 / 8, top = 1 / 5, n = 240, every = 6;
  // Integrate round the loop: the track turns through a full circle, tighter (more curve) near the top.
  let u = 0, v = 0;
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, k = bottom + (top - bottom) * (1 - Math.cos(a)) / 2, ds = (Math.PI * 2) / n / k;
    u += Math.cos(a) * ds; v += Math.sin(a) * ds;
    path.push([u, v]);
  }
  const tall = Math.max(...path.map(([, y]) => y)), scale = height / tall;
  const x0 = p.x, z0 = p.z, y0 = p.y, fx = Math.cos(p.h), fz = Math.sin(p.h), rx = -Math.sin(p.h), rz = Math.cos(p.h);
  path.forEach(([pu, pv], i) => {
    if ((i + 1) % every) return;
    const w = (shift * (i + 1)) / n;
    p.x = x0 + fx * pu * scale + rx * w;
    p.z = z0 + fz * pu * scale + rz * w;
    p.y = y0 + pv * scale;
    add(p);
  });
}
/** Remembers where the pen is now (for scenery placed along the track). */
const mark = (p: Pen, name: string) => { p.marks[name] = [round(p.x), round(p.y), round(p.z)]; };
/** A straight run along x to `x` (which must be ahead), ending at height `y`. */
function toX(p: Pen, x: number, y = p.y) {
  if ((x - p.x) * Math.cos(p.h) <= 0) throw new Error(`Coaster track: x ${x} is behind the pen at ${p.x.toFixed(1)}`);
  straight(p, Math.abs(x - p.x), y);
}
/** A straight run along z to `z` (which must be ahead), ending at height `y`. */
function toZ(p: Pen, z: number, y = p.y) {
  if ((z - p.z) * Math.sin(p.h) <= 0) throw new Error(`Coaster track: z ${z} is behind the pen at ${p.z.toFixed(1)}`);
  straight(p, Math.abs(z - p.z), y);
}
/** The last few metres home: level, along x to the first point (left out when it is already that close). */
function closeTrack(p: Pen) {
  const [x0, y0] = p.points[0], gap = Math.abs(x0 - p.x);
  if (gap > STEP * 1.5) straight(p, gap - STEP, y0);
}

/** Each level's track. The station sits on the straight along the front, heading +x. */
function trackPoints(level: Level): Pen {
  if (level === 1) {
    // A kiddie coaster: a little lift, a dip, two bunny hops and a curve home.
    const p = pen(-7, 1.0, 8, 0);
    toX(p, -1);
    toX(p, 9, 5.2);
    turn(p, 3.5, -90, 5.0);
    toZ(p, -4.5, 1.4);
    turn(p, 4, -90, 1.6);
    hill(p, 10, 3.4, 1.4);
    hill(p, 9, 2.6, 1.4);
    turn(p, 3.5, -90, 2.0);
    toZ(p, 3, 1.2);
    turn(p, 5, -90, 1.0);
    closeTrack(p);
    return p;
  }
  if (level === 2) {
    // Timber hills: a 16 m lift, a long drop to the back, two big hills, two bunny hops and home.
    const p = pen(-20, 2.2, 12, 0);
    toX(p, -8);
    toX(p, 14, 16.5);
    turn(p, 5, -90, 16);
    toZ(p, -9, 2.6);
    turn(p, 6, -90, 3.4);
    hill(p, 22, 9.5, 3);
    hill(p, 14, 6, 3);
    turn(p, 4, -90, 4.5);
    toZ(p, -4, 3.2);
    turn(p, 4, -90, 3);
    hill(p, 15, 6.5, 3);
    hill(p, 13, 4.5, 2.8);
    turn(p, 3.5, 180, 3.4);
    toX(p, -23, 2.2);
    turn(p, 2.5, -180, 2.2);
    closeTrack(p);
    return p;
  }
  if (level === 3) {
    // Steel: a 28 m lift, a huge drop to the back, a camelback, a helix, three bunny hops and a hill home.
    const p = pen(-29, 2.2, 19, 0);
    toX(p, -14);
    toX(p, 22, 28.5);
    turn(p, 5.5, -90, 28);
    toZ(p, -12, 2.8);
    turn(p, 9, -90, 3.2);
    hill(p, 34, 18, 13);
    turn(p, 7, -450, 2.6);
    toZ(p, -4, 2.6);
    turn(p, 5, -90, 2.8);
    hill(p, 16, 5.5, 2.8);
    hill(p, 16, 4.5, 2.8);
    turn(p, 4.5, 180, 5);
    hill(p, 24, 9, 4);
    toX(p, -31, 2.2);
    turn(p, 4.5, -180, 2.2);
    closeTrack(p);
    return p;
  }
  // Neon: a 41 m lift, a near-vertical drop, a 24 m loop, a camelback, a two-and-a-quarter-turn helix
  // down, three bunny hops, a slow helix climbing a turn and a half, a swoop down the back straight and
  // through the light tunnel home.
  const p = pen(-36, 2.2, 23, 0);
  toX(p, -18);
  toX(p, 32, 41);
  turn(p, 6, -90, 40.5);
  toZ(p, -16, 2.6);
  turn(p, 10, -90, 3.0);
  loop(p, 24, -5);
  toX(p, 8);
  hill(p, 40, 23, 20);
  turn(p, 8, -810, 2.6);
  toZ(p, -2, 2.6);
  turn(p, 6, -90, 2.8);
  hill(p, 16, 6, 2.8);
  hill(p, 16, 5, 2.8);
  hill(p, 16, 4.5, 2.8);
  toX(p, 20);
  turn(p, 6, 540, 16.3);
  straight(p, 12);
  toX(p, -12, 3);
  mark(p, "tunnelIn");
  toX(p, -34, 2.2);
  mark(p, "tunnelOut");
  toX(p, -38);
  turn(p, 3.5, -180, 2.2);
  closeTrack(p);
  return p;
}
/** Where each level's station sits on its front straight, as drawn above (before centring). */
const STATION_AT: Record<Level, V3> = { 1: [-4, 0, 8], 2: [-14, 0, 12], 3: [-21, 0, 19], 4: [-27, 0, 23] };

/**
 * Each level is centred on its plot: the ground it needs is round its track with a few metres spare,
 * and more in front for the queue. Returns the track and station moved to sit round (0, 0), and the size.
 */
function centred(level: Level) {
  const drawn = trackPoints(level), raw = drawn.points, xs = raw.map((q) => q[0]), zs = raw.map((q) => q[2]);
  const minX = Math.min(...xs) - 4, maxX = Math.max(...xs) + 4, minZ = Math.min(...zs) - 4, maxZ = Math.max(...zs) + 8;
  const dx = -(minX + maxX) / 2, dz = -(minZ + maxZ) / 2, move = ([x, y, z]: V3): V3 => [round(x + dx), y, round(z + dz)];
  const marks = Object.fromEntries(Object.entries(drawn.marks).map(([name, at]) => [name, move(at)]));
  return { track: raw.map(move), station: move(STATION_AT[level]), marks, size: [Math.ceil(maxX - minX), Math.ceil(maxZ - minZ)] as const };
}
const LAYOUTS = { 1: centred(1), 2: centred(2), 3: centred(3), 4: centred(4) } as const;
export const TRACKS: Record<Level, readonly V3[]> = { 1: LAYOUTS[1].track, 2: LAYOUTS[2].track, 3: LAYOUTS[3].track, 4: LAYOUTS[4].track };
/** The station's middle (on the front straight). */
export const STATION: Record<Level, V3> = { 1: LAYOUTS[1].station, 2: LAYOUTS[2].station, 3: LAYOUTS[3].station, 4: LAYOUTS[4].station };
export const STATION_WIDTH: Record<Level, number> = { 1: 6, 2: 9, 3: 9, 4: 9 };
/** Where the Neon coaster's light tunnel starts and ends (it runs along x), if the level has one. */
export const coasterTunnel = (level: Level) => (LAYOUTS[level].marks.tunnelIn ? { from: LAYOUTS[level].marks.tunnelIn, to: LAYOUTS[level].marks.tunnelOut } : null);
/** The ground each level uses, centred on the plot; Level 4 fills the whole plot. */
export const coasterSize = (level: Level) => LAYOUTS[level].size;

/** The ride's physics: rolling resistance and air drag (low, so a big track keeps its speed), brakes and booster tyres. */
export const RIDE = { g: 9.8, rolling: 0.12, drag: 0.0009, brake: 3.2 } as const;
/** The chain lift's speed: quick enough that the climb takes about 8 seconds on the big tracks. */
export const liftSpeed = (level: Level, liftS: number) => (level === 1 ? 2.2 : Math.max(2.8, Math.min(8, liftS / 8.5)));
/** Booster tyres keep the train rolling at least this fast. */
export const boosterSpeed = (level: Level) => (level === 1 ? 2.4 : 3);
/** One step of coasting: gravity along the track (`slope` is the track's rise per metre), friction, drag, then brakes into the station `left` metres ahead. */
export function coast(level: Level, v: number, slope: number, left: number, dt: number) {
  let next = Math.max(boosterSpeed(level), v + (-RIDE.g * slope - RIDE.rolling - RIDE.drag * v * v) * dt);
  const brake = Math.sqrt(2 * RIDE.brake * Math.max(0, left));
  if (next > brake) next = Math.max(brake, left > 0.05 ? 0.5 : 0);
  return next;
}
