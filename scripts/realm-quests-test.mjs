// Realm quests on screen: the rules shown match the server, badge stages, the day's spots, the Fog's
// questions for every Number Nexus level and week, and the wiring of the panel, HUD and world.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BADGE_STAGES, QUEST_REALMS, REALM_BADGES, REALM_MASTER_XP, REALM_QUEST_XP, badgeStage, realmQuestsComingSoon, realmQuestsFor, realmVillager, stageReached,
} from "../lib/realm-quest-config.ts";
import { FOG_QUESTIONS, fogHelp, fogQuestions, levelNumber, padAnswer } from "../lib/realm-quest-questions.ts";
import { nearestSpot, pickQuestSpots } from "../lib/world3d/realm-quest-spots.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

// The server pays what the screens say, for the quests the screens offer.
const migration = read("supabase/migrations/20261208120000_realm_quests.sql");
assert.equal(REALM_QUEST_XP, 25);
assert.equal(REALM_MASTER_XP, 500);
assert.ok(migration.includes(`'realm_quest:%s:%s:%s', v_today, p_realm, p_quest), ${REALM_QUEST_XP},`), "+25 per quest, keyed per day, realm and quest");
assert.ok(migration.includes(`'realm_master', 'realm_master', ${REALM_MASTER_XP},`), "+500 Realm Master, once ever");
assert.ok(migration.includes(`when 'number' then array[${realmQuestsFor("number").map((q) => `'${q.id}'`).join(", ")}]`), "Number Nexus quest ids match");
assert.ok(migration.includes(`array[${QUEST_REALMS.map((r) => `'${r}'`).join(", ")}]`), "the same six realms, in the same order");
for (const realm of QUEST_REALMS) if (realm !== "number") assert.ok(realmQuestsComingSoon(realm), `${realm} realm quests are coming soon`);
assert.equal(realmQuestsFor("number").length, 3);
assert.deepEqual(realmQuestsFor("number").map((q) => q.kind), ["explore", "learn", "helper"], "one explore, one learning, one helper");
assert.equal(realmVillager("number")?.name, "Rivet");
assert.deepEqual(Object.values(REALM_BADGES).map((b) => b.colour), ["#2dd4bf", "#f97316", "#facc15", "#ef4444", "#f472b6", "#60a5fa"], "Sean's unique badge colours");

// Badge stages: Explorer 1, Bronze 10, Silver 25, Gold 50, Legendary 100.
assert.deepEqual(BADGE_STAGES.map((s) => [s.name, s.at]), [["Explorer", 1], ["Bronze", 10], ["Silver", 25], ["Gold", 50], ["Legendary", 100]]);
assert.equal(badgeStage(0).stage, null);
assert.deepEqual(badgeStage(0).next, { name: "Explorer", at: 1 });
assert.equal(badgeStage(1).stage, "Explorer");
assert.equal(badgeStage(9).toNext, 1);
assert.equal(badgeStage(10).stage, "Bronze");
assert.equal(badgeStage(99).stage, "Gold");
assert.equal(badgeStage(250).stage, "Legendary");
assert.equal(badgeStage(250).next, null);
assert.equal(stageReached(1), "Explorer");
assert.equal(stageReached(25), "Silver");
assert.equal(stageReached(26), null);

// Spots: reachable only, clear of what to avoid, the same all day, different another day.
const candidates = Array.from({ length: 12 }, (_, k) => [k * 10, 0]);
const blocked = (x) => x !== 30;
const spots = pickQuestSpots(candidates, 6, 7, blocked, [[50, 0]]);
assert.equal(spots.length, 6);
assert.ok(!spots.some(([x]) => x === 30 || x === 50), "never on a blocked spot or beside an avoided one");
assert.deepEqual(pickQuestSpots(candidates, 6, 7, blocked, [[50, 0]]), spots, "same seed, same spots");
assert.notDeepEqual(pickQuestSpots(candidates, 6, 8, blocked, [[50, 0]]), spots, "another day, other spots");
assert.equal(new Set(spots.map(String)).size, 6, "no spot twice");
assert.equal(nearestSpot([0, 0], [[5, 0], [2, 0], [9, 0]], [1]), 0, "the nearest crystal not yet found");
assert.equal(nearestSpot([0, 0], [[5, 0]], [0]), null);

// The Fog's questions: three typed whole numbers from today's level and week, at every level and week.
assert.equal(levelNumber("Prep"), 0);
assert.equal(levelNumber("Year 6"), 6);
assert.equal(padAnswer("1,200"), 1200);
assert.equal(padAnswer("-3"), null);
assert.equal(padAnswer("2.5"), null);
let fromBank = 0, total = 0;
for (const level of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"]) {
  for (let week = 1; week <= 12; week++) {
    for (const lesson of [1, 3]) {
      const list = await fogQuestions("number", level, week, lesson, 1000 + week);
      assert.equal(list.length, FOG_QUESTIONS, `${level} week ${week} lesson ${lesson} has three questions`);
      assert.equal(new Set(list.map((q) => q.prompt)).size, FOG_QUESTIONS, `${level} week ${week}: no repeats`);
      for (const q of list) {
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0, `${level} week ${week}: "${q.prompt}" can be typed on the pad`);
        assert.ok(q.prompt.trim().length > 0);
      }
      total += 1;
      if (list.some((q) => q.from === "week")) fromBank += 1;
      if (level !== "Year 7" && level !== "Year 8") {
        const again = await fogQuestions("number", level, week, lesson, 1000 + week);
        assert.deepEqual(again, list, "the same three all day");
      }
    }
  }
}
assert.ok(fromBank >= total / 3, `week banks supply questions where they have typed ones (${fromBank} of ${total})`);
assert.match(fogHelp({ prompt: "2 + 2 = ?", answer: 4 }, 1), /Not yet/);
assert.match(fogHelp({ prompt: "2 + 2 = ?", answer: 4 }, 2), /The answer is 4/);

// Wiring: the HUD shows the chip in realms too, the panel is context-aware, Number Nexus plays the quests,
// and every child-facing card has read-aloud.
const hud = read("components/world3d/WorldHUD.tsx");
assert.ok(/<HubQuestCard[^>]*realmId=/.test(hud), "the realm top bar has the quests chip");
assert.ok(hud.includes("UNLOCKS THE REALM QUESTS"), "the lesson button says it unlocks the realm quests");
const parts = read("components/quests/RealmQuestParts.tsx");
for (const text of ["REALM QUESTS UNLOCKED!", "QUEST COMPLETE!", "MY REALM BADGES", "Realm quests coming soon", "REALM MASTER"]) assert.ok(parts.includes(text), `cards include ${text}`);
assert.ok((parts.match(/<ReadAloudBtn/g) ?? []).length >= 8, "read-aloud on the realm quest cards");
const nexus = read("components/world3d/nexus-v2/NumberNexusAdventureWorld.tsx");
assert.ok(nexus.includes("useNexusRealmQuests("), "Number Nexus plays its realm quests");
const run = read("components/world3d/nexus-v2/NexusRealmQuests.tsx");
assert.ok(run.includes("instancedMesh"), "crystals are instanced (old iPads)");
assert.ok(run.includes("completeRealmQuest("), "finishing a quest asks the server");
assert.ok((run.match(/<ReadAloudBtn/g) ?? []).length >= 4, "read-aloud on the tracker, Fog card and villager");
console.log(`PASS realm quests: rules match the server, badge stages, daily spots, ${total} Fog question sets at every Number Nexus level, HUD and world wiring.`);
