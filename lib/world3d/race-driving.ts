// Racing on a learner's own Race Kit track: the course read from what they placed and painted,
// the kart's movement each frame, gates round the painted track, medal times, and lap timing
// through the start line. Pure, so it can be tested.
import { CENTRAL_WORLD_GRID, type CentralWorldGroundTile, type CentralWorldPlacement } from "./central-world-layout";
import { RACE_SCALE, TRACK_TILE } from "./race-kit";

/** World metres per second. Full speed needs tarmac; grass is slow. */
export const KART_TOP_SPEED = 17;
export const KART_OFF_TRACK_SPEED = 6.5;
export const KART_BOOST_SPEED = 26;
export const KART_REVERSE_SPEED = 5;
const ACCELERATION = 14;
const BRAKING = 26;
const COASTING = 6;
/** Radians per second at full lock. */
const STEERING = 2.5;
const GRAVITY = 24;
const JUMP_SPEED = 8.5;
const BOOST_SECONDS = 1.3;
/** Laps in a race; after the last one the kart can keep driving for fun. */
export const RACE_LAPS = 3;
/** With no painted tarmac there are no gates: a lap then needs the kart to get this far from the line. */
export const LAP_ARM_DISTANCE = 25;
const KART_RADIUS = 0.8;

type Frame = { x: number; z: number; cos: number; sin: number };
type Box = Frame & { halfX: number; halfZ: number };
type Bridge = Frame & { halfWidth: number; halfLength: number; height: number };
export type RaceStart = Frame & { halfWidth: number };
export type RaceCourse = { track: ReadonlySet<string>; boosts: Box[]; jumps: Box[]; bridges: Bridge[]; solids: Box[] };

/** A placed piece; gridX/gridZ is the middle of its squares, so a piece an even number of squares wide sits on a half square. */
export type PlacedRaceItem = { assetKey: string; gridX: number; gridZ: number; rotation: CentralWorldPlacement["rotation"] };

const cell = CENTRAL_WORLD_GRID.cellSize;
const cellKey = (x: number, z: number) => `${Math.round(x / cell)}:${Math.round(z / cell)}`;

function frame({ gridX, gridZ, rotation }: PlacedRaceItem): Frame {
  const a = (rotation * Math.PI) / 180;
  return { x: gridX * cell, z: gridZ * cell, cos: Math.cos(a), sin: Math.sin(a) };
}
/** A world point in a piece's own frame (the model is turned by +rotation about y). */
function toLocal(f: Frame, x: number, z: number) {
  const dx = x - f.x, dz = z - f.z;
  return { lx: dx * f.cos - dz * f.sin, lz: dx * f.sin + dz * f.cos };
}
function toWorld(f: Frame, lx: number, lz: number) {
  return { x: f.x + lx * f.cos + lz * f.sin, z: f.z - lx * f.sin + lz * f.cos };
}
const inBox = (b: Box, x: number, z: number, pad = 0) => {
  const { lx, lz } = toLocal(b, x, z);
  return Math.abs(lx) <= b.halfX + pad && Math.abs(lz) <= b.halfZ + pad;
};

/** Sizes in model units, from the Race Kit models (one unit is one build cell). */
const SOLID_SIZES: Record<string, [number, number]> = {
  race_tyres: [0.9, 0.15],
  race_grandstand: [1.9, 0.7],
  race_floodlight: [0.15, 0.15],
  race_podium: [0.58, 0.2],
};
const PAD = 0.45, BRIDGE = { halfWidth: 0.52, halfLength: 1.8, height: 0.9 };
const START_HALF_WIDTH = 1.75;

/** The course: painted tarmac plus the placed pieces that change how the kart drives. */
export function buildRaceCourse(items: readonly PlacedRaceItem[], tiles: readonly CentralWorldGroundTile[]): RaceCourse {
  const course: RaceCourse = { track: new Set(tiles.filter((t) => t.tileType === TRACK_TILE).map((t) => `${t.gridX}:${t.gridZ}`)), boosts: [], jumps: [], bridges: [], solids: [] };
  for (const item of items) {
    const f = frame(item), s = RACE_SCALE;
    if (item.assetKey === "race_boost") course.boosts.push({ ...f, halfX: PAD * s, halfZ: PAD * s });
    else if (item.assetKey === "race_jump") course.jumps.push({ ...f, halfX: PAD * s, halfZ: PAD * s });
    else if (item.assetKey === "race_bridge") course.bridges.push({ ...f, halfWidth: BRIDGE.halfWidth * s, halfLength: BRIDGE.halfLength * s, height: BRIDGE.height * s });
    else if (SOLID_SIZES[item.assetKey]) course.solids.push({ ...f, halfX: SOLID_SIZES[item.assetKey][0] * s, halfZ: SOLID_SIZES[item.assetKey][1] * s });
  }
  return course;
}

