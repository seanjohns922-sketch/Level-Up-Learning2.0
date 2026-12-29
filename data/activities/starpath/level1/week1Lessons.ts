import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type {
  PracticeTask,
  StarpathShape,
} from "@/data/activities/year1/practice-task";
import { seededOrder } from "../ground/answer-order";
import { COLOURS, LEVEL_ONE_ARTWORK, SHAPES, aShape, capitalise, lessonActivities, rotate } from "./shared";
import { lessonTeaching } from "./teach-cards";

// The shape a child is most likely to mix each shape up with. Wrong labels and decoys use it, so a
// question tests the close-shape idea instead of an obvious mismatch.
const CLOSE_SHAPE: Record<StarpathShape, StarpathShape> = {
  circle: "oval",
  oval: "circle",
  triangle: "rectangle",
  square: "rectangle",
  rectangle: "square",
};
/** Shapes with a true look-alike partner: only these are given a wrong label. */
const HAS_CLOSE_PARTNER: ReadonlySet<StarpathShape> = new Set(["circle", "oval", "square", "rectangle"]);

// Every clue is true of its shape and helps tell it apart; the first clues fit the close partner too,
// so a child has to use them all.
const SHAPE_CLUES: Record<StarpathShape, string[]> = {
  circle: ["I am round", "I have no straight sides", "I am the same width every way"],
  oval: ["I am round", "I have no straight sides", "I am longer in one direction"],
  triangle: ["I have straight sides", "I have 3 corners", "I have 3 sides"],
  square: ["I have 4 straight sides", "I have 4 corners", "All my sides are the same length"],
  rectangle: ["I have 4 straight sides", "I have 4 corners", "2 of my sides are longer"],
};

function disguiseTask(
  mode: "hologram" | "turntable" | "match",
  round: number,
  target: number
): PracticeTask {
  const shape = SHAPES[round % SHAPES.length]!;
  const closeShape = CLOSE_SHAPE[shape];
  const thirdShape = SHAPES.find(
    (candidate) => candidate !== shape && candidate !== closeShape
  )!;
  const correctId = `correct-${target}`;
  const options = seededOrder(
    [
      {
        id: correctId,
        shape,
        colour: COLOURS[(round + 2) % COLOURS.length]!,
        scale: 0.68 + (round % 3) * 0.12,
        rotation: shape === "circle" ? 0 : 25 + (round % 3) * 19,
      },
      {
        id: `close-${target}`,
        shape: closeShape,
        colour: COLOURS[(round + 3) % COLOURS.length]!,
        scale: 0.92,
        rotation: -18,
      },
      {
        id: `other-${target}`,
        shape: thirdShape,
        colour: COLOURS[(round + 4) % COLOURS.length]!,
        scale: 0.82,
        rotation: 16,
      },
    ],
    `disguise-${mode}-${round}-${target}`
  );

  return {
    kind: "starpathShapeDisguise",
    mode,
    prompt:
      mode === "hologram"
        ? "Stabilise the hologram. Which shape is hiding?"
        : mode === "turntable"
          ? "Turn the scanner. Which shape is it?"
          : `Find the disguised ${shape}.`,
    speakText:
      mode === "hologram"
        ? "Stabilise the hologram, then identify the familiar shape. Its colour and size may have changed."
        : mode === "turntable"
          ? "Turn the scanner and identify the shape. Turning a shape does not change its name."
          : `Find the ${shape} in disguise. It may be turned, resized or recoloured.`,
    target,
    shape,
    colour: COLOURS[round % COLOURS.length]!,
    scale: 0.72 + (round % 3) * 0.12,
    rotation: shape === "circle" ? 0 : 30 + (round % 4) * 22,
    options,
    correctOptionId: correctId,
    feedback: {
      correct: `Scanner confirmed: ${shape}. Its colour, size and direction did not change its identity.`,
      wrong: `Compare the whole outline to find the ${shape}.`,
    },
  };
}

