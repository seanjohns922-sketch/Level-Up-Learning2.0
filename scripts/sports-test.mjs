// Sports: each court's targets, judging a release and scoring a shot (goals, behinds, aces), the button it shows,
// and the four sports' shop rows (plus basketball moving into the Sports tab) matching the migration.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chooseTarget, planSportShot, SPORT_ACTION, SPORT_KINDS, SPORT_TARGETS, sportBallAt, sportInWorld } from "../lib/world3d/sports.ts";
import { judgeRelease, powerAt, streakMultiplier, sweetZone } from "../lib/world3d/shot-skill.ts";
import { withCourtBest } from "../lib/world3d/court-bests.ts";
import { PREMIUM_HOME_SHOP_ITEMS, PREMIUM_HOME_SPECS, PREMIUM_HOME_UPGRADE_ITEMS, SPORTS_STYLES, premiumHomeItemKey } from "../lib/world3d/premium-homes.ts";
import { centralWorldCategory, MARKETPLACE_CATEGORIES } from "../lib/marketplace-categories.ts";
import { insertedPrice, risesEveryLevel } from "./test-support/catalogue-reprices.mjs";

assert.deepEqual([...SPORT_KINDS], [...SPORTS_STYLES], "every sport in the shop has a game");
assert.deepEqual(SPORT_ACTION, { tennis: "SERVE", soccer: "KICK", footy: "KICK", netball: "SHOOT" });

// Every target sits inside its court's plot at every level.
for (const kind of SPORT_KINDS) {
  const [w, d] = PREMIUM_HOME_SPECS[kind].gridSize.split("x").map((n) => Number(n) * 2);
  for (const level of [1, 2, 3, 4]) for (const [x, y, z] of SPORT_TARGETS[kind][level]) {
    assert.ok(Math.abs(x) <= w / 2 && Math.abs(z) <= d / 2 && y > 0, `${kind} level ${level} target inside the plot`);
  }
}

// Skill: the meter rises and falls; the green zone needs more power and a closer release further out,
// stays generous up close (lay-ups nearly free) and always fits on the meter. Tennis serves stay steady.
assert.deepEqual([powerAt(0), powerAt(0.5), powerAt(1), powerAt(1.5), powerAt(2)], [0, 0.5, 1, 0.5, 0]);
for (const game of ["basketball", "netball", "soccer", "footy"]) {
  const close = sweetZone(game, 1), far = sweetZone(game, 30);
  assert.ok(close.half > far.half && far.half >= 0.085 && far.spot > close.spot, `${game}: far is harder but never hopeless`);
  for (const metres of [0, 3, 8, 15, 40]) {
    const { spot, half } = sweetZone(game, metres);
    assert.ok(spot - half >= 0 && spot + half <= 1, `${game} at ${metres} m: the green zone fits on the meter`);
  }
}
assert.deepEqual(sweetZone("tennis", 3), sweetZone("tennis", 20));
const zone = sweetZone("basketball", 5);
assert.deepEqual([judgeRelease("basketball", 5, zone.spot), judgeRelease("basketball", 5, zone.spot + zone.half * 1.5), judgeRelease("basketball", 5, 0), judgeRelease("basketball", 5, 1)], ["make", "near", "short", "long"]);
assert.ok([0.3, 0.5, 0.7].every((power) => judgeRelease("basketball", 1.5, power) === "make"), "a lay-up goes in from most of the meter");
assert.deepEqual([1, 2, 3, 4, 5, 9].map(streakMultiplier), [1, 1, 2, 2, 3, 3]);
// Bests per kind of court: more points or a faster Around the World replace them; nothing else changes them.
const bests = withCourtBest({}, "basketball", { points: 12 });
assert.deepEqual(withCourtBest(bests, "basketball", { aroundSeconds: 40 }), { basketball: { points: 12, aroundSeconds: 40 } });
assert.equal(withCourtBest(bests, "basketball", { points: 9 }), bests, "a lower score keeps the same bests");
assert.deepEqual(withCourtBest(bests, "soccer", { points: 3 }).soccer, { points: 3, aroundSeconds: undefined });

