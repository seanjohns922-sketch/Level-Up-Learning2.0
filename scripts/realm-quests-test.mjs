// Realm quests on screen: the rules shown match the server, badge stages, the day's spots, the Fog's
// questions for every realm, level and week, the Sealed Gate's puzzle, and the wiring of the panel, HUD and worlds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BADGE_STAGES, EXPLORE_QUEST_IDS, QUEST_REALMS, REALM_BADGES, REALM_MASTER_XP, REALM_QUESTS_PER_DAY, REALM_QUEST_XP, badgeStage, realmExploreQuest, realmQuestsComingSoon, realmQuestsFor,
  realmVillager, stageReached,
} from "../lib/realm-quest-config.ts";
import { GATE_ROUNDS, RUNES, gateRounds } from "../lib/realm-quest-puzzles.ts";
import { FOG_QUESTIONS, fogHelp, fogQuestions, levelNumber, padAnswer, patternLine } from "../lib/realm-quest-questions.ts";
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
// Every realm: its own explore quest, Banish the Fog and a villager, and the same ids the server pays.
// One realm quest a day in each realm (Sean, 2 Jan 2027): the screen and the server agree.
const oneADay = read("supabase/migrations/20270102100000_xp_integrity.sql");
assert.equal(REALM_QUESTS_PER_DAY, 1);
assert.ok(oneADay.includes("c.quest_day = v_today and c.quest_id <> p_quest") && oneADay.includes(`'realm_quest:%s:%s:%s', v_today, p_realm, p_quest), ${REALM_QUEST_XP},`), "the server pays one realm quest a day per realm, +25");
const allRealms = read("supabase/migrations/20261208150000_realm_quests_all_realms.sql");
for (const realm of QUEST_REALMS) {
  const quests = realmQuestsFor(realm);
  assert.deepEqual(quests.map((q) => q.kind), ["explore", "learn", "helper"], `${realm}: one explore, one learning, one helper`);
  assert.deepEqual(quests.slice(1).map((q) => q.id), ["banish_fog", "help_villager"], `${realm}: the Fog and the villager`);
  assert.ok(allRealms.includes(`when '${realm}' then array[${quests.map((q) => `'${q.id}'`).join(", ")}]`), `${realm} quest ids match the server`);
  const villager = realmVillager(realm);
  assert.ok(villager && quests[2].rowTitle === `Help ${villager.name} find ${villager.their} ${villager.item}`, `${realm} villager`);
  assert.ok(villager.lost.length > 20 && villager.thanks.length > 20, `${realm} villager speaks`);
  if (realmExploreQuest(realm).count) assert.ok(realmExploreQuest(realm).unit, `${realm} says what is being found`);
}
assert.deepEqual(QUEST_REALMS.map((realm) => realmExploreQuest(realm).id), [...EXPLORE_QUEST_IDS], "each realm has its own explore quest");
assert.equal(new Set(QUEST_REALMS.map((realm) => realmVillager(realm)?.name)).size, 6, "six different villagers");
assert.equal(realmVillager("number")?.name, "Rivet");
assert.ok(!/realm_quest_lesson|complete_realm_quest_secure|get_realm_quests_secure|create table/i.test(allRealms.split("begin;")[1]), "the all-realms migration only lists quests");
// A realm stays "coming soon" until the server lists its quests (the client shows only quests the server lists).
assert.ok(realmQuestsComingSoon(null));
assert.ok(realmQuestsComingSoon({ quests: [] }));
assert.ok(!realmQuestsComingSoon({ quests: [{ id: "banish_fog", done: false }] }));
const state = read("lib/realm-quests.ts");
assert.ok(state.includes("known.has(quest.id"), "unknown quest ids from the server are dropped");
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
// Every level each realm teaches (Levels 7 and 8 too), every week: three different typed whole numbers.
const REALM_LEVELS = {
  number: ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"],
  measurement: ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"],
  pattern: ["Year 3", "Year 4", "Year 5", "Year 6"],
  statistics: ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"],
  chance: ["Year 3", "Year 4", "Year 5", "Year 6"],
  space: ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"],
};
const fromBank = {}, total = {};
for (const realm of QUEST_REALMS) {
  fromBank[realm] = 0; total[realm] = 0;
  for (const level of [...REALM_LEVELS[realm], "Year 7", "Year 8"]) {
    for (let week = 1; week <= 12; week++) {
      for (const lesson of [1, 3]) {
        const list = await fogQuestions(realm, level, week, lesson, 1000 + week);
        const where = `${realm} ${level} week ${week} lesson ${lesson}`;
        assert.equal(list.length, FOG_QUESTIONS, `${where} has three questions`);
        assert.equal(new Set(list.map((q) => `${q.prompt} ${q.line ?? ""}`)).size, FOG_QUESTIONS, `${where}: no repeats`);
        for (const q of list) {
          assert.ok(Number.isInteger(q.answer) && q.answer >= 0, `${where}: "${q.prompt}" can be typed on the pad`);
          assert.ok(q.prompt.trim().length > 0);
          assert.ok(!/[🍎⭐🐟🌸]/u.test(q.prompt), `${where}: no picture needed`);
        }
        total[realm] += 1;
        if (list.some((q) => q.from === "week")) fromBank[realm] += 1;
        if (level !== "Year 7" && level !== "Year 8") {
          const again = await fogQuestions(realm, level, week, lesson, 1000 + week);
          assert.deepEqual(again, list, "the same three all day");
        }
      }
    }
  }
}
assert.ok(fromBank.number >= total.number / 3, `Number Nexus week banks supply questions where they have typed ones (${fromBank.number} of ${total.number})`);
assert.ok(fromBank.pattern >= total.pattern / 3, `Pattern Peaks week banks supply questions (${fromBank.pattern} of ${total.pattern})`);
for (const realm of ["measurement", "statistics", "chance"]) assert.ok(fromBank[realm] > 0, `${realm}: the Level 7 and 8 banks supply questions`);
const year5 = await fogQuestions("pattern", "Year 5", 1, 3, 4);
assert.ok(year5.some((q) => q.from === "week" && q.line), "Pattern Peaks cards come as a line of numbers");
assert.equal(patternLine({ type: "pattern_sequence_strip", terms: ["24", "12", "6", "?"] }), "24, 12, 6, ?");
assert.equal(patternLine({ type: "function_machine_card", input: "8", rule: "× 2" }), "8 → × 2 → ?");
assert.equal(patternLine({ type: "unknown_tile_equation", left: "14 + ?", right: "25" }), "14 + ? = 25");
assert.equal(patternLine({ type: "expression_flow", cards: [{ tokens: ["6", "+", "9"], result: "15" }, { tokens: ["60", "+", "90"], result: "?" }] }), "6 + 9 = 15,  60 + 90 = ?");
assert.equal(patternLine({ type: "expression_flow", cards: [{ label: "Input", tokens: ["8"] }, { label: "Step 1", tokens: ["add", "2"] }, { label: "Step 2", tokens: ["double"], result: "?" }] }), "Input: 8,  Step 1: add 2,  Step 2: double = ?");
assert.equal(patternLine({ type: "array", rows: 2, columns: 8 }), null, "a picture-only card is left out");