function faceOffTask(
  mode: "close-pair" | "similarity" | "difference",
  round: number,
  target: number
): PracticeTask {
  if (mode === "close-pair") {
    const pair =
      round % 2 === 0
        ? (["circle", "oval"] as const)
        : (["square", "rectangle"] as const);
    const order = round % 4 < 2 ? pair : ([pair[1], pair[0]] as const);
    const wanted = round % 2 === 0 ? "oval" : "rectangle";
    const correctOptionId = order[0] === wanted ? "left" : "right";
    return {
      kind: "starpathShapeFaceOff",
      mode,
      prompt: `Which shape is the ${wanted}?`,
      speakText: `Compare Shape A and Shape B carefully. Which shape is the ${wanted}?`,
      target,
      left: {
        shape: order[0],
        colour: COLOURS[round % COLOURS.length]!,
        scale: 0.9,
        rotation: -12,
      },
      right: {
        shape: order[1],
        colour: COLOURS[(round + 2) % COLOURS.length]!,
        scale: 0.78,
        rotation: 18,
      },
      options: [
        { id: "left", label: "Shape A" },
        { id: "right", label: "Shape B" },
      ],
      correctOptionId,
      feedback: {
        correct: `Correct. ${correctOptionId === "left" ? "Shape A" : "Shape B"} is the ${wanted}.`,
        wrong: `Compare the outlines. Look for the ${wanted}.`,
      },
    };
  }

  // Each comparison changes some features and keeps others, so "what stayed the same" and "what is
  // different" have different right answers from question to question.
  const shape = SHAPES[round % SHAPES.length]!;
  const isSimilarity = mode === "similarity";
  // The one feature that stays the same (similarity) or the one that changes (difference).
  const feature = (["outline", "colour", "size"] as const)[Math.floor(round / SHAPES.length) % 3]!;
  const rightShape = (isSimilarity ? feature === "outline" : feature !== "outline") ? shape : CLOSE_SHAPE[shape];
  const sameColour = isSimilarity ? feature === "colour" : feature !== "colour";
  const sameSize = isSimilarity ? feature === "size" : feature !== "size";
  const answer = isSimilarity ? feature : feature === "outline" ? "shape" : feature;
  const featureWord = { outline: "outline", shape: "shape", colour: "colour", size: "size" } as const;
  return {
    kind: "starpathShapeFaceOff",
    mode,
    prompt: isSimilarity ? "What stayed the same?" : "What is different?",
    speakText: isSimilarity
      ? "Compare both shapes. What stayed the same: the outline, colour or size?"
      : "Compare both shapes. What is different: the shape, colour or size?",
    target,
    left: { shape, colour: COLOURS[round % COLOURS.length]!, scale: 0.92, rotation: -10 },
    right: {
      shape: rightShape,
      colour: sameColour ? COLOURS[round % COLOURS.length]! : COLOURS[(round + 2) % COLOURS.length]!,
      scale: sameSize ? 0.92 : 0.62,
      rotation: isSimilarity ? 32 : -10,
    },
    options: seededOrder(
      isSimilarity
        ? [
            { id: "outline", label: "The outline" },
            { id: "colour", label: "The colour" },
            { id: "size", label: "The size" },
          ]
        : [
            { id: "shape", label: "The shape" },
            { id: "colour", label: "The colour" },
            { id: "size", label: "The size" },
          ],
      `face-off-${mode}-${round}-${target}`
    ),
    correctOptionId: answer,
    feedback: {
      correct: isSimilarity
        ? `Correct. The ${featureWord[answer]} stayed the same.`
        : `Correct. The ${featureWord[answer]} is different.`,
      wrong: isSimilarity
        ? `Check each one: the outline, the colour and the size. Only the ${featureWord[answer]} stayed the same.`
        : `Check each one: the shape, the colour and the size. Only the ${featureWord[answer]} changed.`,
    },
  };
}

