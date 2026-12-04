/**
 * Where everything stands in the Chronorok hall, and the ground the explorer walks on: the plaza, the
 * roads and their low walls, the spire's tiers, and each portal's raised platform with its stairs.
 * Pure maths, shared by the 3D scene (which builds the stone from it) and the player (which walks on it),
 * so the stairs you see are the stairs you climb, and it can be tested without a browser.
 */

export type ChronorokPortalId = "arena" | "rift" | "cave" | "rune";
type Point = [number, number, number];

export const CHRONOROK_PORTALS: Record<ChronorokPortalId, { position: Point; color: string; game: string; place: string }> = {
  arena: { position: [-40, 0, -4], color: "#ffc94a", game: "Relic Rider", place: "The Arena Gate" },
  rift: { position: [-25, 0, -32], color: "#7ff0ff", game: "Chrono Run", place: "The Rift Portal" },
  cave: { position: [25, 0, -32], color: "#ff9a5a", game: "Time Slope", place: "The Ember Cave" },
  rune: { position: [40, 0, -4], color: "#c79bff", game: "Rune Blocks", place: "The Rune Gate" },
};
export const CHRONOROK_PORTAL_IDS = Object.keys(CHRONOROK_PORTALS) as ChronorokPortalId[];
export const CHRONOROK_SPIRE: Point = [0, 0, -50];
export const CHRONOROK_SPAWN: Point = [0, 0.75, 14];
export const CHRONOROK_ROAM = { centerZ: -14, radiusX: 52, radiusZ: 50 };
export const CHRONOROK_BOUNDS = { minX: -55, maxX: 55, minZ: -62, maxZ: 40 };

/** Each portal is turned to face the plaza (the world's centre). */
export function facePlaza(position: Point) {
  return Math.atan2(-position[0], -position[2]);
}

/**
 * A portal's own frame: x across the portal, z out of its front toward the plaza, in metres.
 * The platform, stairs, stand point and walls below are all written in it.
 */
export type PortalLayout = {
  /** The raised floor in front of the portal: a round one (Rift) or a rectangle (the rest). */
  platform: { kind: "disc"; radius: number; top: number } | { kind: "box"; halfX: number; back: number; front: number; top: number };
  /** Stairs from the platform's front edge (`from`) down to the road at `foot`. */
  stairs: { halfX: number; from: number; foot: number; steps: number };
  /** Where the explorer stands to enter, on the platform just in front of the portal (local z). */
  stand: number;
  /** What the explorer can't walk into: the portal itself, its pillars and guardians. */
  walls: Array<{ kind: "box"; x: number; z: number; halfX: number; halfZ: number } | { kind: "disc"; x: number; z: number; r: number }>;
};

export const PORTAL_LAYOUT: Record<ChronorokPortalId, PortalLayout> = {
  rift: {
    platform: { kind: "disc", radius: 6.5, top: 1.2 },
    stairs: { halfX: 2.4, from: 6.1, foot: 9.4, steps: 3 },
    stand: 3.4,
    // The ring of stones stands across the platform; you can't walk through it.
    walls: [{ kind: "box", x: 0, z: 0, halfX: 6.8, halfZ: 1.1 }],
  },
  rune: {
    platform: { kind: "box", halfX: 8, back: -4, front: 4, top: 0.8 },
    stairs: { halfX: 2.4, from: 4, foot: 6.2, steps: 2 },
    stand: 2.2,
    walls: [
      { kind: "box", x: 0, z: 0, halfX: 4.4, halfZ: 0.95 },
      { kind: "disc", x: -6.8, z: -0.5, r: 2.3 },
      { kind: "disc", x: 6.8, z: -0.5, r: 2.3 },
    ],
  },
  arena: {
    platform: { kind: "box", halfX: 4.8, back: -1.4, front: 3.6, top: 0.6 },
    stairs: { halfX: 2.4, from: 3.6, foot: 5.4, steps: 2 },
    stand: 1.8,
    walls: [{ kind: "box", x: 0, z: 0, halfX: 5.6, halfZ: 1.3 }],
  },
  cave: {
    platform: { kind: "box", halfX: 4.6, back: 2.4, front: 6.6, top: 0.6 },
    stairs: { halfX: 2.4, from: 6.6, foot: 8.4, steps: 2 },
    stand: 5,
    walls: [
      { kind: "box", x: 0, z: -3.5, halfX: 10, halfZ: 5.9 },
      { kind: "box", x: -6, z: 3.2, halfX: 0.9, halfZ: 0.9 },
      { kind: "box", x: 6, z: 3.2, halfX: 0.9, halfZ: 0.9 },
    ],
  },
};

/** How close to the stand point the explorer must be for ENTER: only when actually up at the portal. */
export const PORTAL_ENTRY_DISTANCE = 1.8;

