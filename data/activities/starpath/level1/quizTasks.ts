import type {
  PracticeTask,
  StarpathShape,
} from "@/data/activities/year1/practice-task";
import { computeHunts, getHuntScene } from "./shape-hunt-scenes";
import {
  getWorldObject,
  worldObjectShape,
} from "./world-objects";
import { COLOURS, SHAPES, SHAPE_PLURAL, SIDES, aShape, capitalise, colourFor, rotate } from "./shared";
import { seededOrder } from "../ground/answer-order";

// Weekly quizzes use an independently authored bank. They share proven
// renderers and static artwork with lessons, but never call lesson task-set
// factories or reuse lesson-native prompts.

const CLOSE_SHAPE: Record<StarpathShape, StarpathShape> = {
  circle: "oval",
  oval: "circle",
  triangle: "rectangle",
  square: "rectangle",
  rectangle: "square",
};

const QUIZ_CLUES: Record<StarpathShape, string[]> = {
  circle: ["No straight sides", "Round all the way around", "Not stretched"],
  oval: ["No straight sides", "Round", "Stretched in one direction"],
  triangle: ["3 straight sides", "3 corners", "Not round"],
  square: ["4 straight sides", "4 corners", "Every side is equal"],
  rectangle: ["4 straight sides", "4 corners", "Two sides are longer"],
};

function shapeDisguiseQuestion(round: number, target: number): PracticeTask {
  const shape = SHAPES[(round + 2) % SHAPES.length]!;
  const close = CLOSE_SHAPE[shape];
  const other = SHAPES.find((candidate) => candidate !== shape && candidate !== close)!;
  const correctOptionId = `quiz-shape-${target}`;
  return {
    kind: "starpathShapeDisguise",
    mode: "match",
    prompt: `Which scanner tile is still ${aShape(shape)}?`,
    speakText: `Find the ${shape}. Its colour, size and direction may be different.`,
    target,
    shape,
    colour: colourFor(round + 1),
    scale: 0.72 + (round % 2) * 0.16,
    rotation: shape === "circle" ? 0 : 18 + round * 13,
    options: seededOrder(
      [
        {
          id: correctOptionId,
          shape,
          colour: colourFor(round + 3),
          scale: 0.82,
          rotation: shape === "circle" ? 0 : -24 - round * 7,
        },
        {
          id: `quiz-close-${target}`,
          shape: close,
          colour: colourFor(round + 4),
          scale: 0.94,
          rotation: 14,
        },
        {
          id: `quiz-other-${target}`,
          shape: other,
          colour: colourFor(round),
          scale: 0.74,
          rotation: -12,
        },
      ],
      `quiz-disguise-${target}`
    ),
    correctOptionId,
    feedback: {
      correct: `Correct. It is still ${aShape(shape)}.`,
      wrong: `Compare the outlines and find the ${shape}.`,
    },
  };
}

// Which feature stayed the same, or changed? Each round keeps or changes a different feature, so the
// answer is not always "The shape".
type Feature = "shape" | "colour" | "size";
const COMPARE_ROUNDS: Array<{ ask: "same" | "changed"; feature: Feature }> = [
  { ask: "same", feature: "shape" },
  { ask: "changed", feature: "colour" },
  { ask: "same", feature: "size" },
  { ask: "changed", feature: "shape" },
  { ask: "changed", feature: "size" },
];

function shapeCompareQuestion(round: number, target: number): PracticeTask {
  const shape = SHAPES[round % SHAPES.length]!;
  const { ask, feature } = COMPARE_ROUNDS[round % COMPARE_ROUNDS.length]!;
  // "same": only `feature` stays; "changed": only `feature` changes.
  const differs = (candidate: Feature) => (ask === "same" ? candidate !== feature : candidate === feature);
  return {
    kind: "starpathShapeFaceOff",
    mode: "difference",
    prompt: ask === "same" ? "Which feature stayed the same?" : "Which feature changed?",
    speakText: ask === "same"
      ? "Compare both scanner shapes. Which feature stayed the same?"
      : "Compare both scanner shapes. Which feature changed?",
    target,
    left: { shape, colour: colourFor(round), scale: 0.9, rotation: -8 },
    right: {
      shape: differs("shape") ? CLOSE_SHAPE[shape] : shape,
      colour: differs("colour") ? colourFor(round + 2) : colourFor(round),
      scale: differs("size") ? 0.62 : 0.9,
      rotation: -8,
    },
    options: seededOrder([
      { id: "shape", label: "The shape" },
      { id: "colour", label: "The colour" },
      { id: "size", label: "The size" },
    ], `quiz-compare-${target}`),
    correctOptionId: feature,
    feedback: {
      correct: ask === "same" ? `The ${feature} stayed the same.` : `The ${feature} changed.`,
      wrong: "Check the shape, the colour and the size one at a time.",
    },
  };
}

