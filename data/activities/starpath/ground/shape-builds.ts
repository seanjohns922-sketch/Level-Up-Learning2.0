import type { FoundationShape } from "@/data/activities/starpath/ground/types";
import { seededPick } from "@/data/activities/starpath/ground/answer-order";

export type StarpathBuildObjectId =
  | "rocket"
  | "house"
  | "tree"
  | "robot"
  | "moon-buggy"
  | "space-station"
  | "planet"
  | "flag-planet"
  | "striped-planet"
  | "two-moon-planet"
  | "alien"
  | "satellite"
  | "cat"
  | "space-dog"
  | "ufo"
  | "astronaut"
  | "telescope";

export type StarpathBuildPiece = {
  id: string;
  shape: FoundationShape;
  colour: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
};

export type StarpathBuildDetail = StarpathBuildPiece & {
  parentPieceId: string;
};

export type StarpathBuildObject = {
  id: StarpathBuildObjectId;
  label: string;
  pieces: readonly StarpathBuildPiece[];
  details?: readonly StarpathBuildDetail[];
};

const piece = (
  id: string,
  shape: FoundationShape,
  colour: string,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation = 0
): StarpathBuildPiece => ({ id, shape, colour, x, y, width, height, rotation });

const detail = (
  parentPieceId: string,
  id: string,
  shape: FoundationShape,
  colour: string,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation = 0
): StarpathBuildDetail => ({
  ...piece(id, shape, colour, x, y, width, height, rotation),
  parentPieceId,
});

