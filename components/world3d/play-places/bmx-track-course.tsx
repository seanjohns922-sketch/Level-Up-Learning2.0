// BMX Track play (mockup): the course the bike rides. The place's model (bmx-track-model) draws its dirt
// from this very data, so the ride follows exactly the track you see.
//
// Each level is a closed loop built from straights and berms (turns), with features along the straights:
// rollers, tabletops, doubles and step-ups. Some levels add side paths: a start hill whose lane drops
// onto the loop, and a "chicken line" beside a big pro-line jump. Level 4's loop climbs over itself on a
// bridge. Every path is a ribbon of cross-sections (one every STEP metres), and `surface` gives the height
// of exactly those ribbons, so what you see is what you ride.
//
//   Level 1 (Dirt Jumps): an oval with a line of growing tabletops, and rollers and a table back.
//   Level 2 (Pump Track): a long winding loop of rollers and berms, with a couple of small tables.
//   Level 3 (BMX Track): start hill, tabletops, a double, a step-up, rhythm sections and a pro/chicken fork.
//   Level 4 (Floodlit BMX Arena): all of that bigger, plus a bridge where the track crosses over itself.
import * as THREE from "three";
import type { PlayLevel } from "./play-kit";

/** Metres between cross-sections along every path. */
const STEP = 0.3;
/** Height of the dirt's middle above the ground, before rollers and jumps. */
const BASE = 0.3;
/** Side paths sit this much above the loop where they overlap it, so the two never flicker. */
const SIDE_LIFT = 0.04;
/** The lawn's top, and the height the dirt's outer foot tucks under it. */
export const LAWN_TOP = 0.06;
const FOOT_Y = 0.02;
/** How far a grounded bike can step up in one frame: higher ground (a bridge overhead) is not its ground. */
const REACH = 0.9;

/** A shape along a path, starting `at` metres after its piece (or side path) begins. Heights are above the dirt. */
type Feature =
  | { kind: "rollers"; at: number; n: number; len: number; h: number }
  /** A tabletop: a curved kicker `up` long, a flat top, a landing `down` long. */
  | { kind: "table"; at: number; up: number; top: number; down: number; h: number }
  /** A double: kicker, a gap (lip to landing, faces included), landing. */
  | { kind: "double"; at: number; up: number; gap: number; down: number; h: number }
  /** A step-up: a kicker to `h`, a gap, then a higher deck `h2` to land on and roll off. */
  | { kind: "step"; at: number; up: number; h: number; gap: number; h2: number; top: number; down: number }
  /** A bridge: a long smooth climb, a flat deck on posts, a smooth drop. */
  | { kind: "bridge"; at: number; up: number; deck: number; down: number; h: number }
  /** The start hill: a back wall, the flat start deck, then the steep ramp that flattens out. */
  | { kind: "hill"; at: number; back: number; top: number; run: number; h: number };

type Piece = { line: number; feats?: Feature[] } | { arc: number; turn: number; feats?: Feature[] };

type Layout = {
  /** Width and depth of the level's ground (metres). */
  size: [number, number];
  /** Half widths of the packed riding line and of the dirt's top, and how high a berm's outside rises. */
  ride: number; outer: number; bank: number;
  /** Where the loop starts and which way it heads (radians: 0 is +z, π/2 is +x). */
  from: [number, number, number];
  pieces: Piece[];
  /** Metres round the loop to the lap line. */
  lapAt: number;
  /** The start hill's lane: its line on the ground (ending on the loop) and its features (metres along it). */
  lane?: { points: [number, number][]; feats: Feature[] };
  /** Chicken lines: leave the loop `from` metres into a piece, run `offset` to the side (+ right), rejoin at `to`. */
  forks?: { piece: number; from: number; to: number; offset: number; feats: Feature[] }[];
};

const deg = (d: number) => (d * Math.PI) / 180;
const rollers = (at: number, n: number, len: number, h: number): Feature => ({ kind: "rollers", at, n, len, h });
const table = (at: number, h: number, up: number, top: number, down: number): Feature => ({ kind: "table", at, h, up, top, down });
const pieceLength = (p: Piece) => ("line" in p ? p.line : p.arc * Math.abs(deg(p.turn)));

