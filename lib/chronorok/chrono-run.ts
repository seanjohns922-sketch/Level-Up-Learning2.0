/** Chrono Run rules: running along an eight-sided tunnel, jumping the gaps. Pure maths, no rendering.
 *
 *  The run moves in fixed steps of RUN_STEP seconds (like Relic Rider), whatever the screen's frame rate.
 *  A gap is a gap: step onto a missing tile without jumping and you fall. There's a moment's grace
 *  (COYOTE) to still jump after the edge, but once you're over a hole the fall is decided, even if a
 *  tile comes back under you before you've dropped far (at speed you'd otherwise skim straight over). */

export const SIDES = 8;
export const ROW = 2.4; // metres per tile row
export const FACE = (Math.PI * 2) / SIDES;
export const START_SPEED = 15;
/** Top speed, metres a second. Was 36: a gap shows clearly (about 8 px deep on an iPad) 16 m ahead, so at
 *  26 m/s there are 0.62 s to react to it (0.44 s at 36). */
export const MAX_SPEED = 26;
/** Speed gained each second, as before: the first 34 s are unchanged, then the run holds MAX_SPEED. */
export const ACCELERATION = 0.32;
export const GRAVITY = -40;
export const JUMP = 13.5;
export const TURN = 2.7; // radians per second
/** Seconds after running off an edge in which a jump still counts. */
export const COYOTE = 0.1;
/** Landing from a jump, how far below the floor the runner may be and still catch a tile's edge. */
const LIP = 0.15;
/** How far the runner falls before the run is over. */
const FALL_OUT = 7;

/** The run moves on in fixed steps of this many seconds (8 a frame on a 15 Hz device, 1 at 120 Hz). */
export const RUN_STEP = 1 / 120;
/** The most time one frame may move the run on: a slower frame slows the game down rather than
 *  leaping it forward (as before). */
export const RUN_MAX_FRAME = 1 / 30;

export type RowOfTiles = boolean[];
export type Level = (index: number) => RowOfTiles;

/** Rows are generated in order so there is always a way through: a "safe lane" wanders around the
 *  tunnel, and every so often a whole row drops away (jump it). `seed` for tests; random otherwise. */
export function makeLevel(seed = Math.floor(Math.random() * 2147483646) + 1): Level {
  const rows: RowOfTiles[] = [];
  let safe = 0;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return function row(index: number) {
    while (rows.length <= index) {
      const n = rows.length;
      const tiles = new Array<boolean>(SIDES).fill(true);
      if (n > 24) {
        const level = Math.min(1, n / 900);
        // Missing tiles: 6% early, rising to 30%. Every hole now counts, so this is lighter than when single holes
        // could be skimmed over (a good runner reaches about 590 m).
        const gapChance = 0.06 + level * 0.24;
        for (let k = 0; k < SIDES; k += 1) if (rand() < gapChance) tiles[k] = false;
        if (rand() < 0.18) safe = (safe + (rand() < 0.5 ? 1 : -1) + SIDES) % SIDES;
        tiles[safe] = true;
        // A full gap to jump: one row early on, up to two later, never twice in a row.
        const previousWasGap = rows[n - 1]?.every((t) => !t) ?? false;
        if (n > 40 && !previousWasGap && rand() < 0.035 + level * 0.05) {
          tiles.fill(false);
          rows.push(tiles);
          if (level > 0.4 && rand() < 0.5) rows.push(new Array<boolean>(SIDES).fill(false));
          continue;
        }
      }
      rows.push(tiles);
    }
    return rows[index];
  };
}