// Scoring: a footy goal is 6, a behind 1; soccer and netball goals 1; tennis aces 1; misses 0.
const from = [0, 0.3, 0];
const goal = planSportShot("footy", from, [0, 3.5, -7], "make");
assert.deepEqual([goal.points, goal.label, goal.makes], [6, "GOAL!", true]);
const behind = planSportShot("footy", from, [0, 3.5, -40], "near");
assert.deepEqual([behind.points, behind.label, behind.makes], [1, "Behind!", true]);
const missed = planSportShot("footy", from, [0, 3.5, -40], "short");
assert.deepEqual([missed.points, missed.makes], [0, false]);
assert.ok(Math.hypot(missed.to[0], missed.to[2]) < 40, "a short kick lands before the posts");
assert.equal(planSportShot("soccer", from, [0, 1, -6], "make").label, "GOAL!");
assert.equal(planSportShot("soccer", from, [0, 1, -6], "long").label, "Over the bar!");
assert.equal(planSportShot("tennis", [0, 1.9, 0], [5, 0.12, 0], "make").label, "ACE!");
assert.equal(planSportShot("tennis", [0, 1.9, 0], [5, 0.12, 0], "long").label, "Out!");
// A kick flies lower than a netball lob over the same distance, and lands where it was aimed.
const kick = planSportShot("soccer", from, [0, 1, -10], "make"), lob = planSportShot("netball", from, [0, 1, -10], "make");
assert.ok(sportBallAt(kick, 0.5)[1] < sportBallAt(lob, 0.5)[1], "kicks fly lower than lobs");
assert.deepEqual(sportBallAt(kick, 1).map((v) => Math.round(v * 100) / 100 + 0), [0, 1, -10]);

// Aiming: the nearest goal or ring, but in tennis the far side of the net; targets follow rotation.
assert.deepEqual(chooseTarget("soccer", 9, 0, [[-12, 1, 0], [12, 1, 0]]), [12, 1, 0]);
assert.deepEqual(chooseTarget("tennis", 3, 0, [[-5, 0.12, 0], [5, 0.12, 0]]), [-5, 0.12, 0]);
const turned = sportInWorld("footy", 2, [100, 50], 90, [20, 16]);
assert.deepEqual(turned.targets[0].map((v) => Math.round(v * 100) / 100), [92.9, 3.5, 50], "a turned court's goal turns with it");
assert.ok(turned.reach > 12, "the button shows anywhere on the ground");

// Shop rows: four sports in the Sports tab, basketball moved there too, and the migration matches.
const rows = [...PREMIUM_HOME_SHOP_ITEMS, ...PREMIUM_HOME_UPGRADE_ITEMS].filter((row) => SPORTS_STYLES.includes(row.metadata.premiumHome));
assert.equal(rows.length, 4 + 12);
for (const style of SPORTS_STYLES) {
  const unlock = rows.find((row) => row.item_key === premiumHomeItemKey(style));
  assert.ok(unlock && centralWorldCategory(unlock) === "sports", `${style} is in the Sports tab`);
  assert.ok(existsSync(new URL(`../public/marketplace/world-renders/${PREMIUM_HOME_SPECS[style].assetKey}.webp`, import.meta.url)), `${style} shop picture`);
}
const basketball = PREMIUM_HOME_SHOP_ITEMS.find((row) => row.item_key === premiumHomeItemKey("basketball"));
assert.equal(centralWorldCategory(basketball), "sports", "the basketball court shows in the Sports tab");
assert.ok(MARKETPLACE_CATEGORIES.world.some((c) => c.id === "sports" && c.label === "Sports"));
const migration = readFileSync(new URL("../supabase/migrations/20261124220000_sports.sql", import.meta.url), "utf8");
for (const row of rows) assert.ok(migration.split("\n").some((line) => line.startsWith(`('${row.item_key}'`) && line.includes(`, ${insertedPrice(row)}, `)), `migration row for ${row.item_key}`);
assert.equal(migration.split("\n").filter((line) => line.startsWith("('")).length, rows.length);
assert.ok(migration.includes(`where item_key = '${premiumHomeItemKey("basketball")}'`) && migration.includes('"marketplaceCategory":"sports"'), "basketball's row moves to the Sports tab");
assert.ok(!/delete\s+from|create\s+(or\s+replace\s+)?function/i.test(migration.replace(/^--.*$/gm, "")), "additive plus one metadata update");
const models = readFileSync(new URL("../components/world3d/premium-homes/PremiumHomeModels.tsx", import.meta.url), "utf8");
assert.ok(models.includes("...SPORTS_LEVEL_MODELS"), "sports models are registered");
console.log("sports: targets, skill release, goals/behinds/aces, aiming, shop rows and the Sports tab all check out");