// The Sealed Gate: three patterns, each with one right rune among three, the same all day.
const rounds = gateRounds(99);
assert.equal(rounds.length, GATE_ROUNDS);
for (const round of rounds) {
  assert.equal(round.options.length, 3);
  assert.equal(round.options.filter((rune) => rune === round.answer).length, 1, "exactly one right rune");
  assert.ok(round.options.every((rune) => RUNES.includes(rune)));
  assert.ok(round.shown.length >= 5, "enough runes to see the pattern");
}
assert.deepEqual(gateRounds(99), rounds, "same seed, same gate");
for (let seed = 1; seed < 200; seed++) {
  for (const round of gateRounds(seed)) {
    // The answer continues the row: the row repeats with some period that also predicts the answer.
    const row = [...round.shown, round.answer];
    const period = [2, 3, 4].find((p) => row.every((rune, k) => k < p || rune === row[k - p]));
    assert.ok(period, `seed ${seed}: the row repeats`);
    assert.ok(round.shown.length >= period * 2, `seed ${seed}: two full repeats shown`);
  }
}
assert.match(fogHelp({ prompt: "2 + 2 = ?", answer: 4 }, 1), /Not yet/);
assert.match(fogHelp({ prompt: "2 + 2 = ?", answer: 4 }, 2), /The answer is 4/);

