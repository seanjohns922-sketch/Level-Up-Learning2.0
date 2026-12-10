// The demo town for the smart-streets mockup: six blocks, built only from current models. "Before" is
// how a learner lays it out with today's tools (roads painted square by square, every building dropped
// facing the default way). "After" is the SAME roads and the SAME drops, tidied by smart streets.
import { CENTRAL_WORLD_STARTER_SCENERY } from "@/lib/world3d/central-world-editor-catalog";
import { CENTRAL_WORLD_CUSTOMISATION_CATALOG } from "@/lib/world3d/central-world-customisation-catalog";
import { parseGridSize, placementGroundCells, type CentralWorldGroundTile, type CentralWorldPlacement } from "@/lib/world3d/central-world-layout";
import { FOOTPATH_WIDTH, STREET_CELL, cellKey, discCells, footprintCells, planStreets, snapToStreet, streetSurroundings, type StreetPlan, type StreetSpot } from "@/lib/world3d/smart-streets";
import type { EconomyItem } from "@/lib/economy";
import type { StreetExtras } from "@/components/world3d/smart-streets/SmartStreets";

export const ALL_ITEMS: EconomyItem[] = [...CENTRAL_WORLD_STARTER_SCENERY, ...CENTRAL_WORLD_CUSTOMISATION_CATALOG];
const byAsset = (key: string) => {
  const item = ALL_ITEMS.find((i) => i.metadata.worldAssetKey === key);
  if (!item) throw new Error(`No current item for ${key}`);
  return item;
};
export const ITEMS_BY_ID = new Map(ALL_ITEMS.map((i) => [i.item_key, i]));

/* ───────── Roads: what the learner paints ───────── */
type Run = { axis: "x" | "z"; at: number; from: number; to: number };
/** Each run is two squares wide: `at` and `at + 1`. */
export const TOWN_ROADS: Run[] = [
  { axis: "x", at: 14, from: -36, to: 37 },
  { axis: "x", at: 32, from: -36, to: 37 },
  { axis: "x", at: 50, from: -36, to: 13 },
  { axis: "z", at: -36, from: 14, to: 51 },
  { axis: "z", at: -12, from: 14, to: 51 },
  { axis: "z", at: 12, from: 14, to: 51 },
  { axis: "z", at: 36, from: 14, to: 44 },
];
export function paintRuns(runs: Run[], type: CentralWorldGroundTile["tileType"] = "road"): CentralWorldGroundTile[] {
  const cells = new Map<string, CentralWorldGroundTile>();
  for (const r of runs) for (let a = r.from; a <= r.to; a++) for (const off of [0, 1]) {
    const [gx, gz] = r.axis === "x" ? [a, r.at + off] : [r.at + off, a];
    cells.set(cellKey(gx, gz), { gridX: gx, gridZ: gz, tileType: type });
  }
  return [...cells.values()];
}

/* ───────── Buildings: where the learner drops them ───────── */
/** Smart streets keep a front garden for homes; shops open straight onto the footpath. */
const SETBACK: Record<string, number> = { home_cottage: 1, home_modern: 1, home_treehouse: 1, home_apartment: 1 };
type Drop = { asset: string; gridX: number; gridZ: number };
export const TOWN_DROPS: Drop[] = [
  // Block A: the civic main street.
  { asset: "main_town_hall", gridX: -28, gridZ: 26 },
  { asset: "main_cafe", gridX: -20, gridZ: 28 },
  { asset: "main_library", gridX: -15, gridZ: 28 },
  { asset: "main_fire_station", gridX: -18, gridZ: 19 },
  { asset: "city_bus_stop", gridX: -29, gridZ: 18 },
  // Block B: shops.
  { asset: "city_supermarket", gridX: -4, gridZ: 26 },
  { asset: "city_pizza_shop", gridX: 4, gridZ: 28 },
  { asset: "city_vet_pet_shop", gridX: 9, gridZ: 28 },
  { asset: "city_police_station", gridX: -5, gridZ: 18 },
  { asset: "main_corner_shop", gridX: 6, gridZ: 19 },
  // Block C: homes.
  { asset: "home_cottage", gridX: 20, gridZ: 27 },
  { asset: "home_modern", gridX: 30, gridZ: 27 },
  { asset: "home_modern", gridX: 18, gridZ: 19 },
  { asset: "home_cottage", gridX: 28, gridZ: 19 },
  // Block D: school and park.
  { asset: "main_school", gridX: -26, gridZ: 38 },
  { asset: "city_playground", gridX: -16, gridZ: 37 },
  { asset: "city_dog_park", gridX: -27, gridZ: 46 },
  { asset: "city_park_bbq", gridX: -17, gridZ: 46 },
  // Block E: hospital, servo and car wash.
  { asset: "city_hospital", gridX: -4, gridZ: 38 },
  { asset: "city_servo", gridX: 6, gridZ: 38 },
  { asset: "city_car_wash", gridX: -4, gridZ: 47 },
  { asset: "main_cafe", gridX: 7, gridZ: 47 },
  // Block F and the cul-de-sac: more homes, and apartments on the town's edge.
  { asset: "home_treehouse", gridX: 21, gridZ: 39 },
  { asset: "home_modern", gridX: 30, gridZ: 39 },
  { asset: "home_cottage", gridX: 30, gridZ: 48 },
  { asset: "home_apartment", gridX: 42, gridZ: 22 },
  { asset: "home_apartment", gridX: 42, gridZ: 30 },
  { asset: "home_modern", gridX: 43, gridZ: 40 },
];
/** The learner's own big trees: kept exactly where they put them, in both versions. */
export const TOWN_TREES: Array<[string, number, number]> = [
  ["tree", -22, 45], ["gum_tree", -31, 41], ["tree", 25, 46], ["autumn_tree", 3, 45], ["tree", 34, 23], ["gum_tree", -9, 22],
];

