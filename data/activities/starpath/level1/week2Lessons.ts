import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { PracticeTask, StarpathShape, StarpathSortShape } from "@/data/activities/year1/practice-task";
import { COLOURS, LEVEL_ONE_ARTWORK, SHAPES, SIDES, aShape, capitalise, colourFor, lessonActivities } from "./shared";
import { lessonTeaching } from "./teach-cards";
import { seededOrder } from "../ground/answer-order";

// Level 1 · Week 2 — Shape Families. Students classify familiar shapes by a
// shared feature (number of straight sides), infer a sorting rule, then find a
// second valid way to sort the same set. Each lesson uses a distinct classify
// mode so the week climbs guided → open → reclassify.

const SIDE_FAMILY: Record<0 | 3 | 4, { id: string; label: string }> = {
  0: { id: "none", label: "No straight sides" },
  3: { id: "three", label: "3 straight sides" },
  4: { id: "four", label: "4 straight sides" },
};

// Triangles that do not look like the usual one, and four-sided shapes that are neither squares nor
// rectangles, join the same families (L1-20): the frozen post-test asks about an irregular one.
const VARIANT_SIDES: Record<Exclude<StarpathSortShape, StarpathShape>, 3 | 4> = { "right-triangle": 3, "thin-triangle": 3, kite: 4, trapezium: 4 };
const SORT_SHAPES: StarpathSortShape[] = [...SHAPES, "right-triangle", "kite", "thin-triangle", "trapezium"];
export const sidesOf = (shape: StarpathSortShape) => (shape in VARIANT_SIDES ? VARIANT_SIDES[shape as keyof typeof VARIANT_SIDES] : SIDES[shape as StarpathShape]);
/** What a child calls the shape: every triangle is "triangle"; the others keep their names. */
export const sortShapeName = (shape: StarpathSortShape) => (shape.endsWith("triangle") ? "triangle" : shape);

// L1 — Meet the Families (guided): sort a specimen into a "number of sides" bin.
export function belongsTask(round: number, target: number): PracticeTask {
  const shape = SORT_SHAPES[round % SORT_SHAPES.length]!;
  const name = sortShapeName(shape);
  const family = SIDE_FAMILY[sidesOf(shape)];
  return {
    kind: "starpathShapeClassify",
    mode: "belongs",
    prompt: `Which family does this ${name} join?`,
    speakText: `Count the straight sides on this ${name}, then choose its family.`,
    target,
    specimens: [{ id: `s-${target}`, shape, colour: colourFor(round + 2), scale: 0.95 }],
    options: [SIDE_FAMILY[0], SIDE_FAMILY[3], SIDE_FAMILY[4]],
    correctOptionId: family.id,
    feedback: {
      correct: `Yes — ${aShape(name)} belongs in the "${family.label}" family.`,
      wrong: `Count the straight sides. ${capitalise(aShape(name))} has ${sidesOf(shape) === 0 ? "no straight sides" : `${sidesOf(shape)} straight sides`}.`,
    },
  };
}

// L2 — Make Your Own Rule (open): a group is shown; pick the rule that sorts it.
type RuleGroup = {
  shapes: StarpathShape[];
  correct: string;
  options: Array<{ id: string; label: string }>;
};
const RULE_GROUPS: RuleGroup[] = [
  {
    shapes: ["circle", "oval"],
    correct: "round",
    options: [
      { id: "round", label: "They are all round" },
      { id: "sides4", label: "They all have 4 sides" },
      { id: "colour", label: "They are all the same colour" },
    ],
  },
  {
    shapes: ["square", "rectangle"],
    correct: "sides4",
    options: [
      { id: "sides4", label: "They all have 4 straight sides" },
      { id: "round", label: "They are all round" },
      { id: "big", label: "They are all big" },
    ],
  },
  {
    shapes: ["triangle", "square", "rectangle"],
    correct: "corners",
    options: [
      { id: "corners", label: "They all have corners" },
      { id: "round", label: "They are all round" },
      { id: "sides3", label: "They all have 3 sides" },
    ],
  },
];

export function ruleTask(round: number, target: number): PracticeTask {
  const group = RULE_GROUPS[round % RULE_GROUPS.length]!;
  return {
    kind: "starpathShapeClassify",
    mode: "rule",
    prompt: "What rule puts these shapes in one family?",
    speakText: "Look at what is the same about every shape, then choose the rule.",
    target,
    specimens: group.shapes.map((shape, index) => ({
      id: `g-${target}-${index}`,
      shape,
      colour: colourFor(round + index),
      scale: 0.9,
    })),
    // Shuffled by question, so the true rule is not always the first choice.
    options: seededOrder(group.options, `rule-${round}-${target}`),
    correctOptionId: group.correct,
    feedback: {
      correct: "That rule fits every shape in the group.",
      wrong: "Check the rule against every shape, not just one.",
    },
  };
}

