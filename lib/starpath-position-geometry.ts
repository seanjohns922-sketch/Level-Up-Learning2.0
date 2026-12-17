// Where things sit in a Ground Starpath position scene. Kept free of React so the audit scripts
// can check that no two spots a child chooses between land on top of each other.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { PositionRelation } from "@/data/activities/starpath/ground/position-objects";

type PositionPictureTask = Extract<PracticeTask, { kind: "starpathPositionPicture" }>;
export type PositionSpot = { relation: PositionRelation; side?: "left" | "right" };
export type PositionGeometry = { left: string; top: string; scale: number; z: number };

/**
 * A behind object sits up and to one side of the anchor, a fixed distance from its middle at any
 * scene width, so part of a small object always shows and its middle stays clear of an in-front
 * object's tap target.
 */
export const BEHIND_OFFSET = { dx: 34, dy: -34 };

export function placementStyle(relation: PositionRelation, side?: "left" | "right"): PositionGeometry {
  switch (relation) {
    case "above":
      return { left: "50%", top: "15%", scale: 1, z: 10 };
    case "below":
      return { left: "50%", top: "85%", scale: 1, z: 10 };
    case "beside":
      return { left: side === "left" ? "16%" : "84%", top: "50%", scale: 1, z: 10 };
    case "behind":
      return { left: `calc(50% + ${BEHIND_OFFSET.dx}px)`, top: `calc(50% + ${BEHIND_OFFSET.dy}px)`, scale: 0.8, z: 1 };
    case "in-front":
      return { left: "50%", top: "59%", scale: 1.12, z: 30 };
    case "inside":
      return { left: "50%", top: "61%", scale: 0.42, z: 30 };
    default:
      return { left: "50%", top: "50%", scale: 1, z: 10 };
  }
}

/**
 * Drop spots in the one big place-it scene, in pixels from the anchor's middle, so they keep
 * their places however wide the screen is. The scene is 320px tall; spots are 80px.
 */
const DROP_OFFSETS: Record<PositionRelation, { dx: number; dy: number; scale: number }> = {
  above: { dx: 0, dy: -118, scale: 1 },
  below: { dx: 0, dy: 112, scale: 1 },
  beside: { dx: 170, dy: 0, scale: 1 },
  behind: { ...BEHIND_OFFSET, scale: 0.8 },
  "in-front": { dx: 0, dy: 30, scale: 1.12 },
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