function mysteryShapeQuestion(round: number, target: number): PracticeTask {
  const answer = SHAPES[(round + 1) % SHAPES.length]!;
  const correctOptionId = `quiz-answer-${target}`;
  // The close partner (square for rectangle, oval for circle) is always a choice, so one clue alone
  // does not give the answer.
  const close = CLOSE_SHAPE[answer];
  const optionShapes = seededOrder(
    [answer, close, ...SHAPES.filter((shape) => shape !== answer && shape !== close).slice(0, 2)],
    `quiz-mystery-${target}`
  );
  return {
    kind: "starpathMysteryShape",
    mode: "clue-decoder",
    prompt: "Which shape matches every clue?",
    speakText: "Listen to every clue, then choose the one shape that matches them all.",
    target,
    clues: QUIZ_CLUES[answer],
    options: optionShapes.map((shape, index) => ({
      id: shape === answer ? correctOptionId : `quiz-option-${target}-${index}`,
      shape,
      label: capitalise(shape),
      colour: colourFor(round + index),
      rotation: shape === "circle" ? 0 : index * 11,
    })),
    correctOptionId,
    feedback: {
      correct: `Every clue matches ${aShape(answer)}.`,
      wrong: "Check the choice against every clue.",
    },
  };
}

function classifyQuestion(
  round: number,
  target: number,
  mode: "belongs" | "rule" | "reclassify"
): PracticeTask {
  if (mode === "belongs") {
    const shape = SHAPES[(round + 1) % SHAPES.length]!;
    const correctOptionId = SIDES[shape] === 0 ? "round" : SIDES[shape] === 3 ? "three" : "four";
    return {
      kind: "starpathShapeClassify",
      mode,
      prompt: "Sort this shape by its straight sides.",
      speakText: `Count the straight sides on the ${shape}, then choose its group.`,
      target,
      specimens: [{ id: `quiz-specimen-${target}`, shape, colour: colourFor(round), scale: 0.9 }],
      options: [
        { id: "round", label: "No straight sides" },
        { id: "three", label: "3 straight sides" },
        { id: "four", label: "4 straight sides" },
      ],
      correctOptionId,
      feedback: { correct: "That group matches the shape.", wrong: "Count each straight side once." },
    };
  }

  if (mode === "rule") {
    const shapes = RULE_SETS[round % RULE_SETS.length]!;
    const roundGroup = shapes.every((shape) => SIDES[shape] === 0);
    return {
      kind: "starpathShapeClassify",
      mode,
      prompt: "Which rule is true for every shape shown?",
      speakText: "Choose the rule that is true for every shape in the group.",
      target,
      specimens: shapes.map((shape, index) => ({
        id: `quiz-rule-${target}-${index}`,
        shape,
        colour: colourFor(round + index),
        scale: 0.86,
      })),
      // Shuffled by question so the true rule is not always in one place.
      options: seededOrder(roundGroup
        ? [
            { id: "round", label: "They are round" },
            { id: "corners", label: "They have corners" },
            { id: "equal", label: "They have equal sides" },
          ]
        : [
            { id: "corners", label: "They have corners" },
            { id: "round", label: "They are round" },
            { id: "three", label: "They all have 3 sides" },
          ], `quiz-rule-${target}`),
      correctOptionId: roundGroup ? "round" : "corners",
      feedback: { correct: "The rule fits every shape.", wrong: "Test the rule on every shape." },
    };
  }

  // Each round shows a different set; the sensible rule alternates between
  // round/corners and number of sides, and the wrong rules rotate.
  const set = RECLASSIFY_SETS[round % RECLASSIFY_SETS.length]!;
  const bySides = round % 2 === 1;
  const nonFeatures = rotate(NON_FEATURE_RULES, round).slice(0, 2);
  return {
    kind: "starpathShapeClassify",
    mode,
    prompt: "These shapes are sorted by colour. Choose another sensible way to sort them.",
    speakText: "The shapes were sorted by colour. Choose another rule about their shape features.",
    target,
    specimens: set.map((shape, index) => ({
      id: `quiz-sort-${target}-${index}`,
      shape,
      colour: COLOURS[index % 2]!,
      scale: 0.84,
    })),
    options: seededOrder([
      bySides
        ? { id: "sides", label: "By number of straight sides" }
        : { id: "round-corners", label: "Round shapes and shapes with corners" },
      ...nonFeatures,
    ], `quiz-reclassify-${target}`),
    correctOptionId: bySides ? "sides" : "round-corners",
    feedback: { correct: "That is a feature-based sorting rule.", wrong: "Choose a rule you can see in the shapes." },
  };
}

