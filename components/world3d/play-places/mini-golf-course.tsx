// Mini Golf (play places mockup): the course itself, as plain data, and the ball's physics. Nine holes
// on a 32 × 28 m plot (x along the street, +z towards it); Level 1 opens the first three, Level 2 five,
// Level 3 seven and Level 4 all nine. Each hole is a felt outline with walls round every edge, plus
// what makes it different: a hump, ramps, blocks and posts, a windmill, a pond with a bridge, a loop,
// a tunnel. The model and the play both read this, so what you see is what the ball bounces off.

export type Vec2 = readonly [number, number];
export type Box2 = { min: Vec2; max: Vec2 };

/** Shapes in the felt. A mound is a smooth hump; a ramp rises from 0 at `from` to `h` at `to` and stays up; an arch is a hump across a strip (a bridge). */
export type Rise =
  | { kind: "mound"; at: Vec2; r: number; h: number }
  | { kind: "ramp"; from: Vec2; to: Vec2; h: number }
  | { kind: "arch"; box: Box2; h: number };

export type GolfHole = {
  /** The felt's edge (a closed outline, walls along every side). */
  outline: Vec2[];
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
  /** Ponds: in you go, one shot added, and back to where you hit from. */
  water?: Box2[];
  /** A bridge over the pond (drawn as planks; its rails are in `walls`). */
  bridge?: Box2;
  /** A windmill straddling the lane (which runs along -z): its door is in the middle and the sails sweep across it. */
  windmill?: Vec2;
  /** A loop-the-loop on a lane running along -z, entered at this point; too slow and the ball rolls back. */
  loop?: Vec2;
  /** A tunnel over the felt between two points (just for looks: the ball rolls through). */
  tunnel?: [Vec2, Vec2];
};

/** Sizes shared by the model and the physics (metres). */
export const FELT_TOP = 0.14;
export const WALL_HALF = 0.11;
export const WALL_HIGH = 0.24;
export const BALL_R = 0.12;
export const CUP_R = 0.2;
export const WINDMILL_SPEED = 1.1;
export const WINDMILL_TOWER = 0.95;
export const WINDMILL_DOOR = 0.36;
export const LOOP_R = 0.95;
/** How fast (m/s) the ball must be going to make it round the loop. */
export const LOOP_SPEED = 3.4;

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];

export const COURSE: readonly GolfHole[] = [
  // 1 · The Hump: straight down, over a gentle rise.
  { outline: rect(-9.2, 2.6, -6.8, 13), tee: [-8, 12.2], cup: [-8, 3.5], par: 2, rises: [{ kind: "mound", at: [-8, 7.8], r: 1.3, h: 0.26 }] },
  // 2 · Straight Shot, with two posts guarding the cup.
  { outline: rect(-3.2, 3, -0.8, 13), tee: [-2, 12.2], cup: [-2, 3.9], par: 2, posts: [{ at: [-2.65, 6.2], r: 0.22 }, { at: [-1.35, 6.2], r: 0.22 }] },
  // 3 · Dogleg: up and round the corner, with a bank to bounce off.
  {
    outline: [[2, 13], [4, 13], [4, 6.8], [10.6, 6.8], [10.6, 4.6], [2, 4.6]], tee: [3, 12.2], cup: [9.6, 5.7], par: 3,
    walls: [[[2, 6.0], [3.4, 4.6]]],
  },
  // 4 · Up the Ramp to the top tier.
  { outline: rect(11.8, -9, 14, 3), tee: [12.9, 2.2], cup: [12.9, -8.1], par: 3, rises: [{ kind: "ramp", from: [12.9, -1.4], to: [12.9, -4.0], h: 0.5 }] },
  // 5 · Downhill Blocks: a slope off the tee, then blocks and a post before the cup.
  {
    outline: rect(6.6, -6.5, 10.4, 2.4), tee: [8.5, 1.6], cup: [8.5, -5.6], par: 3,
    rises: [{ kind: "ramp", from: [8.5, -1.2], to: [8.5, 0.3], h: 0.36 }],
    blocks: [{ min: [6.6, -2.2], max: [7.9, -1.6] }, { min: [9.1, -3.6], max: [10.4, -3.0] }],
    posts: [{ at: [8.5, -4.3], r: 0.28 }],
  },
  // 6 · The Windmill: time it through the door.
  { outline: rect(2.4, -10.4, 4.6, 2.6), tee: [3.5, 1.8], cup: [3.5, -9.6], par: 3, windmill: [3.5, -4] },
  // 7 · Pond Bridge: over the bridge or into the drink.
  {
    outline: rect(-5.8, -10.4, -0.6, 2.2), tee: [-3.2, 1.4], cup: [-3.2, -9.6], par: 3,
    water: [{ min: [-5.8, -6.2], max: [-3.9, -3.4] }, { min: [-2.5, -6.2], max: [-0.6, -3.4] }],
    bridge: { min: [-3.9, -6.2], max: [-2.5, -3.4] },
    walls: [[[-3.9, -6.2], [-3.9, -3.4]], [[-2.5, -6.2], [-2.5, -3.4]]],
    rises: [{ kind: "arch", box: { min: [-3.9, -6.4], max: [-2.5, -3.2] }, h: 0.22 }],
  },
  // 8 · Loop-the-Loop: hit it hard enough to go all the way round.
  {
    outline: rect(-11, -10.4, -8.6, 1.2), tee: [-9.8, 0.4], cup: [-9.8, -9.6], par: 2, loop: [-9.8, -5],
    walls: [
      [[-11, -2.6], [-10.25, -4.4]], [[-8.6, -2.6], [-9.35, -4.4]],
      [[-10.25, -4.4], [-10.25, -5.6]], [[-9.35, -4.4], [-9.35, -5.6]],
      [[-10.25, -5.6], [-11, -7.4]], [[-9.35, -5.6], [-8.6, -7.4]],
    ],
  },
  // 9 · The Long Tunnel: down, round the bend, through the tunnel and between the posts.
  {
    outline: [[-14.8, -1.6], [-12.6, -1.6], [-12.6, -11.2], [-4, -11.2], [-4, -13.4], [-14.8, -13.4]], tee: [-13.7, -2.4], cup: [-5.0, -12.3], par: 3,
    walls: [[[-14.8, -12.1], [-13.5, -13.4]]],
    posts: [{ at: [-6.3, -11.7], r: 0.22 }, { at: [-6.3, -12.9], r: 0.22 }],
    tunnel: [[-10.4, -12.3], [-7.4, -12.3]],
  },
];

