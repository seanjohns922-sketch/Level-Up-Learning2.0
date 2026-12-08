"use client";
// Starpath realm quests on the sky islands: the Star Fragment Hunt (five fallen star fragments across the plaza,
// the district islands and the middle island), Banish the Fog over the Star Plaza, and Help Nova, one of the
// citizens, find her telescope. The play is shared by every realm (useRealmQuestPlay); this is the islands' part.
// Ground and Level 1 are a trail of star stones seen from above: things beside the stones are tapped.
import { useMemo } from "react";
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { LostThingMesh, type GroundAt, type PlayerRef, type V3 } from "@/components/world3d/realm-quests/RealmQuestScene";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { LEVEL_SPECS, citizenOutfit, type StarLevel } from "./StarpathWorld";

/** Open ground at Level 2 sizes (scaled up with each level): the plaza's ring, the four district islands' rings
 *  and the middle island. Islands a level does not have are dropped (nothing to stand on). */
const ISLAND_SPOTS: QuestSpot[] = [
  [9.5, 0], [-9.2, -2.4], [5.1, -8], [-4.8, -8.2],
  [-61.3, -40.4], [-49.5, -43.2], [61.3, -40.4], [49.5, -29.1], [-58.9, -125], [-49.5, -113], [58.9, -125], [49.5, -127],
  [6, -80], [-2, -86], [3, -74],
];
const NOVA_LOOK = citizenOutfit(17);
const telescope: RealmQuestWorld["lostThing"] = (at) => <LostThingMesh kind="telescope" at={at} />;
const STARS = { kind: "hunt" as const, shape: "star" as const, glow: "#fcd34d", body: "#fff7cc", where: "the sky islands" };

export function useStarpathRealmQuests({ level, trail, stones, standAt, pickups, canStandAt, groundAt, player, fallbackLesson }: {
  level: StarLevel; trail: boolean; stones: readonly V3[]; standAt: number; pickups: readonly V3[]; canStandAt: (x: number, z: number) => boolean; groundAt: GroundAt;
  player: PlayerRef; fallbackLesson: { level: string; week: number };
}) {
  const k = LEVEL_SPECS[level].k;
  const centre: QuestSpot = useMemo(() => {
    const stone = stones[standAt] ?? stones[0];
    return trail && stone ? [stone[0], stone[2]] : [0, 0];
  }, [trail, stones, standAt]);
  // On the trail: beside the stones, on both sides, so the fragments float along the way.
  const spots = useMemo<QuestSpot[]>(() => (trail
    ? stones.flatMap(([x, , z], i) => [[x + (i % 2 ? 7 : -7), z - 2] as QuestSpot, [x + (i % 2 ? -8 : 8), z - 4.5] as QuestSpot])
    : ISLAND_SPOTS.map(([x, z]) => [x * k, z * k] as QuestSpot)), [trail, stones, k]);
  const avoid = useMemo<QuestSpot[]>(() => pickups.map(([x, , z]) => [x, z]), [pickups]);
  return useRealmQuestPlay({
    realm: "space", levelKey: level, trail, player, canStandAt, groundAt,
    spots, avoid, trailCentre: centre,
    explore: STARS,
    fog: trail ? { at: [centre[0] + 5, centre[1] - 6], radius: 9, place: "the star path" } : { at: [0, 0], radius: 14 * k, place: "the Star Plaza" },
    villager: { at: trail ? [centre[0] - 5, centre[1] + 3] : [-8.5 * k, 4.5 * k], face: trail ? 0.6 : 1.2, look: NOVA_LOOK, where: trail ? "beside the star path" : "in the Star Plaza" },
    lostThing: telescope,
    fallbackLesson,
  });
}
