// Where the explorer may walk in Chance Hollow at each level, and how high the ground is there: the
// river path, village, ledge and clearing spurs, this level's forest trails and glades, the jetty, and
// (Level 6) the climb and the tower plaza. Solid things (houses, trunks, gate pillars) are added by the
// world's physics on top of this. Plain functions, shared by the world and the QA checks.
import { JETTY, forestDist, onJetty, openPools } from "./chance-forest-network";
import { NORTH_BRIDGE, RIVER, SOUTH_BRIDGE, bridgeHeight, inClimbCut, onClimb, onTowerPlaza, riverDist, terrainHeight, walkParts } from "./chance-layout";

/** How far past the edge of the walkable ground you can wander onto the moss (clearings stay gated). */
export const WALK_MARGIN = 1.4;
/** The stair is cut into the cliff from Level 5 (closed) and climbed at Level 6, up to the Chance Tower. */
export const STAIRS_LEVEL = 5, TOWER_LEVEL = 6;

export const onBridgeDeck = (x: number, z: number) => Math.abs(x) < 2.8 && ((z < NORTH_BRIDGE.z0 + 1 && z > NORTH_BRIDGE.z1 - 1) || (z > SOUTH_BRIDGE.z0 - 1 && z < SOUTH_BRIDGE.z1 + 1));

/** True where the ground itself lets the explorer stand at level `L` (before houses, trunks and gates). */
export function walkableGround(L: number, x: number, z: number) {
  if (onBridgeDeck(x, z)) return true;
  // The climb is its own ground: open at Level 6 only (cut, behind a locked gate, at Level 5).
  if (L >= STAIRS_LEVEL && inClimbCut(x, z)) return L >= TOWER_LEVEL && onClimb(x, z);
  if (L >= TOWER_LEVEL && onTowerPlaza(x, z)) return true;
  if (onJetty(x, z)) return true;
  const w = walkParts(x, z);
  if (Math.min(w.open, forestDist(L, x, z)) > WALK_MARGIN && w.gated > 0) return false;
  if (Math.abs(riverDist(x, z)) < RIVER.half + 1.2) return false;
  return !openPools(L).some((p) => Math.hypot(x - p.at[0], z - p.at[1]) < p.r - 0.2);
}

/** The walking height at level `L` with a cliff `H` metres tall: bridges, the jetty deck, the climb, or the ground. */
export function walkHeight(L: number, H: number, x: number, z: number) {
  if (onBridgeDeck(x, z)) return Math.max(bridgeHeight(z), terrainHeight(H, x, z));
  if (onJetty(x, z)) return Math.max(JETTY.deck, terrainHeight(H, x, z));
  return terrainHeight(H, x, z, L >= STAIRS_LEVEL);
}
