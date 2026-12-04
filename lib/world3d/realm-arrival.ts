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

/** How a camera intro plays: a hold, then a move, which a tap rushes through in ARRIVAL_RUSH_S. */
export type ArrivalTiming = { hold: number; move: number };
export const ARRIVAL_TIMING: ArrivalTiming = { hold: ARRIVAL_HOLD_S, move: ARRIVAL_SWOOP_S };

/** The intro's clock after `delta` more seconds; once rushed it jumps past the hold and plays the move fast. */
export function advanceArrival(elapsed: number, delta: number, rushed: boolean, timing: ArrivalTiming = ARRIVAL_TIMING) {
  if (!rushed) return elapsed + delta;
  return Math.max(elapsed, timing.hold) + delta * Math.max(1, timing.move / ARRIVAL_RUSH_S);
}

/**
 * Back from a lesson: the camera opens looking at the gate the explorer just came out of, holds a
 * moment, then turns round them to the normal view behind, facing the way to the next goal.
 */
export const RETURN_TURN: ArrivalTiming = { hold: 0.8, move: 1.1 };

/** Whether the back-from-lesson turn plays: only on a return (never a first arrival), never for less motion. */
export function shouldPlayReturnTurn({ returning, reducedMotion }: { returning: boolean; reducedMotion: boolean }) {
  return returning && !reducedMotion;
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
export function arrivalShot(overview: ArrivalOverview, elapsed: number, follow: ArrivalFollow): boolean {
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

/** Where a camera intro is: the normal camera's position and aim, and how to keep a position clear of walls and ground. */
export type ArrivalFollow = {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  /** Pulls a camera position in towards the explorer until nothing stands between them. */
  keepClear?: (position: { x: number; y: number; z: number }) => void;
};

/** How high above the gate's foot the opening shot looks. */
const RETURN_GATE_LOOK_H = 3;
/** The opening shot stands back at least this share of the normal camera distance. */
const RETURN_OPEN_REACH = 0.4;

/**
 * The back-from-lesson turn at `elapsed` seconds, written over `follow`. It swings round the
 * explorer at the normal camera's distance and height: from the side facing `gate` (so the gate
 * fills the view past them) to the normal camera behind. Every frame is kept clear of walls.
 * Returns true once it has landed exactly on the normal camera.
 */
export function returnTurnShot(gate: ArrivalPoint, elapsed: number, follow: ArrivalFollow): boolean {
  const k = elapsed >= RETURN_TURN.hold + RETURN_TURN.move ? 1 : smootherstep(Math.max((elapsed - RETURN_TURN.hold) / RETURN_TURN.move, 0));
  if (k >= 1) return true;
  const { position, target } = follow;
  const px = target.x, pz = target.z;
  const endAngle = Math.atan2(position.z - pz, position.x - px), radius = Math.hypot(position.x - px, position.z - pz);
  const startAngle = Math.atan2(pz - gate[2], px - gate[0]);
  const turn = Math.atan2(Math.sin(endAngle - startAngle), Math.cos(endAngle - startAngle));
  // Opening straight across from the gate, unless something there would pull the camera right up to
  // the explorer: then it opens as far round the turn as it must to stand back far enough.
  const at = (share: number) => {
    const angle = startAngle + turn * share, y = position.y;
    const probe = { x: px + Math.cos(angle) * radius, y, z: pz + Math.sin(angle) * radius };
    follow.keepClear?.(probe);
    return probe;
  };
  let opening = 0;
  while (opening < 1 && Math.hypot(at(opening).x - px, at(opening).z - pz) < radius * RETURN_OPEN_REACH) opening = Math.min(1, opening + 0.1);
  const placed = at(opening + (1 - opening) * k);
  position.x = placed.x; position.y = placed.y; position.z = placed.z;
  target.x = gate[0] + (target.x - gate[0]) * k; target.y = gate[1] + RETURN_GATE_LOOK_H + (target.y - gate[1] - RETURN_GATE_LOOK_H) * k; target.z = gate[2] + (target.z - gate[2]) * k;
  return false;
}
