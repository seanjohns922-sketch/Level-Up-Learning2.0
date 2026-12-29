import { WEEK3_CONTAINERS, type Week3Container } from "@/data/activities/prepMeasurelands/week3Containers";

// ── Measurelands · Ground · Week 3 · Pour and Compare ──
// The child tips a full container into an empty one and sees what happens: the second one fills up
// and spills over with water still left in the first, it still has room, or it is just full. Then
// they say which holds more. Two pour-only containers make "just full" possible: the short wide pot
// holds the same as the tall thin bottle, and the teapot the same as the jug.

export type PourOutcome = "overflow" | "room" | "exact";
/** The answer id when both containers hold the same. */
export const POUR_SAME_ID = "same";

const POUR_ONLY = {
  pot: { id: "pot", label: "Pot", icon: "🍲", imageSrc: "/images/measurelands/containers-3d/pot.png", capacity: WEEK3_CONTAINERS.bottle.capacity },
  teapot: { id: "teapot", label: "Teapot", icon: "🫖", imageSrc: "/images/measurelands/containers-3d/teapot.png", capacity: WEEK3_CONTAINERS.jug.capacity },
} as const satisfies Record<string, Week3Container>;

const C = { ...WEEK3_CONTAINERS, ...POUR_ONLY };

/** [pour from, pour into]: four of each outcome, all containers a child could lift. */
export const POUR_PAIRS: ReadonlyArray<readonly [Week3Container, Week3Container]> = [
  [C.jug, C.mug], [C.kettle, C.bottle], [C.bucket, C.jug], [C.wateringCan, C.cup],
  [C.cup, C.jug], [C.mug, C.kettle], [C.bottle, C.bucket], [C.jug, C.wateringCan],
  [C.bottle, C.pot], [C.teapot, C.jug], [C.pot, C.bottle], [C.jug, C.teapot],
];

export function pourOutcome(from: number, into: number): PourOutcome {
  return from > into ? "overflow" : from < into ? "room" : "exact";
}

/** How full each container is (0 to 1) after a full `from` is poured into an empty `into`. */
export function pourLevels(from: number, into: number): { from: number; into: number } {
  return { from: Math.max(0, from - into) / from, into: Math.min(1, from / into) };
}

const lower = (label: string) => label.toLowerCase();

/** What the child sees once the water has gone in. */
export function pourSeen(from: string, into: string, outcome: PourOutcome): string {
  if (outcome === "overflow") return `The ${lower(into)} filled up and spilled over. There is still water in the ${lower(from)}.`;
  if (outcome === "room") return `All the water went in. The ${lower(into)} still has room.`;
  return `All the water went in. The ${lower(into)} is just full.`;
}

/** Which holds more, and why: the pour is the evidence. */
export function pourAnswer(from: string, into: string, outcome: PourOutcome): string {
  if (outcome === "overflow") return `The ${lower(from)} holds more.`;
  if (outcome === "room") return `The ${lower(into)} holds more.`;
  return "They hold the same.";
}
