import type { PracticeTask } from "@/data/activities/year1/practice-task";
import {
  countBuildShape,
  getBuildObject,
  getBuildShapes,
  type StarpathBuildObjectId,
} from "@/data/activities/starpath/ground/shape-builds";
import type { FoundationShape } from "@/data/activities/starpath/ground/week1Lesson1";
import { seededOrder } from "@/data/activities/starpath/ground/answer-order";

const SHAPES: FoundationShape[] = ["circle", "triangle", "square", "rectangle"];
const COLOURS = ["#67e8f9", "#fde047", "#86efac", "#f9a8d4"] as const;

function rotate<T>(items: readonly T[], round: number): T[] {
  return items.map((_, index) => items[(index + round) % items.length]!);
}

export function finishPictureTask(
  objectIds: readonly StarpathBuildObjectId[],
  round: number,
  target: number
): PracticeTask {
  const objectId = objectIds[round % objectIds.length]!;
  const object = getBuildObject(objectId);
  const missingPiece = object.pieces[round % object.pieces.length]!;
  const distractors = SHAPES.filter((shape) => shape !== missingPiece.shape).slice(round % 2, round % 2 + 2);
  const optionShapes = seededOrder([missingPiece.shape, ...distractors], `finish-${objectId}-${round}-${target}`);
  const options = optionShapes.map((shape, index) => ({
    id: `${objectId}-${shape}-${target}-${index}`,
    shape,
    colour: shape === missingPiece.shape ? missingPiece.colour : COLOURS[(round + index) % COLOURS.length]!,
  }));
  const correct = options.find((option) => option.shape === missingPiece.shape)!;
  return {
    kind: "starpathFinishPicture",
    prompt: `Finish the ${object.label.toLowerCase()}. Which shape is missing?`,
    speakText: `Finish the ${object.label.toLowerCase()}. Drag or tap the missing shape into the picture.`,
    target,
    objectId,
    missingPieceId: missingPiece.id,
    options,
    correctOptionId: correct.id,
    feedback: {
      correct: `You finished the ${object.label.toLowerCase()} with a ${missingPiece.shape}.`,
      wrong: `Look at the empty space. The missing shape is a ${missingPiece.shape}.`,
    },
  };
}

/** Guided and copy builds offer a piece the build does not need, so a wrong choice is possible. */
const DECOYS_BY_MODE = { guided: 1, copy: 2, challenge: 1, free: 0 } as const;

/**
 * Shapes for the pieces a build does not need: shapes it never uses first, then one more of a shape
 * it uses once (a robot uses every shape, so its decoy is a second square it has no room for).
 */
function decoyShapes(pieces: readonly { shape: FoundationShape }[], count: number, round: number): FoundationShape[] {
  const uses = (shape: FoundationShape) => pieces.filter((item) => item.shape === shape).length;
  const unused = rotate(SHAPES, round).filter((shape) => uses(shape) === 0);
  const once = rotate(SHAPES, round).filter((shape) => uses(shape) === 1);
  return [...unused, ...once].slice(0, count);
}

export function shapeBuilderTask(
  objectIds: readonly StarpathBuildObjectId[],
  mode: "guided" | "copy" | "challenge" | "free",
  round: number,
  target: number
): PracticeTask {
  const objectId = objectIds[round % objectIds.length]!;
  const object = getBuildObject(objectId);
  const label = object.label.toLowerCase();
  const requiredPieceIds = object.pieces.map((item) => item.id);
  const decoys = decoyShapes(object.pieces, DECOYS_BY_MODE[mode], round)
    .map((shape, index) => ({ id: `${objectId}-decoy-${target}-${index}`, pieceId: null, shape, colour: COLOURS[(round + index + 2) % COLOURS.length]! }));
  const options = [
    ...object.pieces.map((item, index) => ({ id: `${objectId}-${item.id}-${target}-${index}`, pieceId: item.id, shape: item.shape, colour: item.colour })),
    ...decoys,
  ];
  // A free build always offers more pieces than it asks for, so the child really chooses.
  const minimumPieces = mode === "free" ? Math.min(3, object.pieces.length - 1) : requiredPieceIds.length;

  const verb = mode === "copy" ? "Copy" : mode === "free" ? "Create" : "Build";
  return {
    kind: "starpathShapeBuilder",
    prompt: `${verb} the ${label} with shapes.`,
    speakText:
      mode === "free"
        ? `Create your own ${label}. Choose any ${minimumPieces} shapes. There is no wrong answer.`
        : `${verb} the ${label} by choosing each shape it needs. Drag or tap each shape into your build.`,
    target,
    objectId,
    mode,
    requiredPieceIds,
    options: rotate(options, round),
    minimumPieces,
    feedback: {
      correct: `Fantastic building! Your ${label} is made from familiar shapes.`,
      wrong: `The ${label} has no space for that shape. Look closely at the shape spaces.`,
    },
  };
}