export function portalToLocal(id: ChronorokPortalId, x: number, z: number) {
  const [px, , pz] = CHRONOROK_PORTALS[id].position, angle = facePlaza(CHRONOROK_PORTALS[id].position);
  const dx = x - px, dz = z - pz, cos = Math.cos(angle), sin = Math.sin(angle);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

export function portalToWorld(id: ChronorokPortalId, x: number, z: number, y = 0): Point {
  const [px, , pz] = CHRONOROK_PORTALS[id].position, angle = facePlaza(CHRONOROK_PORTALS[id].position);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [px + x * cos + z * sin, y, pz - x * sin + z * cos];
}

/** The spot on the platform, in front of the portal, where its ENTER shows. */
export function portalStandPoint(id: ChronorokPortalId): Point {
  const layout = PORTAL_LAYOUT[id];
  return portalToWorld(id, 0, layout.stand, layout.platform.top);
}

/** A road from the plaza's rim to the foot of a portal's stairs (or near the spire). */
export type HallRoad = { from: [number, number]; to: [number, number]; width: number };
const PLAZA_RIM = 13.5;
function road(target: Point, stop: number, width: number): HallRoad {
  const length = Math.hypot(target[0], target[2]), ux = target[0] / length, uz = target[2] / length;
  return { from: [ux * PLAZA_RIM, uz * PLAZA_RIM], to: [target[0] - ux * stop, target[2] - uz * stop], width };
}
export const HALL_ROADS: Array<HallRoad & { id: ChronorokPortalId | "spire" }> = [
  { id: "spire", ...road(CHRONOROK_SPIRE, 5, 6) },
  ...CHRONOROK_PORTAL_IDS.map((id) => ({ id, ...road(CHRONOROK_PORTALS[id].position, PORTAL_LAYOUT[id].stairs.foot, 5) })),
];

// ── The ground ─────────────────────────────────────────────────────────────
// Each raised piece eases up over its edge (`EDGE` metres) rather than jumping, so the explorer
// climbs a kerb or a tier smoothly; stairs are one even slope under the steps you see.

const EDGE = 0.35;
const PLAZA = { radius: 14.2, top: 0.27 };
const ROAD_TOP = 0.21;
const ROAD_WALL = { top: 0.9, half: 0.25 };
const SPIRE_TIERS = [{ radius: 10, top: 0.8 }, { radius: 8, top: 1.6 }, { radius: 6, top: 2.4 }];
/** The spire itself rises from the top tier: solid. */
const SPIRE_CORE = 4;

const rise = (inside: number, top: number) => (inside <= 0 ? 0 : top * Math.min(1, inside / EDGE));

function roadHeight(x: number, z: number) {
  let height = 0;
  for (const { from, to, width } of HALL_ROADS) {
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
    const ux = dx / length, uz = dz / length;
    const along = (x - from[0]) * ux + (z - from[1]) * uz, across = Math.abs((x - from[0]) * -uz + (z - from[1]) * ux);
    const lengthwise = Math.min(along, length - along);
    if (lengthwise <= 0) continue;
    height = Math.max(height, rise(Math.min(lengthwise, width / 2 - across), ROAD_TOP));
    const wallMiddle = width / 2 + ROAD_WALL.half;
    height = Math.max(height, rise(Math.min(lengthwise, ROAD_WALL.half - Math.abs(across - wallMiddle)), ROAD_WALL.top));
  }
  return height;
}

function portalHeight(id: ChronorokPortalId, x: number, z: number) {
  const { platform, stairs } = PORTAL_LAYOUT[id];
  const local = portalToLocal(id, x, z);
  const inside = platform.kind === "disc"
    ? platform.radius - Math.hypot(local.x, local.z)
    : Math.min(platform.halfX - Math.abs(local.x), local.z - platform.back, platform.front - local.z);
  let height = rise(inside, platform.top);
  // The stairs: a steady slope from the platform's top at `from` down to the road at `foot`.
  if (Math.abs(local.x) <= stairs.halfX && local.z <= stairs.foot && local.z >= stairs.from - 1) {
    const share = Math.min(1, (stairs.foot - local.z) / (stairs.foot - stairs.from));
    height = Math.max(height, platform.top * share);
  }
  return height;
}

/** The height of the walkable floor at a point in the hall. */
export function hallGroundHeight(x: number, z: number) {
  let height = 0;
  const fromPlaza = Math.hypot(x, z);
  if (fromPlaza < PLAZA.radius + 1) height = rise(PLAZA.radius - fromPlaza, PLAZA.top);
  height = Math.max(height, roadHeight(x, z));
  const fromSpire = Math.hypot(x - CHRONOROK_SPIRE[0], z - CHRONOROK_SPIRE[2]);
  for (const tier of SPIRE_TIERS) height = Math.max(height, rise(tier.radius - fromSpire, tier.top));
  for (const id of CHRONOROK_PORTAL_IDS) {
    const [px, , pz] = CHRONOROK_PORTALS[id].position;
    if (Math.abs(x - px) < 16 && Math.abs(z - pz) < 16) height = Math.max(height, portalHeight(id, x, z));
  }
  return height;
}

/** False inside the portals, their pillars and guardians, and the spire: the explorer walks round them. */
export function hallCanStandAt(x: number, z: number) {
  if (Math.hypot(x - CHRONOROK_SPIRE[0], z - CHRONOROK_SPIRE[2]) < SPIRE_CORE) return false;
  for (const id of CHRONOROK_PORTAL_IDS) {
    const [px, , pz] = CHRONOROK_PORTALS[id].position;
    if (Math.abs(x - px) > 16 || Math.abs(z - pz) > 16) continue;
    const local = portalToLocal(id, x, z);
    for (const wall of PORTAL_LAYOUT[id].walls) {
      const blocked = wall.kind === "box"
        ? Math.abs(local.x - wall.x) < wall.halfX && Math.abs(local.z - wall.z) < wall.halfZ
        : Math.hypot(local.x - wall.x, local.z - wall.z) < wall.r;
      if (blocked) return false;
    }
  }
  return true;
}
