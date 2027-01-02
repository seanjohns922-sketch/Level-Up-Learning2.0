import { worldQueue } from "./world-autosave";
import { isRealmBuilding } from "./realm-building-collections";
import { isPremiumHome } from "./premium-homes";
import { isTrainAsset } from "./train-catalogue";
import { newWorldPlacementId } from "./world-connections";
import { trainTrackSupport } from "./railway";
import { isVillageBuilding, type VillageStyle } from "./village-buildings";
import { getItemPresentation } from "./world-item-presentation";
import type { EconomyItem } from "@/lib/economy";
import { CENTRAL_WORLD_CONFIG } from "./central-world-config";
import { DEFENCE_STARTER_KEYS } from "./central-world-editor-catalog";

export type CentralWorldPlacement = {
  placementId?: string;
  itemId: string;
  gridX: number;
  gridZ: number;
  rotation: 0 | 90 | 180 | 270;
  // Optional recolour applied to the item's paint surface. Persisted alongside
  // the placement; undefined means the item's default colours.
  tint?: string;
  buildingStyle?: VillageStyle;
  // Interactive open/closed state (e.g. a drawbridge). Persisted; undefined
  // means the item's default (down/closed).
  state?: "up" | "down";
  /** Metres off the middle of its square: street lamps and trees stand just behind the kerb. Dropped once the item is moved. */
  nudge?: { x: number; z: number };
};

/** Inventory picks create new village copies; the Move tool still selects by placement ID. */
export function selectCentralWorldInventoryPlacement(item: EconomyItem, placements: CentralWorldPlacement[], focus: { gridX: number; gridZ: number }): CentralWorldPlacement {
  const existing = (isVillageBuilding(item.metadata.worldAssetKey) || isRealmBuilding(item.metadata.worldAssetKey) || isPremiumHome(item.metadata.worldAssetKey)) ? undefined : placements.find(p => p.itemId === item.item_key);
  return existing ?? { placementId: newWorldPlacementId(item.item_key), itemId: item.item_key, ...focus, rotation: 0 };
}

/** "track" is Race Kit tarmac, painted like the others once the kit is unlocked. */
export type CentralWorldGroundType = "path" | "road" | "stone" | "water" | "track";
/** `dressed`: smart streets have already planted this road square's lamps and trees, so they don't come back once removed. */
export type CentralWorldGroundTile = { gridX: number; gridZ: number; tileType: CentralWorldGroundType; dressed?: true };

// Expand around the existing landmarks without shifting any saved coordinates.
// The complete grid, including its corners, fits inside the walkable meadow.
export const CENTRAL_WORLD_GRID = { cellSize: 2, minX: -46, maxX: 44, minZ: -43, maxZ: 42 } as const;
export type CentralWorldGrid = { readonly cellSize: number; readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number };
const STORAGE_PREFIX = "lul:central-world:layout:v1";
const GROUND_STORAGE_PREFIX = "lul:central-world:ground:v2";
const LEGACY_GROUND_STORAGE_PREFIX = "lul:central-world:ground:v1";

export const CENTRAL_WORLD_HOME_KEY = "central_world_player_home";
export const CENTRAL_WORLD_HOME_ITEM: EconomyItem = {
  item_key: CENTRAL_WORLD_HOME_KEY, name: "My Home", description: "Move your home to a clear space, then build a path to its door.",
  category: "decoration", realm_id: null, rarity: "common", price: 0, icon: "home", accent: "#efbd61",
  purchasable: false, discoverable: false, active: true, sort_order: -1,
  metadata: { marketplaceCategory: "home", gridSize: "7x7" },
};
export const DEFAULT_HOME_PLACEMENT: CentralWorldPlacement = {
  itemId: CENTRAL_WORLD_HOME_KEY, placementId: CENTRAL_WORLD_HOME_KEY, gridX: -30, gridZ: 12, rotation: 90,
};

export function getCentralWorldHome(placements: CentralWorldPlacement[]) {
  return placements.find(p => p.itemId === CENTRAL_WORLD_HOME_KEY) ?? DEFAULT_HOME_PLACEMENT;
}

