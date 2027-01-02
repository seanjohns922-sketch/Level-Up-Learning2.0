// Smart streets: when building finishes, new road squares get lamps and street trees as real
// placed items, so kids can move, turn, upgrade or remove them like anything else. Each road square is
// planted once (the tile is marked `dressed`), so a lamp a kid removes never comes back.
import type { EconomyItem } from "@/lib/economy";
import { CENTRAL_WORLD_HOME_ITEM, CENTRAL_WORLD_HOME_KEY, placementGroundCells, type CentralWorldGroundTile, type CentralWorldPlacement } from "@/lib/world3d/central-world-layout";
import { HUB_V2_GRID } from "@/lib/world3d/central-world-v2";
import { STREET_CELL, cellKey, planStreets, streetSurroundings, type StreetSpot } from "@/lib/world3d/smart-streets";

export const STREET_LAMP_KEY = "central_world_starter_lamp";
export const STREET_TREE_KEY = "central_world_starter_street_street_tree";
/** Small street pieces stand on the footpath, so they never push the footpath aside. */
export const STREET_FURNITURE_KEYS: ReadonlySet<string> = new Set([STREET_LAMP_KEY, STREET_TREE_KEY]);
/** Metres between lamps on one side of a road, with a street tree halfway between. */
export const STREET_LAMP_EVERY = 32;
/** Metres kept clear between any two lamps or street trees, so kerbs facing each other across a thin
 * island or a narrow block don't both get one side by side. */
export const STREET_FURNITURE_GAP = 4;
/** How far the kerb is from a lamp or tree (it stands this far behind it), plus half a road square. */
const KERB_TO_ROAD_MIDDLE = 0.75 + STREET_CELL / 2;

/** The squares placements stand on; street pieces left out when `skipStreetPieces`. */
export function standingCells(placements: readonly CentralWorldPlacement[], itemsById: ReadonlyMap<string, EconomyItem>, skipStreetPieces = false): Set<string> {
  const cells = new Set<string>();
  for (const placement of placements) {
    if (skipStreetPieces && STREET_FURNITURE_KEYS.has(placement.itemId)) continue;
    const item = placement.itemId === CENTRAL_WORLD_HOME_KEY ? CENTRAL_WORLD_HOME_ITEM : itemsById.get(placement.itemId);
    if (item) for (const cell of placementGroundCells(placement, item)) cells.add(cellKey(cell.gridX, cell.gridZ));
  }
  return cells;
}

/** The nearest quarter turn to a spot's facing, as a placement rotation. */
function quarterTurn(yaw: number): CentralWorldPlacement["rotation"] {
  const turns = ((Math.round((yaw * 180) / Math.PI / 90) % 4) + 4) % 4;
  return ([0, 90, 180, 270] as const)[turns];
}

/** The road square a kerbside spot belongs to: one step from it towards the road. */
function roadSquareOf(spot: StreetSpot) {
  // A spot faces the road: its yaw points model +z at it.
  const towardsX = Math.sin(spot.yaw), towardsZ = Math.cos(spot.yaw);
  return cellKey(Math.round((spot.x + towardsX * KERB_TO_ROAD_MIDDLE) / STREET_CELL), Math.round((spot.z + towardsZ * KERB_TO_ROAD_MIDDLE) / STREET_CELL));
}

/** `changed` is false when every road square was planted before (nothing to save). */
export type StreetPlanting = { placements: CentralWorldPlacement[]; tiles: CentralWorldGroundTile[]; planted: number; changed: boolean };

/**
 * Lamps and street trees for every road square not planted before, on free kerbside squares, then
 * those road squares marked planted. Returns the inputs unchanged when there is nothing new.
 */
export function plantNewStreets({ tiles, placements, itemsById, newId }: { tiles: readonly CentralWorldGroundTile[]; placements: readonly CentralWorldPlacement[]; itemsById: ReadonlyMap<string, EconomyItem>; newId: (itemId: string) => string }): StreetPlanting {
  const fresh = new Set(tiles.filter((tile) => tile.tileType === "road" && !tile.dressed).map((tile) => cellKey(tile.gridX, tile.gridZ)));
  if (!fresh.size) return { placements: [...placements], tiles: [...tiles], planted: 0, changed: false };
  const taken = standingCells(placements, itemsById);
  const plan = planStreets(tiles, { blocked: standingCells(placements, itemsById, true) });
  const water = new Set(tiles.filter((tile) => tile.tileType === "water").map((tile) => cellKey(tile.gridX, tile.gridZ)));
  const around = plan.field ? streetSurroundings(plan, taken, water, HUB_V2_GRID, { level: 2, lots: false, lampEvery: STREET_LAMP_EVERY }) : { lamps: [], trees: [] };
  const added: CentralWorldPlacement[] = [];
  const standing = placements.filter((p) => STREET_FURNITURE_KEYS.has(p.itemId)).map((p) => ({ x: p.gridX * STREET_CELL + (p.nudge?.x ?? 0), z: p.gridZ * STREET_CELL + (p.nudge?.z ?? 0) }));
  const plant = (spot: StreetSpot, itemId: string) => {
    if (!fresh.has(roadSquareOf(spot))) return;
    const gridX = Math.round(spot.x / STREET_CELL), gridZ = Math.round(spot.z / STREET_CELL);
    const key = cellKey(gridX, gridZ);
    if (taken.has(key) || fresh.has(key)) return;
    if (standing.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < STREET_FURNITURE_GAP)) return;
    taken.add(key);
    standing.push({ x: spot.x, z: spot.z });
    added.push({ placementId: newId(itemId), itemId, gridX, gridZ, rotation: quarterTurn(spot.yaw), nudge: { x: round2(spot.x - gridX * STREET_CELL), z: round2(spot.z - gridZ * STREET_CELL) } });
  };
  around.lamps.forEach((spot) => plant(spot, STREET_LAMP_KEY));
  around.trees.forEach((spot) => plant(spot, STREET_TREE_KEY));
  return {
    placements: [...placements, ...added],
    tiles: tiles.map((tile) => (fresh.has(cellKey(tile.gridX, tile.gridZ)) ? { ...tile, dressed: true as const } : tile)),
    planted: added.length,
    changed: true,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Whether a world's owner builds with smart streets on. The switch lives on the owner's device, but
 * finishing a build with it on marks every road square `dressed`, so a world whose roads are all
 * plain was built with it off. A world with no roads yet shows the default (on).
 */
export function worldUsesSmartStreets(tiles: readonly CentralWorldGroundTile[]) {
  const roads = tiles.filter((tile) => tile.tileType === "road");
  return !roads.length || roads.some((tile) => tile.dressed);
}
