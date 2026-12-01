import assert from "node:assert/strict";
import {
  canWaitToStart,
  everyRealmChosen,
  initialStartingLevels,
  NOT_YET,
  realmChoice,
  realmMathsArea,
  realmsAboveLevel,
  realmsThatOpen,
  startingLevelsToSave,
  suggestedStartingLevels,
} from "@/lib/parent-placement-guide";
import {
  AUSTRALIAN_STATES,
  RESULT_NOT_LISTED,
  STATE_REPORTS,
  startingLevelFromReport,
  teacherLevelMessage,
  type AustralianState,
} from "@/lib/parent-starting-level";
import { learnerRealmUnlockState } from "@/lib/realm-unlock";
import { getLiveRealmDefinitions } from "@/lib/realms/realm-registry";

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

const realm = (realmId: string) => realms.find((candidate) => candidate.realmId === realmId)!;
const ids = (list: readonly { realmId: string }[]) => list.map(({ realmId }) => realmId).sort();
const everyRealmAt = (level: string) => Object.fromEntries(realms.map(({ realmId }) => [realmId, level]));
const waiting = (choices: Record<string, string>) => ids(realms.filter((candidate) => canWaitToStart(candidate, choices)));

check("a realm can wait until a realm that starts lower reaches its first level", () => {
  assert.deepEqual(waiting({ number: "Prep", measurement: "Prep", space: "Prep" }), ["chance", "pattern", "statistics"]);
  assert.deepEqual(waiting({ number: "Year 2", statistics: "Year 2" }), ["chance", "pattern"]);
  assert.deepEqual(waiting({ number: "Year 2", statistics: "Year 3" }), []);
  assert.deepEqual(waiting({ number: "Year 8" }), [], "Levels 7 and 8 count");
});

check("Pattern Peaks and Chance Hollow never stop each other from waiting", () => {
  assert.deepEqual(waiting({ ...everyRealmAt("Year 2"), pattern: "Year 4", chance: "Year 4" }), ["chance", "pattern"]);
  assert.deepEqual(ids(realmsThatOpen(realm("pattern"), realms)), ["measurement", "number", "space", "statistics"]);
});

check("a waiting realm needs a level again once the other choices would open it", () => {
  const choices = { ...everyRealmAt("Year 2"), pattern: NOT_YET, chance: NOT_YET };
  assert.equal(realmChoice(realm("pattern"), choices), NOT_YET);
  assert.equal(everyRealmChosen(realms, choices), true);
  const raised = { ...choices, number: "Year 3" };
  assert.equal(realmChoice(realm("pattern"), raised), "");
  assert.equal(everyRealmChosen(realms, raised), false);
});