/** Level layouts. Plans use x across the plot and z from the back (-) to the street (+). */
const LAYOUTS: Record<PlayLevel, Layout> = {
  1: {
    size: [50, 40], ride: 1.1, outer: 1.7, bank: 0.55, from: [-15, -8, deg(90)], lapAt: 3,
    pieces: [
      // The jump line: four tabletops, growing.
      { line: 30, feats: [table(5, 0.55, 2.2, 1.4, 2.6), table(11.5, 0.7, 2.4, 1.6, 2.8), table(18, 0.85, 2.6, 1.8, 3), table(23.6, 0.9, 2.6, 1.4, 2.4)] },
      { arc: 8, turn: -180 },
      // The way back: rollers, then a bigger table.
      { line: 30, feats: [rollers(2, 4, 3.6, 0.42), table(18.5, 0.8, 2.6, 2.4, 3)] },
      { arc: 8, turn: -180 },
    ],
  },
  2: {
    size: [60, 50], ride: 1.2, outer: 1.85, bank: 0.75, from: [-18, -15, deg(90)], lapAt: 4,
    pieces: [
      { line: 36, feats: [rollers(3, 7, 4.2, 0.5)] },
      { arc: 6, turn: -180 },
      { line: 30, feats: [rollers(2, 3, 4, 0.45), table(15, 0.8, 2.8, 2.2, 3.2), rollers(25, 1, 4, 0.4)] },
      { arc: 6, turn: 180 },
      { line: 30, feats: [rollers(2, 6, 4.2, 0.55)] },
      { arc: 6, turn: -180 },
      { line: 36, feats: [rollers(3, 3, 4, 0.5), table(17, 0.9, 3, 2.6, 3.4), rollers(28, 1, 4.4, 0.45)] },
      { arc: 7, turn: -90 },
      { line: 22, feats: [rollers(3, 4, 4, 0.5)] },
      { arc: 7, turn: -90 },
    ],
  },
  3: {
    size: [75, 60], ride: 1.4, outer: 2.1, bank: 0.95, from: [-24, -16, deg(90)], lapAt: 44,
    lane: {
      points: [[-21, -22.5], [-15, -22.5], [-9, -22.5], [-3, -22.5], [3, -22.3], [8, -20.2], [12, -17], [16, -16.05], [21, -16]],
      feats: [{ kind: "hill", at: 0, back: 0.6, top: 3.6, run: 10, h: 3.2 }],
    },
    forks: [{ piece: 2, from: 3, to: 30, offset: -6.8, feats: [rollers(8, 3, 4, 0.45)] }],
    pieces: [
      { line: 48, feats: [table(5, 1.2, 3.4, 3, 4), rollers(19, 4, 4, 0.55)] },
      { arc: 6.5, turn: -180 },
      // The fork: a big pro-line tabletop, or the chicken line's rollers beside it.
      { line: 40, feats: [table(7, 1.9, 4.6, 4, 12), rollers(31, 1, 4, 0.45)] },
      { arc: 6.5, turn: 180 },
      // A step-up, then a double.
      { line: 40, feats: [{ kind: "step", at: 3, up: 3, h: 1.0, gap: 3.2, h2: 1.55, top: 3, down: 5 }, { kind: "double", at: 23, up: 3.6, gap: 4.2, down: 4.6, h: 1.3 }] },
      { arc: 6.5, turn: -180 },
      // The rhythm section, then a small table.
      { line: 48, feats: [rollers(3, 7, 4.2, 0.6), table(36, 0.9, 3, 2.2, 3.6)] },
      { arc: 8, turn: -90 },
      { line: 23, feats: [rollers(5, 3, 4, 0.5)] },
      { arc: 8, turn: -90 },
    ],
  },
  4: {
    size: [90, 70], ride: 1.5, outer: 2.3, bank: 1.1, from: [6, -23, deg(90)], lapAt: 18,
    lane: {
      points: [[-25.6, -29], [-19, -29], [-12, -29], [-6, -29], [0, -29], [5, -28.5], [10, -26], [14, -23.6], [18, -23.04], [23, -23]],
      feats: [{ kind: "hill", at: 0, back: 0.6, top: 4, run: 12, h: 4.2 }],
    },
    forks: [{ piece: 2, from: 2, to: 25, offset: -7, feats: [rollers(6, 3, 4.5, 0.5)] }],
    pieces: [
      { line: 26 },
      { arc: 8, turn: -180 },
      // The fork: the huge pro-line tabletop, or the chicken line. Then under the bridge, and rollers.
      { line: 64, feats: [table(5, 2.4, 5, 5, 11), rollers(45, 4, 4, 0.6)] },
      { arc: 8, turn: 180 },
      // A double, under the bridge, then a step-up.
      { line: 64, feats: [{ kind: "double", at: 3, up: 4, gap: 5, down: 5, h: 1.5 }, { kind: "step", at: 41, up: 3.2, h: 1.1, gap: 3.6, h2: 1.9, top: 3, down: 6 }] },
      { arc: 8, turn: -180 },
      { line: 26, feats: [rollers(2, 5, 4, 0.6)] },
      // Up and over the bridge, and down the far side in a sweeping turn.
      { arc: 8, turn: -90, feats: [{ kind: "bridge", at: 0.57, up: 15, deck: 26, down: 15, h: 4.7 }] },
      { line: 32 },
      { arc: 8, turn: -90 },
    ],
  },
};

