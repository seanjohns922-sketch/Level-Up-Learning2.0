// Run from the repository root with Node 24.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/")) name = pathToFileURL(name.slice(2)).href;
    if ((name.startsWith(".") || name.startsWith("file:")) && !name.endsWith(".ts")) name += ".ts";
    return next(name, context);
  }
});

const { CENTRAL_WORLD_SHOP_ROWS } = await import("../lib/world3d/central-world-customisation-catalog.ts");
const { CENTRAL_WORLD_STARTER_SCENERY } = await import("../lib/world3d/central-world-editor-catalog.ts");
const { HUB_V2_BUILD_RULES: rules, hubCanStand } = await import("../lib/world3d/central-world-v2.ts");
const { centralWorldPlacementProblem: problem } = await import("../lib/world3d/central-world-layout.ts");
const { marketplaceDestination, marketplacePreview } = await import("../lib/world3d/marketplace-destination.ts");
const { isMarketplaceItemListed } = await import("../lib/marketplace-visuals.ts");
const { carItemKey, carToDrive } = await import("../lib/world3d/cars.ts");
const { boatItemKey, boatToRide } = await import("../lib/world3d/boats.ts");
const rows = CENTRAL_WORLD_SHOP_ROWS.filter(item => item.purchasable && isMarketplaceItemListed(item));
const owned = new Set(rows.map(item => item.item_key));
const items = new Map([...rows, ...CENTRAL_WORLD_STARTER_SCENERY].map(item => [item.item_key, item]));
const rail = CENTRAL_WORLD_STARTER_SCENERY.find(item => item.metadata.worldAssetKey === "rail_straight");
const track = { itemId: rail.item_key, placementId: "rail", gridX: 25, gridZ: 25, rotation: 0 };
const counts = { unique: 0, repeat: 0, trains: 0, cars: 0, boats: 0, kits: 0, fixed: 0 };
for (const item of rows) {
  const key = item.item_key;
  assert.equal(marketplaceDestination(item, new Set()), null, key);
  const action = marketplaceDestination(item, owned);
  if (action.kind === "go") {
    if (action.car) {
      assert.equal(carItemKey(carToDrive({ style: action.car, colour: "#123456" }, owned)), key);
      counts.cars++;
    } else if (action.boat) {
      assert.equal(boatItemKey(boatToRide(action.boat, owned)), key);
      counts.boats++;
    } else if (action.kit) {
      assert.equal("central_world_kit_" + action.kit, key);
      counts.kits++;
    } else {
      assert.equal(item.metadata.premiumFixed, true);
      counts.fixed++;
    }
    continue;
  }
  const preview = placed => marketplacePreview(item, placed, items, [], rules, hubCanStand);
  const train = item.metadata.marketplaceCategory === "trains";
  const placed = train ? [track] : [];
  const first = preview(placed);
  assert.equal(problem(first, item, placed, items, [], rules), null, key);
  if (train) {
    counts.trains++;
    assert.equal(problem(preview([]), item, [], items, [], rules), "needs-track");
    const near = { ...track, gridX: 17, placementId: "near" };
    assert.equal(preview([track, near]).gridX, 17);
    const other = rows.find(row => row !== item && row.metadata.marketplaceCategory === "trains");
    assert.equal(preview([track, near, { ...first, gridX: 17, itemId: other.item_key }]).gridX, 25);
  }
  const next = preview([...placed, first]);
  if (next.placementId === first.placementId) {
    assert.deepEqual(next, first);
    counts.unique++;
  } else {
    assert.equal(problem(next, item, [...placed, first], items, [], rules), null, key);
    counts.repeat++;
  }
}
assert.deepEqual(counts, { unique: 21, repeat: 45, trains: 10, cars: 4, boats: 4, kits: 2, fixed: 1 });
console.log("Marketplace destinations passed", counts);
