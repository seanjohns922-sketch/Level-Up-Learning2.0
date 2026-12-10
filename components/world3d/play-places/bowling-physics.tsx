// Bowling (play places mockup): the lane's physics and the scoring, as plain code. The lane runs along
// -z from the foul line at z = 0; pins are discs on the deck that topple when hit hard enough, and a
// toppling pin reaches out and knocks its neighbours. Simple, quick, and believable enough for a game.

export const LANE_W = 1.8;
export const GUTTER_W = 0.34;
export const HEAD_PIN_Z = -12.4;
export const DECK_END_Z = -14.0;
export const PIT_Z = -14.4;
export const BALL_R = 0.2;
export const PIN_R = 0.13;
export const PIN_H = 0.64;
export const PIN_GAP = 0.48;
/** How far a falling pin's middle swings out from its base, at full tilt. */
const PIN_REACH = 0.3;
const BALL_MASS = 5, PIN_MASS = 1;
const STEP = 1 / 240;

export type PinState = "up" | "falling" | "down" | "gone";
export type Pin = { x: number; z: number; vx: number; vz: number; state: PinState; tilt: number; fallX: number; fallZ: number; lift: number };
export type LaneBall = { x: number; z: number; vx: number; vz: number; gutter: boolean; gone: boolean };

/** Pin spots in a triangle, head pin nearest the bowler: 3 rows (6 skittles) or 4 rows (10 pins). */
export function pinSpots(rows: 3 | 4): [number, number][] {
  const spots: [number, number][] = [];
  for (let row = 0; row < rows; row++) for (let i = 0; i <= row; i++) spots.push([(i - row / 2) * PIN_GAP, HEAD_PIN_Z - row * PIN_GAP * 0.866]);
  return spots;
}

export function rackPins(rows: 3 | 4): Pin[] {
  return pinSpots(rows).map(([x, z]) => ({ x, z, vx: 0, vz: 0, state: "up", tilt: 0, fallX: 0, fallZ: -1, lift: 0 }));
}

/** Where a pin's body is for knocking into things: its base, or out along its fall while it topples. */
function reach(pin: Pin): [number, number] {
  return [pin.x + pin.fallX * PIN_REACH * pin.tilt, pin.z + pin.fallZ * PIN_REACH * pin.tilt];
}

function knock(pin: Pin) {
  if (pin.state !== "up") return;
  const speed = Math.hypot(pin.vx, pin.vz);
  if (speed < 0.35) return;
  pin.state = "falling";
  pin.fallX = pin.vx / speed; pin.fallZ = pin.vz / speed;
}

/** One elastic knock between two round bodies; returns true if they touched. */
function collide(a: { vx: number; vz: number }, ax: number, az: number, am: number, b: { vx: number; vz: number }, bx: number, bz: number, bm: number, reachSum: number, bounce: number, push: (nx: number, nz: number, overlap: number) => void) {
  let nx = bx - ax, nz = bz - az;
  const d = Math.hypot(nx, nz);
  if (d >= reachSum || d < 1e-6) return false;
  nx /= d; nz /= d;
  push(nx, nz, reachSum - d);
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return true;
  const j = ((1 + bounce) * closing) / (1 / am + 1 / bm);
  a.vx -= (j / am) * nx; a.vz -= (j / am) * nz;
  b.vx += (j / bm) * nx; b.vz += (j / bm) * nz;
  // A little sideways scatter, as real pins never fly quite true.
  const scatter = (Math.random() - 0.5) * 0.3 * (j / bm);
  b.vx += -nz * scatter; b.vz += nx * scatter;
  return true;
}

