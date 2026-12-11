// Mini Golf (play places mockup): what a hole is made of, and the ball's physics. Each hole is a felt
// outline (plus any felt islands) with walls round every edge but the open ones, and whatever makes it
// different: humps, ramps and dips, banks, blocks and posts, ponds, lava and a road to stay out of, a
// windmill, a loop, jump ramps, pipes that carry the ball somewhere else, and moving obstacles (a
// swinging pendulum, a sliding gate). The model and the play both read the same data, so what you see
// is what the ball bounces off. The course itself is in mini-golf-holes.

export type Vec2 = readonly [number, number];
export type Box2 = { min: Vec2; max: Vec2 };

/**
 * Shapes in the felt. A mound is a smooth hump (a negative height makes a dip or a funnel); a ramp rises
 * from 0 at `from` to `h` at `to` and stays up; an arch is a hump across a strip (a bridge).
 */
export type Rise =
  | { kind: "mound"; at: Vec2; r: number; h: number }
  | { kind: "ramp"; from: Vec2; to: Vec2; h: number }
  | { kind: "arch"; box: Box2; h: number };

/**
 * A jump: the felt kicks up over `run` metres to `h` at the lip (an open edge), then the ball flies along
 * its line. How far depends on its speed (up to `reach`); landing short means the hazard below.
 */
export type Jump = { lip: Vec2; dir: Vec2; half: number; h: number; run: number; reach: number };

/** A pipe: roll over its mouth (slower than `maxIn`, if set) and out it comes at `to`, heading `dir` at `exit` m/s. */
export type Pipe = { from: Vec2; to: Vec2; dir: Vec2; exit: number; maxIn?: number; note: string };

/** Moving obstacles, in time with the clock (the model draws them from the same numbers). */
export type Mover =
  /** A heavy bob on a rope from a pivot above `at`, swinging along `axis`. */
  | { kind: "pendulum"; at: Vec2; axis: "x" | "z"; len: number; swing: number; r: number; speed: number; phase?: number }
  /** A gate (a solid block) sliding to and fro along `axis`, pausing at each end. */
  | { kind: "slider"; box: Box2; axis: "x" | "z"; travel: number; speed: number; phase?: number };

export type ZoneKey = "farm" | "city" | "pirate" | "jungle" | "space" | "volcano";

export type GolfHole = {
  /** Shown on the screen when the hole starts. */
  name?: string;
  zone?: ZoneKey;
  /** The first level the hole is open at. */
  opens?: 1 | 2 | 3 | 4;
  /** The felt's edge (a closed outline, walls along every side but the open ones). */
  outline: Vec2[];
  /** More felt, apart from the outline (a landing pad, a bowl): walls round these too. */
  islands?: Vec2[][];
  /** Edges with no wall (a jump's lip), as a pair of outline corners. */
  open?: [Vec2, Vec2][];
  tee: Vec2;
  cup: Vec2;
  par: number;
  rises?: Rise[];
  /** Extra wall runs on the felt: corner banks, funnels, bridge rails. */
  walls?: [Vec2, Vec2][];
  /** Solid blocks to play round. */
  blocks?: Box2[];
  /** Round posts. */
  posts?: { at: Vec2; r: number }[];
  /** Water: in you go, one shot added, and back to where you hit from. */
  water?: Box2[];
  /** Lava: the same, only hotter. */
  lava?: Box2[];
  /** A little road through the course: the same again. */
  road?: Box2[];
  /** A bridge over the water (drawn as planks; its rails are in `walls`). */
  bridge?: Box2;
  /** A windmill straddling the lane (which runs along -z): its door is in the middle and the sails sweep across it. */
  windmill?: Vec2;
  /** A loop-the-loop on a lane running along -z, entered at this point; too slow and the ball rolls back. */
  loop?: Vec2;
  /** A tunnel over the felt between two points (just for looks: the ball rolls through). */
  tunnel?: [Vec2, Vec2];
  jumps?: Jump[];
  pipes?: Pipe[];
  movers?: Mover[];
};