/** How many holes each level opens. */
export const HOLES_AT_LEVEL = { 1: 3, 2: 5, 3: 7, 4: 9 } as const;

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
const inBox = (box: Box2, x: number, z: number) => x >= box.min[0] && x <= box.max[0] && z >= box.min[1] && z <= box.max[1];

/* ───────── What the ball bounces off ───────── */
type Segment = { ax: number; az: number; bx: number; bz: number };
type Post = { x: number; z: number; r: number };
export type HoleSolids = { segments: Segment[]; posts: Post[]; windmillDoor: Segment | null };

const seg = (a: Vec2, b: Vec2): Segment => ({ ax: a[0], az: a[1], bx: b[0], bz: b[1] });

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

export function holeSolids(hole: GolfHole): HoleSolids {
  const segments: Segment[] = [];
  hole.outline.forEach((p, i) => segments.push(seg(p, hole.outline[(i + 1) % hole.outline.length])));
  for (const [a, b] of hole.walls ?? []) segments.push(seg(a, b));
  for (const [a, b] of windmillWalls(hole)) segments.push(seg(a, b));
  for (const { min, max } of hole.blocks ?? []) {
    const corners: Vec2[] = [[min[0], min[1]], [max[0], min[1]], [max[0], max[1]], [min[0], max[1]]];
    // A block's walls are its own edges, so pull them in by the wall's half thickness.
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4];
      const inset = (v: Vec2): Vec2 => [v[0] + (v[0] === min[0] ? WALL_HALF : -WALL_HALF), v[1] + (v[1] === min[1] ? WALL_HALF : -WALL_HALF)];
      segments.push(seg(inset(p), inset(q)));
    });
  }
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
};
export type BallEvent = "none" | "stopped" | "sunk" | "splash" | "looped" | "rolled-back" | "bounce";

const ROLLING_G = 7; // 5/7 of gravity: a rolling ball
const FRICTION = 0.85; // m/s² of rolling resistance on the felt
const DRAG = 0.22; // per second, so fast balls slow a bit sooner
const BOUNCE = 0.72;
const STEP = 1 / 120;

export function newBall(at: Vec2): GolfBall {
  return { x: at[0], z: at[1], vx: 0, vz: 0, fromX: at[0], fromZ: at[1], loop: 0, loopSpeed: 0 };
}

function slope(hole: GolfHole, x: number, z: number): [number, number] {
  const e = 0.05;
  return [(riseAt(hole, x + e, z) - riseAt(hole, x - e, z)) / (2 * e), (riseAt(hole, x, z + e) - riseAt(hole, x, z - e)) / (2 * e)];
}