// Wiring: the HUD shows the chip in realms too, the panel is context-aware, Number Nexus plays the quests,
// and every child-facing card has read-aloud.
const hud = read("components/world3d/WorldHUD.tsx");
assert.ok(/<HubQuestCard[^>]*realmId=/.test(hud), "the realm top bar has the quests chip");
assert.ok(hud.includes("UNLOCKS THE REALM QUESTS"), "the lesson button says it unlocks the realm quests");
const parts = read("components/quests/RealmQuestParts.tsx");
for (const text of ["REALM QUEST UNLOCKED!", "Back tomorrow", "QUEST COMPLETE!", "MY REALM BADGES", "Realm quests coming soon", "REALM MASTER"]) assert.ok(parts.includes(text), `cards include ${text}`);
assert.ok((parts.match(/<ReadAloudBtn/g) ?? []).length >= 8, "read-aloud on the realm quest cards");
// Each realm world plays its quests with the shared play, and shows their cards and prompts.
const WORLDS = {
  number: ["components/world3d/nexus-v2/NumberNexusAdventureWorld.tsx", "components/world3d/nexus-v2/NexusRealmQuests.tsx", "useNexusRealmQuests("],
  measurement: ["components/world3d/measurelands-v2/MeasurelandsAdventureWorld.tsx", "components/world3d/measurelands-v2/MeasureRealmQuests.tsx", "useMeasureRealmQuests("],
  pattern: ["components/world3d/patternpeaks-v2/PatternPeaksAdventureWorld.tsx", "components/world3d/patternpeaks-v2/PeaksRealmQuests.tsx", "usePeaksRealmQuests("],
  statistics: ["components/world3d/statistica-v2/StatisticaAdventureWorld.tsx", "components/world3d/statistica-v2/StatRealmQuests.tsx", "useStatRealmQuests("],
  chance: ["components/world3d/chancehollow-v2/ChanceHollowAdventureWorld.tsx", "components/world3d/chancehollow-v2/ChanceRealmQuests.tsx", "useChanceRealmQuests("],
  space: ["components/world3d/starpath-v2/StarpathAdventureWorld.tsx", "components/world3d/starpath-v2/StarpathRealmQuests.tsx", "useStarpathRealmQuests("],
};
for (const [realm, [worldFile, questFile, hook]] of Object.entries(WORLDS)) {
  const world = read(worldFile), quests = read(questFile);
  assert.ok(world.includes(hook) && world.includes("realmQuests.scene") && world.includes("realmQuests.overlay"), `${realm} world plays its realm quests`);
  assert.ok(world.includes("realmQuests.prompting"), `${realm} world steps its own prompts aside for a quest's`);
  assert.ok(world.includes("holdRealmQuestCard"), `${realm} world holds the unlocked card during its arrival`);
  assert.ok(quests.includes(`realm: "${realm}"`) && quests.includes("useRealmQuestPlay("), `${realm} uses the shared play`);
}
const play = read("components/world3d/realm-quests/useRealmQuestPlay.tsx");
const scene = read("components/world3d/realm-quests/RealmQuestScene.tsx");
const cards = read("components/world3d/realm-quests/RealmQuestCards.tsx");
assert.ok(scene.includes("instancedMesh"), "things to find are instanced (old iPads)");
assert.ok(play.includes("completeRealmQuest("), "finishing a quest asks the server");
assert.ok((cards.match(/<ReadAloudBtn/g) ?? []).length >= 8, "read-aloud on the tracker, Fog, villager and gate cards");
assert.ok(play.includes("trail ?") && scene.includes("onClick"), "trail levels collect by tapping");
const totalSets = Object.values(total).reduce((sum, n) => sum + n, 0);
console.log(`PASS realm quests: rules and quest ids match the server in all six realms, badge stages, daily spots, ${totalSets} Fog question sets at every realm, level and week, the Sealed Gate, HUD and world wiring.`);