/** Sizes shared by the model and the physics (metres). */
export const FELT_TOP = 0.14;
export const WALL_HALF = 0.11;
export const WALL_HIGH = 0.24;
export const BALL_R = 0.12;
export const CUP_R = 0.2;
export const PIPE_R = 0.3;
export const WINDMILL_SPEED = 1.1;
export const WINDMILL_TOWER = 0.95;
export const WINDMILL_DOOR = 0.36;
export const LOOP_R = 0.95;
/** How fast (m/s) the ball must be going to make it round the loop. */
export const LOOP_SPEED = 3.4;
/** How far a jump carries the ball for its speed: metres per (m/s)². */
const JUMP_CARRY = 0.13;

/* ───────── The felt's height ───────── */
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Height of the felt above its flat level at (x, z). */
export function riseAt(hole: GolfHole, x: number, z: number) {
  let h = 0;
  for (const rise of hole.rises ?? []) {
    if (rise.kind === "mound") {
      const d = Math.hypot(x - rise.at[0], z - rise.at[1]);
      if (d < rise.r) h += rise.h * 0.5 * (1 + Math.cos((Math.PI * d) / rise.r));
    } else if (rise.kind === "ramp") {
      const dx = rise.to[0] - rise.from[0], dz = rise.to[1] - rise.from[1], len2 = dx * dx + dz * dz;
      h += rise.h * smooth(clamp01(((x - rise.from[0]) * dx + (z - rise.from[1]) * dz) / len2));
    } else {
      const { min, max } = rise.box;
      if (x >= min[0] && x <= max[0] && z >= min[1] && z <= max[1]) h += rise.h * Math.sin((Math.PI * (z - min[1])) / (max[1] - min[1]));
    }
  }
  for (const jump of hole.jumps ?? []) {
    const along = (x - jump.lip[0]) * jump.dir[0] + (z - jump.lip[1]) * jump.dir[1];
    const across = Math.abs((x - jump.lip[0]) * -jump.dir[1] + (z - jump.lip[1]) * jump.dir[0]);
    if (along <= 1e-6 && along >= -jump.run && across <= jump.half) h += jump.h * smooth((along + jump.run) / jump.run);
  }
  return h;
}

/** Top of the felt at (x, z), above the ground. */
export const feltY = (hole: GolfHole, x: number, z: number) => FELT_TOP + riseAt(hole, x, z);

export function insideOutline(outline: readonly Vec2[], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i], [xj, zj] = outline[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** Every felt shape of a hole: the outline and its islands. */
export const feltShapes = (hole: GolfHole): Vec2[][] => [hole.outline, ...(hole.islands ?? [])];
/** True on any of the hole's felt. */
export const onFelt = (hole: GolfHole, x: number, z: number) => insideOutline(hole.outline, x, z) || (hole.islands ?? []).some((shape) => insideOutline(shape, x, z));
export const inBox = (box: Box2, x: number, z: number) => x >= box.min[0] && x <= box.max[0] && z >= box.min[1] && z <= box.max[1];

export type Hazard = "splash" | "lava" | "road";
/** What the ball has rolled (or dropped) into here, if anything. */
export function hazardAt(hole: GolfHole, x: number, z: number): Hazard | null {
  if (hole.water?.some((box) => inBox(box, x, z)) && !(hole.bridge && inBox(hole.bridge, x, z))) return "splash";
  if (hole.lava?.some((box) => inBox(box, x, z))) return "lava";
  if (hole.road?.some((box) => inBox(box, x, z))) return "road";
  return null;
}

/* ───────── Walls ───────── */
const sameEdge = (a: Vec2, b: Vec2, [p, q]: [Vec2, Vec2]) =>
  (a[0] === p[0] && a[1] === p[1] && b[0] === q[0] && b[1] === q[1]) || (a[0] === q[0] && a[1] === q[1] && b[0] === p[0] && b[1] === p[1]);

/** The windmill's walls: a front and a back wall right across the lane, with the door through the middle. */
export function windmillWalls(hole: GolfHole): [Vec2, Vec2][] {
  if (!hole.windmill) return [];
  const [x, z] = hole.windmill;
  const xs = hole.outline.map((p) => p[0]), left = Math.min(...xs), right = Math.max(...xs);
  const front = z + WINDMILL_TOWER, back = z - WINDMILL_TOWER, door = WINDMILL_DOOR;
  return [
    [[left, front], [x - door, front]], [[x + door, front], [right, front]],
    [[left, back], [x - door, back]], [[x + door, back], [right, back]],
    [[x - door, front], [x - door, back]], [[x + door, front], [x + door, back]],
  ];
}

/** Every wall run on a hole (what the model builds and the ball bounces off): felt edges but the open ones, extra walls, the windmill. */
export function wallRuns(hole: GolfHole): [Vec2, Vec2][] {
  const runs: [Vec2, Vec2][] = [];
  for (const shape of feltShapes(hole)) {
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length];
      if (!(hole.open ?? []).some((edge) => sameEdge(a, b, edge))) runs.push([a, b]);
    });
  }
  return [...runs, ...(hole.walls ?? []), ...windmillWalls(hole)];
}