function mysteryTask(
  mode: "clue-decoder" | "elimination" | "label-repair",
  round: number,
  target: number
): PracticeTask {
  const answerShape = SHAPES[round % SHAPES.length]!;
  const answerId = `answer-${target}`;

  if (mode === "label-repair") {
    const visibleShapes = rotate(SHAPES, round).slice(0, 4);
    // Only a shape with a look-alike gets the wrong name, and the name is its look-alike's.
    const mislabelled = visibleShapes.map((shape, index) => ({ shape, index })).filter(({ shape }) => HAS_CLOSE_PARTNER.has(shape));
    const wrongIndex = mislabelled[round % mislabelled.length]!.index;
    const options = visibleShapes.map((shape, index) => ({
      id: index === wrongIndex ? answerId : `correct-label-${target}-${index}`,
      shape,
      label: capitalise(index === wrongIndex ? CLOSE_SHAPE[shape] : shape),
      colour: COLOURS[(round + index) % COLOURS.length]!,
      rotation: shape === "circle" ? 0 : (index - 1) * 12,
    }));
    return {
      kind: "starpathMysteryShape",
      mode,
      prompt: "Which picture has the wrong shape name?",
      speakText:
        "One shape name does not match its picture. Tap the card with the wrong name.",
      target,
      clues: [],
      options,
      correctOptionId: answerId,
      feedback: {
        correct: "You found the wrong label.",
        wrong: "That name matches its picture. Check the other scanner cards.",
      },
    };
  }

  const closeShape = CLOSE_SHAPE[answerShape];
  const otherShapes = [
    closeShape,
    ...SHAPES.filter((shape) => shape !== answerShape && shape !== closeShape),
  ].slice(0, 3);
  const options = seededOrder(
    [answerShape, ...otherShapes].map((shape, index) => ({
      id: shape === answerShape ? answerId : `option-${target}-${index}`,
      shape,
      label: capitalise(shape),
      colour: COLOURS[(round + index) % COLOURS.length]!,
      rotation: shape === "circle" ? 0 : (round + index) * 11,
    })),
    `mystery-${mode}-${round}-${target}`
  );
  return {
    kind: "starpathMysteryShape",
    mode,
    prompt:
      mode === "clue-decoder"
        ? "Decode Geospin's mystery shape."
        : "Reveal the clues and eliminate the impossible shapes.",
    speakText:
      mode === "clue-decoder"
        ? "Listen to Geospin's clues and choose the mystery shape."
        : "Reveal each clue. Use every clue to eliminate shapes that cannot be the answer.",
    target,
    clues: SHAPE_CLUES[answerShape],
    options,
    correctOptionId: answerId,
    feedback: {
      correct: `Mystery solved. The clues describe ${aShape(answerShape)}.`,
      wrong: `That shape does not match every clue. Check each clue, one at a time.`,
    },
  };
}

export function createShapeReviewMissionTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w1-l1",
      "levelOneShapes",
      "Welcome to the Shape Disguise Lab",
      "Colour, size and turning do not change a shape.",
      "A shape can be recoloured, resized or turned and still keep its identity. Train the scanner to see through every disguise."
    ),
    activities: lessonActivities([
      (round, target) => disguiseTask("hologram", round, target),
      (round, target) => disguiseTask("turntable", round, target),
      (round, target) => disguiseTask("match", round, target),
    ], 0),
  };
}

export const SHAPE_REVIEW_MISSION_CONTENT = {
  missionBrief:
    "Enter Geospin's Shape Disguise Lab. Stabilise holograms, turn the scanner and recognise familiar shapes in disguise.",
  successCriteria: [
    "recognise a resized shape",
    "recognise a turned shape",
    "recognise a recoloured shape",
  ],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Shape Disguise Lab", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "hologram-stabiliser", title: "Hologram Stabiliser", description: "Reveal and identify a distorted hologram.", taskKinds: ["starpathShapeDisguise"] },
    { key: "turntable-scanner", title: "Turntable Scanner", description: "Turn and identify a familiar shape.", taskKinds: ["starpathShapeDisguise"] },
    { key: "disguise-match", title: "Disguise Match", description: "Find a shape after several visual changes.", taskKinds: ["starpathShapeDisguise"] },
  ],
  reflection: {
    prompt: "What can change without changing a shape's name?",
    options: ["Its colour", "Its size", "The way it is turned"],
  },
  practisedSkills: ["Recognise resized shapes", "Recognise rotated shapes", "Recognise recoloured shapes"],
  nextUpLabel: "Shape Face-Off",
  createTaskSet: createShapeReviewMissionTaskSet,
} satisfies StarpathLessonContent;