// Each "rule" question shows a different group: all round, or all with corners.
const RULE_SETS: StarpathShape[][] = [
  ["circle", "oval"],
  ["triangle", "square", "rectangle"],
  ["oval", "circle", "oval"],
  ["rectangle", "triangle"],
  ["circle", "circle", "oval"],
];

const RECLASSIFY_SETS: StarpathShape[][] = [
  ["circle", "oval", "triangle", "square"],
  ["triangle", "square", "rectangle", "triangle"],
  ["oval", "rectangle", "circle", "triangle"],
  ["square", "triangle", "rectangle", "oval"],
  ["triangle", "circle", "square", "oval"],
];

// Shape-like rules that do not work for these sets: colour is the sort already used, every shape is
// drawn one size, and none has 5 or 6 sides.
const NON_FEATURE_RULES = [
  { id: "colour", label: "By colour" },
  { id: "size", label: "Big shapes and small shapes" },
  { id: "five-six", label: "Shapes with 5 sides and shapes with 6 sides" },
];


// One shape per question ("Find all the triangles in the castle"), so a scene can come back with a
// different shape and no two questions are the same hunt.
function shapeHuntQuestion(sceneId: string, shape: StarpathShape, target: number): PracticeTask {
  const scene = getHuntScene(sceneId);
  const hunt = computeHunts(scene).find((candidate) => candidate.shape === shape)!;
  const name = scene.label.toLowerCase();
  return {
    kind: "starpathShapeHunt",
    prompt: `Find all the ${SHAPE_PLURAL[shape]} in the ${name}.`,
    speakText: `Find all the ${SHAPE_PLURAL[shape]} in the ${name}. Tap every one.`,
    target,
    sceneId,
    hunts: [hunt],
    feedback: { correct: `You found every ${shape}.`, wrong: `That piece is not ${aShape(shape)}.` },
  };
}

// One set per quiz question, so no two spotter questions show the same objects.
const OBJECT_SETS = [
  ["clock", "door", "ball", "window", "flag", "book", "hat", "present"],
  ["wheel", "tv", "pizza", "frame", "clock", "door", "flag", "window"],
  ["ball", "book", "hat", "present", "wheel", "tv", "pizza", "frame"],
  ["tv", "hat", "clock", "frame", "pizza", "door", "wheel", "window"],
  ["present", "flag", "book", "ball", "window", "pizza", "door", "wheel"],
];

function objectSpotterQuestion(round: number, target: number): PracticeTask {
  const ids = OBJECT_SETS[round % OBJECT_SETS.length]!;
  const huntOrder: StarpathShape[] = ["circle", "square", "rectangle", "triangle"];
  return {
    kind: "starpathObjectSpotter",
    prompt: "Find the everyday objects with each shape.",
    speakText: "Look at each everyday object. Find all the objects for one shape at a time.",
    target,
    objects: ids.map((objectId, index) => ({ id: `quiz-object-${target}-${index}`, objectId })),
    hunts: huntOrder.flatMap((shape) => {
      const count = ids.filter((id) => worldObjectShape(id) === shape).length;
      return count ? [{ shape, count }] : [];
    }),
    feedback: { correct: "You found every matching object.", wrong: "Name the object's main outline first." },
  };
}

