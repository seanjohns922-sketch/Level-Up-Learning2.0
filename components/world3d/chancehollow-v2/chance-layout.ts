// Chance Hollow's layout: the moat river, the riverside path, the week clearings, the ledge and the
// cliff, as plain numbers and functions (no drawing), so the world and the QA checks share one copy.
import * as THREE from "three";

export type V2 = [number, number];
export type V3 = [number, number, number];
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

/* ───────────── Layout: the moat river, the path, the clearings and the cliff ───────────── */

/** The river loops right round the hollow: an ellipse centred north of spawn. */
export const RIVER = { cz: -62, rx: 84, rz: 92, half: 6 };
/** Signed distance (roughly, measured along the radius) from the river's centre line: negative inside the hollow. */
export function riverDist(x: number, z: number) {
  const dx = x / RIVER.rx, dz = (z - RIVER.cz) / RIVER.rz, e = Math.max(1e-4, Math.hypot(dx, dz));
  return Math.hypot(x, z - RIVER.cz) * (1 - 1 / e);
}
/** The river's outer bank on the north side, at x. */
const riverNorthOuter = (x: number) => RIVER.cz - RIVER.rz * Math.sqrt(Math.max(0, 1 - (x / RIVER.rx) ** 2)) - RIVER.half - 2;

/** A point on the inside bank, `inset` metres in from the river's centre line, `a` radians round the loop (0 south, π/2 east, π north). */
export function bankPoint(a: number, inset: number): V2 {
  const cx = Math.sin(a) * RIVER.rx, cz = Math.cos(a) * RIVER.rz, f = 1 - inset / Math.hypot(cx, cz);
  return [cx * f, RIVER.cz + cz * f];
}

/**
 * The riverside trail: one path that follows the inside bank of the river up the east side of the
 * hollow, bends west round the top of the loop and crosses the north bridge to the ledge under the
 * cliff tower. The river is always on your right and the tower is always ahead.
 */
export const PATH: V2[] = [
  ...Array.from({ length: 22 }, (_, k) => bankPoint(Math.PI * (0.36 + (k / 21) * 0.5), 13)),
  [12, -137.5], [3.5, -140.5], [0, -145], [0, -166],
];
export const PATH_HALF = 3;
export const SPUR_HALF = 2.6;
export const NORTH_BRIDGE = { z0: -145, z1: -163 };
export const SOUTH_BRIDGE = { z0: 21, z1: 39 };
export const LEDGE = { x: 0, z: -171, r: 9 };

/** The path's direction at arc length s, and the unit normal pointing away from the river (into the hollow). */
function inward(s: number) {
  const { p, dir } = pointAt(PATH, s);
  const n: V2 = [dir[1], -dir[0]];
  return riverDist(p[0] + n[0], p[1] + n[1]) < riverDist(p[0] - n[0], p[1] - n[1]) ? { p, dir, n } : { p, dir, n: [-n[0], -n[1]] as V2 };
}
/** Arc length along the path where the explorer starts, and where the north bridge begins. */
export const SPAWN_S = 8;
export const BRIDGE_S = pathLength(PATH.slice(0, -1));
const spawnAt = pointAt(PATH, SPAWN_S).p;
export const SPAWN: V3 = [spawnAt[0], 0.75, spawnAt[1]];

/** The start green with the Lucky Tree and a small hamlet: just inland from the spawn, behind and left of the view up the river. */
export const VILLAGE = (() => { const { p, n } = inward(SPAWN_S - 4); return { x: p[0] + n[0] * 17, z: p[1] + n[1] * 17, r: 12 }; })();

/** The open riverside meadow: everything between the trail and the line from the spawn to the tower stays clear of trees. */
const VISTA_A: V2 = [SPAWN[0], SPAWN[2] + 6], VISTA_B: V2 = [0, -152];
export function inVista(x: number, z: number) {
  if (riverDist(x, z) > -RIVER.half - 2 || z > VISTA_A[1] + 4) return false;
  const dx = VISTA_B[0] - VISTA_A[0], dz = VISTA_B[1] - VISTA_A[1];
  return ((z - VISTA_A[1]) * dx - (x - VISTA_A[0]) * dz) / Math.hypot(dx, dz) > -12;
}

