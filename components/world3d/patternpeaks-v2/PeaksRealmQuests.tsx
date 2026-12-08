"use client";
// Pattern Peaks realm quests in the valley: the Sealed Gate (a rune gate near the valley entrance that opens once
// its patterns are finished), Banish the Fog over the valley meadow, and Help Flint, one of the townsfolk, find his
// rune hammer. The play is shared by every realm (useRealmQuestPlay); this is the valley's part.
import { useMemo } from "react";
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { LostThingMesh, type GroundAt, type PlayerRef } from "@/components/world3d/realm-quests/RealmQuestScene";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { LOST_TILES, type PeaksLevel } from "./peaksLayout";
import { townsfolkOutfit } from "./PeaksLife";

/** Open valley floor, clear of the knolls, homes and the river. */
const VALLEY_SPOTS: QuestSpot[] = [
  [-10, 60], [-12, 78], [12, 72], [8, 104], [-8, 104], [28, 92], [-34, 96], [-30, 70], [-10, 40], [8, 34], [-30, 46], [30, 60], [-12, 16], [-34, 20],
];
const GATE: QuestSpot = [0, 82];
const FLINT: QuestSpot = [11, 90];
const FLINT_LOOK = townsfolkOutfit(7);
const hammer: RealmQuestWorld["lostThing"] = (at) => <LostThingMesh kind="hammer" at={at} />;
const AVOID: QuestSpot[] = [...LOST_TILES.map(({ at }) => at as QuestSpot), GATE];

export function usePeaksRealmQuests({ level, canStandAt, groundAt, player, fallbackLesson }: {
  level: PeaksLevel; canStandAt: (x: number, z: number) => boolean; groundAt: GroundAt; player: PlayerRef; fallbackLesson: { level: string; week: number };
}) {
  const explore = useMemo(() => ({ kind: "gate" as const, at: GATE, face: 0, where: "near the valley entrance" }), []);
  return useRealmQuestPlay({
    realm: "pattern", levelKey: level, trail: false, player, canStandAt, groundAt,
    spots: VALLEY_SPOTS, avoid: AVOID, trailCentre: GATE,
    explore,
    fog: { at: [0, 58], radius: 14, place: "the valley meadow" },
    villager: { at: FLINT, face: -0.5, look: FLINT_LOOK, where: "near the valley entrance" },
    lostThing: hammer,
    fallbackLesson,
  });
}
