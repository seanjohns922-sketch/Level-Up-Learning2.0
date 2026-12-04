/**
 * The arrival flyover for the realm worlds: a high shot of the realm's layout, a slow drift,
 * then a swoop down to the camera behind the explorer. Pure maths and rules, so they can be tested.
 */

export type ArrivalPoint = readonly [number, number, number];
export type ArrivalBounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export type ArrivalOverview = { position: ArrivalPoint; target: ArrivalPoint };

/** Seconds spent drifting over the realm, then swooping down to the explorer. */
export const ARRIVAL_HOLD_S = 3;
export const ARRIVAL_SWOOP_S = 2.6;
/** A tap skips to a quick swoop of this length; a straight cut stalls while the street-level view first draws. */
export const ARRIVAL_RUSH_S = 0.8;

/** The flyover clock after `delta` more seconds; once rushed it jumps to the swoop and plays it fast. */
export function advanceArrival(elapsed: number, delta: number, rushed: boolean) {
  if (!rushed) return elapsed + delta;
  return Math.max(elapsed, ARRIVAL_HOLD_S) + delta * (ARRIVAL_SWOOP_S / ARRIVAL_RUSH_S);
}
/** How far the high shot turns about its target while it drifts (radians). */
const ARRIVAL_DRIFT = 0.18;

export const arrivalSeenKey = (realmId: string, level: string) => `reliq:realm-arrival:v1:${realmId}:${level}`;

/**
 * Whether the flyover plays on this visit: once per realm and level on a device, never on the
 * way back from a lesson, never for students who ask for less motion. `?arrival=1` forces it.
 */
export function shouldPlayArrival({ forced, returning, reducedMotion, seen }: { forced: boolean; returning: boolean; reducedMotion: boolean; seen: boolean }) {
  if (forced) return true;
  return !returning && !reducedMotion && !seen;
}

/**
 * The high shot: above and behind the explorer's spawn, looking out over the way to the realm's
 * landmark, so the student sees where they are heading. Sized from the walkable area.
 */
export function arrivalOverview(spawn: ArrivalPoint, landmark: ArrivalPoint, bounds: ArrivalBounds): ArrivalOverview {
  const dx = landmark[0] - spawn[0], dz = landmark[2] - spawn[2];
  const distance = Math.hypot(dx, dz) || 1;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const back = span * 0.2, height = Math.min(Math.max(span * 0.4, 30), 160);
  return {
    position: [spawn[0] - (dx / distance) * back, spawn[1] + height, spawn[2] - (dz / distance) * back],
    target: [spawn[0] + dx * 0.55, 0, spawn[2] + dz * 0.55],
  };
}

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

function driftedPosition(overview: ArrivalOverview, angle: number): [number, number, number] {
  const [px, py, pz] = overview.position, [tx, , tz] = overview.target;
  const ox = px - tx, oz = pz - tz, cos = Math.cos(angle), sin = Math.sin(angle);
  return [tx + ox * cos - oz * sin, py, tz + ox * sin + oz * cos];
}

/**
 * The shot at `elapsed` seconds, written over `follow` (the normal camera position and aim).
 * Returns true once the swoop has landed exactly on the normal camera.
 */
export function arrivalShot(
  overview: ArrivalOverview,
  elapsed: number,
  follow: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } },
): boolean {
  const drift = Math.min(elapsed / ARRIVAL_HOLD_S, 1);
  const from = driftedPosition(overview, ARRIVAL_DRIFT * smootherstep(drift));
  const swoop = elapsed >= ARRIVAL_HOLD_S + ARRIVAL_SWOOP_S ? 1 : smootherstep(Math.max((elapsed - ARRIVAL_HOLD_S) / ARRIVAL_SWOOP_S, 0));
  const mix = (a: number, b: number, k = swoop) => a + (b - a) * k;
  // The camera crosses over at height first and drops in behind the explorer last, so the swoop
  // comes down over the path instead of cutting through trees and cliffs on a straight line.
  const descend = swoop * swoop;
  const { position, target } = follow;
  position.x = mix(from[0], position.x); position.y = mix(from[1], position.y, descend); position.z = mix(from[2], position.z);
  target.x = mix(overview.target[0], target.x); target.y = mix(overview.target[1], target.y); target.z = mix(overview.target[2], target.z);
  return swoop >= 1;
}
