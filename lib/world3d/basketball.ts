// The basketball court's shooting game: where the hoops are at each level, where a judged shot lands,
// the arc the ball flies, the Around the World spots and the Driveway Hoop's rim. Pure, so it can be tested. Units are world metres.
import { PREMIUM_HOME_SPECS, type PremiumHomeLevel } from "./premium-homes";
import type { ShotOutcome } from "./shot-skill";

/** The court is modelled at real size (a 3.05 m rim) and drawn bigger in the hub to match the explorer. */
export const COURT_SCALE = PREMIUM_HOME_SPECS.basketball.scale ?? 1;
/** Rim height in the court model; in the hub it is RIM_HEIGHT x COURT_SCALE. */
export const RIM_HEIGHT = 3.05;
/** The three-point line on our kid-sized court. */
export const THREE_POINT_RADIUS = 3.6;
/** Hoops in the court's own space (front of the plot is +z); the rim sits this far out from the backboard. */
export const HOOPS: Record<PremiumHomeLevel, readonly (readonly [number, number])[]> = {
  1: [[0, -2.2]],
  2: [[0, -3.6]],
  3: [[0, -5.6], [0, 5.6]],
  4: [[0, -5.6], [0, 5.6]],
};
/** The playing surface at each level, in the court's own space: centre (along z), width and depth. */
export const COURT_AREA: Record<PremiumHomeLevel, { z: number; w: number; d: number }> = {
  1: { z: -1, w: 8, d: 6.8 },
  2: { z: -0.6, w: 8.6, d: 8.6 },
  3: { z: 0, w: 8.6, d: 13.6 },
  4: { z: 0, w: 8.6, d: 13.6 },
};
/** The Shoot button shows anywhere on the playing surface, plus a step off it. */
export const courtReach = (level: PremiumHomeLevel) => Math.hypot(COURT_AREA[level].w, COURT_AREA[level].d) / 2 + 1;

/** Two points, or three from outside the three-point line. */
export const shotPoints = (distance: number) => (distance > THREE_POINT_RADIUS ? 3 : 2);

export type Vec3 = readonly [number, number, number];
/**
 * A shot in flight: from the explorer's hands to where the ball meets the target (or the rim, the
 * backboard or the floor on a miss), then `bounce`: how far it rolls or rebounds along the ground after.
 */
export type Shot = { from: Vec3; to: Vec3; outcome: ShotOutcome; makes: boolean; points: number; label: string; duration: number; bounce: readonly [number, number] };

/** The flat direction from one spot to another, and the direction square to it (its left). */
export function flatDirection(from: Vec3, to: Vec3) {
  const dx = to[0] - from[0], dz = to[2] - from[2], length = Math.hypot(dx, dz) || 1;
  return { x: dx / length, z: dz / length, sideX: -dz / length, sideZ: dx / length, distance: Math.hypot(dx, dz) };
}

/**
 * Plans a shot from the explorer's hands at a hoop's rim (world space) once the release is judged.
 * `scale` is how much bigger than real size the hoop is drawn (COURT_SCALE on the court, 1 for the
 * Driveway Hoop): threes are counted, and misses placed round the rim, as on a real-size hoop.
 */
