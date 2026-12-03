/** Turns (radians) tried, smallest first, when the straight step is blocked; each step is shortened by how far it turns. */
const TURNS = [Math.PI / 6, Math.PI / 3];
/** Share of the step kept by a sidestep (a quarter turn), which carries the explorer round a post met head-on. */
const SIDESTEP_SHARE = 0.4;

export type GlideSide = 1 | -1;
export type Glide = { x: number; z: number; side: GlideSide | null };

/**
 * Where one walking step lands, gliding round whatever is in the way. Tries the straight step,
 * then the step turned a little to either side, then a slower sidestep, so the explorer slides
 * along walls and round posts and fountains.
 *
 * `side` is the side the last glide took: trying it first keeps the explorer sliding one way
 * instead of flicking left and right in a corner (which looks like walking on the spot).
 * Returns null when every way on is blocked: the explorer should stand still.
 */
export function glideStep(
  x: number,
  z: number,
  dx: number,
  dz: number,
  canStandAt: (x: number, z: number) => boolean,
  side: GlideSide | null = null,
): Glide | null {
  // Already somewhere solid (a spawn or teleport that landed inside something): let them walk out.
  if (canStandAt(x + dx, z + dz) || !canStandAt(x, z)) return { x: x + dx, z: z + dz, side: null };
  const sides: GlideSide[] = side === -1 ? [-1, 1] : [1, -1];
  const tries = [...TURNS.flatMap((turn) => sides.map((s) => ({ turn: turn * s, share: Math.cos(turn), side: s }))),
    ...sides.map((s) => ({ turn: (Math.PI / 2) * s, share: SIDESTEP_SHARE, side: s }))];
  for (const attempt of tries) {
    const cos = Math.cos(attempt.turn), sin = Math.sin(attempt.turn);
    const tx = (dx * cos - dz * sin) * attempt.share;
    const tz = (dx * sin + dz * cos) * attempt.share;
    if (canStandAt(x + tx, z + tz)) return { x: x + tx, z: z + tz, side: attempt.side };
  }
  return null;
}
