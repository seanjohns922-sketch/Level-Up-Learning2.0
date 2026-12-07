/**
 * Realm quests: what each realm offers. Adding a realm's quests is configuration: list them here, give the
 * realm world its spots and villager, and add the same quest ids to realm_quest_list() in a migration
 * (the server pays only the ids it lists). Pure data, so it can be tested without the app.
 */

export const REALM_QUEST_XP = 25;
export const REALM_MASTER_XP = 500;
/** Quests per realm per day. */
export const REALM_QUESTS_PER_DAY = 3;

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
export type RealmQuestId = "crystal_hunt" | "banish_fog" | "help_villager";
export type RealmQuestDef = {
  id: RealmQuestId;
  kind: RealmQuestKind;
  title: string;
  /** One short line for the quest card and panel. */
  line: string;
  /** The panel row's title, when it differs from the card's ("Help Rivet find his gear"). */
  rowTitle?: string;
};

/** The villager who needs help in each realm, and what they lost. */
export type RealmVillager = { name: string; item: string; lost: string; thanks: string };

type RealmQuestConfig = { quests: RealmQuestDef[]; villager?: RealmVillager; crystals?: number };

const NUMBER_NEXUS: RealmQuestConfig = {
  crystals: 5,
  villager: {
    name: "Rivet",
    item: "gear",
    lost: "Oh no! I dropped my lucky gear somewhere in the city. Can you find it for me?",
    thanks: "My gear! Thank you, explorer. The city's machines can spin again!",
  },
  quests: [
    { id: "crystal_hunt", kind: "explore", title: "Crystal Hunt", line: "Find the 5 number crystals hidden in the city" },
    { id: "banish_fog", kind: "learn", title: "Banish the Fog", line: "Answer 3 questions from today's lesson" },
    { id: "help_villager", kind: "helper", title: "Help a villager", line: "Rivet lost his gear. Find it!", rowTitle: "Help Rivet find his gear" },
  ],
};

const REALM_QUEST_CONFIG: Record<QuestRealm, RealmQuestConfig> = {
  number: NUMBER_NEXUS,
  measurement: { quests: [] },
  pattern: { quests: [] },
  statistics: { quests: [] },
  chance: { quests: [] },
  space: { quests: [] },
};

export const realmQuestsFor = (realm: QuestRealm): readonly RealmQuestDef[] => REALM_QUEST_CONFIG[realm].quests;
export const realmVillager = (realm: QuestRealm): RealmVillager | null => REALM_QUEST_CONFIG[realm].villager ?? null;
export const realmCrystalCount = (realm: QuestRealm) => REALM_QUEST_CONFIG[realm].crystals ?? 5;
/** A realm whose quests are not built yet shows "Realm quests coming soon". */
export const realmQuestsComingSoon = (realm: QuestRealm) => realmQuestsFor(realm).length === 0;
export function realmQuestDef(realm: QuestRealm, quest: RealmQuestId) {
  return realmQuestsFor(realm).find((def) => def.id === quest) ?? null;
}