// Derive every home destination from one saved transform; +z is its doorway.
export function getCentralWorldHomeAnchors(home: CentralWorldPlacement) {
  const angle = home.rotation * Math.PI / 180;
  const position = gridToWorld(home.gridX, home.gridZ);
  const point = (forward: number): [number, number, number] => [position[0] + Math.sin(angle) * forward, 0.75, position[2] + Math.cos(angle) * forward];
  return { position, rotationY: angle, entrance: point(6.5), exit: point(8) };
}

function normaliseHomes(placements: CentralWorldPlacement[]) {
  const stored = getCentralWorldHome(placements);
  const anchors = getCentralWorldHomeAnchors(stored);
  const valid = Number.isInteger(stored.gridX) && Number.isInteger(stored.gridZ)
    && stored.gridX >= CENTRAL_WORLD_GRID.minX + 3 && stored.gridX <= CENTRAL_WORLD_GRID.maxX - 3
    && stored.gridZ >= CENTRAL_WORLD_GRID.minZ + 3 && stored.gridZ <= CENTRAL_WORLD_GRID.maxZ - 3
    && [0, 90, 180, 270].includes(stored.rotation) && reachablePoint(anchors.exit) && reachablePoint(anchors.entrance);
  return [...placements.filter(p => p.itemId !== CENTRAL_WORLD_HOME_KEY), { ...(valid ? stored : DEFAULT_HOME_PLACEMENT), placementId: CENTRAL_WORLD_HOME_KEY }];
}

function homeAccessCells(home: CentralWorldPlacement) {
  const { exit } = getCentralWorldHomeAnchors(home);
  const x = Math.round(exit[0] / CENTRAL_WORLD_GRID.cellSize), z = Math.round(exit[2] / CENTRAL_WORLD_GRID.cellSize);
  return home.rotation === 90 || home.rotation === 270
    ? [`${x}:${z - 1}`, `${x}:${z}`, `${x}:${z + 1}`]
    : [`${x - 1}:${z}`, `${x}:${z}`, `${x + 1}:${z}`];
}

function reachablePoint([x, , z]: [number, number, number]) {
  const bounds = CENTRAL_WORLD_CONFIG.playableBounds, ellipse = CENTRAL_WORLD_CONFIG.roamEllipse;
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ
    && (x / ellipse.radiusX) ** 2 + ((z - ellipse.centerZ) / ellipse.radiusZ) ** 2 <= 1;
}

// Preserve the familiar routes on first load, but as ordinary paintable tiles.
// v2 saves (including an empty array) take precedence so erasing is permanent.
export function centralWorldStarterPaths(): CentralWorldGroundTile[] {
  const cells = new Map<string, CentralWorldGroundTile>();
  for (const points of [CENTRAL_WORLD_CONFIG.pathPoints, CENTRAL_WORLD_CONFIG.myHomePathPoints]) {
    let previous: { gridX: number; gridZ: number } | null = null;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let step = 0; step <= steps; step++) {
        const gridX = Math.round((ax + (bx - ax) * step / steps) / CENTRAL_WORLD_GRID.cellSize) || 0;
        const gridZ = Math.round((az + (bz - az) * step / steps) / CENTRAL_WORLD_GRID.cellSize) || 0;
        if (previous && previous.gridX !== gridX && previous.gridZ !== gridZ) {
          cells.set(`${gridX}:${previous.gridZ}`, { gridX, gridZ: previous.gridZ, tileType: "path" });
        }
        cells.set(`${gridX}:${gridZ}`, { gridX, gridZ, tileType: "path" });
        previous = { gridX, gridZ };
      }
    }
  }
  return [...cells.values()];
}

export function parseGridSize(item: EconomyItem): [number, number] {
  const value = typeof item.metadata.gridSize === "string" ? item.metadata.gridSize : "3x3";
  const match = /^(\d+)x(\d+)$/.exec(value);
  const [width, depth] = match ? [Number(match[1]), Number(match[2])] : [3, 3];
  const footprint = getItemPresentation(item).footprint;
  return footprint ? [Math.ceil(footprint[0] / CENTRAL_WORLD_GRID.cellSize), Math.ceil(footprint[1] / CENTRAL_WORLD_GRID.cellSize)] : [width, depth];
}

export function rotatedGridSize(item: EconomyItem, rotation: CentralWorldPlacement["rotation"]): [number, number] {
  const [width, depth] = parseGridSize(item);
  return rotation === 90 || rotation === 270 ? [depth, width] : [width, depth];
}