// Same and different pairs take turns, and the different pairs include close shapes (window and door).
const OBJECT_PAIRS: Array<[string, string]> = [
  ["clock", "wheel"], ["window", "door"], ["flag", "pizza"], ["ball", "present"],
  ["door", "book"], ["tv", "hat"],
];

function objectCompareQuestion(round: number, target: number): PracticeTask {
  const [left, right] = OBJECT_PAIRS[round % OBJECT_PAIRS.length]!;
  const same = worldObjectShape(left) === worldObjectShape(right);
  return {
    kind: "starpathObjectCompare",
    mode: "sameDiff",
    prompt: "Do these objects have the same main shape?",
    speakText: `Compare the ${getWorldObject(left).label} and the ${getWorldObject(right).label}. Do they have the same main shape?`,
    target,
    left,
    right,
    options: [{ id: "same", label: "Same shape" }, { id: "different", label: "Different shapes" }],
    correctOptionId: same ? "same" : "different",
    feedback: { correct: "You compared the main outlines correctly.", wrong: "Name both main shapes before comparing." },
  };
}

// A different pair of each shape in every question, so no two match questions are copies.
const MATCH_POOLS = [
  [["clock", "ball"], ["window", "present"], ["door", "book"], ["flag", "hat"]],
  [["ball", "wheel"], ["present", "frame"], ["book", "tv"], ["hat", "pizza"]],
  [["clock", "wheel"], ["window", "frame"], ["door", "tv"], ["flag", "pizza"]],
  [["clock", "ball"], ["present", "frame"], ["door", "tv"], ["flag", "pizza"]],
  [["ball", "wheel"], ["window", "frame"], ["door", "book"], ["hat", "pizza"]],
];

function objectMatchQuestion(round: number, target: number): PracticeTask {
  const order = seededOrder(MATCH_POOLS[round % MATCH_POOLS.length]!.flat(), `quiz-match-${target}`);
  return {
    kind: "starpathObjectMatch",
    // Face up: a face-down memory game would be scored on the luck of the first flip.
    mode: "open",
    prompt: "Pair the objects with the same main shape.",
    speakText: "Match each everyday object to another object with the same main shape.",
    target,
    objects: order.map((objectId, index) => ({ id: `quiz-match-${target}-${index}`, objectId })),
    feedback: { correct: "Every object has a shape partner.", wrong: "Those main outlines are different." },
  };
}

type Point = { r: number; c: number };
type Diagram = { label: string; points: Point[] };
const QUIZ_DIAGRAMS: Diagram[] = [
  { label: "triangle", points: [{ r: 4, c: 1 }, { r: 0, c: 2 }, { r: 4, c: 3 }] },
  { label: "square", points: [{ r: 1, c: 1 }, { r: 1, c: 4 }, { r: 4, c: 4 }, { r: 4, c: 1 }] },
  { label: "rectangle", points: [{ r: 0, c: 1 }, { r: 0, c: 3 }, { r: 4, c: 3 }, { r: 4, c: 1 }] },
  { label: "square", points: [{ r: 0, c: 2 }, { r: 2, c: 4 }, { r: 4, c: 2 }, { r: 2, c: 0 }] },
  { label: "rectangle", points: [{ r: 1, c: 0 }, { r: 1, c: 4 }, { r: 3, c: 4 }, { r: 3, c: 0 }] },
];

// The diagram each compare question sets beside QUIZ_DIAGRAMS[i]: a square with a turned square, a
// rectangle with a rectangle, and some different pairs, so "different shape names" is not always right.
const COMPARE_PARTNER = [1, 3, 4, 2, 0];

