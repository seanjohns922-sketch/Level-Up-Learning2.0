import type { EconomyItem } from "../economy";
import { ownedWorldUse } from "../marketplace-categories";
import { BOAT_STYLES, boatItemKey } from "./boats";
import { carStyleOf } from "./cars";
import { RACE_KIT } from "./race-kit";
import { SKATE_KIT } from "./skate-kit";
import { itemGroundSize, centralWorldPlacementProblem, selectCentralWorldInventoryPlacement,
  type CentralWorldBuildRules, type CentralWorldGroundTile, type CentralWorldPlacement } from "./central-world-layout";
import { stationRailPlacements } from "./railway";
import { isTrainAsset } from "./train-catalogue";
import { nearestFit, standBehind } from "./walk-build";

export function marketplaceDestination(item: EconomyItem, owned: ReadonlySet<string>) {
  const key = item.item_key;
  if (!owned.has(key)) return null;
  const use = ownedWorldUse(item);
  if (use?.kind !== "go") return use;
  const kit = key === RACE_KIT.unlockKey ? "race" as const : key === SKATE_KIT.unlockKey ? "skate" as const : null;
  return { ...use, kit, car: carStyleOf(key), boat: BOAT_STYLES.find(style => boatItemKey(style) === key) };
}

// Only choose a starting preview. The normal Place action still validates and saves it.
export function marketplacePreview(item: EconomyItem, placements: CentralWorldPlacement[],
  items: Map<string, EconomyItem>, tiles: CentralWorldGroundTile[], rules: CentralWorldBuildRules, canStand: (x: number, z: number) => boolean) {
  const draft = selectCentralWorldInventoryPlacement(item, placements, { gridX: -5, gridZ: 5 });
  if (placements.includes(draft)) return draft;
  const size = itemGroundSize(item, draft.rotation);
  const fits = ({ gridX, gridZ }: Pick<CentralWorldPlacement, "gridX" | "gridZ">) =>
    canStand(...standBehind(gridX, gridZ, size, rules.grid.cellSize)) &&
    !centralWorldPlacementProblem({ ...draft, gridX, gridZ }, item, placements, items, tiles, rules);

  if (isTrainAsset(item.metadata.worldAssetKey)) {
    const rails = placements.flatMap(p => {
      const asset = items.get(p.itemId)?.metadata.worldAssetKey;
      if (asset === "railway_station") return stationRailPlacements(p);
      return asset === "rail_straight" || asset === "rail_corner" ? [p] : [];
    });
    const distance = (p: CentralWorldPlacement) => (p.gridX - draft.gridX) ** 2 + (p.gridZ - draft.gridZ) ** 2;
    const rail = rails.sort((a, b) => distance(a) - distance(b)).find(fits);
    return rail ? { ...draft, gridX: rail.gridX, gridZ: rail.gridZ } : draft;
  }
  // Bound the work on crowded worlds. Check nearby cells first, then sample
  // wider plots for attractions such as the airport and roller coaster.
  const local = nearestFit(draft, fits, 3);
  if (local) return { ...draft, ...local };
  const plot = ({ gridX, gridZ }: { gridX: number; gridZ: number }) =>
    ({ gridX: draft.gridX + gridX * 8, gridZ: draft.gridZ + gridZ * 8 });
  const wider = nearestFit({ gridX: 0, gridZ: 0 }, offset => fits(plot(offset)), 6);
  return wider ? { ...draft, ...plot(wider) } : draft;
}