export function gridToWorld(gridX: number, gridZ: number): [number, number, number] {
  return [gridX * CENTRAL_WORLD_GRID.cellSize, 0, gridZ * CENTRAL_WORLD_GRID.cellSize];
}

// True when the placement's footprint (its whole grid span, not just the centre
// cell) covers the given cell — so a tap anywhere on a large object can select
// or erase it, not only its exact middle.
export function placementOccupiesCell(placement: CentralWorldPlacement, item: EconomyItem, gridX: number, gridZ: number) {
  const [width, depth] = rotatedGridSize(item, placement.rotation);
  const startX = placement.gridX - Math.floor(width / 2);
  const startZ = placement.gridZ - Math.floor(depth / 2);
  return gridX >= startX && gridX < startX + width && gridZ >= startZ && gridZ < startZ + depth;
}

// Trees, plants, décor and animals stand on a base of at most 2 × 2 squares, so
// their branches can hang over paths, the river bank and each other. Everything
// else takes its whole footprint.
const COMPACT_BASE_LIMIT = 2;

/** The squares an item stands on (a tree's trunk, not its canopy), turned to its rotation. */
export function itemGroundSize(item: EconomyItem, rotation: CentralWorldPlacement["rotation"] = 0): [number, number] {
  const [width, depth] = rotatedGridSize(item, rotation);
  return isCompactScenery(item) ? [Math.min(width, COMPACT_BASE_LIMIT), Math.min(depth, COMPACT_BASE_LIMIT)] : [width, depth];
}

function occupiedCells(placement: CentralWorldPlacement, item: EconomyItem) {
  const [width, depth] = itemGroundSize(item, placement.rotation);
  const cells: string[] = [];
  const startX = placement.gridX - Math.floor(width / 2);
  const startZ = placement.gridZ - Math.floor(depth / 2);
  for (let x = 0; x < width; x += 1) for (let z = 0; z < depth; z += 1) cells.push(`${startX + x}:${startZ + z}`);
  if (placement.itemId === CENTRAL_WORLD_HOME_KEY) cells.push(...homeAccessCells(placement));
  return cells;
}

/**
 * Where a placed item stands in the world: the middle of the squares it covers. Squares are centred
 * on grid points, so an item an even number of squares wide sits between two of them.
 */
export function placementCentre(placement: CentralWorldPlacement, item: EconomyItem): [number, number, number] {
  const [width, depth] = itemGroundSize(item, placement.rotation);
  const middle = (at: number, span: number) => (at - Math.floor(span / 2) + (span - 1) / 2) * CENTRAL_WORLD_GRID.cellSize;
  return [middle(placement.gridX, width) + (placement.nudge?.x ?? 0), 0, middle(placement.gridZ, depth) + (placement.nudge?.z ?? 0)];
}

/** A placement being put down: it keeps its kerb nudge only if it is the same item back on the same square. */
export function settledPlacement(placement: CentralWorldPlacement, before: CentralWorldPlacement | undefined): CentralWorldPlacement {
  if (!placement.nudge) return placement;
  if (before && before.gridX === placement.gridX && before.gridZ === placement.gridZ) return placement;
  const moved = { ...placement };
  delete moved.nudge;
  return moved;
}

/** The squares a placement stands on and needs clear: what the build preview colours in. */
export function placementGroundCells(placement: CentralWorldPlacement, item: EconomyItem): Array<{ gridX: number; gridZ: number }> {
  return occupiedCells(placement, item).map((key) => {
    const [gridX, gridZ] = key.split(":").map(Number);
    return { gridX, gridZ };
  });
}

export function isCentralWorldProtectedCell(gridX: number, gridZ: number) {
  const x = gridX * CENTRAL_WORLD_GRID.cellSize;
  const z = gridZ * CENTRAL_WORLD_GRID.cellSize;
  // Tower base + its doorway approach only (was a broad corridor). Everything
  // else behind and around the tower is now buildable, so it can be fortified.
  if (z >= -56 && z <= -31 && Math.abs(x) <= 9) return true;
  // Keep the central arrival point clear; the old path corridors are editable.
  if (z >= 16 && z <= 20 && Math.abs(x) <= 2) return true;
  return false;
}