function workshopQuestion(round: number, target: number, mode: "construct" | "repair" | "compare"): PracticeTask {
  const diagram = QUIZ_DIAGRAMS[round % QUIZ_DIAGRAMS.length]!;
  if (mode === "compare") {
    const second = QUIZ_DIAGRAMS[COMPARE_PARTNER[round % QUIZ_DIAGRAMS.length]!]!;
    const same = diagram.label === second.label;
    return {
      kind: "starpathShapeWorkshop",
      mode,
      prompt: "Compare the completed shapes.",
      speakText: "Compare both completed shapes. Choose the statement that is true.",
      target,
      shapeLabel: diagram.label,
    constructionRule: diagram.label === "square" ? "square" : diagram.label === "rectangle" ? "rectangle" : "polygon",
      points: diagram.points,
      secondShape: { label: second.label, points: second.points },
      options: seededOrder([
        { id: "same", label: "They have the same shape name" },
        { id: "different", label: "They have different shape names" },
        { id: "round", label: "They are both round" },
      ], `quiz-workshop-compare-${target}`),
      correctOptionId: same ? "same" : "different",
      feedback: { correct: "You compared the completed outlines.", wrong: "Count the sides and compare the outlines." },
    };
  }
  return {
    kind: "starpathShapeWorkshop",
    mode,
    prompt: mode === "construct" ? `Make a ${diagram.label}.` : `Complete the unfinished ${diagram.label}.`,
    speakText: mode === "construct"
      ? `Join the corners in order and return to the start to make a ${diagram.label}.`
      : `Find the missing side of the ${diagram.label} and join its two corners.`,
    target,
    shapeLabel: diagram.label,
    constructionRule: diagram.label === "square" ? "square" : diagram.label === "rectangle" ? "rectangle" : "polygon",
    points: diagram.points,
    missingEdgeIndex: mode === "repair" ? (round + 1) % diagram.points.length : undefined,
    keyboardPoints: true,
    feedback: { correct: "The shape is complete.", wrong: "Follow the outside corners of the shape." },
  };
}

type Direction = "up" | "down" | "left" | "right";
type Cell = { r: number; c: number };

type RouteCase = { start: Cell; goal: Cell; preset: Direction[] };
type Mission = {
  start: Cell;
  goal: Cell;
  blocked: Cell[];
  checkpoints: Array<Cell & { object: string }>;
  /** What the rule names as the goal, so the board draws the same thing. */
  goalObject: "flag" | "star";
  rule: string;
};
type DebugCase = { start: Cell; route: Direction[]; wrongIndex: number };

// Week 6 Lesson 1: build a route on the 4 by 4 grid.
const QUIZ_ROUTE_CASES: RouteCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 2 }, preset: ["up"] },
  { start: { r: 0, c: 0 }, goal: { r: 2, c: 3 }, preset: ["right"] },
  { start: { r: 3, c: 3 }, goal: { r: 1, c: 0 }, preset: ["left"] },
  { start: { r: 1, c: 0 }, goal: { r: 3, c: 3 }, preset: ["down"] },
  { start: { r: 3, c: 1 }, goal: { r: 0, c: 3 }, preset: ["up"] },
  { start: { r: 0, c: 3 }, goal: { r: 3, c: 1 }, preset: ["down"] },
];

// Week 7 Lessons 2 and 3: finish a started route on the wide 8 by 4 grid.
const QUIZ_WIDE_ROUTE_CASES: RouteCase[] = [
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 6 }, preset: ["right", "right", "up"] },
  { start: { r: 0, c: 1 }, goal: { r: 3, c: 7 }, preset: ["down", "right"] },
  { start: { r: 3, c: 7 }, goal: { r: 1, c: 1 }, preset: ["left", "up", "left"] },
  { start: { r: 1, c: 0 }, goal: { r: 2, c: 7 }, preset: ["right", "right", "right"] },
  { start: { r: 0, c: 6 }, goal: { r: 3, c: 0 }, preset: ["down", "left"] },
  { start: { r: 2, c: 0 }, goal: { r: 0, c: 7 }, preset: ["right", "up"] },
  { start: { r: 1, c: 7 }, goal: { r: 3, c: 1 }, preset: ["left", "left", "down"] },
];

