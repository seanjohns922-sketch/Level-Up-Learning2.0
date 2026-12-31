import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { SECTION_SHAPES, getCrossObject } from "./crossSections";
import { balancedOrder as order } from "@/data/activities/starpath/level6/lessonUtils";

type CrossTask = Extract<PracticeTask, { kind: "starpathCrossSection" }>;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// A rotation of objects that mixes prisms, a cylinder and pyramids/cone.
const OBJ_ORDER = ["rectPrism", "triPrism", "cylinder", "sqPyramid", "hexPrism", "cone"];
const objFor = (round: number, offset = 0) => OBJ_ORDER[(round + offset) % OBJ_ORDER.length]!;

function shapeOptions(correct: string, round: number) {
  const distractors = SECTION_SHAPES.filter((s) => s !== correct);
  const d0 = distractors[round % distractors.length]!;
  const d1 = distractors[(round + 1) % distractors.length]!;
  const options = order([
    { id: "a", label: cap(correct) },
    { id: "b", label: cap(d0) },
    { id: "c", label: cap(d1) },
  ], round);
  return { options, correctId: "a" };
}

// W1 L1 — Slice and See: name the 2D shape a horizontal cut makes.
export function sliceShapeTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round));
  const { options, correctId } = shapeOptions(obj.sectionName, round);
  return {
    kind: "starpathCrossSection", mode: "sliceShape", target, objectId: obj.id,
    prompt: "Slide the cut through the object. What 2D shape is the cross-section?",
    speakText: "A cross-section is the flat shape you see where the object is cut. Slide the cut and look at the shape it makes.",
    options, correctOptionIds: [correctId],
    feedback: { correct: `Correct — a horizontal slice of a ${obj.name.toLowerCase()} is a ${obj.sectionName}.`, wrong: `A horizontal slice of a ${obj.name.toLowerCase()} is a ${obj.sectionName}, the same shape as its base.` },
  };
}

// W1 L2 — Parallel Slice Sequence: do the slices stay the same or change?
export function sliceChangeTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round, 3));
  const options = order([
    { id: "same", label: "They stay the same size" },
    { id: "smaller", label: "They get smaller" },
    { id: "bigger", label: "They get bigger" },
  ], round);
  return {
    kind: "starpathCrossSection", mode: "sliceChange", target, objectId: obj.id,
    prompt: "As the cut moves up, what happens to the parallel slices?",
    speakText: "Slide the cut from the bottom to the top and compare the slices. Do they stay the same, or change size?",
    options, correctOptionIds: [obj.constantSection ? "same" : "smaller"],
    feedback: { correct: obj.constantSection ? "Right — every parallel slice is congruent." : "Right — each slice is smaller as you near the apex.", wrong: "Slide from bottom to top and compare the slice sizes." },
  };
}

// W1 L3 — Predict Before Cutting: predict the cross-section shape.
export function predictTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round, 1));
  const { options, correctId } = shapeOptions(obj.sectionName, round + 1);
  return {
    kind: "starpathCrossSection", mode: "predict", target, objectId: obj.id,
    // "this object": the name ("hexagonal prism") would say the answer (hexagon).
    prompt: "Before you slice: what shape will a horizontal cut of this object make?",
    speakText: "Picture the object's base. A horizontal cut makes the same shape as the base. Predict it, then slide to check.",
    options, correctOptionIds: [correctId],
    feedback: { correct: `Predicted correctly — a horizontal cut matches the base: a ${obj.sectionName}.`, wrong: `A horizontal cut is the same shape as the object's base, so it makes a ${obj.sectionName}.` },
  };
}