/**
 * Where a world allows building: its grid, the squares nothing may cover, and
 * whether the home is fixed scenery (the bigger hub's treehouse) rather than a
 * movable placement. Today's hub uses CENTRAL_WORLD_BUILD_RULES.
 */
export type CentralWorldBuildRules = {
  readonly grid: CentralWorldGrid;
  readonly isReservedCell: (gridX: number, gridZ: number) => boolean;
  readonly fixedHome: boolean;
};
export const CENTRAL_WORLD_BUILD_RULES: CentralWorldBuildRules = { grid: CENTRAL_WORLD_GRID, isReservedCell: isCentralWorldProtectedCell, fixedHome: false };

function insideGrid(grid: CentralWorldGrid, gridX: number, gridZ: number) {
  return gridX >= grid.minX && gridX <= grid.maxX && gridZ >= grid.minZ && gridZ <= grid.maxZ;
}

// Free nature and décor (trees, plants, rocks, small furniture, animals) only
// block the square they stand on, so they can sit side by side and branches can
// overlap like real bush. Their full footprint still sets how big they look and
// still keeps them out of buildings, water, bridges, play areas and the home.
const FULL_SPACE_SCENERY = new Set([
  "pond", "lily_pond", "bridge", "fountain", "small_jetty", "rowboat", "boardwalk",
  "rail_straight", "rail_corner", "rail_train",
  "gazebo", "market_stall", "campsite", "garden_arch", "hedge_arch",
  "sandpit", "hopscotch", "seesaw", "small_slide", "swing", "carport",
]);
const COMPACT_GROUPS = new Set(["trees_plants", "rocks_water", "furniture_fun", "animals"]);

export function isCompactScenery(item: EconomyItem) {
  return item.metadata.marketplaceCategory === "world_basic"
    && COMPACT_GROUPS.has(String(item.metadata.worldSceneryGroup))
    && !FULL_SPACE_SCENERY.has(String(item.metadata.worldAssetKey));
}

/** Why an item cannot go where it is held, so the builder can say so. */
export type CentralWorldPlacementProblem = "outside" | "reserved" | "occupied" | "needs-track" | "home-doorway";

export function centralWorldPlacementProblem(placement: CentralWorldPlacement, item: EconomyItem, placements: CentralWorldPlacement[], itemsById: Map<string, EconomyItem>, groundTiles: CentralWorldGroundTile[] = [], rules: CentralWorldBuildRules = CENTRAL_WORLD_BUILD_RULES): CentralWorldPlacementProblem | null {
  if (placement.itemId === CENTRAL_WORLD_HOME_KEY) {
    if (rules.fixedHome) return "reserved";
    const anchors = getCentralWorldHomeAnchors(placement);
    if (!reachablePoint(anchors.entrance) || !reachablePoint(anchors.exit)) return "home-doorway";
  }
  const cells = occupiedCells(placement, item);
  for (const key of cells) {
    const [x, z] = key.split(":").map(Number);
    if (!insideGrid(rules.grid, x, z)) return "outside";
    if (rules.isReservedCell(x, z)) return "reserved";
  }
  const compact = isCompactScenery(item);
  const ownCell = `${placement.gridX}:${placement.gridZ}`;
  // Squares taken by big things (whole footprint) and by compact things (their base).
  const blocked = new Set<string>();
  const compactCells = new Set<string>();
  const support = isTrainAsset(item.metadata.worldAssetKey) ? trainTrackSupport(placement, placements, itemsById) : null;
  if (isTrainAsset(item.metadata.worldAssetKey) && item.metadata.worldAssetKey !== "rail_train" && !support) return "needs-track";
  if (placement.itemId === CENTRAL_WORLD_HOME_KEY) {
    for (const tile of groundTiles) if (tile.tileType === "water") blocked.add(`${tile.gridX}:${tile.gridZ}`);
  }
  // A fixed home is scenery outside the grid, so the saved movable home blocks nothing.
  const existingPlacements = rules.fixedHome ? placements.filter((p) => p.itemId !== CENTRAL_WORLD_HOME_KEY) : normaliseHomes(placements);
  for (const existing of existingPlacements) {
    if (support?.source === existing) continue;
    if (placement.itemId === CENTRAL_WORLD_HOME_KEY && existing.itemId === CENTRAL_WORLD_HOME_KEY) continue;
    const existingItem = existing.itemId === CENTRAL_WORLD_HOME_KEY ? CENTRAL_WORLD_HOME_ITEM : itemsById.get(existing.itemId);
    if (!existingItem) {
      // Do not guess an unloaded reward footprint when deciding where a home fits.
      if (placement.itemId === CENTRAL_WORLD_HOME_KEY) return "occupied";
      // Anything else skips an unknown or retired item (it isn't drawn), keeping only its own square,
      // so one leftover in a saved world can't stop every placement.
      blocked.add(`${existing.gridX}:${existing.gridZ}`);
      continue;
    }
    if (isCompactScenery(existingItem)) {
      compactCells.add(`${existing.gridX}:${existing.gridZ}`);
      // A big item still needs the compact item's base clear.
      if (!compact) occupiedCells(existing, existingItem).forEach((cell) => blocked.add(cell));
    } else {
      occupiedCells(existing, existingItem).forEach((cell) => blocked.add(cell));
    }
  }
  const clear = compact
    ? !compactCells.has(ownCell) && cells.every((cell) => !blocked.has(cell))
    : cells.every((cell) => !blocked.has(cell) && !compactCells.has(cell));
  return clear ? null : "occupied";
}