/** Pushes the ball out of a wall run (with thickness) and bounces it; true if it hit. */
function bounceOffSegment(ball: GolfBall, s: Segment, reach: number) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, len2 = dx * dx + dz * dz || 1;
  const t = clamp01(((ball.x - s.ax) * dx + (ball.z - s.az) * dz) / len2);
  const cx = s.ax + dx * t, cz = s.az + dz * t;
  return bounceOffPoint(ball, cx, cz, reach);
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

/** Moves the ball on by `delta` seconds (in small steps). `time` is the clock, for the windmill. */
export function stepBall(hole: GolfHole, solids: HoleSolids, ball: GolfBall, delta: number, time: number): BallEvent {
  let event: BallEvent = "none";
  const steps = Math.max(1, Math.ceil(delta / STEP)), dt = delta / steps;
  for (let i = 0; i < steps; i++) {
    const t = time - delta + dt * (i + 1);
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
    if (cd < 0.45 && speed < 1.4) { ax += (cdx / cd) * 2.4; az += (cdz / cd) * 2.4; }
    const vx = ball.vx + ax * dt, vz = ball.vz + az * dt;
    // Friction stops the ball; it doesn't push it backwards.
    if (speed > 1e-4 && vx * ball.vx + vz * ball.vz < 0 && Math.hypot(-ROLLING_G * gx, -ROLLING_G * gz) < FRICTION * 1.5) { ball.vx = 0; ball.vz = 0; }
    else { ball.vx = vx; ball.vz = vz; }
    const prevZ = ball.z;
    ball.x += ball.vx * dt; ball.z += ball.vz * dt;

    for (const s of solids.segments) if (bounceOffSegment(ball, s, BALL_R + WALL_HALF)) event = "bounce";
    for (const p of solids.posts) if (bounceOffPoint(ball, p.x, p.z, BALL_R + p.r)) event = "bounce";
    if (solids.windmillDoor && sailInDoor(t) && bounceOffSegment(ball, solids.windmillDoor, BALL_R + 0.08)) event = "bounce";
    if (!insideOutline(hole.outline, ball.x, ball.z)) { ball.x -= ball.vx * dt; ball.z -= ball.vz * dt; ball.vx *= -0.5; ball.vz *= -0.5; }

    if (hole.loop && prevZ > hole.loop[1] && ball.z <= hole.loop[1] && Math.abs(ball.x - hole.loop[0]) < 0.5 && ball.vz < 0) {
      if (-ball.vz >= LOOP_SPEED) { ball.loop = 1e-4; ball.loopSpeed = Math.max(-ball.vz, LOOP_SPEED); ball.x = hole.loop[0]; ball.z = hole.loop[1]; ball.vx = 0; ball.vz = 0; continue; }
      else { ball.z = hole.loop[1] + 0.02; ball.vz = -ball.vz * 0.55; ball.vx *= 0.5; event = "rolled-back"; }
    }
    if (hole.water?.some((box) => inBox(box, ball.x, ball.z)) && !(hole.bridge && inBox(hole.bridge, ball.x, ball.z))) {
      ball.x = ball.fromX; ball.z = ball.fromZ; ball.vx = 0; ball.vz = 0;
      return "splash";
    }
    const nowSpeed = Math.hypot(ball.vx, ball.vz);
    if (Math.hypot(hole.cup[0] - ball.x, hole.cup[1] - ball.z) < CUP_R - 0.03 && nowSpeed < 2.4) {
      ball.x = hole.cup[0]; ball.z = hole.cup[1]; ball.vx = 0; ball.vz = 0;
      return "sunk";
    }
    if (nowSpeed < 0.04 && Math.hypot(...slope(hole, ball.x, ball.z)) * ROLLING_G < FRICTION * 1.5) { ball.vx = 0; ball.vz = 0; return "stopped"; }
  }
  return event;
}

/** Where the ball is in 3D (its centre), including round the loop. */
export function ballPosition(hole: GolfHole, ball: GolfBall): [number, number, number] {
  if (ball.loop > 0 && hole.loop) {
    const a = ball.loop * Math.PI * 2, [lx, lz] = hole.loop, base = feltY(hole, lx, lz) + BALL_R;
    return [lx + loopSide(ball.loop), base + LOOP_R - LOOP_R * Math.cos(a), lz - LOOP_R * Math.sin(a)];
  }
  return [ball.x, feltY(hole, ball.x, ball.z) + BALL_R, ball.z];
}
/** The loop drifts sideways a little as it goes round, so the way out passes the way in. */
export const loopSide = (u: number) => (u - 0.5) * 0.32;
