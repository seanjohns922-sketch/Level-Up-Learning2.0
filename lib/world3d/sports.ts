// The Sports set's games: where each court's goal, ring or target is at each level, where a judged shot
// lands, what it's worth, and the button that plays it. Pure, so it can be
// tested. Units are world metres; targets are in the model's own space (front of the plot is +z).
import { ballAt, flatDirection, type Shot, type Vec3 } from "./basketball";
import type { ShotOutcome } from "./shot-skill";
import type { PremiumHomeLevel } from "./premium-homes";

export const SPORT_KINDS = ["tennis", "soccer", "footy", "netball"] as const;
export type SportKind = (typeof SPORT_KINDS)[number];
type Target = readonly [number, number, number];

/** Where you aim at each level: the goal mouth, the netball ring, the far service court or the hit-up wall. */
export const SPORT_TARGETS: Record<SportKind, Record<PremiumHomeLevel, readonly Target[]>> = {
  tennis: { 1: [[0, 1.5, -4.0]], 2: [[-5, 0.12, 0], [5, 0.12, 0]], 3: [[-5, 0.12, 0], [5, 0.12, 0]], 4: [[-5, 0.12, 0], [5, 0.12, 0]] },
  soccer: { 1: [[0, 0.6, -7.8], [0, 0.6, 7.8]], 2: [[-10.5, 1, 0], [10.5, 1, 0]], 3: [[-12.5, 1, 0], [12.5, 1, 0]], 4: [[-12.5, 1, 0], [12.5, 1, 0]] },
  footy: { 1: [[0, 2, -4.4]], 2: [[0, 3.5, -7.1]], 3: [[0, 3.5, -7.1]], 4: [[0, 3.5, -7.1]] },
  netball: { 1: [[0, 3.05, -2.65]], 2: [[-4.95, 3.05, 0]], 3: [[-10.25, 3.05, 0], [10.25, 3.05, 0]], 4: [[-10.25, 3.05, 0], [10.25, 3.05, 0]] },
};
/** The button each sport shows when you're on it. */
export const SPORT_ACTION: Record<SportKind, string> = { tennis: "SERVE", soccer: "KICK", footy: "KICK", netball: "SHOOT" };

export type SportShot = Shot & { sport: SportKind };
/** What each sport calls an only-just miss, falling short and flying long. */
const MISS_LABELS: Record<SportKind, Record<Exclude<ShotOutcome, "make">, string>> = {
  tennis: { near: "Just out!", short: "Into the net!", long: "Out!" },
  soccer: { near: "Off the post!", short: "Too short!", long: "Over the bar!" },
  footy: { near: "Behind!", short: "Too short!", long: "Out on the full!" },
  netball: { near: "Off the ring!", short: "Too short!", long: "Too long!" },
};
/**
 * Plans a shot from where the explorer stands to a target once the release is judged. In footy an
 * only-just miss is still a behind (one point), wide of the big posts.
 */
export function planSportShot(kind: SportKind, from: Vec3, target: Vec3, outcome: ShotOutcome): SportShot {
  const dir = flatDirection(from, target);
  const behind = kind === "footy" && outcome === "near";
  const at = (along: number, side: number, up: number): Vec3 => [target[0] + dir.x * along + dir.sideX * side, Math.max(0.12, target[1] + up), target[2] + dir.z * along + dir.sideZ * side];
  // Where the ball ends up: in, just wide (a post, the ring, a behind), short of it, or long past it.
  const near = kind === "netball" ? at(0, 0.3, 0.05) : kind === "tennis" ? at(1.2, 0.6, 0) : at(0, behind ? 2.4 : 1.6, kind === "soccer" ? 0 : -0.4);
  const to = outcome === "make" ? at(0, 0, 0) : outcome === "near" ? near : outcome === "short" ? at(-Math.min(3, dir.distance * 0.3), 0, -target[1]) : at(2.5, 0, 0.8);
  const bounce: readonly [number, number] = outcome === "make" ? [dir.x * 0.6, dir.z * 0.6] : outcome === "near" ? [dir.sideX * 1.2, dir.sideZ * 1.2] : outcome === "short" ? [dir.x * 1.2, dir.z * 1.2] : [dir.x * 2, dir.z * 2];
  const points = outcome === "make" ? (kind === "footy" ? 6 : 1) : behind ? 1 : 0;
  const label = outcome === "make" ? (kind === "tennis" ? "ACE!" : "GOAL!") : MISS_LABELS[kind][outcome];
  return { from, to, outcome, makes: outcome === "make" || behind, points, label, bounce, duration: 0.6 + dir.distance * 0.045, sport: kind };
}
/** Where the ball is part-way through a sport shot: kicks fly lower than lobs. */
export function sportBallAt(shot: SportShot, t: number): [number, number, number] {
  const [x, y, z] = ballAt(shot, t);
  if (shot.sport === "netball") return [x, y, z];
  const k = Math.max(0, Math.min(1, t));
  const peak = 1.6 + Math.hypot(shot.to[0] - shot.from[0], shot.to[2] - shot.from[2]) * 0.18;
  const lower = shot.sport === "tennis" ? 0.35 : 0.55;
  return [x, y - 4 * peak * k * (1 - k) * (1 - lower), z];
}

/** Picks what to aim at: the nearest goal or ring, but in tennis the court on the far side of the net. */
export function chooseTarget(kind: SportKind, x: number, z: number, targets: readonly Target[]) {
  let best: Target | null = null, bestDistance = kind === "tennis" ? -Infinity : Infinity;
  for (const target of targets) {
    const distance = Math.hypot(target[0] - x, target[2] - z);
    if (kind === "tennis" ? distance > bestDistance : distance < bestDistance) { best = target; bestDistance = distance; }
  }
  return best;
}

/** A placed court's targets in world space, around its centre and turned by its rotation. */
export function sportInWorld(kind: SportKind, level: PremiumHomeLevel, centre: readonly [number, number], rotation: number, plot: readonly [number, number]) {
  const a = (rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const toWorld = ([tx, ty, tz]: Target): [number, number, number] => [centre[0] + tx * cos + tz * sin, ty, centre[1] - tx * sin + tz * cos];
  return { x: centre[0], z: centre[1], targets: SPORT_TARGETS[kind][level].map(toWorld), reach: Math.hypot(plot[0], plot[1]) / 2 + 1 };
}