export type Clearing = { x: number; z: number; r: number; gate: V2; ry: number; junction: V2; seg: number };
/** The three week stops sit in path order, a quarter, a half and spread evenly up the trail to the bridge. */
const STOP_FRACTIONS = [0.27, 0.56, 0.85];

/** Nearest point on the path polyline (and which segment it lies on). */
export function nearestOnPath(x: number, z: number) {
  let best = { d: Infinity, p: [0, 0] as V2, seg: 0, t: 0 };
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], vx = bx - ax, vz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const px = ax + vx * t, pz = az + vz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, p: [px, pz], seg: i, t };
  }
  return best;
}
/**
 * Each week stop is a small walled plaza right beside the trail on the meadow side: its gate faces
 * the path a few steps off the edge, so you walk straight past it and never into it.
 */
export const CLEARINGS: Clearing[] = STOP_FRACTIONS.map((f) => {
  const { p, n } = inward(SPAWN_S + (BRIDGE_S - SPAWN_S) * f), r = 11, off = PATH_HALF + 5;
  const gate: V2 = [p[0] + n[0] * off, p[1] + n[1] * off];
  return { x: gate[0] + n[0] * r, z: gate[1] + n[1] * r, r, gate, ry: Math.atan2(-n[0], -n[1]), junction: p, seg: nearestOnPath(p[0], p[1]).seg };
});

/** Distance from the trail's centre line. */
export const pathDist = (x: number, z: number) => nearestOnPath(x, z).d;

export function segDist(x: number, z: number, a: V2, b: V2) {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t));
}
/** How far outside the walkable ground a point is (negative = inside): paths, spurs, village, clearings, ledge. */
export function walkDist(x: number, z: number) {
  let d = Math.hypot(x - VILLAGE.x, z - VILLAGE.z) - VILLAGE.r;
  d = Math.min(d, Math.hypot(x - LEDGE.x, z - LEDGE.z) - LEDGE.r);
  for (let i = 0; i < PATH.length - 1; i++) d = Math.min(d, segDist(x, z, PATH[i], PATH[i + 1]) - PATH_HALF);
  for (const c of CLEARINGS) { d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r, segDist(x, z, c.junction, c.gate) - SPUR_HALF); }
  return d;
}

/** Distance outside the open ground (path, village, ledge) and, separately, outside the gated clearings and their spurs. */
export function walkParts(x: number, z: number) {
  let open = Math.min(Math.hypot(x - VILLAGE.x, z - VILLAGE.z) - VILLAGE.r, Math.hypot(x - LEDGE.x, z - LEDGE.z) - LEDGE.r);
  for (let i = 0; i < PATH.length - 1; i++) open = Math.min(open, segDist(x, z, PATH[i], PATH[i + 1]) - PATH_HALF);
  let gated = Infinity;
  for (const c of CLEARINGS) gated = Math.min(gated, Math.hypot(x - c.x, z - c.z) - c.r, segDist(x, z, c.junction, c.gate) - SPUR_HALF);
  return { open, gated };
}

/** The cliff face line: a deep alcove behind the ledge, hugging the river's far bank either side. */
export function cliffFace(x: number) {
  const a = Math.abs(x), side = Math.min(-150, riverNorthOuter(x));
  return lerp(-182, side, smooth(a, 13, 30)) + Math.sin(x * 0.31) * 1.4 + Math.sin(x * 0.83 + 1) * 0.7;
}

/* ───────────── The cliff climb and the Chance Tower (Level 6) ───────────── */

/**
 * The Chance Tower stands on the clifftop straight above the ledge, on a wide round flagstone plaza
 * with a walk all the way round it, railed at its edge. It is in view from the first step at every
 * level; only Level 6 climbs to it.
 */
export const TOWER = { x: 0, z: -206, r: 6.5, plaza: 16 };
/** How far in from the plaza's railing (round its edge and along the lookout) the explorer can walk. */
export const PLAZA_RAIL_GAP = 0.6;
/** Where the explorer stands to open the post-test at the tower: on the plaza, in front of its door. */
export const TOWER_DOOR: V2 = [TOWER.x, TOWER.z + TOWER.r + 2.2];

