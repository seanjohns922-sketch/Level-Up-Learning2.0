// Central hub release fixes (2 Jan 2027): retired items never block building, a URL flag never
// turns a real student's hub into the demo, visiting never spends or shows the visitor's own items,
// old iPads start on low quality, the free basics cost nothing, and a friend's streets look like theirs.
// No database, browser or dev server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const storage = new Map();
const localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) };
let search = "";
globalThis.localStorage = localStorage;
globalThis.window = { localStorage, get location() { return { search }; }, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
const rpcCalls = [];
globalThis.fetch = async (input) => {
  rpcCalls.push(String(input?.url ?? input));
  return new Response(JSON.stringify({ message: "offline in tests" }), { status: 503, headers: { "content-type": "application/json" } });
};

const world = read("components/world3d/CentralWorld.tsx");

// 5. A saved world holding an unknown or retired item: everything else still places; only the home waits
// (its footprint can't be guessed), and nothing lands on the unknown item's own square.
const layout = await import("../lib/world3d/central-world-layout.ts");
const { centralWorldPlacementProblem, CENTRAL_WORLD_HOME_ITEM: homeItem, CENTRAL_WORLD_HOME_KEY: homeKey, DEFAULT_HOME_PLACEMENT: home } = layout;
const tree = { ...homeItem, item_key: "tree", metadata: { gridSize: "1x1" } };
const items = new Map([[homeKey, homeItem], ["tree", tree]]);
const retired = { placementId: "old-1", itemId: "central_world_retired_thing", gridX: 14, gridZ: 14, rotation: 0 };
const placed = [home, retired];
assert.equal(centralWorldPlacementProblem({ placementId: "t1", itemId: "tree", gridX: 18, gridZ: 14, rotation: 0 }, tree, placed, items), null, "a retired item doesn't block building elsewhere");
assert.equal(centralWorldPlacementProblem({ placementId: "t2", itemId: "tree", gridX: 14, gridZ: 14, rotation: 0 }, tree, placed, items), "occupied", "nothing lands on the retired item's square");
assert.equal(centralWorldPlacementProblem({ ...home, gridX: 12, gridZ: 4 }, homeItem, placed, items), "occupied", "the home still waits for every footprint");

// 6. ?teacher_preview=1 is the demo only without a real student signed in; the hub and its entry follow
// isDemoPreviewMode, and the garage's unequip stays in the demo copy in preview.
const { isDemoPreviewMode } = await import("../lib/demo-mode.ts");
search = "?teacher_preview=1";
storage.set("lul_active_student_v1", "51ee66a1-87ce-45f9-9745-213f584093af");
assert.equal(isDemoPreviewMode(), false, "a signed-in student with ?teacher_preview=1 keeps their own hub");
storage.set("lul_active_student_v1", "demo-preview");
assert.equal(isDemoPreviewMode(), true, "a teacher preview is the demo");
assert.ok(world.includes("const preview = isDemoPreviewMode();") && !world.includes('searchParams.get("teacher_preview") === "1"'), "the hub never reads the URL flag on its own");
const entry = read("components/world3d/CentralWorld3DEntry.tsx");
assert.ok(entry.includes("const preview = storedPreview || (teacherPreview && !signedIn);"), "the entry still restores a signed-in student's journey");
const economy = await import("../lib/economy.ts");
storage.set("lul:demo-preview:equipped_v1", JSON.stringify({ kart_body: "x" }));
search = "";
storage.set("lul_active_student_v1", "51ee66a1-87ce-45f9-9745-213f584093af");
await economy.unequipEconomySlot("demo-preview", "kart_body", true).catch(() => undefined);
assert.ok(!rpcCalls.some((url) => url.includes("unequip_economy_slot_secure")), "preview unequip never calls the server");
assert.equal(JSON.parse(storage.get("lul:demo-preview:equipped_v1")).kart_body, undefined, "it unequips the demo copy");
await economy.unequipEconomySlot("51ee66a1-87ce-45f9-9745-213f584093af", "kart_body").catch(() => undefined);
assert.ok(rpcCalls.some((url) => url.includes("unequip_economy_slot_secure")), "(a real student's unequip does reach the server)");
assert.ok(world.includes("unequipEconomySlot(id, slot, preview)"), "the garage passes preview through");

// 3. Visiting: the friend's items stay on show, and none of my purchases or upgrades happen there.
assert.ok(/function showMyInventory\(state: Pick<EconomyState, "inventory">\) \{\s*if \(!visitId\) setOwnedItemKeys/.test(world), "my inventory never replaces the friend's while visiting");
assert.equal((world.match(/setOwnedItemKeys\(new Set\((?:state|bought)\.inventory/g) ?? []).length, 1, "every purchase goes through showMyInventory");
assert.ok(world.includes("if (visitId || upgradingHome ||") && world.includes("if (visitId || garageBusy ||"), "no upgrades or garage purchases while visiting");
assert.ok(world.includes("next={visiting ? null : nextBuildKitUpgrade(tabKit.kit, ownedItemKeys)}"), "no kit upgrade button while visiting");
assert.ok(world.includes('paletteTab === "race" && raceLevel && !visiting ? ('), "no Kart garage card while visiting");
assert.ok(world.includes("onGarage={visiting ? undefined : openGarage}") && read("components/world3d/premium-items/RaceHud.tsx").includes("{onGarage ? <button"), "no Garage button on a friend's track");
assert.ok(world.includes("? visiting ? null : <PremiumHomeUpgradeRows"), "no Tower Shield upgrade while visiting");

// 2. Start fresh is the owner's alone.
assert.ok(/\{visiting \? null : <>\s*<hr \/>\s*<button[^>]*>.*Start fresh…<\/button>/.test(world) && world.includes("function startFreshWorld() {\n    if (visiting) return;"), "Start fresh is hidden (and refused) while visiting");

// 1 and 8. Leaving a friend's world waits for a save in flight, then ends the visit, from Go home, my
// home and the Tower alike; a new visit drops leftover edits.
assert.ok(/await leaveVisitWorld\(placementScope\);\s*if \(friendWorld && !visitOver\) await endVisit\(/.test(world), "the save finishes before the visit ends");
assert.ok(world.includes("const goHome = () => leaveVisit(") && /function enterMyHome\(\) \{\s*if \(transitioning\) return;\s*leaveVisit\(/.test(world) && /function enterTower\(\) \{[\s\S]{0,80}leaveVisit\(/.test(world), "Go home, ENTER MY HOME and ENTER TOWER end the visit first");
assert.ok(world.includes("if (visitId) startVisitWorld(placementScope);"), "a new visit starts clean");

// 8. A friend's streets follow their world: finished builds with smart streets on mark roads dressed.
const { worldUsesSmartStreets } = await import("../lib/world3d/street-planting.ts");
const road = (gridX, dressed) => ({ gridX, gridZ: 0, tileType: "road", ...(dressed ? { dressed: true } : {}) });
assert.equal(worldUsesSmartStreets([]), true, "no roads: the default");
assert.equal(worldUsesSmartStreets([road(0, true), road(1)]), true, "built with smart streets on");
assert.equal(worldUsesSmartStreets([road(0), road(1), { gridX: 3, gridZ: 0, tileType: "path" }]), false, "plain roads: switched off");
assert.ok(world.includes("(visiting ? worldUsesSmartStreets(groundTiles) : smartStreetsChosen)"), "the visitor's hub follows the friend's streets");

// 4. Old touch devices start on low; ?quality= wins and is remembered; laptops and unknown devices stay medium.
const { chooseCentralWorldQuality: choose, readCentralWorldQuality, CENTRAL_WORLD_QUALITY_KEY } = await import("../lib/world3d/central-world-quality.ts");
assert.equal(choose({ touch: true, cores: 4 }), "low", "a 2018 iPad (4 cores)");
assert.equal(choose({ touch: true, memoryGb: 3, cores: 8 }), "low", "a low-memory tablet");
assert.equal(choose({ touch: true, cores: 8 }), "medium");
assert.equal(choose({ touch: false, cores: 4, memoryGb: 4 }), "medium", "laptops keep medium");
assert.equal(choose({ touch: true }), "medium", "unknown hardware is never reduced on a guess");
assert.equal(choose({ requested: "high", touch: true, cores: 2 }), "high", "?quality= wins");
assert.equal(choose({ requested: "nonsense", stored: "low" }), "low", "the remembered choice comes next");
globalThis.navigator ??= {};
Object.defineProperty(globalThis, "navigator", { value: { maxTouchPoints: 5, hardwareConcurrency: 4 }, configurable: true });
storage.delete(CENTRAL_WORLD_QUALITY_KEY);
assert.equal(readCentralWorldQuality(null), "low", "an old iPad starts on low");
assert.equal(readCentralWorldQuality("high"), "high");
assert.equal(storage.get(CENTRAL_WORLD_QUALITY_KEY), "high", "?quality= is remembered");
assert.equal(readCentralWorldQuality(null), "high", "and used next time");
assert.ok(world.includes("useState<CentralWorldQuality>(() => readCentralWorldQuality(requestedQuality))"), "the hub reads its quality once");

// 7. The free basics cost nothing in the code catalogue too (20261230100000_free_basics.sql), and say so.
const rows = [
  ...(await import("../lib/world3d/cars.ts")).CAR_SHOP_ITEMS,
  ...(await import("../lib/world3d/boats.ts")).BOAT_SHOP_ITEMS,
  ...(await import("../lib/world3d/train-catalogue.ts")).TRAIN_CATALOGUE,
  ...(await import("../lib/world3d/skate-kit.ts")).SKATE_KIT_SHOP_ITEMS,
  ...(await import("../lib/world3d/race-kit.ts")).RACE_KIT_SHOP_ITEMS,
  ...(await import("../lib/world3d/premium-homes.ts")).PREMIUM_HOME_SHOP_ITEMS,
];
const free = ["train_steam", "central_world_car_hatch", "central_world_boat_kayak", "central_world_plot_1_city_park_bbq", "central_world_plot_1_city_outdoor_setting", "central_world_plot_1_sport_footy", "central_world_kit_skate", "central_world_kit_race"];
for (const key of free) {
  const row = rows.find((item) => item.item_key === key);
  assert.ok(row && row.price === 0 && row.metadata.freeForEveryone === true, `${key} is a free basic`);
}
assert.deepEqual(rows.filter((row) => row.metadata.freeForEveryone === true).map((row) => row.item_key).sort(), [...free].sort(), "only the free basics are free for everyone");
assert.ok(rows.filter((row) => !free.includes(row.item_key) && !row.item_key.includes("_upgrade_")).every((row) => row.price > 0), "everything else still costs XP");

console.log("PASS hub release fixes: retired items, preview flag, visiting purchases and upgrades, Start fresh, leaving a visit, friend's streets, old-iPad quality and free basics");