export type Run = {
  z: number; // distance travelled (metres, positive)
  angle: number; // where around the tunnel the runner is (0 = bottom)
  height: number; // above the floor, toward the centre
  vy: number;
  speed: number;
  airborne: boolean; // in a jump
  overHole: number; // seconds since running onto a missing tile without jumping (-1: not over one)
  falling: boolean; // through a gap: the run is about to end
  over: boolean;
  steps: number; // fixed steps run so far
  carry: number; // frame time not yet stepped
};
export type RunInput = { left: boolean; right: boolean; jump: boolean };
/** What the run did, for the effects (looks and sounds only). */
export type RunEvent = { kind: "jump" } | { kind: "land"; drop: number; close: boolean; big: boolean } | { kind: "fall" };

export const newRun = (): Run => ({ z: 0, angle: 0, height: 0, vy: 0, speed: START_SPEED, airborne: false, overHole: -1, falling: false, over: false, steps: 0, carry: 0 });

/** Which face of the tunnel is under the runner, 0 to SIDES - 1. */
export const faceOf = (angle: number) => ((Math.round(angle / FACE) % SIDES) + SIDES) % SIDES;
/** Which row the runner is on. */
export const rowOf = (z: number) => Math.floor((z + ROW / 2) / ROW);

/** One fixed step. A queued jump is used (and cleared) only if the runner may jump now. */
export function stepRun(run: Run, row: Level, input: RunInput, onEvent?: (event: RunEvent) => void) {
  if (run.over) return;
  const dt = RUN_STEP;
  run.speed = Math.min(MAX_SPEED, run.speed + dt * ACCELERATION);
  run.z += run.speed * dt;
  if (input.left) run.angle -= TURN * dt;
  if (input.right) run.angle += TURN * dt;
  const index = rowOf(run.z), face = faceOf(run.angle);
  const under = row(index)[face];

  if (!run.airborne && !run.falling) {
    // On the floor: a hole under you starts the grace; it isn't undone by a tile coming back.
    if (!under && run.overHole < 0) run.overHole = 0;
    if (input.jump && (under || run.overHole < COYOTE)) {
      input.jump = false;
      run.vy = JUMP; run.airborne = true; run.overHole = -1;
      onEvent?.({ kind: "jump" });
    } else if (run.overHole >= 0) {
      run.overHole += dt;
      if (run.overHole >= COYOTE) { run.falling = true; onEvent?.({ kind: "fall" }); }
    }
  }

  if (run.airborne || run.falling) {
    run.vy += GRAVITY * dt;
    run.height += run.vy * dt;
  }
  if (run.airborne && run.height <= 0) {
    if (under) {
      // A landing: close if it was just past the edge of a hole; big if it cleared a whole missing row.
      const intoTile = run.z + ROW / 2 - index * ROW;
      const behind = index > 0 ? row(index - 1) : null;
      onEvent?.({ kind: "land", drop: -run.vy, close: Boolean(behind && !behind[face] && intoTile < 0.6), big: Boolean(behind?.every((t) => !t) || (index > 1 && row(index - 2).every((t) => !t))) });
      run.airborne = false; run.height = 0; run.vy = 0; run.overHole = -1;
    } else if (run.height < -LIP) {
      run.airborne = false; run.falling = true;
      onEvent?.({ kind: "fall" });
    }
  }
  if (run.falling && run.height < -FALL_OUT) run.over = true;
  run.steps += 1;
}

/** Moves the run on by a frame of `frameSeconds` in whole fixed steps (time left over carries to the
 *  next frame). Stops at the end of the run. A jump request is cleared once a frame has stepped,
 *  used or not, so a press is a press, not a held key. */
export function advanceRun(run: Run, row: Level, input: RunInput, frameSeconds: number, onEvent?: (event: RunEvent) => void) {
  run.carry += Math.min(Math.max(0, frameSeconds), RUN_MAX_FRAME);
  let ran = 0;
  while (run.carry >= RUN_STEP && !run.over) {
    stepRun(run, row, input, onEvent);
    run.carry -= RUN_STEP;
    ran += 1;
  }
  // A frame too short for a step (a fast screen) keeps the press for the next one.
  if (ran) input.jump = false;
}