/** The funnel into a loop on a lane running along -z: in through a narrow throat, out the far side. */
export function loopWalls(x: number, z: number, laneHalf = 1.2): [Vec2, Vec2][] {
  const throat = 0.45;
  return [
    [[x - laneHalf, z + 2.4], [x - throat, z + 0.6]], [[x + laneHalf, z + 2.4], [x + throat, z + 0.6]],
    [[x - throat, z + 0.6], [x - throat, z - 0.6]], [[x + throat, z + 0.6], [x + throat, z - 0.6]],
    [[x - throat, z - 0.6], [x - laneHalf, z - 2.4]], [[x + throat, z - 0.6], [x + laneHalf, z - 2.4]],
  ];
}

/* ───────── Moving obstacles ───────── */
/** How far a mover is off its rest spot along its axis at a moment. */
export function moverOffset(mover: Mover, time: number) {
  const phase = mover.speed * time + (mover.phase ?? 0);
  if (mover.kind === "pendulum") return mover.len * Math.sin(mover.swing * Math.sin(phase));
  return mover.travel * Math.max(-1, Math.min(1, 1.5 * Math.sin(phase)));
}
/** A pendulum's angle at a moment (for drawing it). */
export const pendulumAngle = (mover: Extract<Mover, { kind: "pendulum" }>, time: number) => mover.swing * Math.sin(mover.speed * time + (mover.phase ?? 0));

/* ───────── What the ball bounces off ───────── */
type Segment = { ax: number; az: number; bx: number; bz: number };
type Post = { x: number; z: number; r: number };
export type HoleSolids = { segments: Segment[]; posts: Post[]; windmillDoor: Segment | null };

const seg = (a: Vec2, b: Vec2): Segment => ({ ax: a[0], az: a[1], bx: b[0], bz: b[1] });

/** A block's walls are its own edges, so pull them in by the wall's half thickness. */
function blockSegments({ min, max }: Box2, dx = 0, dz = 0): Segment[] {
  const x0 = min[0] + WALL_HALF + dx, x1 = max[0] - WALL_HALF + dx, z0 = min[1] + WALL_HALF + dz, z1 = max[1] - WALL_HALF + dz;
  return [seg([x0, z0], [x1, z0]), seg([x1, z0], [x1, z1]), seg([x1, z1], [x0, z1]), seg([x0, z1], [x0, z0])];
}

export function holeSolids(hole: GolfHole): HoleSolids {
  const segments: Segment[] = wallRuns(hole).map(([a, b]) => seg(a, b));
  for (const block of hole.blocks ?? []) segments.push(...blockSegments(block));
  const posts = (hole.posts ?? []).map(({ at, r }) => ({ x: at[0], z: at[1], r }));
  const door = hole.windmill ? seg([hole.windmill[0] - WINDMILL_DOOR, hole.windmill[1] + WINDMILL_TOWER + 0.12], [hole.windmill[0] + WINDMILL_DOOR, hole.windmill[1] + WINDMILL_TOWER + 0.12]) : null;
  return { segments, posts, windmillDoor: door };
}

/** The sails' turn at a moment (shared by the model's sails and the physics). */
export const windmillAngle = (time: number) => time * WINDMILL_SPEED;
/** True while a sail hangs down across the door. */
export function sailInDoor(time: number) {
  const quarter = Math.PI / 2, a = ((windmillAngle(time) % quarter) + quarter) % quarter;
  return a < 0.3 || a > quarter - 0.3;
}