export const STARPATH_BUILD_OBJECTS: Record<StarpathBuildObjectId, StarpathBuildObject> = {
  rocket: {
    id: "rocket",
    label: "Rocket",
    pieces: [
      piece("body", "rectangle", "#67e8f9", 32, 36, 22, 34),
      piece("nose", "triangle", "#fde047", 32, 13, 22, 20),
      piece("window", "circle", "#c4b5fd", 32, 31, 11, 11),
      piece("fin-left", "triangle", "#fb7185", 20, 48, 15, 17, -12),
      piece("fin-right", "triangle", "#fb7185", 44, 48, 15, 17, 12),
    ],
    details: [
      detail("body", "body-stripe", "rectangle", "#22d3ee", 32, 42, 20, 3),
      detail("body", "flame", "triangle", "#f59e0b", 32, 58, 11, 13, 180),
    ],
  },
  house: {
    id: "house",
    label: "House",
    pieces: [
      piece("home", "square", "#86efac", 32, 43, 36, 36),
      piece("roof", "triangle", "#f9a8d4", 32, 17, 42, 25),
      piece("door", "rectangle", "#c4b5fd", 37, 50, 12, 22),
      piece("window", "square", "#67e8f9", 22, 40, 10, 10),
    ],
    details: [
      // A square knob: a round one is a circle the "what shapes can you see" answer does not count.
      detail("door", "door-knob", "square", "#fde047", 40, 50, 3, 3),
      detail("window", "window-bar", "rectangle", "#312e81", 22, 40, 1.5, 8),
      detail("window", "window-cross", "rectangle", "#312e81", 22, 40, 8, 1.5),
    ],
  },
  tree: {
    id: "tree",
    label: "Tree",
    pieces: [
      piece("trunk", "rectangle", "#a16207", 32, 49, 13, 27),
      piece("leaves-left", "circle", "#86efac", 23, 29, 27, 27),
      piece("leaves-right", "circle", "#22c55e", 41, 29, 27, 27),
      piece("leaves-top", "circle", "#4ade80", 32, 18, 29, 29),
    ],
  },
  robot: {
    id: "robot",
    label: "Robot",
    pieces: [
      piece("body", "square", "#67e8f9", 32, 43, 31, 31),
      piece("head", "rectangle", "#c4b5fd", 32, 20, 35, 22),
      piece("eye-left", "circle", "#fde047", 25, 20, 7, 7),
      piece("eye-right", "circle", "#fde047", 39, 20, 7, 7),
      piece("badge", "triangle", "#f9a8d4", 32, 43, 12, 11),
    ],
  },
  "moon-buggy": {
    id: "moon-buggy",
    label: "Moon buggy",
    pieces: [
      piece("body", "rectangle", "#67e8f9", 32, 37, 45, 19),
      piece("cab", "square", "#c4b5fd", 42, 25, 19, 19),
      piece("wheel-left", "circle", "#475569", 20, 50, 15, 15),
      piece("wheel-right", "circle", "#475569", 46, 50, 15, 15),
    ],
  },
  "space-station": {
    id: "space-station",
    label: "Space station",
    pieces: [
      piece("hub", "square", "#c4b5fd", 32, 32, 22, 22),
      piece("panel-left", "rectangle", "#67e8f9", 13, 32, 23, 14),
      piece("panel-right", "rectangle", "#67e8f9", 51, 32, 23, 14),
      piece("dome", "circle", "#fde047", 32, 17, 16, 16),
      piece("base", "triangle", "#f9a8d4", 32, 51, 22, 20, 180),
    ],
  },
  planet: {
    id: "planet",
    label: "Planet",
    pieces: [
      piece("planet", "circle", "#c4b5fd", 32, 32, 39, 39),
      piece("ring", "rectangle", "#fde047", 32, 32, 57, 8, -14),
      piece("moon", "circle", "#67e8f9", 54, 13, 11, 11),
    ],
  },
  // Week 7 "Build a Planet": more planets made of familiar shapes, so the lesson is not one picture.
  "flag-planet": {
    id: "flag-planet",
    label: "Flag planet",
    pieces: [
      piece("planet", "circle", "#86efac", 30, 40, 40, 40),
      piece("pole", "rectangle", "#e2e8f0", 30, 14, 3, 22),
      piece("flag", "triangle", "#fb7185", 38, 8, 12, 12, 90),
    ],
  },
  "striped-planet": {
    id: "striped-planet",
    label: "Striped planet",
    pieces: [
      piece("planet", "circle", "#93c5fd", 30, 34, 40, 40),
      piece("stripe-top", "rectangle", "#4338ca", 30, 26, 30, 5),
      piece("stripe-bottom", "rectangle", "#4338ca", 30, 42, 32, 5),
      piece("star", "triangle", "#fde047", 54, 10, 11, 11),
    ],
  },
  "two-moon-planet": {
    id: "two-moon-planet",
    label: "Ringed planet",
    pieces: [
      piece("planet", "circle", "#fdba74", 30, 34, 36, 36),
      piece("ring", "rectangle", "#c4b5fd", 30, 34, 52, 7, 12),
      piece("moon-top", "circle", "#e2e8f0", 54, 12, 11, 11),
      piece("moon-bottom", "circle", "#67e8f9", 10, 54, 9, 9),
    ],
  },
  alien: {
    id: "alien",
    label: "Alien",
    pieces: [
      piece("head", "circle", "#86efac", 32, 23, 34, 34),
      piece("body", "rectangle", "#c4b5fd", 32, 48, 27, 28),
      piece("eye-left", "circle", "#1e1b4b", 25, 22, 8, 8),
      piece("eye-right", "circle", "#1e1b4b", 39, 22, 8, 8),
    ],
  },
  satellite: {
    id: "satellite",
    label: "Satellite",
    pieces: [
      piece("body", "square", "#fde047", 32, 33, 22, 22),
      piece("panel-left", "rectangle", "#67e8f9", 13, 33, 23, 13),
      piece("panel-right", "rectangle", "#67e8f9", 51, 33, 23, 13),
      piece("dish", "circle", "#c4b5fd", 32, 15, 17, 17),
    ],
  },
  cat: {
    id: "cat",
    label: "Cat",
    pieces: [
      piece("head", "circle", "#f9a8d4", 32, 25, 30, 30),
      piece("ear-left", "triangle", "#f9a8d4", 21, 10, 15, 17, -5),
      piece("ear-right", "triangle", "#f9a8d4", 43, 10, 15, 17, 5),
      piece("body", "rectangle", "#c4b5fd", 32, 49, 25, 27),
    ],
    details: [
      detail("ear-left", "inner-ear-left", "triangle", "#fde047", 21, 11, 7, 8, -5),
      detail("ear-right", "inner-ear-right", "triangle", "#fde047", 43, 11, 7, 8, 5),
      detail("head", "eye-left", "circle", "#1e1b4b", 26, 24, 4, 5),
      detail("head", "eye-right", "circle", "#1e1b4b", 38, 24, 4, 5),
      detail("head", "nose", "triangle", "#7c3aed", 32, 30, 5, 4, 180),
    ],
  },
  "space-dog": {
    id: "space-dog",
    label: "Space dog",
    pieces: [
      piece("body", "rectangle", "#fbbf24", 28, 44, 32, 16),
      piece("head", "circle", "#fcd34d", 47, 30, 22, 22),
      piece("ear", "triangle", "#f59e0b", 41, 16, 11, 13, -20),
      piece("snout", "square", "#fde68a", 56, 34, 11, 11),
      piece("tail", "rectangle", "#f59e0b", 11, 40, 12, 6, -35),
    ],
    details: [
      detail("head", "eye", "circle", "#1e1b4b", 49, 27, 4, 5),
      detail("snout", "nose", "triangle", "#7c3aed", 61, 34, 4, 4, 180),
    ],
  },
  ufo: {
    id: "ufo",
    label: "Flying saucer",
    pieces: [
      piece("saucer", "rectangle", "#c4b5fd", 32, 36, 52, 12),
      piece("dome", "circle", "#a5f3fc", 32, 27, 22, 22),
      piece("window", "square", "#38bdf8", 32, 26, 8, 8),
      piece("light-left", "circle", "#fde047", 18, 38, 6, 6),
      piece("light-right", "circle", "#fde047", 46, 38, 6, 6),
      piece("beam", "triangle", "#fef08a", 32, 52, 30, 20, 180),
    ],
  },
  astronaut: {
    id: "astronaut",
    label: "Astronaut",
    pieces: [
      piece("body", "rectangle", "#e2e8f0", 32, 44, 26, 28),
      piece("helmet", "circle", "#f8fafc", 32, 20, 26, 26),
      piece("visor", "square", "#38bdf8", 32, 20, 15, 15),
      piece("arm-left", "rectangle", "#cbd5e1", 15, 42, 8, 20, 18),
      piece("arm-right", "rectangle", "#cbd5e1", 49, 42, 8, 20, -18),
      piece("badge", "triangle", "#fb7185", 32, 42, 10, 9),
    ],
  },
  telescope: {
    id: "telescope",
    label: "Telescope",
    pieces: [
      piece("tube", "rectangle", "#67e8f9", 34, 28, 36, 12, -18),
      piece("lens", "circle", "#fde047", 51, 20, 12, 12),
      piece("eyepiece", "square", "#c4b5fd", 17, 37, 9, 9),
      piece("stand", "triangle", "#f9a8d4", 30, 52, 32, 18),
    ],
  },
};

