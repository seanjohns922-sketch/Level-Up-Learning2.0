import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask, StarpathShape } from "@/data/activities/year1/practice-task";

// Shared palette and shape facts for Starpath Level 1 (Year 1) content.
export const LEVEL_ONE_ARTWORK = "/images/starpath-home-bg-y1.png";

export const SHAPES: StarpathShape[] = ["circle", "oval", "triangle", "square", "rectangle"];
export const COLOURS = ["#67e8f9", "#c4b5fd", "#fde047", "#86efac", "#f9a8d4"] as const;

// Straight-side count used for "number of sides" classification (round = 0).
export const SIDES: Record<StarpathShape, 0 | 3 | 4> = {
  circle: 0,
  oval: 0,
  triangle: 3,
  square: 4,
  rectangle: 4,
};

export const SHAPE_PLURAL: Record<StarpathShape, string> = { circle: "circles", oval: "ovals", triangle: "triangles", square: "squares", rectangle: "rectangles" };

export const isRound = (shape: StarpathShape): boolean => SIDES[shape] === 0;
export const hasCorners = (shape: StarpathShape): boolean => SIDES[shape] > 0;

export function rotate<T>(items: readonly T[], by: number): T[] {
  const shift = ((by % items.length) + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

export function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** "a square", "an oval". */
export function aShape(shape: string): string {
  return `${/^[aeiou]/i.test(shape) ? "an" : "a"} ${shape}`;
}

export function colourFor(index: number): string {
  return COLOURS[((index % COLOURS.length) + COLOURS.length) % COLOURS.length]!;
}

/** Builds one lesson item from a round number (which item) and a target (its question number). */
export type RoundBuilder = (round: number, target: number) => PracticeTask;

/**
 * What a child sees as "the same question again": the item with its colours left out and its
 * choices in id order, so a recoloured or reshuffled repeat still counts as a repeat.
 */
function itemLook(task: PracticeTask): string {
  return JSON.stringify(task, (key, value: unknown) => {
    if (key === "colour") return undefined;
    if (Array.isArray(value) && value.every((entry) => entry && typeof entry === "object" && "id" in entry)) {
      return [...value].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    }
    return value;
  });
}

/**
 * A Level 1 lesson's activity generators. Every question takes the lesson's next round, whichever
 * activity asks, so activities sharing a pool walk through it together instead of in lockstep, and
 * the lesson never shows the same item twice in a row: an item that looks like the one just shown
 * is skipped.
 */
export function lessonActivities(builders: readonly RoundBuilder[], targetStart: number): RealmLessonTaskSet["activities"] {
  if (builders.length < 3) throw new Error("A Level 1 lesson needs at least three activities.");
  let round = 0;
  let target = targetStart;
  let lastLook = "";
  const generators = builders.map((build) => () => {
    for (let attempt = 0; ; attempt += 1) {
      const thisRound = round++;
      // Built for question 0, the item's ids carry no question number, so two builds compare.
      const look = itemLook(build(thisRound, 0));
      if (look !== lastLook || attempt >= 4) {
        lastLook = look;
        return build(thisRound, ++target);
      }
    }
  });
  return generators as unknown as RealmLessonTaskSet["activities"];
}