export function validateCentralWorldPlacement(placement: CentralWorldPlacement, item: EconomyItem, placements: CentralWorldPlacement[], itemsById: Map<string, EconomyItem>, groundTiles: CentralWorldGroundTile[] = [], rules: CentralWorldBuildRules = CENTRAL_WORLD_BUILD_RULES) {
  return centralWorldPlacementProblem(placement, item, placements, itemsById, groundTiles, rules) === null;
}

/** The castle pieces were retired for the Protect the Tower tech set; saved worlds swap each one
 * for its nearest replacement (walls become laser fence, gates laser gates, towers scanner towers). */
const RETIRED_CASTLE_PIECES: Record<string, string> = {
  central_world_starter_wall: DEFENCE_STARTER_KEYS.laser_fence,
  central_world_starter_corner: DEFENCE_STARTER_KEYS.laser_fence,
  central_world_starter_banner: DEFENCE_STARTER_KEYS.laser_fence,
  central_world_starter_gatehouse: DEFENCE_STARTER_KEYS.laser_gate,
  central_world_starter_drawbridge: DEFENCE_STARTER_KEYS.laser_gate,
  central_world_starter_turret: DEFENCE_STARTER_KEYS.scanner,
  central_world_starter_keep: DEFENCE_STARTER_KEYS.scanner,
};
export function retireCastlePieces(placements: readonly CentralWorldPlacement[]): CentralWorldPlacement[] {
  return placements.map((placement) => {
    const replacement = RETIRED_CASTLE_PIECES[placement.itemId];
    if (!replacement) return placement;
    // Castle-only details (stone tint, raised drawbridge) don't carry over.
    return { placementId: placement.placementId, itemId: replacement, gridX: placement.gridX, gridZ: placement.gridZ, rotation: placement.rotation };
  });
}