export function raceStartLine(start: PlacedRaceItem): RaceStart {
  return { ...frame(start), halfWidth: START_HALF_WIDTH * RACE_SCALE };
}
/** Karts line up just behind the line, facing the start lights (the model's -z). */
export function raceGridPosition(start: RaceStart) {
  const { x, z } = toWorld(start, 0, 3);
  return { x, z, heading: Math.atan2(-start.sin, -start.cos) };
}
/** Where the explorer steps out after a race: beside the gantry, close enough to race again. */
export function raceExitPosition(start: RaceStart) {
  return toWorld(start, start.halfWidth + 2, 1);
}

function bridgeDeck(b: Bridge, x: number, z: number) {
  const { lx, lz } = toLocal(b, x, z);
  if (Math.abs(lx) > b.halfWidth || Math.abs(lz) > b.halfLength) return null;
  return Math.sin(((lz + b.halfLength) / (2 * b.halfLength)) * Math.PI) * b.height;
}
/** Height of the course itself at a spot: a bridge deck, or 0. */
export function courseHeight(course: RaceCourse, x: number, z: number) {
  let best = 0;
  for (const b of course.bridges) best = Math.max(best, bridgeDeck(b, x, z) ?? 0);
  return best;
}
export function onTrack(course: RaceCourse, x: number, z: number) {
  return course.track.has(cellKey(x, z)) || course.bridges.some((b) => bridgeDeck(b, x, z) !== null);
}

/** Top speeds in world metres per second: on tarmac or road, off it, and backwards. */
export type Handling = { top: number; offRoad: number; reverse: number };
export const KART_HANDLING: Handling = { top: KART_TOP_SPEED, offRoad: KART_OFF_TRACK_SPEED, reverse: KART_REVERSE_SPEED };

export type KartState = { x: number; z: number; y: number; heading: number; speed: number; vy: number; airborne: boolean; boost: number };
export type KartInput = { throttle: number; steer: number };
export type KartWorld = { groundHeightAt?: (x: number, z: number) => number; canDriveAt: (x: number, z: number) => boolean };

export function newKart(x: number, z: number, heading: number): KartState {
  return { x, z, y: 0, heading, speed: 0, vy: 0, airborne: false, boost: 0 };
}

const approach = (value: number, target: number, rate: number) => value < target ? Math.min(target, value + rate) : Math.max(target, value - rate);