/** A ribbon of cross-sections along one path. */
export type Path = {
  closed: boolean;
  /** Number of cross-sections. A closed path's last one sits on its first. */
  n: number;
  length: number;
  px: Float32Array; pz: Float32Array;
  /** The right-hand side, as a unit vector. */
  sx: Float32Array; sz: Float32Array;
  /** Height of the dirt's middle line (before banking), and a berm's rise to the outside (+ right). */
  h: Float32Array; tilt: Float32Array;
  /** 0 earth, 1 a bridge deck (open below), 2 a walled deck (solid to the ground). */
  deck: Uint8Array;
  /** On a jump's lip, the slope it launches at (0 elsewhere). */
  lip: Float32Array;
  /** 1 on a pro-line jump's run-in. */
  sprint: Uint8Array;
  /** Width multiplier, tapering a side path's ends into the loop. */
  wide: Float32Array;
  /** The nearest point round the main loop, as a fraction (for counting laps). */
  loopU: Float32Array;
};

export type Course = {
  level: PlayLevel;
  size: [number, number];
  ride: number; outer: number;
  /** Paths: the main loop first, then the lane (if any), then the chicken lines. */
  paths: Path[];
  lane: number | null;
  forks: { path: number; side: "left" | "right"; startU: number }[];
  /** Where a lap starts and ends, as a fraction round the loop. */
  lapAt: number;
  /** Where the rider waits for the lights, facing which way, and how far along the lane that is. */
  start: { x: number; z: number; heading: number; laneS: number };
  /** The start hill (levels 3 and 4): its gate, which way it faces, the deck's height and length, and the ramp's run. */
  hill: { x: number; z: number; heading: number; h: number; top: number; run: number } | null;
  grid: { x0: number; z0: number; cols: number; rows: number; cells: Int32Array[] };
};

/* ───────── Feature shapes ───────── */
const smooth = (a: number) => a * a * (3 - 2 * a);
const kicker = (a: number, h: number) => h * Math.pow(a, 1.6);