/**
 * The climb is a switchback stair cut into the cliff above the ledge: five flights, each a shelf
 * three metres deep and a little higher up and further into the rock than the one below, joined by
 * landings at the ends. Every flight has its own strip of ground, so one height per spot is enough.
 */
export const CLIMB = { front: -180.5, band: 3, half: 15.5, landing: 13, walls: 22 };
/** Each flight runs from x0 (low end) to x1 (high end). The first leaves the ledge; the last tops out at the plaza. */
const FLIGHTS: V2[] = [[1, -13], [-13, 13], [13, -13], [-13, 13], [13, 0]];
export const CLIMB_FLIGHTS: readonly V2[] = FLIGHTS;
const FLIGHT_RUN = FLIGHTS.map(([a, b]) => Math.abs(b - a)), CLIMB_RUN = FLIGHT_RUN.reduce((a, b) => a + b, 0);
/** The climb's back edge, where the top flight meets the plaza. */
export const CLIMB_BACK = CLIMB.front - CLIMB.band * FLIGHTS.length;
/** The walkable middle of each flight (clear of the parapet in front and the rock step behind). */
export const FLIGHT_FRONT_GAP = 0.75, FLIGHT_BACK_GAP = 0.35;
/** The stair entrance on the ledge: the foot of the first flight. */
export const CLIMB_FOOT: V2 = [2, CLIMB.front - 1.4];

/** The front (towards the hollow) and back z of flight k. */
export const flightBand = (k: number) => ({ zf: CLIMB.front - CLIMB.band * k, zb: CLIMB.front - CLIMB.band * (k + 1) });
/** Height at each flight's low and high end, for a cliff `H` metres tall. */
export function flightHeights(H: number) {
  let run = 0;
  return FLIGHTS.map(([x0, x1], k) => { const h0 = (run / CLIMB_RUN) * H; run += FLIGHT_RUN[k]; return { x0, x1, h0, h1: (run / CLIMB_RUN) * H }; });
}
/** Which flight a point is over (or -1 outside the stair cut). */
export function flightAt(x: number, z: number) {
  if (Math.abs(x) > CLIMB.half || z > CLIMB.front || z <= CLIMB_BACK) return -1;
  return Math.min(FLIGHTS.length - 1, Math.floor((CLIMB.front - z) / CLIMB.band));
}
/** The stair cut in the cliff (and the rock walls either side of it). */
export const inClimbCut = (x: number, z: number) => Math.abs(x) < CLIMB.half + 2 && z < CLIMB.front + 0.3 && z > CLIMB_BACK - 1;
/** The climb's walking height: a steady ramp along each flight, flat on the landings. */
export function climbHeight(H: number, x: number, z: number) {
  const k = flightAt(x, z);
  if (k < 0) return 0;
  const f = flightHeights(H)[k], t = THREE.MathUtils.clamp((x - f.x0) / (f.x1 - f.x0), 0, 1);
  return lerp(f.h0, f.h1, t);
}
/** The climb's walkable ground as rectangles [xMin, xMax, zMin, zMax]: the flights, the landings, the foot and the top. */
export const CLIMB_WALK: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [], edge = CLIMB.half - 0.3;
  FLIGHTS.forEach(([x0, x1], k) => {
    const { zf, zb } = flightBand(k), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    out.push([lo <= -CLIMB.landing ? -edge : lo, hi >= CLIMB.landing ? edge : hi, zb + FLIGHT_BACK_GAP, zf - FLIGHT_FRONT_GAP]);
    // A landing joins the high end of this flight to the low end of the next, beyond both ends so the height is level.
    if (k < FLIGHTS.length - 1) { const e = x1, next = flightBand(k + 1); out.push([e < 0 ? -edge : e, e < 0 ? e : edge, next.zb + FLIGHT_BACK_GAP, zf - FLIGHT_FRONT_GAP]); }
  });
  const first = flightBand(0), last = flightBand(FLIGHTS.length - 1), top = FLIGHTS[FLIGHTS.length - 1][1];
  out.push([FLIGHTS[0][0], FLIGHTS[0][0] + 2.5, first.zb + FLIGHT_BACK_GAP, CLIMB.front + 0.4]);
  out.push([top - 1.6, top + 0.3, CLIMB_BACK - 0.8, last.zf - FLIGHT_FRONT_GAP]);
  return out;
})();
/** True where the explorer can stand on the climb. */
export const onClimb = (x: number, z: number) => CLIMB_WALK.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
/** The plaza's front edge: a railed lookout along the top of the stair cut, over the hollow. */
export const PLAZA_LOOKOUT = CLIMB_BACK - 0.45;
/** Where the stair comes up through the lookout railing onto the plaza. */
export const PLAZA_GAP: V2 = [FLIGHTS[FLIGHTS.length - 1][1] - 1.6, FLIGHTS[FLIGHTS.length - 1][1] + 0.3];
/** The plaza round the tower (not the tower itself), inside its railing, reached only up the climb. */
export function onTowerPlaza(x: number, z: number) {
  const d = Math.hypot(x - TOWER.x, z - TOWER.z);
  if (d > TOWER.plaza - PLAZA_RAIL_GAP || d < TOWER.r + 0.7) return false;
  return z < PLAZA_LOOKOUT - PLAZA_RAIL_GAP || (x > PLAZA_GAP[0] && x < PLAZA_GAP[1] && z < CLIMB_BACK);
}