// Week 7 Lesson 1 (4 by 4) routes. The wrong step is the only step its way, so it is the only fix,
// and turning it round keeps the rover on the grid.
const QUIZ_DEBUG: DebugCase[] = [
  { start: { r: 3, c: 0 }, route: ["right", "up", "right", "up"], wrongIndex: 2 },
  { start: { r: 0, c: 0 }, route: ["down", "right", "down", "right"], wrongIndex: 2 },
  { start: { r: 3, c: 3 }, route: ["left", "up", "left", "up"], wrongIndex: 3 },
  { start: { r: 1, c: 0 }, route: ["right", "right", "down", "right"], wrongIndex: 2 },
  { start: { r: 3, c: 1 }, route: ["up", "right", "up", "right"], wrongIndex: 1 },
];

// Week 7 Lesson 3: the same kind of broken route on the wide grid.
const QUIZ_WIDE_DEBUG: DebugCase[] = [
  { start: { r: 3, c: 0 }, route: ["right", "up", "right", "right", "up", "right", "right"], wrongIndex: 4 },
  { start: { r: 0, c: 0 }, route: ["right", "right", "down", "right", "right", "down", "right"], wrongIndex: 5 },
  { start: { r: 3, c: 7 }, route: ["left", "left", "up", "left", "left", "up", "left"], wrongIndex: 6 },
];

// Week 6 Lesson 2: one mission rule on the 4 by 4 grid.
const QUIZ_ONE_RULE_MISSIONS: Mission[] = [
  { start: { r: 3, c: 0 }, goal: { r: 0, c: 3 }, blocked: [], checkpoints: [{ r: 1, c: 1, object: "crystal" }], goalObject: "star", rule: "Collect the crystal, then reach the star." },
  { start: { r: 0, c: 0 }, goal: { r: 3, c: 3 }, blocked: [{ r: 1, c: 1 }, { r: 2, c: 2 }], checkpoints: [], goalObject: "flag", rule: "Avoid the asteroids and reach the flag." },
  { start: { r: 3, c: 3 }, goal: { r: 0, c: 1 }, blocked: [], checkpoints: [{ r: 2, c: 1, object: "satellite" }], goalObject: "star", rule: "Visit the satellite, then reach the star." },
  { start: { r: 0, c: 3 }, goal: { r: 3, c: 0 }, blocked: [{ r: 1, c: 2 }, { r: 2, c: 1 }], checkpoints: [], goalObject: "flag", rule: "Avoid the asteroids and reach the flag." },
  { start: { r: 3, c: 1 }, goal: { r: 0, c: 2 }, blocked: [], checkpoints: [{ r: 1, c: 3, object: "crystal" }], goalObject: "star", rule: "Collect the crystal, then reach the star." },
];

// Week 6 Lesson 3: every rule at once on the wide 8 by 4 grid.
const QUIZ_WIDE_MISSIONS: Mission[] = [
  {
    start: { r: 3, c: 0 }, goal: { r: 0, c: 7 }, blocked: [{ r: 3, c: 3 }, { r: 1, c: 5 }],
    checkpoints: [{ r: 2, c: 2, object: "crystal" }, { r: 0, c: 4, object: "satellite" }],
    goalObject: "flag", rule: "Collect the crystal, visit the satellite, avoid the asteroids and reach the flag.",
  },
  {
    start: { r: 0, c: 0 }, goal: { r: 3, c: 7 }, blocked: [{ r: 0, c: 3 }, { r: 2, c: 5 }],
    checkpoints: [{ r: 1, c: 2, object: "satellite" }, { r: 3, c: 5, object: "crystal" }],
    goalObject: "star", rule: "Visit the satellite, collect the crystal, avoid the asteroids and reach the star.",
  },
  {
    start: { r: 3, c: 7 }, goal: { r: 0, c: 0 }, blocked: [{ r: 3, c: 4 }, { r: 1, c: 2 }],
    checkpoints: [{ r: 2, c: 5, object: "crystal" }, { r: 0, c: 3, object: "satellite" }],
    goalObject: "flag", rule: "Collect the crystal, visit the satellite, avoid the asteroids and reach the flag.",
  },
  {
    start: { r: 0, c: 7 }, goal: { r: 3, c: 0 }, blocked: [{ r: 0, c: 4 }, { r: 2, c: 2 }],
    checkpoints: [{ r: 1, c: 5, object: "satellite" }, { r: 3, c: 3, object: "crystal" }],
    goalObject: "star", rule: "Visit the satellite, collect the crystal, avoid the asteroids and reach the star.",
  },
  {
    start: { r: 2, c: 0 }, goal: { r: 1, c: 7 }, blocked: [{ r: 2, c: 3 }, { r: 1, c: 5 }],
    checkpoints: [{ r: 3, c: 2, object: "crystal" }, { r: 0, c: 6, object: "satellite" }],
    goalObject: "flag", rule: "Collect the crystal, visit the satellite, avoid the asteroids and reach the flag.",
  },
];