// If WebKit refuses a cache write, retain the edit in memory for the server send.
const volatileCache = new Map<string,string>();
function cacheWrite(key: string, value: string) {
  try { window.localStorage.setItem(key,value); volatileCache.delete(key); }
  catch { volatileCache.set(key,value); }
}
function cacheRead(key: string) {
  if (volatileCache.has(key)) return volatileCache.get(key)!;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function readCentralWorldPlacements(scope: string, edited = false) {
  if (typeof window === "undefined") return normaliseHomes([]);
  try {
    const parsed = (!edited && worldQueue(scope)?.draft?.placements) || JSON.parse(cacheRead(`${STORAGE_PREFIX}:${scope}`) ?? "[]");
    if (!Array.isArray(parsed)) return normaliseHomes([]);
    return normaliseHomes(retireCastlePieces(parsed
      .filter((entry): entry is CentralWorldPlacement => typeof entry?.itemId === "string" && Number.isInteger(entry?.gridX) && Number.isInteger(entry?.gridZ) && [0, 90, 180, 270].includes(entry?.rotation))
      // Backfill a stable id for older placements saved before ids existed, so a
      // moved item can always be matched (and excluded) by placementId — vital
      // now that many identical scenery items can share an itemId.
      .map((entry, index) => (entry.placementId ? entry : { ...entry, placementId: `${entry.itemId}-legacy-${index}` }))));
  } catch { return normaliseHomes([]); }
}

export function writeCentralWorldPlacements(scope: string, placements: CentralWorldPlacement[]) {
  if (typeof window === "undefined") return;
  cacheWrite(`${STORAGE_PREFIX}:${scope}`, JSON.stringify(normaliseHomes(placements)));
  syncWorldToAccount(scope, "placements");
}

/** Queues a save of this learner's whole world to their account (browser copy stays as the cache). */
function syncWorldToAccount(scope: string, edited?: "placements" | "tiles") {
  worldQueue(scope)?.edit({
    placements: readCentralWorldPlacements(scope, edited === "placements"),
    groundTiles: readCentralWorldGroundTiles(scope, edited === "tiles"),
  });
}

/** Whether this browser holds a world for the scope (used to move an existing build to the account). */
export function hasLocalCentralWorld(scope: string) {
  if (typeof window === "undefined") return false;
  return cacheRead(`${STORAGE_PREFIX}:${scope}`) !== null || cacheRead(`${GROUND_STORAGE_PREFIX}:${scope}`) !== null;
}

/** Replaces the browser copy with the account copy, without queuing another save. */
export function applyAccountCentralWorld(scope: string, layout: { placements: unknown[]; groundTiles: unknown[] }) {
  if (typeof window === "undefined") return;
  cacheWrite(`${STORAGE_PREFIX}:${scope}`, JSON.stringify(layout.placements));
  cacheWrite(`${GROUND_STORAGE_PREFIX}:${scope}`, JSON.stringify(layout.groundTiles));
}

/** Queues a save of whatever this browser holds (first visit after the account save arrived). */
export function uploadLocalCentralWorld(scope: string) {
  syncWorldToAccount(scope);
}

export function validateCentralWorldGroundCell(gridX: number, gridZ: number, placements: CentralWorldPlacement[] = [], tileType?: CentralWorldGroundType, rules: CentralWorldBuildRules = CENTRAL_WORLD_BUILD_RULES) {
  if (!insideGrid(rules.grid, gridX, gridZ) || rules.isReservedCell(gridX, gridZ)) return false;
  if (rules.fixedHome) return true;
  const home = getCentralWorldHome(placements);
  if (placementOccupiesCell(home, CENTRAL_WORLD_HOME_ITEM, gridX, gridZ)) return false;
  return tileType !== "water" || !homeAccessCells(home).includes(`${gridX}:${gridZ}`);
}

export function readCentralWorldGroundTiles(scope: string, edited = false) {
  if (typeof window === "undefined") return centralWorldStarterPaths();
  const clean = (raw: string): CentralWorldGroundTile[] => {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Invalid ground layout");
    return parsed.filter((entry): entry is CentralWorldGroundTile => Number.isInteger(entry?.gridX) && Number.isInteger(entry?.gridZ) && ["path", "road", "stone", "water", "track"].includes(entry?.tileType));
  };
  try {
    const draft = worldQueue(scope)?.draft;
    if (!edited && draft) return clean(JSON.stringify(draft.groundTiles));
    const current = cacheRead(`${GROUND_STORAGE_PREFIX}:${scope}`);
    if (current !== null) return clean(current);
    const legacy = clean(cacheRead(`${LEGACY_GROUND_STORAGE_PREFIX}:${scope}`) ?? "[]");
    const merged = new Map(centralWorldStarterPaths().map(tile => [`${tile.gridX}:${tile.gridZ}`, tile]));
    for (const tile of legacy) merged.set(`${tile.gridX}:${tile.gridZ}`, tile);
    return [...merged.values()];
  } catch { return centralWorldStarterPaths(); }
}

export function writeCentralWorldGroundTiles(scope: string, tiles: CentralWorldGroundTile[]) {
  if (typeof window === "undefined") return;
  cacheWrite(`${GROUND_STORAGE_PREFIX}:${scope}`, JSON.stringify(tiles));
  syncWorldToAccount(scope, "tiles");
}

/** Start fresh affects the layout only; ownership and the current home are retained. */
export function freshCentralWorldLayout(placements: CentralWorldPlacement[]): { placements: CentralWorldPlacement[]; tiles: CentralWorldGroundTile[] } {
  return { placements: [{ ...getCentralWorldHome(placements) }], tiles: [] };
}