export type Town = { placements: CentralWorldPlacement[]; tiles: CentralWorldGroundTile[]; /** What the hub paints (water stays under bridges). */ envTiles?: CentralWorldGroundTile[]; plan: StreetPlan; lamps: StreetSpot[]; trees: StreetSpot[]; extras: StreetExtras };
/** What each street level adds (the street's own four upgrade levels). */
export const STREET_LEVELS = ["Street: road, kerbs, footpaths, crossings, park lamps", "Tree-lined street: street trees, double lanterns", "Smart street: benches, smart lamps, smart traffic lights", "Legendary boulevard: crystal lamps, glowing kerbs after dark"] as const;

let id = 0;
const placement = (item: EconomyItem, gridX: number, gridZ: number, rotation: CentralWorldPlacement["rotation"] = 0): CentralWorldPlacement => ({ placementId: `town-${id++}`, itemId: item.item_key, gridX, gridZ, rotation });

export function treePlacements() {
  return TOWN_TREES.map(([asset, x, z]) => placement(byAsset(asset), x, z));
}

/** Today: every drop as it lands, facing the default way. */
export function townBefore(tiles: CentralWorldGroundTile[] = paintRuns(TOWN_ROADS)): { placements: CentralWorldPlacement[]; tiles: CentralWorldGroundTile[] } {
  id = 0;
  return { placements: [...TOWN_DROPS.map((d) => placement(byAsset(d.asset), d.gridX, d.gridZ, 0)), ...treePlacements()], tiles };
}

/** Smart streets: the same roads and drops, tidied. */
export function townAfter(tiles: CentralWorldGroundTile[] = paintRuns(TOWN_ROADS), options: { drops?: Drop[]; dressing?: boolean; level?: number; extraPlacements?: CentralWorldPlacement[]; bridges?: ReadonlySet<string> } = {}): Town {
  const level = options.level ?? 2;
  id = 0;
  const water = new Set(tiles.filter((t) => t.tileType === "water").map((t) => cellKey(t.gridX, t.gridZ)));
  for (const b of options.bridges ?? []) water.add(b);
  const trees = [...(options.drops ? [] : treePlacements()), ...(options.extraPlacements ?? [])];
  const taken = new Set<string>();
  for (const t of trees) for (const c of placementGroundCells(t, ITEMS_BY_ID.get(t.itemId)!)) taken.add(cellKey(c.gridX, c.gridZ));
  const plan = planStreets(tiles, { blocked: taken, bridges: options.bridges });
  for (const d of plan.culDeSacs) for (const c of discCells(d, FOOTPATH_WIDTH)) taken.add(cellKey(c.gridX, c.gridZ));
  const placements: CentralWorldPlacement[] = [];
  const paths: NonNullable<StreetExtras["paths"]> = [];
  const doors: Array<{ x: number; z: number }> = [];
  const mailboxes: StreetSpot[] = [];
  for (const drop of options.drops ?? TOWN_DROPS) {
    const item = byAsset(drop.asset);
    const [width, depth] = parseGridSize(item);
    const setback = SETBACK[drop.asset] ?? 0;
    const snap = snapToStreet(plan, { width, depth, setback }, drop.gridX, drop.gridZ, taken, { water });
    if (!snap) continue;
    const box = footprintCells(snap.gridX, snap.gridZ, width, depth, snap.rotation);
    for (const c of box.cells) taken.add(cellKey(c.gridX, c.gridZ));
    // Keep a one-square margin round each building free of other drops' footprints only on the street side.
    placements.push(placement(item, snap.gridX, snap.gridZ, snap.rotation));
    doors.push({ x: snap.door.x, z: snap.door.z });
    if (setback) {
      // A front path from the door to the footpath, across the front garden.
      const len = setback * STREET_CELL;
      const cx = snap.door.x - snap.door.dx * len / 2, cz = snap.door.z - snap.door.dz * len / 2;
      paths.push({ x: cx, z: cz, w: snap.door.dx !== 0 ? len : 1.3, d: snap.door.dz !== 0 ? len : 1.3, kind: "path" });
      // A letterbox beside the gate.
      mailboxes.push({ x: snap.door.x - snap.door.dx * 0.6 + snap.door.dz * 1.4, z: snap.door.z - snap.door.dz * 0.6 - snap.door.dx * 1.4, yaw: Math.atan2(snap.door.dx, snap.door.dz) });
      // The garden squares count as taken (no one builds in someone's front yard).
      const span = snap.door.dx !== 0 ? [box.minZ, box.maxZ] : [box.minX, box.maxX];
      const edge = snap.door.dx > 0 ? box.maxX : snap.door.dx < 0 ? box.minX : snap.door.dz > 0 ? box.maxZ : box.minZ;
      for (let a = span[0]; a <= span[1]; a++) for (let s = 1; s <= setback; s++) taken.add(snap.door.dx !== 0 ? cellKey(edge + snap.door.dx * s, a) : cellKey(a, edge + snap.door.dz * s));
    }
  }
  const around = streetSurroundings(plan, taken, water, { minX: -46, maxX: 56, minZ: 4, maxZ: 64 }, { level, doors, lots: options.dressing !== false });
  const envTiles = options.bridges?.size ? tiles.map((t) => options.bridges!.has(cellKey(t.gridX, t.gridZ)) ? { ...t, tileType: "water" as const } : t) : undefined;
  return { placements: [...placements, ...trees], tiles, envTiles, plan, lamps: around.lamps, trees: around.trees, extras: { lawns: around.lawns, fences: around.fences, paths, mailboxes, benches: around.benches, signals: around.signals } };
}
