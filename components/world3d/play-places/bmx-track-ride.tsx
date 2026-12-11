// BMX Track play (mockup): the ride itself, without any drawing, so it can be tried out quickly. The bike
// pedals itself; the stick steers, with a helping hand that keeps it on the dirt; holding PEDAL goes
// faster. It follows the dirt's real shape and flies off the lips. A tap of PEDAL in the air spins the
// bike round, and it always lands tidily. The grass is slow, and the plot's edges turn the bike back in,
// so a run can never fail.
import { aheadOn, surface, wrapHalf, type Course, type Surface } from "./bmx-track-course";

const GRAVITY = 10;
/** Metres a second: cruising and pedalling, on the dirt and on the grass. */
const SPEED = { dirt: 7, pedal: 10, sprint: 11, grass: 3, grassPedal: 4.2 } as const;
/** Seconds of air for "Nice air!" and for "Big air!". */
export const AIR = { nice: 0.6, big: 1.25 } as const;
/** One spin's time (seconds). */
const SPIN_TIME = 0.7;

export type Phase = "count" | "lane" | "race" | "done";
export type Ride = {
  phase: Phase;
  /** Seconds since the phase began. */
  t: number;
  x: number; y: number; z: number;
  /** Climb rate (metres a second, up positive). */
  climb: number;
  heading: number;
  speed: number;
  grounded: boolean;
  airTime: number;
  /** The ground's height under the bike, and the path it is riding (-1 on the grass). */
  groundY: number;
  path: number;
  onDirt: boolean;
  /** The spin under way (radians round), whether one is, and whole spins done in this jump. */
  spin: number;
  spinning: boolean;
  airSpins: number;
  /** Metres down the start hill's lane. */
  laneS: number;
  /** Laps ridden, counted continuously round the loop from the lap line. */
  progress: number;
  lastU: number;
  lap: number;
  lapStart: number;
  raceStart: number;
  finishedAt: number;
  /** The best and the last lap times, the longest air of the run, and the tricks landed. */
  best: number;
  lastLap: number;
  bestAir: number;
  tricks: number;
  note: string;
  noteTime: number;
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const time = (s: number) => `${s.toFixed(1)} s`;

export function startRide(course: Course): Ride {
  const { x, z, heading } = course.start;
  const g = surface(course, x, z);
  return {
    phase: "count", t: 0, x, y: g.y, z, climb: 0, heading, speed: 0, grounded: true, airTime: 0, groundY: g.y, path: g.path, onDirt: true,
    spin: 0, spinning: false, airSpins: 0, laneS: course.start.laneS, progress: 0, lastU: 0, lap: 0, lapStart: 0, raceStart: 0, finishedAt: 0, best: 0,
    lastLap: 0, bestAir: 0, tricks: 0, note: "", noteTime: 0,
  };
}

/** The ground slope along the bike (radians, nose up positive) and across it (right side up positive). */
export function slopes(course: Course, r: Ride) {
  const fx = Math.sin(r.heading), fz = Math.cos(r.heading), rx = -fz, rz = fx;
  const at = (dx: number, dz: number) => surface(course, r.x + dx, r.z + dz, r.y, r.path).y;
  const along = at(fx * 0.6, fz * 0.6) - at(-fx * 0.6, -fz * 0.6);
  const across = at(rx * 0.4, rz * 0.4) - at(-rx * 0.4, -rz * 0.4);
  return { along: Math.atan2(along, 1.2), across: Math.atan2(across, 0.8) };
}

/** Seconds until a bike in the air comes down (on ground as high as it is now). */
function timeToLand(r: Ride) {
  const above = Math.max(0, r.y - r.groundY);
  return (r.climb + Math.sqrt(r.climb * r.climb + 2 * GRAVITY * above)) / GRAVITY;
}

/** Rolls the bike over the ground for one step: follows it, or flies off a lip, and lands. */
function rollOver(course: Course, r: Ride, dt: number, input: RideInput): Surface {
  const ground = surface(course, r.x, r.z, r.y, r.path);
  if (ground.path >= 0) r.path = ground.path;
  r.groundY = ground.y; r.onDirt = ground.onDirt;
  if (r.grounded) {
    const ballistic = r.y + r.climb * dt - 0.5 * GRAVITY * dt * dt;
    if (ground.lip && r.climb > 0.5 && r.speed > 3.5) {
      // Up a kicker to its lip: launch at the kicker's own angle (the same at any frame rate).
      takeOff(r, Math.max(r.y, ground.y), (r.speed * ground.lip) / Math.hypot(1, ground.lip));
    } else if (ground.y < ballistic - 0.3) {
      // The dirt drops away suddenly: off the edge. Everywhere else the bike hugs the dirt, pumping the rollers.
      takeOff(r, ballistic, r.climb - GRAVITY * dt);
    } else {
      r.climb = clamp((ground.y - r.y) / dt, -9, 9); r.y = ground.y;
    }
  } else {
    r.airTime += dt;
    r.climb -= GRAVITY * dt;
    r.y += r.climb * dt;
    // A tap of PEDAL with time in the air left starts a spin; holding it on goes round again.
    if (!r.spinning && (input.press || (input.held && r.airSpins > 0)) && timeToLand(r) > SPIN_TIME * 0.6) r.spinning = true;
    if (r.y <= ground.y) {
      // Just off the lip, a kicker still rising under the wheels lifts the bike rather than catching it.
      if (r.airTime < 0.1 && ground.y - r.y < 0.2) r.y = ground.y;
      else land(r, ground.y);
    }
  }
  // A spin always comes right round to face forward: quickly, on the ground, if it landed part way.
  if (r.spinning) {
    r.spin += ((Math.PI * 2) / SPIN_TIME) * dt * (r.grounded ? 2.5 : 1);
    if (r.spin >= Math.PI * 2) { r.spin = 0; r.spinning = false; if (!r.grounded) r.airSpins += 1; }
  }
  return ground;
}

function takeOff(r: Ride, y: number, climb: number) {
  r.grounded = false; r.airTime = 0; r.airSpins = 0; r.y = y; r.climb = climb;
}

function land(r: Ride, y: number) {
  r.y = y; r.grounded = true; r.climb = 0;
  r.bestAir = Math.max(r.bestAir, r.airTime);
  const turns = r.airSpins + (r.spinning ? r.spin / (Math.PI * 2) : 0);
  if (turns > 0.75) {
    // Landed (or nearly) the whole way round: it counts.
    const name = turns > 1.75 ? "720" : "360";
    r.tricks += 1;
    r.note = r.airTime > AIR.big ? `Big air and a ${name}! Trick!` : `Trick! A ${name} spin!`; r.noteTime = 2.6;
  } else if (r.airTime > AIR.big) { r.note = "Big air! Tidy landing."; r.noteTime = 2.6; }
  else if (r.airTime > AIR.nice) { r.note = "Nice air!"; r.noteTime = 1.4; }
}

export type RideInput = { stickX: number; held: boolean; press: boolean };
export type RideEvent = "lap" | "finish" | null;

/** Moves the ride on by `dt` seconds. Returns "lap" or "finish" on the frame one is completed. */
export function advance(course: Course, r: Ride, input: RideInput, dt: number, elapsed: number, laps: number): RideEvent {
  r.t += dt;
  r.noteTime = Math.max(0, r.noteTime - dt);
  let event: RideEvent = null;
  if (r.phase === "count") {
    if (r.t >= 3) {
      r.raceStart = r.lapStart = elapsed;
      r.phase = course.lane !== null ? "lane" : "race"; r.t = 0;
      if (r.phase === "race") startLaps(course, r);
    }
    return null;
  }
  if (r.phase === "lane") {
    // Down the start hill on a set line, gathering speed on the slope.
    const lane = course.paths[course.lane!], step = lane.length / (lane.n - 1);
    const { along } = slopes(course, r);
    r.speed = clamp(r.speed + (-Math.sin(along) * 9 + (input.held ? 2.2 : 1)) * dt, 0.5, 12);
    r.laneS += r.speed * dt;
    const j = Math.min(lane.n - 1.001, r.laneS / step), i = Math.floor(j), t = j - i;
    r.x = lane.px[i] + (lane.px[i + 1] - lane.px[i]) * t; r.z = lane.pz[i] + (lane.pz[i + 1] - lane.pz[i]) * t;
    r.heading = Math.atan2(lane.sz[i], -lane.sx[i]);
    r.path = course.lane!;
    rollOver(course, r, dt, input);
    // Off the ramp and onto the flat: the race is on.
    if (r.laneS >= lane.length - 6) { r.phase = "race"; r.t = 0; startLaps(course, r); }
    return null;
  }
  // Racing (or rolling to a stop after the finish): pedal, steer with a helping hand, ride the dirt.
  const finished = r.phase === "done";
  const here = surface(course, r.x, r.z, r.y, r.path);
  // On a pro-line jump's run-in the bike sprints by itself, so even a cruising rider gets big air.
  const target = finished ? 0 : !here.onDirt ? (input.held ? SPEED.grassPedal : SPEED.grass) : here.sprint ? SPEED.sprint : input.held ? SPEED.pedal : SPEED.dirt;
  if (r.grounded) {
    const { along } = slopes(course, r);
    const gap = target - r.speed;
    r.speed += (gap > 0 ? Math.min(gap, 3.2 * dt) : Math.max(gap, (here.onDirt && !finished ? -1.4 : -3.5) * dt)) - Math.sin(along) * 7 * dt;
    r.speed = clamp(r.speed, finished ? 0 : 1.6, 14);
  }
  // Steering works in the air too (gentler), so a jump on a bend still lands on the dirt.
  const grip = r.grounded ? 1 : 0.8;
  const turn = -input.stickX * 2.4 * Math.min(1, r.speed / 2.5);
  // The helping hand: steer for a point on the middle of the path a little way ahead. It brings a bike
  // that runs wide (or wanders off) back on; the stick overrides it, and chooses the line at a fork.
  const path = here.path >= 0 ? here.path : r.path >= 0 ? r.path : 0;
  const near = here.path >= 0 ? here.i + here.t : nearestIndex(course, path, r.x, r.z);
  const [ax, az] = aheadOn(course, path, near, Math.max(3, r.speed * 0.45));
  const assist = wrap(Math.atan2(ax - r.x, az - r.z) - r.heading) * Math.min(1, 6 * (1 - Math.abs(input.stickX)) * dt);
  r.heading += (turn * dt + assist) * grip;
  r.x += Math.sin(r.heading) * r.speed * dt; r.z += Math.cos(r.heading) * r.speed * dt;
  // The plot's soft edges turn the bike back in.
  const [w, d] = course.size;
  if (Math.abs(r.x) > w / 2 - 1.5 || Math.abs(r.z) > d / 2 - 1.5) r.heading += wrap(Math.atan2(-r.x, -r.z) - r.heading) * Math.min(1, dt * 2.5);
  const ground = rollOver(course, r, dt, input);
  // Bridge decks have rails: the bike can't leave the side.
  if (ground.deck && Math.abs(ground.d) > course.ride) {
    const back = ground.d - Math.sign(ground.d) * course.ride;
    r.x -= ground.sx * back; r.z -= ground.sz * back;
  }

  // Laps: count progress round the loop while on (or near) the dirt.
  if (ground.u >= 0 && Math.abs(ground.d) < 6) { r.progress += wrapHalf(ground.u - r.lastU); r.lastU = ground.u; }
  if (!finished && r.progress >= r.lap + 1) {
    const lapTime = elapsed - r.lapStart;
    r.best = r.best ? Math.min(r.best, lapTime) : lapTime;
    r.lap += 1; r.lapStart = elapsed; r.lastLap = lapTime;
    if (r.lap >= laps) { r.phase = "done"; r.t = 0; r.finishedAt = elapsed; event = "finish"; }
    else { r.note = `Lap ${r.lap} done in ${time(lapTime)}!`; r.noteTime = 2; event = "lap"; }
  }
  return event;
}

function startLaps(course: Course, r: Ride) {
  const g = surface(course, r.x, r.z, r.y, 0);
  r.lastU = g.u >= 0 ? g.u : course.lapAt;
  r.progress = wrapHalf(r.lastU - course.lapAt);
}

/** The nearest cross-section of a path to a spot (for a bike out on the grass). */
function nearestIndex(course: Course, path: number, x: number, z: number) {
  const p = course.paths[path];
  let best = 0, bestD = Infinity;
  for (let i = 0; i < p.n; i++) {
    const d = (p.px[i] - x) ** 2 + (p.pz[i] - z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