/** One frame of driving. Throttle and steer run from -1 to 1 (steer +1 turns right). */
export function stepKart(kart: KartState, input: KartInput, course: RaceCourse, world: KartWorld, dt: number, handling: Handling = KART_HANDLING): KartState {
  const throttle = Math.max(-1, Math.min(1, input.throttle)), steer = Math.max(-1, Math.min(1, input.steer));
  const tarmac = onTrack(course, kart.x, kart.z);
  let boost = Math.max(0, kart.boost - dt);
  if (!kart.airborne && course.boosts.some((b) => inBox(b, kart.x, kart.z))) boost = BOOST_SECONDS;
  const top = boost > 0 ? KART_BOOST_SPEED : tarmac ? handling.top : handling.offRoad;

  let speed = kart.speed;
  if (boost > 0 && speed < top) speed = approach(speed, top, ACCELERATION * 3 * dt);
  else if (throttle > 0) speed = speed < 0 ? approach(speed, 0, BRAKING * dt) : approach(speed, top * throttle, (speed > top ? BRAKING : ACCELERATION) * dt);
  else if (throttle < 0) speed = speed > 0 ? approach(speed, 0, BRAKING * dt) : approach(speed, -handling.reverse, ACCELERATION * dt);
  else speed = approach(speed, 0, (speed > top ? BRAKING : COASTING) * dt);

  // Steering needs the kart to be rolling, and flips when reversing, like a real car.
  const grip = kart.airborne ? 0.3 : Math.min(1, Math.abs(speed) / 5);
  const heading = kart.heading - steer * STEERING * grip * Math.sign(speed || 1) * dt;

  let x = kart.x + Math.sin(heading) * speed * dt;
  let z = kart.z + Math.cos(heading) * speed * dt;
  const blocked = (px: number, pz: number) => !world.canDriveAt(px, pz) || course.solids.some((s) => inBox(s, px, pz, KART_RADIUS));
  if (blocked(x, z)) {
    // Slide along what was hit if one direction is free, otherwise bounce off it.
    if (!blocked(x, kart.z)) z = kart.z;
    else if (!blocked(kart.x, z)) x = kart.x;
    else { x = kart.x; z = kart.z; }
    speed *= x === kart.x && z === kart.z ? -0.35 : 0.7;
  }

  const ground = (world.groundHeightAt?.(x, z) ?? 0) + courseHeight(course, x, z);
  let y = kart.y, vy = kart.vy, airborne = kart.airborne;
  if (!airborne && speed > 4 && course.jumps.some((j) => inBox(j, x, z))) { airborne = true; vy = JUMP_SPEED * Math.min(1.25, speed / KART_TOP_SPEED + 0.35); }
  if (airborne) {
    vy -= GRAVITY * dt;
    y += vy * dt;
    if (y <= ground) { y = ground; vy = 0; airborne = false; }
  } else if (ground < y - 0.6) {
    // Off the edge of a bridge: fall rather than snap down.
    airborne = true; vy = 0;
  } else y = ground;
  return { x, z, y, heading, speed, vy, airborne, boost };
}

/* ───────── Gates and medals ───────── */

/** A spot on the track the kart must pass within `radius` metres of for a lap to count. */
export type RaceGate = { x: number; z: number; radius: number };
export type RaceMedal = "gold" | "silver" | "bronze";
/** The slowest whole-race time, in seconds, that wins each medal. */
export type RaceMedals = Record<RaceMedal, number>;
export type RacePlan = { gates: RaceGate[]; lapLength: number; medals: RaceMedals };

const GATE_RADIUS = 5;
/** Gates sit at least this far from the line and from each other, so a short track gets fewer. */
const GATE_GAP = 10;
const MAX_GATES = 4;
/** Tarmac this close to the line counts as the start line's track. */
const START_REACH = 8;
type Point = { x: number; z: number };