/** Ground height: gentle forest floor, the river channel, slopes rising beyond the moat, and the cliff. With `stairs`, the climb is cut into the cliff. */
export function terrainHeight(H: number, x: number, z: number, stairs = false) {
  if (stairs && flightAt(x, z) >= 0) return climbHeight(H, x, z);
  const d = riverDist(x, z);
  let h = (Math.sin(x * 0.07) + Math.cos(z * 0.06 + x * 0.02)) * 0.3 + Math.sin(x * 0.19 + z * 0.13) * 0.12;
  const bank = RIVER.half + 2.5, rd = Math.abs(d);
  if (rd < bank) h = lerp(-2.6, h, smooth(rd, RIVER.half - 1.5, bank));
  if (d > bank) {
    const ledge = z < -146 && z > -186 && Math.abs(x) < 24 ? 0 : 1;
    h += Math.min(34, Math.pow(d - bank, 1.3) * 0.28) * ledge + Math.sin(x * 0.11 + z * 0.07) * Math.min(3, (d - bank) * 0.1);
  }
  // With the stair cut, the cliff starts behind the stair's front, so the ledge runs flat right up to its foot.
  const f = stairs && Math.abs(x) < CLIMB.half + 2 ? Math.min(cliffFace(x), CLIMB.front - 2) : cliffFace(x);
  if (z < f + 1.5) {
    const t = smooth(-z, -(f + 1.5), -(f - 3.5));
    const top = lerp(H + Math.sin(x * 0.13) * 1.5 + Math.cos(z * 0.1) * 1.2, H, 1 - smooth(Math.hypot(x - TOWER.x, z - TOWER.z), TOWER.plaza + 1, TOWER.plaza + 9));
    h = Math.max(h, lerp(h, top, t));
  }
  return h;
}

/** A point along the path polyline by arc length, and the total length. */
export function pathLength(pts: V2[]) { let s = 0; for (let i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return s; }
export function pointAt(pts: V2[], s: number): { p: V2; dir: V2 } {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === pts.length - 2) { const t = THREE.MathUtils.clamp(s / l, 0, 1); return { p: [ax + (bx - ax) * t, az + (bz - az) * t], dir: [(bx - ax) / l, (bz - az) / l] }; }
    s -= l;
  }
  return { p: pts[pts.length - 1], dir: [0, -1] };
}

/** The arched wooden bridges' walking height. */
export function bridgeHeight(z: number) {
  const [a, b] = z < 0 ? [NORTH_BRIDGE.z1, NORTH_BRIDGE.z0] : [SOUTH_BRIDGE.z0, SOUTH_BRIDGE.z1];
  const t = THREE.MathUtils.clamp((z - a) / (b - a), 0, 1);
  return 0.2 + Math.sin(t * Math.PI) * 1.8;
}