/** Moves the ball and pins on by `delta` seconds. With bumpers the ball can't fall in the gutter. */
export function stepLane(ball: LaneBall, pins: Pin[], delta: number, bumpers: boolean) {
  const steps = Math.max(1, Math.ceil(delta / STEP)), dt = delta / steps;
  for (let s = 0; s < steps; s++) {
    if (!ball.gone) {
      ball.vz += 0.12 * dt; // a little lane friction
      ball.x += ball.vx * dt; ball.z += ball.vz * dt;
      const edge = LANE_W / 2 - BALL_R;
      if (!ball.gutter && Math.abs(ball.x) > edge) {
        if (bumpers) { ball.x = Math.sign(ball.x) * edge; ball.vx = -ball.vx * 0.6; }
        else if (Math.abs(ball.x) > LANE_W / 2 - 0.04) { ball.gutter = true; ball.vx = 0; ball.x = Math.sign(ball.x) * (LANE_W / 2 + GUTTER_W / 2); }
      }
      if (ball.z < PIT_Z - 0.3) ball.gone = true;
      if (!ball.gutter) for (const pin of pins) {
        if (pin.state === "gone" || pin.lift > 0) continue;
        const [px, pz] = reach(pin);
        collide(ball, ball.x, ball.z, BALL_MASS, pin, px, pz, PIN_MASS, BALL_R + PIN_R, 0.7, (nx, nz, overlap) => { pin.x += nx * overlap; pin.z += nz * overlap; });
        knock(pin);
      }
    }
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i];
      if (a.state === "gone" || a.lift > 0) continue;
      for (let j = i + 1; j < pins.length; j++) {
        const b = pins[j];
        if (b.state === "gone" || b.lift > 0 || (a.state === "down" && b.state === "down")) continue;
        const [ax, az] = reach(a), [bx, bz] = reach(b);
        collide(a, ax, az, PIN_MASS, b, bx, bz, PIN_MASS, PIN_R * 2, 0.6, (nx, nz, overlap) => { a.x -= nx * overlap * 0.5; a.z -= nz * overlap * 0.5; b.x += nx * overlap * 0.5; b.z += nz * overlap * 0.5; });
        knock(a); knock(b);
      }
    }
    for (const pin of pins) {
      if (pin.state === "gone" || pin.lift > 0) continue;
      const speed = Math.hypot(pin.vx, pin.vz);
      if (speed > 0) { const slow = Math.max(0, speed - 2.6 * dt) / speed; pin.vx *= slow; pin.vz *= slow; }
      pin.x += pin.vx * dt; pin.z += pin.vz * dt;
      if (pin.state === "falling") { pin.tilt = Math.min(1, pin.tilt + dt / 0.32); if (pin.tilt >= 1) pin.state = "down"; }
      // Off the deck: into the gutter or the pit.
      if (Math.abs(pin.x) > LANE_W / 2 + 0.08 || pin.z < PIT_Z) { pin.state = "gone"; pin.tilt = 1; }
    }
  }
}

/** True once the ball has gone and every pin has stopped. */
export function laneSettled(ball: LaneBall, pins: readonly Pin[]) {
  return ball.gone && pins.every((pin) => pin.state === "gone" || pin.state === "up" || (pin.state === "down" && Math.hypot(pin.vx, pin.vz) < 0.05));
}
export const standing = (pins: readonly Pin[]) => pins.filter((pin) => pin.state === "up").length;

/* ───────── Scoring (a short game: the last frame earns bonus balls, as the tenth does) ───────── */
export type Turn = { frame: number; ball: number; freshRack: boolean } | null;

/** Which frame and ball come next after these rolls, and whether the pins are all set up again. */
export function nextTurn(rolls: readonly number[], frames: number, full: number): Turn {
  let frame = 0, i = 0;
  while (frame < frames - 1) {
    if (i >= rolls.length) return { frame, ball: 0, freshRack: true };
    if (rolls[i] === full) { i += 1; frame += 1; continue; }
    if (i + 1 >= rolls.length) return { frame, ball: 1, freshRack: false };
    i += 2; frame += 1;
  }
  const last = rolls.slice(i);
  if (last.length === 0) return { frame, ball: 0, freshRack: true };
  if (last.length === 1) return { frame, ball: 1, freshRack: last[0] === full };
  if (last.length === 2) {
    if (last[0] === full) return { frame, ball: 2, freshRack: last[1] === full };
    if (last[0] + last[1] === full) return { frame, ball: 2, freshRack: true };
    return null;
  }
  return null;
}

/** Marks for each frame ("X", "7/", "8-", "") and the running total. */
export function scoreCard(rolls: readonly number[], frames: number, full: number) {
  const marks: string[] = [];
  let total = 0, i = 0;
  const digit = (n: number) => (n === 0 ? "-" : String(n));
  for (let frame = 0; frame < frames; frame++) {
    if (i >= rolls.length) { marks.push(""); continue; }
    const last = frame === frames - 1;
    if (!last) {
      if (rolls[i] === full) { marks.push("X"); total += full + (rolls[i + 1] ?? 0) + (rolls[i + 2] ?? 0); i += 1; continue; }
      const a = rolls[i], b = rolls[i + 1];
      if (b === undefined) { marks.push(digit(a)); total += a; i += 1; continue; }
      if (a + b === full) { marks.push(`${digit(a)}/`); total += full + (rolls[i + 2] ?? 0); }
      else { marks.push(`${digit(a)}${digit(b)}`); total += a + b; }
      i += 2;
      continue;
    }
    const rest = rolls.slice(i);
    let mark = "";
    rest.forEach((n, k) => {
      const previous = rest[k - 1];
      if (n === full && (k === 0 || previous === full || (k === 2 && rest[0] + rest[1] === full))) mark += "X";
      else if (k > 0 && previous !== full && previous + n === full && !(k === 2 && rest[0] + rest[1] === full)) mark += "/";
      else mark += digit(n);
    });
    marks.push(mark);
    total += rest.reduce((sum, n) => sum + n, 0);
  }
  return { marks, total };
}
