import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// The rebuilt realm worlds open lessons through one shared link. These checks pin
// what the big start button says and where a student comes back to.
const { describeNextStep, districtWeekNodes, returnDistrict, weekNodeAction, weeksCleared, worldReturnHref } = await import("../lib/world3d/realm-world-link.ts");
const { isRealmWorldsV2Enabled } = await import("../lib/world3d/realm-worlds-v2.ts");

const next = (label, route = "/lesson?x=1") => describeNextStep({ label, route, gateId: "g", spawnPointId: "s" }, 4);
assert.deepEqual(next("Week 3 Lesson 2"), { kind: "lesson", week: 3, lesson: 2, buttonLabel: "START WEEK 3 · LESSON 2" });
assert.deepEqual(next("Week 5 Quiz"), { kind: "quiz", week: 5, buttonLabel: "TAKE THE WEEK 5 QUIZ" });
assert.equal(next("Year 4 Post-Test", "/posttest?year=Year%204").kind, "posttest");
assert.equal(next("Anything", "/posttest?year=Year%204").buttonLabel, "START THE POST-TEST");
assert.equal(next("Year 4 complete", "/measurelands").kind, "complete");
assert.deepEqual(next("Something new"), { kind: "other", buttonLabel: "START WEEK 4" });
for (const label of ["Week 3 Lesson 2", "Week 5 Quiz"]) assert.doesNotMatch(next(label).buttonLabel, /\d:\d/, "Labels say Week 3 · Lesson 1, never 3:1");

assert.equal(worldReturnHref("/world/starpath?level=Year%203", "sp", "d 1"), "/world/starpath?level=Year%203&spawn=sp&district=d%201");
assert.equal(worldReturnHref("/world/starpath", "sp", "d"), "/world/starpath?spawn=sp&district=d");

const node = (week, districtId, state, extra = {}) => ({ id: `w${week}`, label: `Week ${week}`, week, districtId, route: `/program?week=${week}`, state, spawnPointId: `w${week}`, nextActivityType: "lesson", lessonNumber: 1, ...extra });
const state = {
  completedWeeks: [1, 2],
  districts: [{ id: "a" }, { id: "b" }],
  weekNodes: [node(4, "b", "available"), node(1, "a", "completed"), node(3, "b", "current"), node(2, "a", "completed")],
};
assert.deepEqual(districtWeekNodes(state, "b").map((n) => n.week), [3, 4], "A district lists its weeks in order");
assert.equal(weeksCleared(state), 2);
assert.equal(returnDistrict(state, "b")?.id, "b");
assert.equal(returnDistrict(state, "gone"), null, "An unknown district in the link falls back to the normal spawn");
assert.equal(returnDistrict(state, null), null);

assert.equal(weekNodeAction(node(1, "a", "locked")), "LOCKED");
assert.equal(weekNodeAction(node(1, "a", "completed")), "PLAY AGAIN");
assert.equal(weekNodeAction(node(1, "a", "current", { lessonNumber: 2 })), "LESSON 2");
assert.equal(weekNodeAction(node(1, "a", "available", { nextActivityType: "quiz", lessonNumber: undefined })), "QUIZ");

const search = (world) => ({ get: (name) => (name === "world" ? world : null) });
assert.equal(isRealmWorldsV2Enabled(search(null)), true, "The rebuilt worlds are on by default");
assert.equal(isRealmWorldsV2Enabled(search("classic")), false, "?world=classic opens the classic world");
process.env.NEXT_PUBLIC_REALM_WORLDS_V2 = "0";
assert.equal(isRealmWorldsV2Enabled(search(null)), false, "The env switch turns them off site-wide");
delete process.env.NEXT_PUBLIC_REALM_WORLDS_V2;

const hook = await readFile(new URL("../components/world3d/realm-v2/useRealmWorldLink.ts", import.meta.url), "utf8");
assert.doesNotMatch(hook, /saveRealmLessonAttempt|saveRealmAssessment|markLessonComplete|markQuizComplete|supabase/, "The world link must never write learning state");
assert.match(hook, /rememberWorld3DWeekEntry/, "Opening a week must remember the way back to the world");
assert.match(hook, /rememberWorld3DPosttestEntry/, "Opening the post-test must remember the way back to the world");

const heldKeys = await readFile(new URL("../components/world3d/use-held-keys.ts", import.meta.url), "utf8");
assert.match(heldKeys, /event\.metaKey \|\| event\.ctrlKey \|\| event\.altKey/, "Shortcuts such as Cmd+Shift+5 (screen recording) must not hold Shift and make the explorer run");
assert.match(heldKeys, /"blur", release/, "Leaving the window lets go of every key");
const player = await readFile(new URL("../components/world3d/SharedWorldPlayer.tsx", import.meta.url), "utf8");
assert.match(player, /const keys = useHeldKeys\(\)/, "The walking explorer reads keys through useHeldKeys");

console.log("Realm world link audit passed.");
