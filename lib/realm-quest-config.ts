/**
 * Realm quests: what each realm offers. Each realm has one explore quest of its own, Banish the Fog and a villager
 * to help. The realm world places them (components/world3d/realm-quests); the server pays only the quest ids its
 * realm_quest_list() lists. Pure data, so it can be tested without the app.
 */

export const REALM_QUEST_XP = 25;
export const REALM_MASTER_XP = 500;
/** Realm quests each realm pays a day (Sean, 2 Jan 2027): pick one of its three; the others wait for tomorrow. */
export const REALM_QUESTS_PER_DAY = 1;

/** The six maths realms with realm quests and badges, in the order they are shown. */
export const QUEST_REALMS = ["number", "measurement", "pattern", "statistics", "chance", "space"] as const;
export type QuestRealm = (typeof QUEST_REALMS)[number];
export const isQuestRealm = (value: string | null | undefined): value is QuestRealm => (QUEST_REALMS as readonly string[]).includes(value ?? "");

/** Each realm's badge colour (Sean, 7 Dec 2026) and the short name the quest chip uses. */
export const REALM_BADGES: Record<QuestRealm, { name: string; short: string; colour: string }> = {
  number: { name: "Number Nexus", short: "Nexus", colour: "#2dd4bf" },
  measurement: { name: "Measurelands", short: "Measurelands", colour: "#f97316" },
  pattern: { name: "Pattern Peaks", short: "Peaks", colour: "#facc15" },
  statistics: { name: "Statistica", short: "Statistica", colour: "#ef4444" },
  chance: { name: "Chance Hollow", short: "Hollow", colour: "#f472b6" },
  space: { name: "Starpath", short: "Starpath", colour: "#60a5fa" },
};

/** The badge grows with the realm quests done in that realm. */
export const BADGE_STAGES = [
  { name: "Explorer", at: 1 },
  { name: "Bronze", at: 10 },
  { name: "Silver", at: 25 },
  { name: "Gold", at: 50 },
  { name: "Legendary", at: 100 },
] as const;
export type BadgeStageName = (typeof BADGE_STAGES)[number]["name"];

/** Where a realm's badge is up to: its stage (null before the first quest) and the next stage to grow into. */
export function badgeStage(total: number): { stage: BadgeStageName | null; index: number; next: { name: BadgeStageName; at: number } | null; toNext: number } {
  let index = -1;
  BADGE_STAGES.forEach((stage, k) => { if (total >= stage.at) index = k; });
  const next = BADGE_STAGES[index + 1] ?? null;
  return { stage: index >= 0 ? BADGE_STAGES[index].name : null, index, next: next ? { name: next.name, at: next.at } : null, toNext: next ? next.at - total : 0 };
}
/** The stage a quest just reached, when it is a new one (the first quest earns the badge itself). */
export function stageReached(total: number): BadgeStageName | null {
  return BADGE_STAGES.find((stage) => stage.at === total)?.name ?? null;
}

export type RealmQuestKind = "explore" | "learn" | "helper";
/** Each realm's explore quest (one of the approved kinds), then the Fog and the villager, the same everywhere. */
export const EXPLORE_QUEST_IDS = ["crystal_hunt", "beat_the_clock", "sealed_gate", "explorer_map", "clover_hunt", "star_hunt"] as const;
export type ExploreQuestId = (typeof EXPLORE_QUEST_IDS)[number];
export type RealmQuestId = ExploreQuestId | "banish_fog" | "help_villager";
/** The picture on a quest's icon (drawn by the quest panel). */
export type RealmQuestIcon = "gem" | "fog" | "cog" | "clock" | "gate" | "map" | "clover" | "star" | "ruler" | "hammer" | "clipboard" | "coin" | "telescope";
export type RealmQuestDef = {
  id: RealmQuestId;
  kind: RealmQuestKind;
  title: string;
  /** One short line for the quest card and panel. */
  line: string;
  /** The panel row's title, when it differs from the card's ("Help Rivet find his gear"). */
  rowTitle?: string;
  icon: RealmQuestIcon;
  /** Things to find, when the quest's progress is kept through the day (a hunt or a map): how many, and what. */
  count?: number;
  unit?: string;
};

/** The villager who needs help in each realm, and what they lost. */
export type RealmVillager = { name: string; item: string; lost: string; thanks: string; /** "his" or "her". */ their: string };

type RealmQuestConfig = { quests: RealmQuestDef[]; villager?: RealmVillager };