check("the calculator names the realms that start above a level", () => {
  assert.deepEqual(ids(realmsAboveLevel(realms, 0)), ["chance", "pattern", "statistics"]);
  assert.deepEqual(ids(realmsAboveLevel(realms, 2)), ["chance", "pattern"]);
  assert.deepEqual(ids(realmsAboveLevel(realms, 3)), []);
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

check("every chosen level is saved, and only an already placed realm is told to wait", () => {
  const choices = { number: "Year 2", statistics: "Year 2", pattern: NOT_YET };
  assert.deepEqual(startingLevelsToSave(choices, ["number", "statistics"]), { number: "Year 2", statistics: "Year 2" });
  assert.deepEqual(startingLevelsToSave(choices, ["number", "statistics", "pattern"]), choices);
});

const unlocked = (realmId: string, levels: Record<string, string>, homeLearner = true) => learnerRealmUnlockState({
  realmId,
  levels: Object.entries(levels).map(([realm_id, working_level]) => ({ realm_id, working_level })),
  schoolYear: "Year 4",
  homeLearner,
}).unlocked;

check("a Home learner's school year never opens a realm that's waiting", () => {
  const levelTwo = { number: "Year 2", measurement: "Year 2", space: "Year 2", statistics: "Year 2" };
  assert.equal(unlocked("pattern-peaks", levelTwo), false);
  assert.equal(unlocked("number-nexus", levelTwo), true);
  assert.equal(unlocked("pattern-peaks", { ...levelTwo, number: "Year 3" }), true);
  assert.equal(unlocked("pattern-peaks", { ...levelTwo, number: "Year 7" }), true);
  assert.equal(unlocked("chance-hollow", { ...levelTwo, pattern: "Year 3" }), false);
  assert.equal(unlocked("pattern-peaks", { ...levelTwo, pattern: "Year 3" }), true, "a placed realm is always open");
});

check("school learners keep the school-year rule", () => {
  assert.equal(unlocked("pattern-peaks", { number: "Year 2" }, false), true);
});

function level(state: AustralianState, year: number, result: string) {
  const answer = startingLevelFromReport(state, year, result);
  assert.equal(answer.kind, "level", `${state} Year ${year} ${result}`);
  return answer as Extract<typeof answer, { kind: "level" }>;
}

check("the calculator gives the approved levels", () => {
  assert.deepEqual(level("VIC", 3, "2.5"), { kind: "level", level: 2, checkWithTeacher: false });
  assert.equal(level("VIC", 4, "3.0").level, 3);
  assert.equal(level("VIC", 4, "3.5").level, 3);
  assert.deepEqual(level("VIC", 4, "2.0"), { kind: "level", level: 2, checkWithTeacher: true });
  assert.deepEqual(level("VIC", 1, "0"), { kind: "level", level: 0, checkWithTeacher: true });
  const grades = (year: number) => ["0", "1", "2", "3", "4"].map((result) => level("NSW", year, result).level);
  assert.deepEqual(grades(4), [4, 3, 3, 2, 1]);
  assert.deepEqual(grades(2), [2, 1, 1, 0, 0]);
  assert.deepEqual(grades(1), [1, 1, 1, 0, 0]);
});

check("no answer is above the school year, and a better result never gives a lower level", () => {
  let combinations = 0;
  for (const state of AUSTRALIAN_STATES) {
    for (let year = 1; year <= 8; year += 1) {
      const results = STATE_REPORTS[state].results(year);
      const answers = results.map(({ value }) => level(state, year, value));
      const worstFirst = state === "VIC" ? answers : [...answers].reverse();
      worstFirst.forEach((answer, index) => {
        assert.ok(answer.level >= 0 && answer.level <= year);
        if (index > 0) assert.ok(answer.level >= worstFirst[index - 1]!.level, `${state} Year ${year}`);
        if (answer.level === 0) assert.equal(answer.checkWithTeacher, true);
        combinations += 1;
      });
    }
  }
  assert.ok(combinations > 0);
});

check("parents are sent to the teacher when the report can't be turned into a level", () => {
  assert.equal(startingLevelFromReport("NT", 4, "").kind, "ask-teacher");
  assert.equal(startingLevelFromReport("QLD", 2, "").kind, "ask-teacher");
  assert.equal(startingLevelFromReport("ACT", 4, RESULT_NOT_LISTED).kind, "ask-teacher");
  assert.equal(level("QLD", 3, "2").level, 2);
});

check("the calculator waits for every choice, and the first year of school starts at Ground", () => {
  assert.equal(startingLevelFromReport(null, null, "").kind, "incomplete");
  assert.equal(startingLevelFromReport("VIC", 3, "").kind, "incomplete");
  for (const state of AUSTRALIAN_STATES) assert.deepEqual(level(state, 0, ""), { kind: "level", level: 0, checkWithTeacher: false });
});

check("one suggested level fills in every realm and can be confirmed as it is", () => {
  const level2 = suggestedStartingLevels(realms, 2);
  assert.deepEqual(level2, { number: "Year 2", measurement: "Year 2", space: "Year 2", statistics: "Year 2", pattern: NOT_YET, chance: NOT_YET });
  for (let index = 0; index <= 6; index += 1) {
    const choices = suggestedStartingLevels(realms, index);
    assert.ok(everyRealmChosen(realms, choices), `Level ${index}`);
    for (const realm of realms) assert.ok(choices[realm.realmId] === NOT_YET || realm.levels.includes(choices[realm.realmId]!), `${realm.realmId} Level ${index}`);
  }
  // Moving one realm up means the waiting realms need a level.
  assert.equal(everyRealmChosen(realms, { ...level2, number: "Year 3" }), false);
});

check("only Victoria asks for a level from the report", () => {
  for (const state of AUSTRALIAN_STATES) assert.equal(/level/i.test(STATE_REPORTS[state].resultLabel), state === "VIC", state);
});

check("the teacher message names the child and uses the state's wording", () => {
  assert.match(teacherLevelMessage("Mia", "VIC"), /Which curriculum level should Mia be working on now/);
  assert.match(teacherLevelMessage("Mia", "NSW"), /Which year level of maths work should Mia be working on now/);
});

console.log(`${passed} parent placement guide checks passed.`);