/** Height a feature adds `x` metres after it starts, and whether that spot is a deck. */
function featureAt(f: Feature, x: number): [number, number] {
  if (x < 0) return [0, 0];
  switch (f.kind) {
    case "rollers": {
      if (x > f.n * f.len) return [0, 0];
      const s = Math.sin((x / f.len) * Math.PI);
      return [f.h * s * s, 0];
    }
    case "table": {
      if (x < f.up) return [kicker(x / f.up, f.h), 0];
      if (x < f.up + f.top) return [f.h, 0];
      const a = (x - f.up - f.top) / f.down;
      return a > 1 ? [0, 0] : [f.h * (1 - smooth(a)), 0];
    }
    case "double": {
      const face = f.h * 0.8, g = x - f.up;
      if (g < 0) return [kicker(x / f.up, f.h), 0];
      if (g < face) return [f.h * (1 - g / face), 0];
      if (g < f.gap - face) return [0, 0];
      if (g < f.gap) return [f.h * (1 - (f.gap - g) / face), 0];
      const a = (g - f.gap) / f.down;
      return a > 1 ? [0, 0] : [f.h * (1 - smooth(a)), 0];
    }
    case "step": {
      const g = x - f.up, face = 0.7, floor = f.h * 0.4;
      if (g < 0) return [kicker(x / f.up, f.h), 0];
      if (g < face) return [f.h - (f.h - floor) * (g / face), 0];
      if (g < f.gap - face) return [floor, 0];
      if (g < f.gap) return [floor + (f.h2 - floor) * ((g - f.gap + face) / face), 0];
      if (g < f.gap + f.top) return [f.h2, 0];
      const a = (g - f.gap - f.top) / f.down;
      return a > 1 ? [0, 0] : [f.h2 * (1 - smooth(a)), 0];
    }
    case "bridge": {
      if (x < f.up) return [(f.h * (1 - Math.cos((Math.PI * x) / f.up))) / 2, 0];
      if (x < f.up + f.deck) return [f.h, 1];
      const a = (x - f.up - f.deck) / f.down;
      return a > 1 ? [0, 0] : [(f.h * (1 + Math.cos(Math.PI * a))) / 2, 0];
    }
    case "hill": {
      if (x < f.back) return [f.h * (x / f.back), 2];
      if (x < f.back + f.top) return [f.h, 2];
      const a = (x - f.back - f.top) / f.run;
      return a > 1 ? [0, 0] : [f.h * Math.pow(1 - a, 1.8), a < 0.9 ? 2 : 0];
    }
  }
}

/** At a kicker's top, the lip, where a bike leaves the ground (it rides everything else): the kicker's last slope, or 0. */
function lipSlope(f: Feature, x: number) {
  if (f.kind !== "table" && f.kind !== "double" && f.kind !== "step") return 0;
  return x >= f.up - 0.02 && x < f.up + 0.8 ? (1.6 * f.h) / f.up : 0;
}

/** Tabletops this tall are pro-line jumps: the bike sprints itself up to speed on the run-in. */
const PRO_JUMP = 1.8, RUN_IN = 16;
const runIn = (f: Feature, x: number) => f.kind === "table" && f.h >= PRO_JUMP && x > -RUN_IN && x < f.up;

type Placed = { f: Feature; at: number };
function profile(feats: Placed[], s: number): [number, number, number, number] {
  let h = 0, deck = 0, lip = 0, sprint = 0;
  for (const { f, at } of feats) {
    const [y, d] = featureAt(f, s - at);
    h += y;
    deck = Math.max(deck, d);
    lip = Math.max(lip, lipSlope(f, s - at));
    if (runIn(f, s - at)) sprint = 1;
  }
  return [h, deck, lip, sprint];
}

/* ───────── Building paths ───────── */
function newPath(n: number, closed: boolean, length: number): Path {
  const f = () => new Float32Array(n);
  return { closed, n, length, px: f(), pz: f(), sx: f(), sz: f(), h: f(), tilt: f(), deck: new Uint8Array(n), lip: f(), sprint: new Uint8Array(n), wide: f().fill(1), loopU: f() };
}

