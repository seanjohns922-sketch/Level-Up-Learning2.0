// RELIQ cards unlocked by a pre-test are always real cards. Pattern Peaks and Chance Hollow start at
// Level 3, so a first pre-test there that isn't passed unlocks no earlier card (it once showed "Unknown Legend").
import assert from "node:assert/strict";
import { getAllLegends, getLegendById, getLegendIdsBeforeYear, getLegendIdsUpToYear, getRealmFirstLegend } from "../data/legends.ts";
import { realmOpenFirstLegend, realmOpenSeenId } from "../lib/realm-open.ts";

for (const realm of ["number-nexus", "measurelands", "starpath", "statistica", "pattern-peaks", "chance-hollow"]) {
  for (const year of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Level 7"]) {
    for (const id of [...getLegendIdsBeforeYear(year, realm), ...getLegendIdsUpToYear(year, realm)]) {
      assert.ok(getLegendById(id), `${realm} ${year}: ${id} is a real card`);
    }
  }
}
assert.deepEqual(getLegendIdsBeforeYear("Year 3", "pattern-peaks"), []);
assert.deepEqual(getLegendIdsBeforeYear("Year 3", "chance-hollow"), []);
assert.deepEqual(getLegendIdsUpToYear("Year 3", "chance-hollow"), [getAllLegends("chance-hollow")[0].id]);
assert.equal(getLegendIdsBeforeYear("Year 3", "number-nexus").length, 3, "Prep, Year 1 and Year 2 cards");

// "<Realm> is open!" (7 Dec 2026) shows only when a pre-test isn't passed and unlocks no earlier card: the
// level each realm's cards begin at. Its card is that level's own, shown locked.
const REALMS = ["number-nexus", "measurelands", "starpath", "statistica", "pattern-peaks", "chance-hollow"];
const LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Level 7", "Level 8"];
const FIRST_CARD_LEVEL = { "number-nexus": "Prep", measurelands: "Prep", starpath: "Prep", statistica: "Year 1", "pattern-peaks": "Year 3", "chance-hollow": "Year 3" };
for (const realmId of REALMS) {
  for (const yearLabel of LEVELS) {
    const failed = realmOpenFirstLegend({ yearLabel, realmId, isPostTest: false, passed: false });
    const earlierCards = getLegendIdsBeforeYear(yearLabel, realmId);
    if (yearLabel === FIRST_CARD_LEVEL[realmId]) {
      assert.deepEqual(earlierCards, [], `${realmId} ${yearLabel}: nothing earlier unlocks`);
      assert.ok(failed, `${realmId} ${yearLabel}: a pre-test not passed opens the realm`);
      assert.equal(failed.yearLabel, yearLabel, `${realmId} ${yearLabel}: the locked card is this level's own`);
      assert.equal(failed.id, getRealmFirstLegend(yearLabel, realmId).id);
    } else {
      assert.equal(failed, null, `${realmId} ${yearLabel}: keeps its normal results flow`);
    }
    assert.equal(realmOpenFirstLegend({ yearLabel, realmId, isPostTest: false, passed: true }), null, `${realmId} ${yearLabel}: a passed pre-test never opens the realm`);
    assert.equal(realmOpenFirstLegend({ yearLabel, realmId, isPostTest: true, passed: false }), null, `${realmId} ${yearLabel}: post-tests never open the realm`);
    assert.equal(realmOpenFirstLegend({ yearLabel, realmId, isPostTest: true, passed: true }), null);
  }
}
assert.ok(getLegendIdsBeforeYear("Year 4", "pattern-peaks").length > 0, "A higher failed pre-test still reveals its earlier card");
assert.notEqual(realmOpenSeenId("pattern", "Year 3"), realmOpenSeenId("chance", "Year 3"), "Seen once per realm");
assert.notEqual(realmOpenSeenId("number", "Prep"), realmOpenSeenId("number", "Year 1"), "Seen once per level");

console.log("legend unlocks: every unlocked card is real; later-starting realms unlock nothing earlier; realms open only where nothing earlier unlocks");
