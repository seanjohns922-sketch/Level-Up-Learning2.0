// RELIQ cards unlocked by a pre-test are always real cards. Pattern Peaks and Chance Hollow start at
// Level 3, so a first pre-test there that isn't passed unlocks no earlier card (it once showed "Unknown Legend").
import assert from "node:assert/strict";
import { getAllLegends, getLegendById, getLegendIdsBeforeYear, getLegendIdsUpToYear } from "../data/legends.ts";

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
console.log("legend unlocks: every unlocked card is real; later-starting realms unlock nothing earlier");
