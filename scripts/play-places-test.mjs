// Play places: the six big places the explorer walks up to and plays (Mini Golf, Water Park, Roller
// Coaster, Airport, BMX Track, Bowling). Checks their shop rows match the migration, they show in the
// Play places tab with a picture, every place's game is registered under its style, and the hub offers
// PLAY, runs the game on the plot and hands back afterwards.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MARKETPLACE_CATEGORIES, centralWorldCategory } from "../lib/marketplace-categories.ts";
import { PLAY_PLACE_STYLES, PREMIUM_HOME_SHOP_ITEMS, PREMIUM_HOME_SPECS, PREMIUM_HOME_UPGRADE_ITEMS, isPlayPlaceStyle, premiumHomeItemKey } from "../lib/world3d/premium-homes.ts";
import { insertedPrice, risesEveryLevel } from "./test-support/catalogue-reprices.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

assert.deepEqual([...PLAY_PLACE_STYLES], ["mini_golf", "water_park", "roller_coaster", "airport", "bmx_track", "bowling"]);
assert.ok(isPlayPlaceStyle("roller_coaster") && !isPlayPlaceStyle("basketball"));

// Shop rows: an unlock in the Play places tab and three in-world upgrades each, all in the migration.
const rows = [...PREMIUM_HOME_SHOP_ITEMS, ...PREMIUM_HOME_UPGRADE_ITEMS].filter((row) => PLAY_PLACE_STYLES.includes(row.metadata.premiumHome));
assert.equal(rows.length, 6 + 18);
for (const style of PLAY_PLACE_STYLES) {
  const spec = PREMIUM_HOME_SPECS[style];
  assert.ok(spec.metres && spec.marketplaceCategory === "play_places", `${style} is a metre model in the Play places set`);
  const unlock = rows.find((row) => row.item_key === premiumHomeItemKey(style));
  assert.ok(unlock && centralWorldCategory(unlock) === "play_places", `${style} is in the Play places tab`);
  assert.ok(existsSync(new URL(`../public/marketplace/world-renders/${spec.assetKey}.webp`, import.meta.url)), `${style} shop picture`);
}
assert.ok(MARKETPLACE_CATEGORIES.world.some((c) => c.id === "play_places" && c.label === "Play places"));
const migration = read("supabase/migrations/20261214120000_play_places.sql");
for (const row of rows) assert.ok(migration.split("\n").some((line) => line.startsWith(`('${row.item_key}'`) && line.includes(`, ${insertedPrice(row)}, `) && line.includes(`"premiumHome":"${row.metadata.premiumHome}"`)), `migration row for ${row.item_key}`);
assert.equal(migration.split("\n").filter((line) => line.startsWith("('")).length, rows.length);
// The plot comes from the code (parseGridSize uses the spec's footprint, not the stored gridSize), so a
// row's gridSize may be older than the code: the BMX Track shipped as 46x35 and was trimmed to 46x32 to fit
// an empty world. The world-scale suite checks every place can actually be placed.
for (const style of PLAY_PLACE_STYLES) assert.ok(migration.includes(`"premiumHome":"${style}"`) && migration.includes('"gridSize":"'), `${style} has a plot in the migration`);
assert.ok(!/delete\s+from|update\s+public|create\s+(or\s+replace\s+)?function/i.test(migration.replace(/^--.*$/gm, "")), "additive only");

// Every style has a place whose key is the style, so the hub finds its model and its game.
const index = read("components/world3d/play-places/index.ts");
const files = { mini_golf: "mini-golf", water_park: "water-park", roller_coaster: "roller-coaster", airport: "airport", bmx_track: "bmx-track", bowling: "bowling" };
for (const style of PLAY_PLACE_STYLES) {
  assert.ok(read(`components/world3d/play-places/${files[style]}.tsx`).includes(`key: "${style}"`), `${style}'s place has the style as its key`);
  assert.ok(index.includes(`from "./${files[style]}"`), `${style} is in PLAY_PLACES`);
}

// The hub: PLAY near a placed place, the game stood on its plot, its screen, and the model told it is in play.
const hub = read("components/world3d/CentralWorld.tsx");
assert.ok(hub.includes('nearPlayPlace ? { label: "PLAY", icon: "play", onClick: runActiveAction }') && hub.includes("if (nearPlayPlace) startPlayPlace(nearPlayPlace);"), "PLAY shows by a placed play place");
assert.ok(hub.includes("<PlayPlaceInHub") && hub.includes("<PlayHudPanel") && hub.includes("Boolean(fairRide) || Boolean(playRun)"), "playing hides the explorer and runs the game with its screen");
assert.ok(hub.includes("<PremiumHomeWorldContext.Provider value={homeWorldInPlay}>") && read("components/world3d/CentralWorldEnvironment.tsx").includes("<PlacementIdContext.Provider value={placement.placementId ?? null}>"), "the place being played knows it");
assert.ok(hub.includes("const playBusy = Boolean(race || drive || boat || fairRide || playSession)"), "pop-ups wait while playing");
assert.ok(read("components/world3d/premium-homes/PremiumHomeModels.tsx").includes("...PLAY_PLACE_LEVEL_MODELS"), "play place models are registered");
const kit = read("components/world3d/play-places/play-kit.tsx");
assert.ok(kit.includes("export function PlayStage") && kit.includes("showStage(stage, camera)"), "games run in the place's own space and the camera follows the plot");
console.log("play places: 6 places, 24 shop rows match the migration, Play places tab and pictures, games registered, PLAY and the game wired into the hub");
