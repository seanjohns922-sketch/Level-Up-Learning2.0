"use client";
// Chance Hollow realm quests in the hollow: the Lucky Clover Hunt (five four-leaf clovers along the forest path and
// the village green), Banish the Fog round the Lucky Tree, and Help Pip, one of the villagers, find his lucky coin.
// The play is shared by every realm (useRealmQuestPlay); this is the hollow's part.
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { LostThingMesh, type GroundAt, type PlayerRef } from "@/components/world3d/realm-quests/RealmQuestScene";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { VILLAGE } from "./ChanceForest";
import { LOST_DICE_SPOTS, villagerOutfit, type ChanceLevel } from "./ChanceTown";

/** On the forest path (its middle, clear of the lanterns), the village green and the ledge. */
const HOLLOW_SPOTS: QuestSpot[] = [
  [70.8, -55.9], [70.9, -65.9], [69.9, -75.9], [67.8, -85.6], [64.5, -95.1], [60.1, -104.1], [54.7, -112.4], [48.2, -120.1], [40.7, -126.7],
  [32.4, -132.3], [22.9, -135], [3.7, -140.4], [59.4, -38.5], [49.9, -29], [40.4, -38.5], [49.9, -48], [-6, -168], [6, -168],
];
const PIP: QuestSpot = [43.5, -44.9];
const PIP_LOOK = villagerOutfit(23);
const coin: RealmQuestWorld["lostThing"] = (at) => <LostThingMesh kind="coin" at={at} />;
const AVOID: QuestSpot[] = LOST_DICE_SPOTS.map(([x, z]) => [x, z]);
const CLOVERS = { kind: "hunt" as const, shape: "clover" as const, glow: "#4ade80", body: "#bbf7d0", where: "the hollow" };

export function useChanceRealmQuests({ level, canStandAt, groundAt, player, fallbackLesson }: {
  level: ChanceLevel; canStandAt: (x: number, z: number) => boolean; groundAt: GroundAt; player: PlayerRef; fallbackLesson: { level: string; week: number };
}) {
  return useRealmQuestPlay({
    realm: "chance", levelKey: level, trail: false, player, canStandAt, groundAt,
    spots: HOLLOW_SPOTS, avoid: AVOID, trailCentre: PIP,
    explore: CLOVERS,
    fog: { at: [VILLAGE.x, VILLAGE.z], radius: 12, place: "the village green" },
    villager: { at: PIP, face: 2.2, look: PIP_LOOK, where: "on the village green" },
    lostThing: coin,
    fallbackLesson,
  });
}