const OPPOSITE: Record<Direction, Direction> = { up: "down", down: "up", left: "right", right: "left" };

function routeEndpoint(start: Cell, route: Direction[]): Cell {
  return route.reduce((cell, direction) => {
    const delta: Record<Direction, Cell> = {
      up: { r: -1, c: 0 }, down: { r: 1, c: 0 },
      left: { r: 0, c: -1 }, right: { r: 0, c: 1 },
    };
    return { r: cell.r + delta[direction].r, c: cell.c + delta[direction].c };
  }, start);
}

const gridSize = (grid: "standard" | "wide") => ({ cols: grid === "wide" ? 8 : 4, rows: 4 });

function quizRouteBuildQuestion(round: number, target: number, mode: "build" | "improve", grid: "standard" | "wide" = "standard"): PracticeTask {
  const cases = grid === "wide" ? QUIZ_WIDE_ROUTE_CASES : QUIZ_ROUTE_CASES;
  const routeCase = cases[round % cases.length]!;
  const goalObject = ["flag", "star", "crystal"][round % 3]!;
  const { cols, rows } = gridSize(grid);
  return {
    kind: "starpathRouteBuild",
    mode,
    prompt: mode === "build" ? `Give the rover directions to the ${goalObject}.` : `Finish the directions to the ${goalObject}.`,
    speakText: mode === "build"
      ? `Choose directions in order. Run them to check that the rover reaches the ${goalObject}.`
      : `Some directions are already shown. Add the moves needed to reach the ${goalObject}.`,
    target,
    cols,
    rows,
    object: "rover",
    start: routeCase.start,
    goal: { ...routeCase.goal, object: goalObject },
    palette: ["up", "down", "left", "right"],
    preset: mode === "improve" ? routeCase.preset : undefined,
    // A quiz route is run once: a failed run is recorded, not retried until it works.
    singleAttempt: true,
    maxSteps: cols * rows,
    feedback: { correct: "The directions reach the goal.", wrong: "Check each move from the starting square." },
  };
}

function quizRouteMissionQuestion(round: number, target: number, grid: "standard" | "wide"): PracticeTask {
  const missions = grid === "wide" ? QUIZ_WIDE_MISSIONS : QUIZ_ONE_RULE_MISSIONS;
  const mission = missions[round % missions.length]!;
  const { cols, rows } = gridSize(grid);
  return {
    kind: "starpathRouteBuild",
    mode: "mission",
    prompt: "Give directions that complete the mission.",
    speakText: mission.rule,
    target,
    cols,
    rows,
    object: "rover",
    start: mission.start,
    goal: { ...mission.goal, object: mission.goalObject },
    palette: ["up", "down", "left", "right"],
    blocked: mission.blocked,
    checkpoints: mission.checkpoints,
    missionRule: mission.rule,
    singleAttempt: true,
    maxSteps: cols * rows,
    feedback: { correct: "The route follows every mission rule.", wrong: "Check the checkpoint, asteroid and goal." },
  };
}