/** The main loop: straights and arcs walked from the start, sampled every STEP metres. */
function buildLoop(layout: Layout) {
  const lengths = layout.pieces.map(pieceLength), pieceStart: number[] = [], placed: Placed[] = [];
  // Where each piece starts and in which pose (x, z, heading), walked end to end.
  const poses: [number, number, number][] = [];
  let total = 0, [x, z, heading] = layout.from;
  layout.pieces.forEach((p, k) => {
    pieceStart.push(total); poses.push([x, z, heading]);
    for (const f of p.feats ?? []) placed.push({ f, at: total + f.at });
    total += lengths[k];
    if ("line" in p) { x += Math.sin(heading) * p.line; z += Math.cos(heading) * p.line; }
    else {
      const sign = Math.sign(p.turn), cx = x + Math.cos(heading) * p.arc * sign, cz = z - Math.sin(heading) * p.arc * sign;
      heading += deg(p.turn);
      x = cx - Math.cos(heading) * p.arc * sign; z = cz + Math.sin(heading) * p.arc * sign;
    }
  });
  const n = Math.round(total / STEP) + 1, step = total / (n - 1);
  const path = newPath(n, true, total), rawTilt = new Float32Array(n);
  let piece = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(total, i * step);
    while (piece < lengths.length - 1 && s > pieceStart[piece] + lengths[piece]) piece++;
    const p = layout.pieces[piece], into = s - pieceStart[piece];
    const [x0, z0, h0] = poses[piece];
    let px: number, pz: number, ph: number;
    if ("line" in p) { px = x0 + Math.sin(h0) * into; pz = z0 + Math.cos(h0) * into; ph = h0; }
    else {
      const sign = Math.sign(p.turn), cx = x0 + Math.cos(h0) * p.arc * sign, cz = z0 - Math.sin(h0) * p.arc * sign;
      ph = h0 + (into / p.arc) * sign;
      px = cx - Math.cos(ph) * p.arc * sign; pz = cz + Math.sin(ph) * p.arc * sign;
      rawTilt[i] = layout.bank * sign;
    }
    path.px[i] = px; path.pz[i] = pz;
    path.sx[i] = -Math.cos(ph); path.sz[i] = Math.sin(ph);
    const [h, deck, lip, sprint] = profile(placed, s);
    path.h[i] = BASE + h; path.deck[i] = deck; path.lip[i] = lip; path.sprint[i] = sprint;
    path.loopU[i] = s / total;
  }
  // Close the loop exactly (the plans close to a few millimetres; this hides any rounding).
  const ex = path.px[n - 1] - path.px[0], ez = path.pz[n - 1] - path.pz[0];
  for (let i = 0; i < n; i++) { path.px[i] -= (ex * i) / (n - 1); path.pz[i] -= (ez * i) / (n - 1); }
  // Bank in and out of each berm over a few metres.
  blur(rawTilt, path.tilt, Math.round(3 / step), true);
  return { path, pieceStart };
}

/** A box blur, run twice, of a series (wrapping round on a loop). */
function blur(src: Float32Array, out: Float32Array, radius: number, closed: boolean) {
  const n = src.length, m = closed ? n - 1 : n;
  let a = Float32Array.from(src);
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(n);
    for (let i = 0; i < m; i++) {
      let sum = 0, count = 0;
      for (let k = -radius; k <= radius; k++) {
        let j = i + k;
        if (closed) j = ((j % m) + m) % m;
        else if (j < 0 || j >= n) continue;
        sum += a[j]; count++;
      }
      b[i] = sum / count;
    }
    if (closed) b[n - 1] = b[0];
    a = b;
  }
  out.set(a);
}

/** A side path along a smooth curve through plan points, sampled every STEP metres. */
function pathFromCurve(curve: THREE.Curve<THREE.Vector3>, feats: Feature[]) {
  const length = curve.getLength(), n = Math.max(2, Math.round(length / STEP) + 1);
  const path = newPath(n, false, length), placed = feats.map((f) => ({ f, at: f.at }));
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), p = curve.getPointAt(u), t = curve.getTangentAt(u);
    path.px[i] = p.x; path.pz[i] = p.z;
    const heading = Math.atan2(t.x, t.z);
    path.sx[i] = -Math.cos(heading); path.sz[i] = Math.sin(heading);
    const [h, deck, lip, sprint] = profile(placed, u * length);
    path.h[i] = BASE + SIDE_LIFT + h; path.deck[i] = deck; path.lip[i] = lip; path.sprint[i] = sprint;
  }
  return path;
}