export function createCompareTheShapesTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w1-l2",
      "levelOneShapes",
      "Shape Face-Off",
      "Compare close shapes carefully.",
      "Circle or oval? Square or rectangle? Compare the outlines and decide what stayed the same and what is different."
    ),
    activities: lessonActivities([
      (round, target) => faceOffTask("close-pair", round, target),
      (round, target) => faceOffTask("similarity", round, target),
      (round, target) => faceOffTask("difference", round, target),
    ], 0),
  };
}

export const COMPARE_THE_SHAPES_CONTENT = {
  missionBrief:
    "Enter the Shape Face-Off arena. Compare close shape pairs, find similarities and detect important differences.",
  successCriteria: [
    "tell a circle from an oval",
    "tell a square from a rectangle",
    "identify a similarity or difference",
  ],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Shape Face-Off", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "close-pair", title: "Close Pair", description: "Distinguish shapes with similar outlines.", taskKinds: ["starpathShapeFaceOff"] },
    { key: "similarity-scan", title: "Similarity Scan", description: "Identify what stayed the same.", taskKinds: ["starpathShapeFaceOff"] },
    { key: "difference-scan", title: "Difference Scan", description: "Identify what changed.", taskKinds: ["starpathShapeFaceOff"] },
  ],
  reflection: {
    prompt: "What helped you compare close shapes?",
    options: ["I compared the outlines", "I checked what stayed the same", "I checked what changed"],
  },
  practisedSkills: ["Compare close shape pairs", "Identify similarities", "Identify differences"],
  nextUpLabel: "Mystery Shape Rescue",
  createTaskSet: createCompareTheShapesTaskSet,
} satisfies StarpathLessonContent;

export function createShapeDetectiveChallengeTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w1-l3",
      "levelOneShapes",
      "Mystery Shape Rescue",
      "Use every clue before choosing.",
      "Geospin's shape records are scrambled. Decode clues, eliminate impossible choices and find the wrong scanner labels."
    ),
    activities: lessonActivities([
      (round, target) => mysteryTask("clue-decoder", round, target),
      (round, target) => mysteryTask("elimination", round, target),
      (round, target) => mysteryTask("label-repair", round, target),
    ], 0),
  };
}

export const SHAPE_DETECTIVE_CHALLENGE_CONTENT = {
  missionBrief:
    "Rescue Geospin's scrambled records by decoding mystery clues, eliminating impossible shapes and repairing incorrect labels.",
  successCriteria: [
    "use several clues together",
    "eliminate shapes that do not fit",
    "identify an incorrect shape label",
  ],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Mystery Shape Rescue", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "clue-decoder", title: "Clue Decoder", description: "Identify a mystery shape from several clues.", taskKinds: ["starpathMysteryShape"] },
    { key: "shape-elimination", title: "Shape Elimination", description: "Reveal clues and remove impossible answers.", taskKinds: ["starpathMysteryShape"] },
    { key: "label-repair", title: "Find the Wrong Label", description: "Find the shape with the wrong name.", taskKinds: ["starpathMysteryShape"] },
  ],
  reflection: {
    prompt: "How did you solve the mystery?",
    options: ["I used every clue", "I removed impossible shapes", "I checked each label"],
  },
  practisedSkills: ["Interpret shape clues", "Use elimination", "Check shape labels"],
  nextUpLabel: "Week 1 Voyage Quiz",
  createTaskSet: createShapeDetectiveChallengeTaskSet,
} satisfies StarpathLessonContent;
