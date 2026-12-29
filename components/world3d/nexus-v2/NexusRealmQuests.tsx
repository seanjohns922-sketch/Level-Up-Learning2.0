"use client";
// Number Nexus realm quests in the city: the Crystal Hunt (five glowing crystals at the day's spots), Banish the
// Fog (purple fog and the Fog's seal over the plaza) and Help a villager (Rivet, one of the city's citizens, lost
// his gear somewhere in the city). The play is shared by every realm (useRealmQuestPlay); this is the city's part.
import { useMemo } from "react";
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { REALM_BADGES } from "@/lib/realm-quests";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import type { PlayerRef } from "@/components/world3d/realm-quests/RealmQuestScene";
import { GOLD } from "@/components/world3d/friends/FriendBits";
import { Gear } from "./NexusKit";
import { SLAB, citizenOutfit, powerUpSpots, type NexusLevel } from "./NexusGridCity";

/** Hand-placed spots the explorer can reach: roads between the blocks, the boulevard lanes and the plaza. */
const CITY_SPOTS: QuestSpot[] = [
  [18, 6], [-18, -6], [18, -30], [-18, -40], [18, -66], [-18, -78], [-40, -18], [40, 18], [-30, 18], [30, -54],
  [-44, -54], [44, -90], [5.5, -30], [-5.5, -64], [5.5, -100], [-7, -7], [7, 6], [54, -10], [-54, -30], [-18, 24],
];
const VILLAGER: QuestSpot = [-4.5, 10.5];
const RIVET_LOOK = citizenOutfit(11);
const cityGround = () => SLAB;
const lostGear: RealmQuestWorld["lostThing"] = (at) => <Gear at={at} r={0.9} colour={GOLD} spin={1.2} glow={4} />;

/**
 * The Number Nexus realm quests for the world: `scene` goes inside the Canvas, `overlay` over it.
 * `player` is the walking explorer (every level walks, Ground and Level 1 included).
 * `fallbackLesson` is used when the opening lesson is unknown (Demo): the world's own level and week.
 */
export function useNexusRealmQuests({ level, canStandAt, player, fallbackLesson }: {
  level: NexusLevel; canStandAt: (x: number, z: number) => boolean; player: PlayerRef; fallbackLesson: { level: string; week: number };
}) {
  const avoid = useMemo(() => powerUpSpots(level).map(({ at }) => [at[0], at[2]] as QuestSpot), [level]);
  return useRealmQuestPlay({
    realm: "number", levelKey: level, trail: false, player, canStandAt, groundAt: cityGround,
    spots: CITY_SPOTS, avoid, trailCentre: [0, -20],
    explore: { kind: "hunt", shape: "crystal", glow: REALM_BADGES.number.colour, body: "#d8fffa", where: "the city" },
    fog: { at: [0, 0], radius: 15, place: "the plaza" },
    villager: { at: VILLAGER, face: 0.3, look: RIVET_LOOK, where: "near the plaza" },
    lostThing: lostGear,
    fallbackLesson,
  });
}