/* ───────── The ball ───────── */
export type GolfBall = {
  x: number; z: number; vx: number; vz: number;
  /** Where it was last hit from (a splash puts it back here). */
  fromX: number; fromZ: number;
  /** 0 when rolling on the felt; 0..1 while going round the loop. */
  loop: number;
  loopSpeed: number;
  /** 0 on the ground; 0..1 through a jump, from (airX0, airZ0) to (airX1, airZ1), `airH` high at the top. */
  air: number;
  airTime: number;
  airX0: number; airZ0: number; airX1: number; airZ1: number; airH: number;
  /** The pipe it is in (-1 for none), and how far along (0..1). */
  pipe: number;
  pipeAlong: number;
  pipeTime: number;
};
export type BallEvent = "none" | "stopped" | "sunk" | Hazard | "out" | "looped" | "rolled-back" | "bounce" | "jumped" | "landed" | "piped";

const ROLLING_G = 7; // 5/7 of gravity: a rolling ball
const FRICTION = 0.85; // m/s² of rolling resistance on the felt
const DRAG = 0.22; // per second, so fast balls slow a bit sooner
const BOUNCE = 0.72;
const STEP = 1 / 120;

export function newBall(at: Vec2): GolfBall {
  return {
    x: at[0], z: at[1], vx: 0, vz: 0, fromX: at[0], fromZ: at[1], loop: 0, loopSpeed: 0,
    air: 0, airTime: 1, airX0: 0, airZ0: 0, airX1: 0, airZ1: 0, airH: 0, pipe: -1, pipeAlong: 0, pipeTime: 1,
  };
}

function slope(hole: GolfHole, x: number, z: number): [number, number] {
  const e = 0.05;
  return [(riseAt(hole, x + e, z) - riseAt(hole, x - e, z)) / (2 * e), (riseAt(hole, x, z + e) - riseAt(hole, x, z - e)) / (2 * e)];
}

/** Pushes the ball out of a wall run (with thickness) and bounces it; true if it hit. */
function bounceOffSegment(ball: GolfBall, s: Segment, reach: number) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, len2 = dx * dx + dz * dz || 1;
  const t = clamp01(((ball.x - s.ax) * dx + (ball.z - s.az) * dz) / len2);
  return bounceOffPoint(ball, s.ax + dx * t, s.az + dz * t, reach);
}
function bounceOffPoint(ball: GolfBall, cx: number, cz: number, reach: number) {
  let nx = ball.x - cx, nz = ball.z - cz;
  const d = Math.hypot(nx, nz);
  if (d >= reach || d < 1e-6) return false;
  nx /= d; nz /= d;
  ball.x = cx + nx * reach; ball.z = cz + nz * reach;
  const vn = ball.vx * nx + ball.vz * nz;
  if (vn >= 0) return false;
  // Bounce the part going into the wall, keep most of the part along it.
  ball.vx -= (1 + BOUNCE) * vn * nx; ball.vz -= (1 + BOUNCE) * vn * nz;
  ball.vx *= 0.96; ball.vz *= 0.96;
  return -vn > 0.4;
}

/** Back to where it was hit from, still. */
function sendBack(ball: GolfBall) {
  ball.x = ball.fromX; ball.z = ball.fromZ; ball.vx = 0; ball.vz = 0; ball.air = 0; ball.pipe = -1; ball.loop = 0;
}

/** Bounces the ball off the moving obstacles where they are at time `t`. */
function bounceOffMovers(hole: GolfHole, ball: GolfBall, t: number) {
  let hit = false;
  for (const mover of hole.movers ?? []) {
    const off = moverOffset(mover, t);
    const dx = mover.axis === "x" ? off : 0, dz = mover.axis === "z" ? off : 0;
    if (mover.kind === "pendulum") { if (bounceOffPoint(ball, mover.at[0] + dx, mover.at[1] + dz, BALL_R + mover.r)) hit = true; }
    else for (const s of blockSegments(mover.box, dx, dz)) if (bounceOffSegment(ball, s, BALL_R + WALL_HALF)) hit = true;
  }
  return hit;
}

