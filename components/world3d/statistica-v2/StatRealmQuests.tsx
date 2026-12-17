"use client";
// Statistica realm quests in the valley: the Explorer's Map (visit three survey points down the riverwalk),
// Banish the Fog over the riverwalk, and Help Dot, one of the valley's citizens, find her survey clipboard. The
// play is shared by every realm (useRealmQuestPlay); this is the valley's part. On Level 1 (week stones across the
// valley) the survey flags, the Fog and Dot gather round this week's stone, a short walk away.
import { useMemo } from "react";
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { LostThingMesh, type GroundAt, type PlayerRef } from "@/components/world3d/realm-quests/RealmQuestScene";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { LOST_DATA, TRAIL6, TRAIL_FINDS, type StatLevel } from "./StatLayout";
import { citizenOutfit } from "./StatWorld";

/** On the west riverwalk, open at every level and well away from where each level starts, north to south. */
const SURVEY_POINTS = [
  { name: "North survey point", at: [-17, -16] as QuestSpot },
  { name: "Middle survey point", at: [-12, -62] as QuestSpot },
  { name: "South survey point", at: [-14, -110] as QuestSpot },
];
/** Where Dot's clipboard can blow to: the riverwalk and (from Level 3) the east bank. */
const VALLEY_SPOTS: QuestSpot[] = [
  [-21, 52], [-17, 6], [-15, -40], [-8, -72], [-12, -86], [-13, -135], [20, 6], [19, -10], [19, -40], [31, -52], [24, -68], [22, 30], [20, 56],
];
const TRAIL_SPOTS: QuestSpot[] = TRAIL6.map(([x, , z]) => [x + 5, z]);
const DOT: QuestSpot = [-19, 30];
const DOT_LOOK = citizenOutfit(12);
const clipboard: RealmQuestWorld["lostThing"] = (at) => <LostThingMesh kind="clipboard" at={at} />;
const AVOID: QuestSpot[] = [...LOST_DATA.map(({ at }) => at), ...TRAIL_FINDS].map(([x, , z]) => [x, z]);

/** `trail`: Level 1's week-stone layout; `standAt`: this week's stone there. Every level walks. */
export function useStatRealmQuests({ level, trail, standAt, canStandAt, groundAt, player, fallbackLesson }: {
  level: StatLevel; trail: boolean; standAt: number; canStandAt: (x: number, z: number) => boolean; groundAt: GroundAt; player: PlayerRef;
  fallbackLesson: { level: string; week: number };
}) {
  const stone = TRAIL6[standAt] ?? TRAIL6[0];
  const centre: QuestSpot = useMemo(() => [stone[0], stone[2]], [stone]);
  const explore = useMemo(() => ({
    kind: "map" as const,
    points: trail
      ? [[7, -2], [-7, -7], [2, -15]].map(([dx, dz], k) => ({ name: `Survey flag ${k + 1}`, at: [centre[0] + dx, centre[1] + dz] as QuestSpot }))
      : SURVEY_POINTS,
  }), [trail, centre]);
  return useRealmQuestPlay({
    realm: "statistics", levelKey: level, trail: false, player, canStandAt, groundAt,
    spots: trail ? TRAIL_SPOTS : VALLEY_SPOTS, avoid: AVOID, trailCentre: centre,
    explore,
    fog: trail ? { at: [centre[0] - 4, centre[1] - 8], radius: 10, place: "the path" } : { at: [-13, -22], radius: 12, place: "the riverwalk" },
    villager: { at: trail ? [centre[0] - 5, centre[1] + 3] : DOT, face: 0.6, look: DOT_LOOK, where: trail ? "beside the path" : "on the riverwalk" },
    lostThing: clipboard,
    fallbackLesson,
  });
}
