// Level 1 (and Level 2) Measurelands hands-on rules: which questions the child answers by doing, and the plain
// rules the scenes follow. Kept free of React so the integrity scripts can check them against the lessons.
import type { PracticeTask } from "@/data/activities/year1/practice-task";

export type AddUnitsKind = "cube" | "block" | "cup";

/**
 * "Add units until it matches": measuring with informal units, where the child lays the units
 * themselves. In Level 1, "Count the Measurement" and "Count the Cups" read a finished measurement, so
 * they keep their pictures. In Level 2 every count is measured this way: blocks along the object,
 * cubes onto the scale, cups poured in.
 */
export function addUnitsKind(task: PracticeTask, level: number | null): AddUnitsKind | null {
  if (level === 2) {
    if (task.kind === "massMeasure" && task.scene === "count" && task.object) return "cube";
    if (task.kind === "capacityMeasure" && task.scene === "count" && task.container) return "cup";
    if (task.kind === "measurePath" && task.scene === "count" && task.unitEmoji === "block" && task.objectImageSrc && task.pathLength) return "block";
    return null;
  }
  if (level !== 1) return null;
  if (task.kind === "massMeasure" && task.scene === "count" && task.badgeLabel === "Measure with Cubes" && task.object) return "cube";
  if (task.kind === "capacityMeasure" && task.scene === "count" && task.badgeLabel === "Fill with Cups" && task.container) return "cup";
  if (task.kind === "measurePath" && task.scene === "build" && task.unitEmoji === "block" && task.objectImageSrc && task.targetLength) return "block";
  return null;
}

/** What the scene tells the child as the units go on. Level 2 types the count, so it says "type", not "tap". */
export function addUnitsHint(kind: AddUnitsKind, count: number, target: number, objectLabel: string, typed = false): string {
  const object = objectLabel.toLowerCase();
  const done = count >= target;
  const answer = typed ? "type how many" : "tap the number";
  if (kind === "cube") return done ? `Level! Count the cubes, then ${answer}.` : count === 0 ? "Drag a cube onto the empty pan." : `The ${object} side is still lower. Add another cube.`;
  if (kind === "cup") return done ? `Full! Count the cups, then ${answer}.` : count === 0 ? `Drag a cup to pour it into the ${object}.` : `The ${object} is not full yet. Pour another cup.`;
  return done ? `Right to the end of the ${object}!` : count === 0 ? `Drag a block to the start of the ${object}.` : "Put the next block on the end. No gaps!";
}

/** Each container picture's width and height, then where its pixels start and end down the picture (0 top, 1 bottom). */
const CONTAINER_FILL_BOUNDS: Record<string, [number, number, number, number]> = {
  "bathtub.png": [1402, 1122, 0.211, 0.868],
  "bottle.png": [1024, 1536, 0.108, 0.876],
  "bucket.png": [1254, 1254, 0.169, 0.841],
  "cup.png": [1254, 1254, 0.316, 0.751],
  "fish-tank.png": [1402, 1122, 0.15, 0.852],
  "jug.png": [1254, 1254, 0.104, 0.892],
  "kettle.png": [1254, 1254, 0.105, 0.895],
  "measuring-jug.png": [1254, 1254, 0.144, 0.837],
  "mug.png": [1254, 1254, 0.18, 0.824],
  "pot.png": [1254, 1254, 0.177, 0.816],
  "storage-tub.png": [1254, 1254, 0.236, 0.788],
  "teapot.png": [1254, 1254, 0.162, 0.815],
  "watering-can.png": [1254, 1254, 0.151, 0.851],
};

/**
 * How the water sits in a container picture: the picture's width over its height, and the water's top
 * and bottom edges as shares of the picture's height when the container is `share` full (0 to 1).
 * Water starts at the container's real base, so the first cup always shows.
 */
export function containerWater(imageSrc: string, share: number): { aspect: number; bottom: number; height: number } | null {
  const bounds = CONTAINER_FILL_BOUNDS[imageSrc.split("/").pop() ?? ""];
  if (!bounds) return null;
  const [width, height, top, base] = bounds;
  const clamped = Math.min(1, Math.max(0, share));
  return { aspect: width / height, bottom: 1 - base, height: (base - top) * clamped };
}

export function hasContainerWater(imageSrc: string): boolean {
  return containerWater(imageSrc, 0) !== null;
}

/** A podium climbs toward its second end, unless that end is the small one ("heaviest to lightest" steps down). */
export function podiumClimbs(ends: [string, string]): boolean {
  return !/^(Lightest|Shortest|Smallest|Least|Fewest)$/.test(ends[1]);
}

/** The two ends of an ordering task, named from its question: "lightest to heaviest" gives Lightest and Heaviest. */
export function orderEnds(prompt: string): [string, string] {
  const match = /\b([a-z]+) to ([a-z]+)\b/i.exec(prompt);
  const word = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
  return match ? [word(match[1]!), word(match[2]!)] : ["First", "Last"];
}