/** Moves the ball on by `delta` seconds (in small steps). `time` is the clock, for the windmill and the movers. */
export function stepBall(hole: GolfHole, solids: HoleSolids, ball: GolfBall, delta: number, time: number): BallEvent {
  let event: BallEvent = "none";
  const steps = Math.max(1, Math.ceil(delta / STEP)), dt = delta / steps;
  for (let i = 0; i < steps; i++) {
    const t = time - delta + dt * (i + 1);
    if (ball.pipe >= 0) {
      // Through the pipe, then out the far end.
      ball.pipeAlong += dt / ball.pipeTime;
      if (ball.pipeAlong >= 1) {
        const pipe = hole.pipes![ball.pipe];
        ball.pipe = -1; ball.x = pipe.to[0]; ball.z = pipe.to[1]; ball.vx = pipe.dir[0] * pipe.exit; ball.vz = pipe.dir[1] * pipe.exit;
      }
      continue;
    }
    if (ball.air > 0) {
      // Flying: land at the far end, a little slower, on felt or in trouble.
      ball.air += dt / ball.airTime;
      if (ball.air >= 1) {
        ball.air = 0; ball.x = ball.airX1; ball.z = ball.airZ1; ball.vx *= 0.7; ball.vz *= 0.7;
        const hazard = hazardAt(hole, ball.x, ball.z);
        if (hazard) { sendBack(ball); return hazard; }
        if (!onFelt(hole, ball.x, ball.z)) { sendBack(ball); return "out"; }
        event = "landed";
      }
      continue;
    }
    if (ball.loop > 0) {
      // Round the loop at a steady pace, then out the far side a little slower.
      ball.loop += (dt * ball.loopSpeed) / (2 * Math.PI * LOOP_R);
      if (ball.loop >= 1) { ball.loop = 0; ball.vz = -ball.loopSpeed * 0.8; ball.vx = 0; ball.z = (hole.loop?.[1] ?? ball.z) - 0.02; event = "looped"; }
      continue;
    }
    const speed = Math.hypot(ball.vx, ball.vz);
    const [gx, gz] = slope(hole, ball.x, ball.z);
    let ax = -ROLLING_G * gx, az = -ROLLING_G * gz;
    if (speed > 1e-4) { ax -= (FRICTION + DRAG * speed) * (ball.vx / speed); az -= (FRICTION + DRAG * speed) * (ball.vz / speed); }
    // A little help near the cup: a slow ball curls in.
    const cdx = hole.cup[0] - ball.x, cdz = hole.cup[1] - ball.z, cd = Math.hypot(cdx, cdz);
    if (cd < 0.45 && cd > 1e-6 && speed < 1.4) { ax += (cdx / cd) * 2.4; az += (cdz / cd) * 2.4; }
    const vx = ball.vx + ax * dt, vz = ball.vz + az * dt;
    // Friction stops the ball; it doesn't push it backwards.
    if (speed > 1e-4 && vx * ball.vx + vz * ball.vz < 0 && Math.hypot(-ROLLING_G * gx, -ROLLING_G * gz) < FRICTION * 1.5) { ball.vx = 0; ball.vz = 0; }
    else { ball.vx = vx; ball.vz = vz; }
    const prevX = ball.x, prevZ = ball.z;
    ball.x += ball.vx * dt; ball.z += ball.vz * dt;

    for (const s of solids.segments) if (bounceOffSegment(ball, s, BALL_R + WALL_HALF)) event = "bounce";
    for (const p of solids.posts) if (bounceOffPoint(ball, p.x, p.z, BALL_R + p.r)) event = "bounce";
    if (bounceOffMovers(hole, ball, t)) event = "bounce";
    if (solids.windmillDoor && sailInDoor(t) && bounceOffSegment(ball, solids.windmillDoor, BALL_R + 0.08)) event = "bounce";

    // Over a jump's lip: up and away along its line.
    let flying = false;
    for (const jump of hole.jumps ?? []) {
      const before = (prevX - jump.lip[0]) * jump.dir[0] + (prevZ - jump.lip[1]) * jump.dir[1];
      const after = (ball.x - jump.lip[0]) * jump.dir[0] + (ball.z - jump.lip[1]) * jump.dir[1];
      const across = Math.abs((ball.x - jump.lip[0]) * -jump.dir[1] + (ball.z - jump.lip[1]) * jump.dir[0]);
      if (before < 0 && after >= 0 && across <= jump.half && ball.vx * jump.dir[0] + ball.vz * jump.dir[1] > 0) {
        const v = Math.hypot(ball.vx, ball.vz), carry = Math.min(jump.reach, JUMP_CARRY * v * v);
        ball.airX0 = ball.x; ball.airZ0 = ball.z;
        ball.airX1 = ball.x + (ball.vx / v) * carry; ball.airZ1 = ball.z + (ball.vz / v) * carry;
        ball.airH = 0.2 + carry * 0.22; ball.airTime = Math.max(0.3, carry / (v * 0.85)); ball.air = 1e-4;
        event = "jumped"; flying = true;
        break;
      }
    }
    if (flying) continue;

    if (hole.loop && prevZ > hole.loop[1] && ball.z <= hole.loop[1] && Math.abs(ball.x - hole.loop[0]) < 0.5 && ball.vz < 0) {
      if (-ball.vz >= LOOP_SPEED) { ball.loop = 1e-4; ball.loopSpeed = Math.max(-ball.vz, LOOP_SPEED); ball.x = hole.loop[0]; ball.z = hole.loop[1]; ball.vx = 0; ball.vz = 0; continue; }
      ball.z = hole.loop[1] + 0.02; ball.vz = -ball.vz * 0.55; ball.vx *= 0.5; event = "rolled-back";
    }
    const hazard = hazardAt(hole, ball.x, ball.z);
    if (hazard) { sendBack(ball); return hazard; }
    if (!onFelt(hole, ball.x, ball.z)) { ball.x = prevX; ball.z = prevZ; ball.vx *= -0.5; ball.vz *= -0.5; }

    const nowSpeed = Math.hypot(ball.vx, ball.vz);
    const pipeIndex = (hole.pipes ?? []).findIndex((pipe) => Math.hypot(pipe.from[0] - ball.x, pipe.from[1] - ball.z) < PIPE_R && nowSpeed < (pipe.maxIn ?? Infinity));
    if (pipeIndex >= 0) {
      const pipe = hole.pipes![pipeIndex];
      ball.pipe = pipeIndex; ball.pipeAlong = 0; ball.pipeTime = Math.max(0.5, Math.min(1.6, Math.hypot(pipe.to[0] - pipe.from[0], pipe.to[1] - pipe.from[1]) / 8));
      ball.x = pipe.from[0]; ball.z = pipe.from[1]; ball.vx = 0; ball.vz = 0;
      return "piped";
    }
    if (Math.hypot(hole.cup[0] - ball.x, hole.cup[1] - ball.z) < CUP_R - 0.03 && nowSpeed < 2.4) {
      ball.x = hole.cup[0]; ball.z = hole.cup[1]; ball.vx = 0; ball.vz = 0;
      return "sunk";
    }
    if (nowSpeed < 0.04 && Math.hypot(...slope(hole, ball.x, ball.z)) * ROLLING_G < FRICTION * 1.5) { ball.vx = 0; ball.vz = 0; return "stopped"; }
  }
  return event;
}