/** Tapers a side path's ends to nothing over `metres`, so it grows out of the loop and melts back in. */
function taper(path: Path, metres: number, start: boolean, end: boolean) {
  for (let i = 0; i < path.n; i++) {
    const s = (i / (path.n - 1)) * path.length;
    let w = 1;
    if (start) w = Math.min(w, smooth(Math.min(1, s / metres)));
    if (end) w = Math.min(w, smooth(Math.min(1, (path.length - s) / metres)));
    path.wide[i] = Math.max(0.02, w);
  }
}

function nearestLoopU(main: Path, x: number, z: number) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < main.n - 1; i++) {
    const d = (main.px[i] - x) ** 2 + (main.pz[i] - z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return main.loopU[best];
}

/** How far a cross-section's dirt reaches to one side (+1 right, -1 left): the foot of its slope. */
export function footAt(course: Course, path: Path, i: number, side: number) {
  const w = path.wide[i], outer = course.outer * w;
  if (path.deck[i]) return outer;
  return outer + (0.5 + 0.9 * Math.max(0, edgeY(path, i, side))) * w;
}

/** Height of a cross-section's top edge on one side (+1 right, -1 left). */
function edgeY(path: Path, i: number, side: number) {
  const tilt = path.tilt[i];
  return path.h[i] + Math.abs(tilt) * 0.5 * (1 + Math.sign(tilt) * side);
}

const courses = new Map<PlayLevel, Course>();

/** The course for a level (built once, then shared by the model and the ride). */
/** The ground a level's park covers, centred on the plot. */
export const bmxParkSize = (level: PlayLevel) => LAYOUTS[level].size;

export function buildCourse(level: PlayLevel): Course {
  const cached = courses.get(level);
  if (cached) return cached;
  const layout = LAYOUTS[level];
  const { path: main, pieceStart } = buildLoop(layout);
  const paths: Path[] = [main];
  const course: Course = {
    level, size: layout.size, ride: layout.ride, outer: layout.outer, paths, lane: null, forks: [],
    lapAt: layout.lapAt / main.length, start: { x: 0, z: 0, heading: 0, laneS: 0 }, hill: null,
    grid: { x0: 0, z0: 0, cols: 0, rows: 0, cells: [] },
  };

  if (layout.lane) {
    const curve = new THREE.CatmullRomCurve3(layout.lane.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.5);
    const lane = pathFromCurve(curve, layout.lane.feats);
    taper(lane, 5, false, true);
    course.lane = paths.length;
    paths.push(lane);
    const hill = layout.lane.feats.find((f) => f.kind === "hill");
    if (hill?.kind === "hill") {
      // The rider waits on the deck just behind the gate, at the top of the ramp.
      const gateS = hill.back + hill.top - 0.15, waitS = gateS - 0.9;
      const gate = curve.getPointAt(gateS / lane.length), wait = curve.getPointAt(waitS / lane.length), t = curve.getTangentAt(gateS / lane.length);
      const heading = Math.atan2(t.x, t.z);
      course.hill = { x: gate.x, z: gate.z, heading, h: BASE + SIDE_LIFT + hill.h, top: hill.top, run: hill.run };
      course.start = { x: wait.x, z: wait.z, heading, laneS: waitS };
    }
  } else {
    // No hill: wait on the loop a little before the lap line.
    const i = Math.round(((layout.lapAt - 2) / main.length) * (main.n - 1));
    course.start = { x: main.px[i], z: main.pz[i], heading: Math.atan2(main.sz[i], -main.sx[i]), laneS: 0 };
  }

  for (const fork of layout.forks ?? []) {
    // The loop's own line, eased out to one side and back in, with its own gentler features.
    const from = pieceStart[fork.piece] + fork.from, to = pieceStart[fork.piece] + fork.to;
    const points: THREE.Vector3[] = [], steps = Math.round((to - from) / 1.5);
    for (let k = 0; k <= steps; k++) {
      const a = k / steps, s = from + (to - from) * a;
      const ease = smooth(Math.min(1, a / 0.3)) * smooth(Math.min(1, (1 - a) / 0.3));
      const i = Math.round((s / main.length) * (main.n - 1));
      points.push(new THREE.Vector3(main.px[i] + main.sx[i] * fork.offset * ease, 0, main.pz[i] + main.sz[i] * fork.offset * ease));
    }
    const side = pathFromCurve(new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5), fork.feats);
    taper(side, 6, true, true);
    course.forks.push({ path: paths.length, side: fork.offset > 0 ? "right" : "left", startU: from / main.length });
    paths.push(side);
  }
  for (const p of paths.slice(1)) for (let i = 0; i < p.n; i++) p.loopU[i] = nearestLoopU(main, p.px[i], p.pz[i]);

  buildGrid(course);
  courses.set(level, course);
  return course;
}