// L3 — Two Ways to Sort (reclassify): the set is sorted one way; find another.
type ReclassifyGroup = {
  shapes: StarpathShape[];
  sortedBy: string;
  correct: string;
  options: Array<{ id: string; label: string }>;
};
// The set is shown in two colours (its current sort). Wrong choices are shape-like rules that do not
// work for this set: colour is the sort already used, every shape is one size, and none has 5 or 6 sides.
const RECLASSIFY_GROUPS: ReclassifyGroup[] = [
  {
    shapes: ["circle", "square", "triangle", "rectangle"],
    sortedBy: "colour",
    correct: "sides",
    options: [
      { id: "sides", label: "By number of sides" },
      { id: "colour", label: "By colour" },
      { id: "size", label: "Big shapes and small shapes" },
    ],
  },
  {
    shapes: ["oval", "circle", "square", "triangle"],
    sortedBy: "colour",
    correct: "round",
    options: [
      { id: "round", label: "Round shapes and shapes with corners" },
      { id: "colour", label: "By colour" },
      { id: "five-six", label: "Shapes with 5 sides and shapes with 6 sides" },
    ],
  },
];

export function reclassifyTask(round: number, target: number): PracticeTask {
  const group = RECLASSIFY_GROUPS[round % RECLASSIFY_GROUPS.length]!;
  return {
    kind: "starpathShapeClassify",
    mode: "reclassify",
    prompt: `Geospin sorted these by ${group.sortedBy}. What is ANOTHER way to sort them?`,
    speakText: `The same shapes can be sorted more than one way. They are sorted by ${group.sortedBy} now — choose another sensible way.`,
    target,
    specimens: group.shapes.map((shape, index) => ({
      id: `r-${target}-${index}`,
      shape,
      colour: COLOURS[index % 2]!,
      scale: 0.85,
    })),
    options: seededOrder(group.options, `reclassify-${round}-${target}`),
    correctOptionId: group.correct,
    feedback: {
      correct: "Great — the same set can be sorted a different, sensible way.",
      wrong: "A sorting rule has to be about the shapes. Look for the shape idea.",
    },
  };
}

export function createMeetTheFamiliesTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w2-l1",
      "levelOneShapes",
      "Shape Families",
      "Shapes join a family by what they share.",
      "Shapes can be sorted into families. Count the straight sides to decide which family a shape joins."
    ),
    activities: lessonActivities([
      belongsTask,
      belongsTask,
      belongsTask,
    ], 10),
  };
}

// ── Hoop sorting (L1-18): the child sorts the shapes themselves, then sorts them another way ──
type SortRule = Extract<PracticeTask, { kind: "starpathHoopSort" }>["rules"][number];
const HOOP = { round: "#0891b2", corners: "#7c3aed", three: "#f59e0b", four: "#22c55e", none: "#0891b2" };
const byCorners = (shapes: StarpathSortShape[]): SortRule => ({
  id: "corners", label: "Round shapes and shapes with corners",
  hoops: [{ id: "round", label: "Round", color: HOOP.round }, { id: "corners", label: "Corners", color: HOOP.corners }],
  groupOf: Object.fromEntries(shapes.map((shape, i) => [`h${i}`, sidesOf(shape) === 0 ? "round" : "corners"])),
});
const bySides = (shapes: StarpathSortShape[]): SortRule => ({
  id: "sides", label: "By number of straight sides",
  hoops: [{ id: "none", label: "No straight sides", color: HOOP.none }, { id: "three", label: "3 straight sides", color: HOOP.three }, { id: "four", label: "4 straight sides", color: HOOP.four }],
  groupOf: Object.fromEntries(shapes.map((shape, i) => [`h${i}`, SIDE_FAMILY[sidesOf(shape)].id])),
});
const HOOP_SETS: StarpathSortShape[][] = [
  ["circle", "triangle", "square", "kite", "oval", "right-triangle"],
  ["oval", "rectangle", "thin-triangle", "trapezium", "circle", "square"],
  ["triangle", "kite", "circle", "rectangle", "right-triangle", "oval"],
];

export function hoopSortTask(round: number, target: number, mode: "choose" | "resort"): PracticeTask {
  const set = HOOP_SETS[round % HOOP_SETS.length]!;
  const shapes = set.map((shape, i) => ({ id: `h${i}`, shape, colour: colourFor(round + i) }));
  // Re-sorting goes from corners to sides on even rounds and the other way on odd ones.
  const rules = mode === "choose" || round % 2 === 0 ? [byCorners(set), bySides(set)] : [bySides(set), byCorners(set)];
  return {
    kind: "starpathHoopSort",
    mode,
    prompt: mode === "choose" ? "Choose a rule, then sort the shapes into the hoops." : "Sort the shapes into the hoops. Then sort them another way.",
    speakText: mode === "choose" ? "Pick a sorting rule. Then drag each shape into its hoop, or tap a shape and then a hoop." : "Drag each shape into its hoop. Then sort the same shapes a different way.",
    target,
    shapes,
    rules,
    feedback: { correct: mode === "choose" ? "Every shape is in the right hoop for your rule." : "You sorted the same shapes two ways!", wrong: "Check each shape against the rule: count its straight sides, or look for corners." },
  };
}

export function createMakeYourOwnRuleTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w2-l2",
      "levelOneShapes",
      "Make Your Own Rule",
      "A rule is what every shape in a family shares.",
      "When shapes are grouped, there is a rule behind it. Find what every shape has in common."
    ),
    activities: lessonActivities([
      ruleTask,
      (round, target) => hoopSortTask(round, target, "choose"),
      ruleTask,
    ], 20),
  };
}

export function createTwoWaysToSortTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w2-l3",
      "levelOneShapes",
      "Two Ways to Sort",
      "The same shapes can be sorted more than one way.",
      "A set of shapes does not have only one grouping. Find a second sensible way to sort the same shapes."
    ),
    activities: lessonActivities([
      reclassifyTask,
      (round, target) => hoopSortTask(round, target, "resort"),
      ruleTask,
    ], 30),
  };
}

export const MEET_THE_FAMILIES_CONTENT = {
  missionBrief:
    "Open Geospin's Shape Family archive. Count straight sides and file each familiar shape with its family.",
  successCriteria: ["count straight sides", "match a shape to its family", "explain the shared feature"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Shape Families", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "meet-the-families", title: "Family Filing", description: "Sort a shape into its number-of-sides family.", taskKinds: ["starpathShapeClassify"] },
    { key: "family-check", title: "Family Check", description: "Confirm each shape's family.", taskKinds: ["starpathShapeClassify"] },
    { key: "family-mastery", title: "Archive Sweep", description: "File the trickier shapes independently.", taskKinds: ["starpathShapeClassify"] },
  ],
  reflection: {
    prompt: "How did you choose a family?",
    options: ["I counted the straight sides", "I checked for corners", "I compared it to another shape"],
  },
  practisedSkills: ["Count straight sides", "Classify by number of sides", "Explain a family"],
  nextUpLabel: "Make Your Own Rule",
  createTaskSet: createMeetTheFamiliesTaskSet,
} satisfies StarpathLessonContent;

export const MAKE_YOUR_OWN_RULE_CONTENT = {
  missionBrief:
    "A group of shapes has been filed together. Work out the rule Geospin used to group them.",
  successCriteria: ["look for what is shared", "test the rule on every shape", "choose the matching rule"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Make Your Own Rule", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "find-the-rule", title: "Find the Rule", description: "Choose the rule that fits the whole group.", taskKinds: ["starpathShapeClassify"] },
    { key: "rule-check", title: "Sort by Your Rule", description: "Choose a rule and sort the shapes into hoops.", taskKinds: ["starpathHoopSort"] },
    { key: "rule-mastery", title: "Rule Master", description: "Name the rule for a mixed group.", taskKinds: ["starpathShapeClassify"] },
  ],
  reflection: {
    prompt: "What makes a good sorting rule?",
    options: ["It is true for every shape", "It is about the shapes", "It is not just about one shape"],
  },
  practisedSkills: ["Infer a classification rule", "Test a rule on a set", "Reject a rule that only fits one shape"],
  nextUpLabel: "Two Ways to Sort",
  createTaskSet: createMakeYourOwnRuleTaskSet,
} satisfies StarpathLessonContent;

export const TWO_WAYS_TO_SORT_CONTENT = {
  missionBrief:
    "These shapes are already sorted one way. Prove they can be sorted a different, sensible way too.",
  successCriteria: ["see the current rule", "find a second rule", "keep the rule about the shapes"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Two Ways to Sort", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "another-way", title: "Another Way", description: "Find a second way to sort the same set.", taskKinds: ["starpathShapeClassify"] },
    { key: "another-way-2", title: "Sort Two Ways", description: "Sort shapes into hoops, then sort them another way.", taskKinds: ["starpathHoopSort"] },
    { key: "rule-recap", title: "Rule Recap", description: "Name a rule for a mixed group.", taskKinds: ["starpathShapeClassify"] },
  ],
  reflection: {
    prompt: "What did you learn about sorting?",
    options: ["A set can be sorted many ways", "A rule must be about the shapes", "There is not only one right grouping"],
  },
  practisedSkills: ["Recognise multiple valid groupings", "Choose a second rule", "Keep rules shape-based"],
  nextUpLabel: "Week 2 Voyage Quiz",
  createTaskSet: createTwoWaysToSortTaskSet,
} satisfies StarpathLessonContent;