export function getBuildObject(objectId: string): StarpathBuildObject {
  return STARPATH_BUILD_OBJECTS[objectId as StarpathBuildObjectId] ?? STARPATH_BUILD_OBJECTS.rocket;
}

export function getBuildShapes(objectId: string): FoundationShape[] {
  return [...new Set(getBuildObject(objectId).pieces.map((item) => item.shape))];
}

export function countBuildShape(objectId: string, shape: FoundationShape): number {
  return getBuildObject(objectId).pieces.filter((item) => item.shape === shape).length;
}

/** One piece of a build drawn as a different shape, for a "which build matches the plan?" near miss. */
export type StarpathBuildSwap = { pieceId: string; shape: FoundationShape };

const SWAP_SHAPES: FoundationShape[] = ["circle", "triangle", "square", "rectangle"];

/**
 * A piece redrawn as another shape in the same space. Circles and squares are as wide as they are
 * tall; a rectangle made from a squarish piece is flattened so it cannot pass for a square.
 */
export function swappedPiece(piece: StarpathBuildPiece, shape: FoundationShape): StarpathBuildPiece {
  if (shape === "circle" || shape === "square") {
    const side = Math.min(piece.width, piece.height);
    return { ...piece, shape, width: side, height: side };
  }
  if (shape === "rectangle" && Math.abs(piece.width - piece.height) < Math.max(piece.width, piece.height) * 0.3) {
    return { ...piece, shape, height: Math.round(piece.height * 0.55) };
  }
  return { ...piece, shape };
}

/** Two near misses for a build: each of its two biggest pieces drawn as another shape, picked by `seed`. */
export function nearMissSwaps(objectId: string, seed: string): [StarpathBuildSwap, StarpathBuildSwap] {
  const biggest = [...getBuildObject(objectId).pieces].sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 2);
  return biggest.map((item, index) => ({
    pieceId: item.id,
    shape: seededPick(SWAP_SHAPES.filter((shape) => shape !== item.shape), `${seed}:${index}`),
  })) as [StarpathBuildSwap, StarpathBuildSwap];
}

/** The shapes in a build, each with how many: "1 rectangle, 3 triangles and 1 circle". */
export function buildPlan(objectId: string): Array<{ shape: FoundationShape; count: number }> {
  return getBuildShapes(objectId).map((shape) => ({ shape, count: countBuildShape(objectId, shape) }));
}

export function buildPlanWords(objectId: string): string {
  const words = buildPlan(objectId).map(({ shape, count }) => `${count} ${shape}${count === 1 ? "" : "s"}`);
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words.join("");
}
