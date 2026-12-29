// Where things sit in a Ground Starpath position scene. Kept free of React so the audit scripts
// can check that no two spots a child chooses between land on top of each other.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { PositionRelation } from "@/data/activities/starpath/ground/position-objects";

type PositionPictureTask = Extract<PracticeTask, { kind: "starpathPositionPicture" }>;
export type PositionSpot = { relation: PositionRelation; side?: "left" | "right" };
export type PositionGeometry = { left: string; top: string; scale: number; z: number };

/**
 * Pixel sizes of the tap-and-find scene on a tablet or laptop (the `sm:` sizes in
 * StarpathPositionCards): the scene height, the anchor in the middle, and each object around it.
 * The audit uses them to check how much of the anchor and of a behind object shows.
 */
export const POSITION_SCENE_PX = { height: 288, anchor: 96, object: 80 } as const;

/**
 * Behind: straight behind the anchor, drawn under it, raised so its top part peeks over the
 * anchor's top edge. In front: drawn over the anchor's lower edge, a little smaller, so most of
 * the anchor still shows. Offsets are pixels from the anchor's middle, so they hold at any width.
 */
export const BEHIND_SPOT = { dy: -46, scale: 0.85 } as const;
export const IN_FRONT_SPOT = { dy: 50, scale: 0.9 } as const;
/** A behind object's tap target sits over the part that peeks out, above everything else. */
export const BEHIND_HIT_DY = BEHIND_SPOT.dy - 18;

/**
 * Spots that would overlap in the scene, so no scene may use both: a behind object peeks up into
 * the above spot, and an in-front object hangs down into the below spot.
 */
export const CLASHING_SPOTS: ReadonlyArray<readonly [PositionRelation, PositionRelation]> = [["behind", "above"], ["in-front", "below"]];

const fromMiddle = (dy: number) => `calc(50% + ${dy}px)`;

export function placementStyle(relation: PositionRelation, side?: "left" | "right"): PositionGeometry {
  switch (relation) {
    case "above":
      return { left: "50%", top: "15%", scale: 1, z: 10 };
    case "below":
      return { left: "50%", top: "85%", scale: 1, z: 10 };
    case "beside":
      return { left: side === "left" ? "16%" : "84%", top: "50%", scale: 1, z: 10 };
    case "behind":
      return { left: "50%", top: fromMiddle(BEHIND_SPOT.dy), scale: BEHIND_SPOT.scale, z: 1 };
    case "in-front":
      return { left: "50%", top: fromMiddle(IN_FRONT_SPOT.dy), scale: IN_FRONT_SPOT.scale, z: 30 };
    case "inside":
      return { left: "50%", top: "61%", scale: 0.42, z: 30 };
    default:
      return { left: "50%", top: "50%", scale: 1, z: 10 };
  }
}

/**
 * Drop spots in the one big place-it scene, in pixels from the anchor's middle, so they keep
 * their places however wide the screen is. The scene is 320px tall; spots are 80px; the anchor
 * there is 112px. Behind and in front follow the same rule as the tap-and-find scene.
 */
export const PLACE_SCENE_PX = { halfHeight: 160, anchor: 112, spot: 80 } as const;
const DROP_OFFSETS: Record<PositionRelation, { dx: number; dy: number; scale: number }> = {
  above: { dx: 0, dy: -118, scale: 1 },
  below: { dx: 0, dy: 118, scale: 1 },
  beside: { dx: 170, dy: 0, scale: 1 },
  behind: { dx: 0, dy: -46, scale: 0.85 },
  "in-front": { dx: 0, dy: 46, scale: 0.9 },
  inside: { dx: 0, dy: 30, scale: 0.42 },
};

/** In front of a cave moves down and left, clear of the cave mouth, when inside is also a choice. */
export function dropSpotOffset(spot: PositionSpot, spots: readonly PositionSpot[]): { dx: number; dy: number; scale: number } {
  const base = DROP_OFFSETS[spot.relation];
  if (spot.relation === "in-front" && spots.some((other) => other.relation === "inside")) return { ...base, dx: -84, dy: 62 };
  return spot.relation === "beside" && spot.side === "left" ? { ...base, dx: -base.dx } : base;
}

/**
 * "Put it there": a Which Picture question becomes one scene the child places the object in.
 * That needs every picture to show the same two objects, each in a different place.
 */
export function usesPutItThere(task: PositionPictureTask): boolean {
  const [first] = task.options;
  return Boolean(first)
    && task.options.every((option) => option.anchorObject === first!.anchorObject && option.subjectObject === first!.subjectObject)
    && new Set(task.options.map((option) => option.relation)).size === task.options.length;
}