/* ───────── Finding the ground ───────── */
const CELL = 2.5;

/** Buckets every ribbon segment into the grid cells its dirt covers, so a lookup only tries a few. */
function buildGrid(course: Course) {
  const [w, d] = course.size, x0 = -w / 2 - 12, z0 = -d / 2 - 12;
  const cols = Math.ceil((w + 24) / CELL), rows = Math.ceil((d + 24) / CELL);
  const lists: number[][] = Array.from({ length: cols * rows }, () => []);
  course.paths.forEach((p, k) => {
    for (let i = 0; i < p.n - 1; i++) {
      const reach = Math.max(footAt(course, p, i, 1), footAt(course, p, i, -1), footAt(course, p, i + 1, 1), footAt(course, p, i + 1, -1)) + STEP;
      const ax = Math.min(p.px[i], p.px[i + 1]) - reach, bx = Math.max(p.px[i], p.px[i + 1]) + reach;
      const az = Math.min(p.pz[i], p.pz[i + 1]) - reach, bz = Math.max(p.pz[i], p.pz[i + 1]) + reach;
      for (let c = Math.max(0, Math.floor((ax - x0) / CELL)); c <= Math.min(cols - 1, Math.floor((bx - x0) / CELL)); c++)
        for (let r = Math.max(0, Math.floor((az - z0) / CELL)); r <= Math.min(rows - 1, Math.floor((bz - z0) / CELL)); r++)
          lists[r * cols + c].push(k * 65536 + i);
    }
  });
  course.grid = { x0, z0, cols, rows, cells: lists.map((l) => Int32Array.from(l)) };
}

/**
 * Height of a cross-section `d` metres to the right of its middle line, or NaN off its dirt. The model's
 * mesh puts its vertices at exactly these heights.
 */
export function crossY(course: Course, path: Path, i: number, d: number) {
  const outer = course.outer * path.wide[i], tilt = path.tilt[i], ad = Math.abs(d);
  if (ad <= outer) return path.h[i] + Math.abs(tilt) * 0.5 * (1 + (Math.sign(tilt) * d) / outer);
  if (path.deck[i]) return NaN;
  const side = Math.sign(d), foot = footAt(course, path, i, side);
  if (ad >= foot) return NaN;
  const edge = edgeY(path, i, side);
  return edge + (FOOT_Y - edge) * ((ad - outer) / (foot - outer));
}

export type Surface = {
  y: number;
  /** Fraction round the main loop (for laps), or -1 off every path. */
  u: number;
  /** Metres to the right of the current path's middle line, and that path's right-hand side. */
  d: number; sx: number; sz: number;
  onDirt: boolean;
  /** The path under the bike (-1 on the grass), the cross-section just behind, and how far on to the next. */
  path: number; i: number; t: number;
  deck: boolean;
  /** On a jump's lip, the slope it launches at (0 elsewhere). */
  lip: number;
  /** On a pro-line jump's run-in. */
  sprint: boolean;
};

export const wrapHalf = (u: number) => ((u % 1) + 1.5) % 1 - 0.5;

/**
 * The ground under a spot: the highest dirt within a step's reach of `fromY` (so under a bridge it is the
 * track below), or the lawn. `prefer` keeps the bike on the path it is riding where two paths overlap.
 */