/** Where the ball is in 3D (its centre), including round the loop, in the air and (out of sight) down a pipe. */
export function ballPosition(hole: GolfHole, ball: GolfBall): [number, number, number] {
  if (ball.loop > 0 && hole.loop) {
    const a = ball.loop * Math.PI * 2, [lx, lz] = hole.loop, base = feltY(hole, lx, lz) + BALL_R;
    return [lx + loopSide(ball.loop), base + LOOP_R - LOOP_R * Math.cos(a), lz - LOOP_R * Math.sin(a)];
  }
  if (ball.air > 0) {
    const u = ball.air, x = ball.airX0 + (ball.airX1 - ball.airX0) * u, z = ball.airZ0 + (ball.airZ1 - ball.airZ0) * u;
    const y0 = feltY(hole, ball.airX0 - 1e-3 * (ball.airX1 - ball.airX0), ball.airZ0 - 1e-3 * (ball.airZ1 - ball.airZ0)), y1 = onFelt(hole, ball.airX1, ball.airZ1) ? feltY(hole, ball.airX1, ball.airZ1) : 0.05;
    return [x, y0 + (y1 - y0) * u + BALL_R + 4 * ball.airH * u * (1 - u), z];
  }
  if (ball.pipe >= 0 && hole.pipes) {
    const pipe = hole.pipes[ball.pipe], u = ball.pipeAlong;
    return [pipe.from[0] + (pipe.to[0] - pipe.from[0]) * u, -0.6, pipe.from[1] + (pipe.to[1] - pipe.from[1]) * u];
  }
  return [ball.x, feltY(hole, ball.x, ball.z) + BALL_R, ball.z];
}
/** The loop drifts sideways a little as it goes round, so the way out passes the way in. */
export const loopSide = (u: number) => (u - 0.5) * 0.32;
