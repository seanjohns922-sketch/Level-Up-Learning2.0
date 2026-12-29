"use client";
// Measurelands realm quests in the town: Beat the Clock (eight time orbs along the high street before the clock
// runs out), Banish the Fog over the town square, and Help Tilly, one of the townsfolk, find her ruler. The play
// is shared by every realm (useRealmQuestPlay); this is the town's part. On Ground and Level 1 (a trail of week
// stones up the high street) everything gathers round this week's stone, a short walk away.
import { useMemo } from "react";
import { useRealmQuestPlay, type RealmQuestWorld } from "@/components/world3d/realm-quests/useRealmQuestPlay";
import { LostThingMesh, type GroundAt, type PlayerRef } from "@/components/world3d/realm-quests/RealmQuestScene";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { LOST_TOOLS, TRAIL, TRAIL_TOOLS } from "./MeasureTown";
import { townsfolkOutfit } from "./MeasureWorld";
import type { MeasureLevel } from "./MeasureKit";

/** Streets and the high street, end to end from the green to the clock tower (the clock run takes eight in a row). */
const CLOCK_ROUTE: QuestSpot[] = [
  [0, 30], [0, 22], [0, 7.5], [0, -7.5], [0, -16], [0, -26], [0, -38], [0, -48], [0, -58], [0, -70], [0, -80], [0, -90], [0, -100],
];
/** Where Tilly's ruler can be: street corners, the high street and the square's edge. */
const TOWN_SPOTS: QuestSpot[] = [
  [16, -16], [-16, -16], [16, -48], [-16, -48], [16, -80], [-16, -80], [48, -16], [-48, -16], [48, -48], [-48, -80],
  [2.6, -40], [-2.6, -72], [-16, -112], [16, -112], [2.6, -104],
];
const TRAIL_SPOTS: QuestSpot[] = [[-5, 34], [5, 30], [4, -12], [-5, -26], [5, -46], [-5, -66], [5, -86], [-4, -98]];
const TILLY: QuestSpot = [-5, 34];
const ruler: RealmQuestWorld["lostThing"] = (at) => <LostThingMesh kind="ruler" at={at} />;
const ORB_RING = 8;

/** `trail`: Ground and Level 1's week-stone layout; `standAt`: this week's stone there. Every level walks. */
export function useMeasureRealmQuests({ level, trail, standAt, canStandAt, groundAt, player, fallbackLesson }: {
  level: MeasureLevel; trail: boolean; standAt: number; canStandAt: (x: number, z: number) => boolean; groundAt: GroundAt; player: PlayerRef;
  fallbackLesson: { level: string; week: number };
}) {
  const stone = TRAIL[standAt] ?? TRAIL[0];
  const look = useMemo(() => townsfolkOutfit(9, level), [level]);
  // On the trail, everything is close to the stone in view: the orbs ring it, the fog sits over it.
  const centre: QuestSpot = useMemo(() => [stone[0], stone[2]], [stone]);
  const route = useMemo<QuestSpot[]>(() => (trail
    ? Array.from({ length: ORB_RING }, (_, k) => { const a = (k / ORB_RING) * Math.PI * 2; return [centre[0] + Math.sin(a) * 7.5, centre[1] + Math.cos(a) * 7.5]; })
    : CLOCK_ROUTE), [trail, centre]);
  const avoid = useMemo<QuestSpot[]>(() => [...LOST_TOOLS, ...TRAIL_TOOLS.map((at) => ({ at }))].map(({ at }) => [at[0], at[2]]), []);
  return useRealmQuestPlay({
    realm: "measurement", levelKey: level, trail: false, player, canStandAt, groundAt,
    spots: trail ? TRAIL_SPOTS : TOWN_SPOTS, avoid, trailCentre: centre,
    explore: { kind: "clock", route, seconds: trail ? 60 : 75, glow: "#ffb020", body: "#ffd970", where: trail ? "the path" : "the high street" },
    fog: trail ? { at: [centre[0] - 6, centre[1] - 4], radius: 10, place: "the path" } : { at: [0, 0], radius: 13, place: "the town square" },
    villager: { at: trail ? [centre[0] - 5, centre[1] + 4] : TILLY, face: trail ? 0.6 : 0.4, look, where: trail ? "beside the path" : "on the village green" },
    lostThing: ruler,
    fallbackLesson,
  });
}