function quizRouteDebugQuestion(round: number, target: number, grid: "standard" | "wide" = "standard"): PracticeTask {
  const cases = grid === "wide" ? QUIZ_WIDE_DEBUG : QUIZ_DEBUG;
  const base = cases[round % cases.length]!;
  const steps = base.route.map((direction, index) => ({
    id: `quiz-step-${target}-${index}`,
    direction: index === base.wrongIndex ? OPPOSITE[direction] : direction,
  }));
  const goal = routeEndpoint(base.start, base.route);
  const { cols, rows } = gridSize(grid);
  return {
    kind: "starpathRouteDebug",
    prompt: "Which direction breaks this route?",
    speakText: "Follow the directions from the start. Tap the one direction that sends the rover the wrong way.",
    target,
    cols,
    rows,
    object: "rover",
    start: base.start,
    goal: { ...goal, object: "flag" },
    steps,
    wrongStepId: `quiz-step-${target}-${base.wrongIndex}`,
    feedback: { correct: "You found the direction that breaks the route.", wrong: "Trace every direction from the start." },
  };
}

function five(build: (index: number, target: number) => PracticeTask, targetStart: number): PracticeTask[] {
  return Array.from({ length: 5 }, (_, index) => build(index, targetStart + index + 1));
}

export function buildLevelOneWeek1QuizBank(): PracticeTask[] {
  return [
    ...five(shapeDisguiseQuestion, 100),
    ...five(shapeCompareQuestion, 110),
    ...five(mysteryShapeQuestion, 120),
  ];
}

export function buildLevelOneWeek2QuizBank(): PracticeTask[] {
  return [
    ...five((index, target) => classifyQuestion(index, target, "belongs"), 200),
    ...five((index, target) => classifyQuestion(index, target, "rule"), 210),
    ...five((index, target) => classifyQuestion(index, target, "reclassify"), 220),
  ];
}

export function buildLevelOneWeek3QuizBank(): PracticeTask[] {
  const sceneGroups = [
    ["sailboat", "rocket", "house", "truck", "robot"],
    ["truck", "house", "robot", "castle", "train"],
    ["castle", "train", "robot", "house", "truck"],
  ];
  const huntShapes: StarpathShape[] = ["triangle", "circle", "square", "rectangle"];
  const used = new Set<string>();
  return sceneGroups.flatMap((group, lesson) =>
    group.map((sceneId, index) => {
      const position = lesson * 5 + index;
      // Each question starts one shape further on, and skips shapes this scene lacks or has had.
      const available = computeHunts(getHuntScene(sceneId)).map((hunt) => hunt.shape);
      const shape = [0, 1, 2, 3].map((step) => huntShapes[(position + step) % huntShapes.length]!)
        .find((candidate) => available.includes(candidate) && !used.has(`${sceneId}:${candidate}`));
      if (!shape) throw new Error(`Week 3 quiz has no unused shape left for the ${sceneId}.`);
      used.add(`${sceneId}:${shape}`);
      return shapeHuntQuestion(sceneId, shape, 300 + lesson * 10 + index + 1);
    })
  );
}

export function buildLevelOneWeek4QuizBank(): PracticeTask[] {
  return [
    ...five(objectSpotterQuestion, 400),
    ...five(objectCompareQuestion, 410),
    ...five(objectMatchQuestion, 420),
  ];
}

export function buildLevelOneWeek5QuizBank(): PracticeTask[] {
  return [
    ...five((index, target) => workshopQuestion(index, target, "construct"), 500),
    ...five((index, target) => workshopQuestion(index + 1, target, "repair"), 510),
    ...five((index, target) => workshopQuestion(index + 2, target, "compare"), 520),
  ];
}

export function buildLevelOneWeek6QuizBank(): PracticeTask[] {
  return [
    ...five((index, target) => quizRouteBuildQuestion(index + 1, target, "build"), 600),
    ...five((index, target) => quizRouteMissionQuestion(index, target, "standard"), 610),
    ...five((index, target) => quizRouteMissionQuestion(index, target, "wide"), 620),
  ];
}

export function buildLevelOneWeek7QuizBank(): PracticeTask[] {
  return [
    ...five((index, target) => quizRouteDebugQuestion(index + 1, target), 700),
    ...five((index, target) => quizRouteBuildQuestion(index, target, "improve", "wide"), 710),
    ...five(
      (index, target) => index % 2 === 0
        ? quizRouteDebugQuestion(index / 2, target, "wide")
        : quizRouteBuildQuestion(5 + (index - 1) / 2, target, "improve", "wide"),
      720
    ),
  ];
}