export function identifyBuildShapesTask(
  objectIds: readonly StarpathBuildObjectId[],
  round: number,
  target: number
): PracticeTask {
  const objectId = objectIds[round % objectIds.length]!;
  const object = getBuildObject(objectId);
  const targetShapes = getBuildShapes(objectId);
  return {
    kind: "starpathBuildShapeIdentify",
    prompt: `What shapes can you see in the ${object.label.toLowerCase()}?`,
    speakText: `What shapes can you see in the ${object.label.toLowerCase()}? Tap every shape that was used.`,
    target,
    objectId,
    targetShapes,
    options: SHAPES,
    feedback: {
      correct: `Excellent! You named all the shapes used in the ${object.label.toLowerCase()}.`,
      wrong: `That shape is not in this picture. Look at the parts of the ${object.label.toLowerCase()}.`,
    },
  };
}

export function buildMatchTask(
  objectIds: readonly StarpathBuildObjectId[],
  round: number,
  target: number
): PracticeTask {
  const objectId = objectIds[round % objectIds.length]!;
  const distractorPool: StarpathBuildObjectId[] = [
    "rocket",
    "house",
    "tree",
    "robot",
    "moon-buggy",
    "space-station",
    "planet",
    "alien",
    "satellite",
    "cat",
  ];
  const distractors = rotate(distractorPool.filter((candidate) => candidate !== objectId), round).slice(0, 2);
  const objectOptions = seededOrder([objectId, ...distractors], `build-match-${objectId}-${round}-${target}`);
  const options = objectOptions.map((candidate, index) => ({
    id: `${candidate}-${target}-${index}`,
    objectId: candidate,
  }));
  return {
    kind: "starpathBuildMatch",
    prompt: `Which picture matches Geospin's ${getBuildObject(objectId).label.toLowerCase()}?`,
    speakText: `Look closely at Geospin's build. Choose the finished picture that uses the same shapes.`,
    target,
    objectId,
    options,
    correctOptionId: options.find((option) => option.objectId === objectId)!.id,
    feedback: {
      correct: "It matches! The shapes are arranged in the same way.",
      wrong: `Check the shape parts one by one. The matching ${getBuildObject(objectId).label.toLowerCase()} has the same parts.`,
    },
  };
}

const MUSEUM_CASES: Array<{
  criterion: { type: "contains" | "most"; shape: FoundationShape };
  objectIds: [StarpathBuildObjectId, StarpathBuildObjectId, StarpathBuildObjectId];
  correctObjectId: StarpathBuildObjectId;
}> = [
  {
    criterion: { type: "most", shape: "circle" },
    objectIds: ["tree", "rocket", "house"],
    correctObjectId: "tree",
  },
  {
    criterion: { type: "contains", shape: "triangle" },
    objectIds: ["rocket", "moon-buggy", "satellite"],
    correctObjectId: "rocket",
  },
  {
    criterion: { type: "contains", shape: "square" },
    objectIds: ["robot", "rocket", "planet"],
    correctObjectId: "robot",
  },
];

export function spaceMuseumTask(round: number, target: number): PracticeTask {
  const museumCase = MUSEUM_CASES[round % MUSEUM_CASES.length]!;
  const objectIds = seededOrder(museumCase.objectIds, `museum-${round}-${target}`);
  const options = objectIds.map((objectId, index) => ({
    id: `${objectId}-${target}-${index}`,
    objectId,
  }));
  const shape = museumCase.criterion.shape;
  const prompt = museumCase.criterion.type === "most"
    ? `Which picture uses the most ${shape}s?`
    : `Which picture uses a ${shape}?`;
  const count = countBuildShape(museumCase.correctObjectId, shape);
  return {
    kind: "starpathSpaceMuseum",
    prompt,
    speakText: `${prompt} Look carefully at every shape in the museum pictures.`,
    target,
    criterion: museumCase.criterion,
    options,
    correctOptionId: options.find((option) => option.objectId === museumCase.correctObjectId)!.id,
    feedback: {
      correct:
        museumCase.criterion.type === "most"
          ? `Correct! The ${getBuildObject(museumCase.correctObjectId).label.toLowerCase()} uses ${count} ${shape}s.`
          : `Correct! The ${getBuildObject(museumCase.correctObjectId).label.toLowerCase()} contains a ${shape}.`,
      wrong: `Check every shape in each picture and find the ${shape}${museumCase.criterion.type === "most" ? "s" : ""}.`,
    },
  };
}