export function surface(course: Course, x: number, z: number, fromY = Infinity, prefer = -1): Surface {
  const [w, depth] = course.size;
  const out: Surface = { y: Math.abs(x) < w / 2 && Math.abs(z) < depth / 2 ? LAWN_TOP : 0, u: -1, d: Infinity, sx: 1, sz: 0, onDirt: false, path: -1, i: 0, t: 0, deck: false, lip: 0, sprint: false };
  const { x0, z0, cols, rows, cells } = course.grid;
  const c = Math.floor((x - x0) / CELL), r = Math.floor((z - z0) / CELL);
  if (c < 0 || r < 0 || c >= cols || r >= rows) return out;
  let best = Infinity;
  for (const code of cells[r * cols + c]) {
    const k = code >> 16, i = code & 0xffff, p = course.paths[k];
    const ax = p.px[i], az = p.pz[i], ex = p.px[i + 1] - ax, ez = p.pz[i + 1] - az, len2 = ex * ex + ez * ez || 1;
    const raw = ((x - ax) * ex + (z - az) * ez) / len2;
    if (raw < -0.5 || raw > 1.5) continue;
    const t = Math.min(1, Math.max(0, raw));
    let sx = p.sx[i] + (p.sx[i + 1] - p.sx[i]) * t, sz = p.sz[i] + (p.sz[i + 1] - p.sz[i]) * t;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const d = (x - ax - ex * t) * sx + (z - az - ez * t) * sz;
    const y = crossY(course, p, i, d) * (1 - t) + crossY(course, p, i + 1, d) * t;
    if (!(y <= fromY + REACH)) continue;
    if (y > out.y) out.y = y;
    // The path under the bike: the nearest middle line, with a metre's loyalty to the one it is on.
    const score = Math.abs(d) - (k === prefer ? 1 : 0) + (raw !== t ? 0.5 : 0);
    if (score < best) {
      best = score;
      const outer = course.outer * (p.wide[i] + (p.wide[i + 1] - p.wide[i]) * t);
      out.path = k; out.i = i; out.t = t; out.d = d; out.sx = sx; out.sz = sz;
      out.u = p.loopU[i] + wrapHalf(p.loopU[i + 1] - p.loopU[i]) * t;
      out.onDirt = Math.abs(d) <= outer + 0.3;
      out.deck = !!(p.deck[i] && p.deck[i + 1]);
      out.lip = Math.max(p.lip[i], p.lip[i + 1]);
      out.sprint = !!p.sprint[i];
    }
  }
  return out;
}

/** A point `metres` ahead along a path from cross-section `i` (carrying on round the loop past a side path's end). */
export function aheadOn(course: Course, path: number, i: number, metres: number): [number, number] {
  const p = course.paths[path], step = p.length / (p.n - 1);
  let j = i + metres / step;
  if (p.closed) j = ((j % (p.n - 1)) + (p.n - 1)) % (p.n - 1);
  else if (j > p.n - 1) return aheadOn(course, 0, p.loopU[p.n - 1] * (course.paths[0].n - 1), (j - (p.n - 1)) * step);
  const a = Math.floor(j), t = j - a, b = Math.min(p.n - 1, a + 1);
  return [p.px[a] + (p.px[b] - p.px[a]) * t, p.pz[a] + (p.pz[b] - p.pz[a]) * t];
}

/** A spot a fraction `u` round the main loop: where it is, its right-hand side, its heading and height. */
export function loopAt(course: Course, u: number) {
  const p = course.paths[0], j = (((u % 1) + 1) % 1) * (p.n - 1), i = Math.min(p.n - 2, Math.floor(j)), t = j - i;
  const lerp = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * t;
  const sx = lerp(p.sx), sz = lerp(p.sz);
  return { x: lerp(p.px), z: lerp(p.pz), sx, sz, heading: Math.atan2(sz, -sx), h: lerp(p.h) };
}

/** True if a spot is at least `margin` metres clear of every path's dirt (for placing flags and props). */
export function clearOfDirt(course: Course, x: number, z: number, margin: number) {
  return [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(([dx, dz]) => surface(course, x + dx, z + dz).path < 0);
}
