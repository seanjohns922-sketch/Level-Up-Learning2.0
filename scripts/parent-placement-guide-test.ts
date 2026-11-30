import assert from "node:assert/strict";
import {
  canWaitToStart,
  everyRealmChosen,
  initialStartingLevels,
  NOT_YET,
  realmMathsArea,
  reportScoreRows,
  startingLevelsToSave,
  teacherLevelMessage,
} from "@/lib/parent-placement-guide";
import { getLiveRealmDefinitions } from "@/lib/realms/realm-registry";
import { SCHOOL_YEAR_LEVEL_OPTIONS } from "@/lib/studentLevelLabel";

let passed = 0;
function check(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`PASS ${name}`);
}

const realms = getLiveRealmDefinitions().map((realm) => ({ realmId: realm.realmId as string, levels: realm.levelLabels }));

check("every live realm names the maths area to ask about", () => {
  for (const realm of realms) assert.ok(realmMathsArea(realm.realmId), `${realm.realmId} has no maths area`);
});

check("only realms that start above the school year can wait", () => {
  const waiting = (year: string) => realms.filter((realm) => canWaitToStart(realm, year)).map((realm) => realm.realmId).sort();
  assert.deepEqual(waiting("Prep"), ["chance", "pattern", "statistics"]);
  assert.deepEqual(waiting("Year 2"), ["chance", "pattern"]);
  assert.deepEqual(waiting("Year 3"), []);
});

check("no level is guessed from the school year", () => {
  assert.deepEqual(initialStartingLevels(realms, "Year 5"), {});
  assert.deepEqual(initialStartingLevels(realms, "Year 2"), { pattern: NOT_YET, chance: NOT_YET });
});

check("parents can only confirm once every realm has a choice", () => {
  const waiting = initialStartingLevels(realms, "Prep");
  assert.equal(everyRealmChosen(realms, waiting), false);
  assert.equal(everyRealmChosen(realms, { ...waiting, number: "Prep", measurement: "Prep", space: "Prep" }), true);
});

check("waiting realms are not saved and every chosen realm is", () => {
  assert.deepEqual(startingLevelsToSave({ number: "Year 2", statistics: "Year 3", pattern: NOT_YET }), { number: "Year 2", statistics: "Year 3" });
});

check("report scores start at the level after the one achieved", () => {
  const rows = new Map(reportScoreRows(SCHOOL_YEAR_LEVEL_OPTIONS).map((row) => [row.score, row.startAt]));
  assert.equal(rows.get("Below Foundation (F)"), "Ground Level");
  assert.equal(rows.get("F or F.5"), "Level 1");
  assert.equal(rows.get("2.0 or 2.5"), "Level 3");
  assert.equal(rows.get("3.0 or 3.5"), "Level 4");
  assert.equal(rows.get("7.0 or above"), "Level 8");
  assert.equal(rows.size, SCHOOL_YEAR_LEVEL_OPTIONS.length);
});

check("the teacher message names the child", () => {
  assert.match(teacherLevelMessage("Mia"), /should Mia be working on now/);
});

console.log(`${passed} parent placement guide checks passed.`);