/** The painted tarmac joined to the start line (bridge decks included), as world points one per square. */
function startTrack(course: RaceCourse, start: RaceStart): Point[] {
  const squares = new Map<string, Point>();
  for (const key of course.track) {
    const [gx, gz] = key.split(":").map(Number);
    squares.set(key, { x: gx * cell, z: gz * cell });
  }
  for (const b of course.bridges) {
    for (let lz = -b.halfLength; lz <= b.halfLength; lz += cell / 2) {
      const { x, z } = toWorld(b, 0, lz);
      squares.set(cellKey(x, z), { x: Math.round(x / cell) * cell, z: Math.round(z / cell) * cell });
    }
  }
  let first: string | null = null, nearest = START_REACH + start.halfWidth;
  for (const [key, p] of squares) {
    const d = Math.hypot(p.x - start.x, p.z - start.z);
    if (d <= nearest) { nearest = d; first = key; }
  }
  if (first === null) return [];
  // Everything joined to it, corners included.
  const joined: Point[] = [], seen = new Set([first]), queue = [first];
  while (queue.length) {
    const key = queue.pop()!;
    joined.push(squares.get(key)!);
    const [gx, gz] = key.split(":").map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const next = `${gx + dx}:${gz + dz}`;
      if (squares.has(next) && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return joined;
}

/** Up to `count` points spread as far as possible from the line and from each other, none closer than `gap`. */
function spreadPoints(points: readonly Point[], from: Point, count: number, gap: number): Point[] {
  const nearestPick = points.map((p) => Math.hypot(p.x - from.x, p.z - from.z));
  const picked: Point[] = [];
  while (picked.length < count) {
    let best = -1;
    for (let i = 0; i < points.length; i++) if (best < 0 || nearestPick[i] > nearestPick[best]) best = i;
    if (best < 0 || nearestPick[best] < gap) break;
    const p = points[best];
    picked.push(p);
    for (let i = 0; i < points.length; i++) nearestPick[i] = Math.min(nearestPick[i], Math.hypot(points[i].x - p.x, points[i].z - p.z));
  }
  return picked;
}

const roundUpHalf = (seconds: number) => Math.ceil(seconds * 2) / 2;

/** Medal times for a lap of about `lapLength` metres: gold needs tidy driving, bronze just finishing steadily. */
export function raceMedalTimes(lapLength: number): RaceMedals {
  const lap = lapLength / (KART_TOP_SPEED * 0.9);
  const race = RACE_LAPS * lap + 2;
  return { gold: roundUpHalf(race * 1.05), silver: roundUpHalf(race * 1.3), bronze: roundUpHalf(race * 1.7) };
}
export function raceMedal(seconds: number, medals: RaceMedals): RaceMedal | null {
  return seconds <= medals.gold ? "gold" : seconds <= medals.silver ? "silver" : seconds <= medals.bronze ? "bronze" : null;
}

/**
 * Gates spread round the painted track, so a lap only counts after really going round, and medal times
 * from how long a lap is. A strip of tarmac has two edges, so a lap is about half the tarmac's outline
 * (less a little, as squares make diagonals look longer). With no tarmac at the line there are no gates
 * (see LAP_ARM_DISTANCE).
 */
export function planRace(course: RaceCourse, start: RaceStart): RacePlan {
  const track = startTrack(course, start);
  const line = { x: start.x, z: start.z };
  const gates = spreadPoints(track, line, MAX_GATES, GATE_GAP).map((p) => ({ ...p, radius: GATE_RADIUS }));
  let lapLength = Math.PI * LAP_ARM_DISTANCE;
  if (gates.length) {
    const squares = new Set(track.map((p) => cellKey(p.x, p.z)));
    let edges = 0;
    for (const p of track) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!squares.has(cellKey(p.x + dx * cell, p.z + dz * cell))) edges++;
    const reach = Math.max(...gates.map((g) => Math.hypot(g.x - line.x, g.z - line.z)));
    lapLength = Math.max((edges * cell) / 2 / 1.15, 2 * reach);
  }
  return { gates, lapLength, medals: raceMedalTimes(lapLength) };
}

/* ───────── Laps ───────── */

/** `gates` holds a bit for each gate passed this lap; `armed` once a lap would count at the line. */
export type LapState = { gates: number; armed: boolean; laps: number; lapStartedAt: number; lastLap: number | null; bestLap: number | null };
export function newLaps(startedAt: number, bestLap: number | null = null): LapState {
  return { gates: 0, armed: false, laps: 0, lapStartedAt: startedAt, lastLap: null, bestLap };
}

/** Records a lap when the kart crosses the start line forwards after passing every gate (in any order),
 * or, with no gates, after going far enough from the line. `time` is in seconds. Returns the same state when nothing changed. */
export function updateLaps(laps: LapState, start: RaceStart, gates: readonly RaceGate[], from: { x: number; z: number }, to: { x: number; z: number }, time: number): LapState {
  const a = toLocal(start, from.x, from.z), b = toLocal(start, to.x, to.z);
  let next = laps;
  if (!laps.armed) {
    let passed = laps.gates;
    gates.forEach((gate, i) => { if (Math.hypot(to.x - gate.x, to.z - gate.z) <= gate.radius) passed |= 1 << i; });
    const armed = gates.length ? passed === (1 << gates.length) - 1 : Math.hypot(b.lx, b.lz) > LAP_ARM_DISTANCE;
    if (passed !== laps.gates || armed) next = { ...laps, gates: passed, armed };
  }
  // Forwards is towards the model's -z: from the grid side (+z) across the line.
  const crossed = a.lz > 0 && b.lz <= 0 && Math.abs(b.lx) <= start.halfWidth + 1;
  if (!crossed || !next.armed) return next;
  const lap = time - next.lapStartedAt;
  return { gates: 0, armed: false, laps: next.laps + 1, lapStartedAt: time, lastLap: lap, bestLap: next.bestLap === null ? lap : Math.min(next.bestLap, lap) };
}

export function formatLapTime(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "--:--.--";
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}