// W1 L3 — the cut changes the shape: an upright cut (straight down through the middle) or a tilted
// cut gives a different section from a horizontal one. Every shape here is exact for the drawn cut:
// upright through the middle of a prism or cylinder is a rectangle, through a pyramid's or cone's
// apex a triangle; a tilted cut of a cylinder or cone is an oval, of a prism its base shape stretched
// (a rectangle stays a rectangle). "Square" is never a distractor for a rectangle (a square is one).
const UPRIGHT_ORDER = ["cylinder", "sqPyramid", "triPrism", "cone", "rectPrism", "hexPrism"];
const ANGLED_ORDER = ["cylinder", "triPrism", "cone", "rectPrism", "hexPrism"];
export function cutSection(objectId: string, cut: "upright" | "angled"): string {
  const obj = getCrossObject(objectId);
  if (cut === "upright") return obj.kind === "pyramid" ? "triangle" : "rectangle";
  return obj.base === "circ" ? "oval" : obj.sectionName;
}
const CUT_DISTRACTORS: Record<string, [string, string]> = {
  rectangle: ["circle", "triangle"], triangle: ["square", "circle"], oval: ["circle", "rectangle"], hexagon: ["rectangle", "circle"],
};
export function cutTask(round: number, target: number, cut: "upright" | "angled"): CrossTask {
  const ids = cut === "upright" ? UPRIGHT_ORDER : ANGLED_ORDER;
  const obj = getCrossObject(ids[round % ids.length]!);
  const answer = cutSection(obj.id, cut);
  // The base's own shape is always a choice when it differs, so the horizontal-cut habit is tested.
  const [d0, d1] = CUT_DISTRACTORS[answer]!;
  const base = obj.sectionName === "square" ? "square" : obj.sectionName;
  const wrongs = base !== answer && base !== "square" && ![d0, d1].includes(base) ? [base, d0] : [d0, d1];
  const options = order([{ id: "a", label: cap(answer) }, { id: "b", label: cap(wrongs[0]!) }, { id: "c", label: cap(wrongs[1]!) }], round);
  const how = cut === "upright" ? "straight down through the middle" : "on a tilt";
  return {
    kind: "starpathCrossSection", mode: "predict", cut, target, objectId: obj.id,
    prompt: cut === "upright" ? "This cut goes straight down through the middle. What shape is the cross-section?" : "This cut is tilted. What shape is the cross-section?",
    speakText: `The cut goes ${how}. Picture the flat face it would make. What shape is it?`,
    options, correctOptionIds: ["a"],
    feedback: {
      correct: `Correct — a cut ${how} of a ${obj.name.toLowerCase()} makes ${answer === "oval" ? "an oval" : `a ${answer}`}.`,
      wrong: `A cut ${how} of a ${obj.name.toLowerCase()} makes ${answer === "oval" ? "an oval" : `a ${answer}`}${cut === "upright" ? (obj.kind === "pyramid" ? ": it runs from the base up to the point." : ": it runs from the bottom to the top.") : ": the tilt stretches the shape."}`,
    },
  };
}
/** W1 L3 and its quiz: horizontal, upright and tilted cuts in turn. */
export function anyCutTask(round: number, target: number): CrossTask {
  const step = Math.floor(round / 3);
  return round % 3 === 0 ? predictTask(step, target) : cutTask(step, target, round % 3 === 1 ? "upright" : "angled");
}

// W2 L1 — Prism or Not?: a right prism has a constant polygonal cross-section
// (a cylinder has a constant slice but is curved, so it is not a prism).
export function prismTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round, 2));
  const options = order([
    { id: "yes", label: "Yes, it is a prism" },
    { id: "no", label: "No, it is not a prism" },
  ], round);
  const why = obj.isPrism
    ? "every parallel slice is the same polygon."
    : obj.constantSection
      ? "its slices are congruent, but they are circles — it is curved, so it is a cylinder, not a prism."
      : "its slices get smaller, so it narrows to a point.";
  return {
    kind: "starpathCrossSection", mode: "prism", target, objectId: obj.id,
    prompt: "Use the slices to decide: is this object a right prism?",
    speakText: "A right prism has the same polygon cross-section all the way up. Slide the cut and check.",
    options, correctOptionIds: [obj.isPrism ? "yes" : "no"],
    feedback: { correct: `Correct — ${why}`, wrong: `Check the slices: a prism has the same polygon slice at every height. Here ${why}` },
  };
}

// W2 L2 — Constant or Changing: classify how the sections behave.
export function constantTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round, 4));
  const options = order([
    { id: "congruent", label: "They stay congruent (same shape and size)" },
    { id: "smaller", label: "They get smaller toward the top" },
    { id: "reshape", label: "They change into a different shape" },
  ], round);
  return {
    kind: "starpathCrossSection", mode: "constant", target, objectId: obj.id,
    prompt: "How do the parallel cross-sections change from bottom to top?",
    speakText: "Compare a slice near the bottom with one near the top. Same size, smaller, or a different shape?",
    options, correctOptionIds: [obj.constantSection ? "congruent" : "smaller"],
    feedback: { correct: obj.constantSection ? "Yes — congruent slices signal a prism or cylinder." : "Yes — shrinking slices signal a pyramid or cone.", wrong: "Compare a low slice with a high slice — do they match in size?" },
  };
}

// W2 L3 — Explain the Structure: reason from the section behaviour to the solid.
export function explainTask(round: number, target: number): CrossTask {
  const obj = getCrossObject(objFor(round, 5));
  const options = order([
    { id: "prismlike", label: "Its slices stay congruent — it has prism-like structure" },
    { id: "apex", label: "Its slices shrink to a point — it has an apex" },
    { id: "random", label: "Its slices have no pattern" },
  ], round);
  return {
    kind: "starpathCrossSection", mode: "explain", target, objectId: obj.id,
    prompt: "What do the parallel cross-sections tell you about this object?",
    speakText: "Use the evidence from slicing. What does the pattern of the slices prove about the object's structure?",
    options, correctOptionIds: [obj.constantSection ? "prismlike" : "apex"],
    feedback: { correct: obj.constantSection ? "Correct — congruent parallel slices mean a uniform, prism-like body." : "Correct — slices shrinking to a point mean the object rises to an apex.", wrong: "Look at whether the slices stay the same or shrink, then choose the matching structure." },
  };
}