const fog: RealmQuestDef = { id: "banish_fog", kind: "learn", title: "Banish the Fog", line: "Answer 3 questions from today's lesson", icon: "fog" };
const helper = (villager: RealmVillager, icon: RealmQuestIcon): RealmQuestDef => ({
  id: "help_villager", kind: "helper", title: "Help a villager", icon,
  line: `${villager.name} lost ${villager.their} ${villager.item}. Find it!`, rowTitle: `Help ${villager.name} find ${villager.their} ${villager.item}`,
});
const realmQuests = (explore: RealmQuestDef, villager: RealmVillager, helperIcon: RealmQuestIcon): RealmQuestConfig => ({ villager, quests: [explore, fog, helper(villager, helperIcon)] });

const REALM_QUEST_CONFIG: Record<QuestRealm, RealmQuestConfig> = {
  number: realmQuests(
    { id: "crystal_hunt", kind: "explore", title: "Crystal Hunt", line: "Find the 5 number crystals hidden in the city", icon: "gem", count: 5, unit: "crystals" },
    { name: "Rivet", item: "gear", their: "his", lost: "Oh no! I dropped my lucky gear somewhere in the city. Can you find it for me?", thanks: "My gear! Thank you, explorer. The city's machines can spin again!" },
    "cog",
  ),
  measurement: realmQuests(
    { id: "beat_the_clock", kind: "explore", title: "Beat the Clock", line: "Collect the 8 time orbs before the clock runs out", icon: "clock", count: 8, unit: "time orbs" },
    { name: "Tilly", item: "ruler", their: "her", lost: "Oh dear! I put my measuring ruler down somewhere in town and now it's gone. Can you find it?", thanks: "My ruler! Thank you, explorer. Now I can measure the new market stalls!" },
    "ruler",
  ),
  pattern: realmQuests(
    { id: "sealed_gate", kind: "explore", title: "The Sealed Gate", line: "Find the rune gate and finish its patterns to open it", icon: "gate" },
    { name: "Flint", item: "rune hammer", their: "his", lost: "My rune hammer! It slipped out of my bag somewhere in the valley. Could you find it for me?", thanks: "My hammer! Thank you, explorer. Back to carving patterns!" },
    "hammer",
  ),
  statistics: realmQuests(
    { id: "explorer_map", kind: "explore", title: "Explorer's Map", line: "Visit the 3 survey points marked on your map", icon: "map", count: 3, unit: "survey points" },
    { name: "Dot", item: "survey clipboard", their: "her", lost: "Help! My survey clipboard blew away with all my tally marks on it. Can you find it?", thanks: "My clipboard, and every tally mark is still there! Thank you, explorer!" },
    "clipboard",
  ),
  chance: realmQuests(
    { id: "clover_hunt", kind: "explore", title: "Lucky Clover Hunt", line: "Find the 5 lucky clovers hidden in the hollow", icon: "clover", count: 5, unit: "clovers" },
    { name: "Pip", item: "lucky coin", their: "his", lost: "Oh no, my lucky coin! I flipped it too high and it landed somewhere in the hollow. Can you find it?", thanks: "My lucky coin! Thank you, explorer. Heads or tails, today is my lucky day!" },
    "coin",
  ),
  space: realmQuests(
    { id: "star_hunt", kind: "explore", title: "Star Fragment Hunt", line: "Find the 5 fallen star fragments and light the star", icon: "star", count: 5, unit: "star fragments" },
    { name: "Nova", item: "telescope", their: "her", lost: "My telescope rolled away while I was stargazing! Can you find it for me?", thanks: "My telescope! Thank you, explorer. Now I can map the stars again!" },
    "telescope",
  ),
};

export const realmQuestsFor = (realm: QuestRealm): readonly RealmQuestDef[] => REALM_QUEST_CONFIG[realm].quests;
export const realmVillager = (realm: QuestRealm): RealmVillager | null => REALM_QUEST_CONFIG[realm].villager ?? null;
/** The realm's explore quest. */
export const realmExploreQuest = (realm: QuestRealm): RealmQuestDef => REALM_QUEST_CONFIG[realm].quests[0];
/**
 * A realm whose quests are not on today's list shows "Realm quests coming soon": the server lists only the quests it
 * pays (realm_quest_list), so a realm stays "coming soon" until the migration that adds its quests has run.
 */
export const realmQuestsComingSoon = (entry: { quests: readonly unknown[] } | null | undefined) => !entry || entry.quests.length === 0;
export function realmQuestDef(realm: QuestRealm, quest: RealmQuestId) {
  return realmQuestsFor(realm).find((def) => def.id === quest) ?? null;
}