export function planShot(from: Vec3, hoop: Vec3, outcome: ShotOutcome, scale = 1): Shot {
  const dir = flatDirection(from, hoop);
  const points = outcome === "make" ? shotPoints(dir.distance / scale) : 0;
  const at = (along: number, side: number, up: number): Vec3 => [hoop[0] + (dir.x * along + dir.sideX * side) * scale, hoop[1] + up * scale, hoop[2] + (dir.z * along + dir.sideZ * side) * scale];
  const flight = {
    // In: through the middle of the rim and straight down the net.
    make: { to: at(0, 0, 0), bounce: [0, 0] as const, label: points === 3 ? "THREE!" : "SWISH!" },
    // Only just: clangs off the side of the rim and away.
    near: { to: at(0, 0.3, 0.05), bounce: [dir.sideX * 1.4 - dir.x * 0.4, dir.sideZ * 1.4 - dir.z * 0.4] as const, label: "Off the rim!" },
    // Not enough power: drops in front of the hoop and rolls on.
    short: { to: at(-0.9, 0, -0.7), bounce: [dir.x * 0.7, dir.z * 0.7] as const, label: "Too short!" },
    // Too much: hits the backboard and comes back out.
    long: { to: at(0.42, 0, 0.45), bounce: [-dir.x * 1.6, -dir.z * 1.6] as const, label: "Too long!" },
  }[outcome];
  return { from, ...flight, outcome, makes: outcome === "make", points, duration: 0.7 + dir.distance * 0.06 };
}
/** Where the ball is part-way through a shot (t from 0 to 1): a straight line plus a high arc. */
export function ballAt(shot: Shot, t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  const peak = 1.6 + Math.hypot(shot.to[0] - shot.from[0], shot.to[2] - shot.from[2]) * 0.18;
  return [
    shot.from[0] + (shot.to[0] - shot.from[0]) * k,
    shot.from[1] + (shot.to[1] - shot.from[1]) * k + 4 * peak * k * (1 - k),
    shot.from[2] + (shot.to[2] - shot.from[2]) * k,
  ];
}
/** A placed court's centre and hoops in world space. The model is turned by +rotation about y. */
export function courtInWorld(placement: { gridX: number; gridZ: number; rotation: number }, level: PremiumHomeLevel, cellSize: number) {
  const x = placement.gridX * cellSize, z = placement.gridZ * cellSize, a = (placement.rotation * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const toWorld = (hx: number, hz: number): [number, number] => [x + (hx * cos + hz * sin) * COURT_SCALE, z + (-hx * sin + hz * cos) * COURT_SCALE];
  const [cx, cz] = toWorld(0, COURT_AREA[level].z);
  // Around the World circles the first hoop; it faces the court's middle (+z for a hoop at the far end).
  const [hx, hz] = HOOPS[level][0], facing = hz < 0 ? 1 : -1;
  const spots = AROUND_THE_WORLD.angles.map((angle) => toWorld(hx + Math.sin(angle) * AROUND_THE_WORLD.radius, hz + facing * Math.cos(angle) * AROUND_THE_WORLD.radius));
  return { x: cx, z: cz, hoops: HOOPS[level].map(([hx, hz]) => toWorld(hx, hz)), reach: courtReach(level) * COURT_SCALE, spots };
}

/**
 * Around the World: five spots in an arc round the hoop, shot in order against the clock. Radius and
 * ring size are on the real-size court (inside every level's surface, the driveway pad included).
 */
export const AROUND_THE_WORLD = {
  angles: [-1.25, -0.62, 0, 0.62, 1.25],
  radius: 2.7,
  /** How close to a spot's centre you must stand for it to count (court metres). */
  ring: 0.85,
  seconds: 60,
} as const;
/** The ring's radius in the hub. */
export const AROUND_THE_WORLD_RING = AROUND_THE_WORLD.ring * COURT_SCALE;

/**
 * The Driveway Hoop (Street set, a 1 x 2 plot): one ring on a pole. Its rim in the model's own space, in
 * world metres (the model is drawn at real size); StreetItems.tsx draws the pole and ring to match.
 */
export const DRIVEWAY_HOOP = { rim: [0, 3.05, -0.85] as const, reach: 4.6 };
/** A placed Driveway Hoop's rim in world space, from the plot's centre and turn. */
export function drivewayHoopInWorld(centre: readonly [number, number], rotation: number): Vec3 {
  const a = (rotation * Math.PI) / 180, [rx, ry, rz] = DRIVEWAY_HOOP.rim;
  return [centre[0] + rx * Math.cos(a) + rz * Math.sin(a), ry, centre[1] - rx * Math.sin(a) + rz * Math.cos(a)];
}
