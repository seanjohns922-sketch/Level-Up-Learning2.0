import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { LEVEL_ONE_ARTWORK, SHAPE_PLURAL, lessonActivities } from "./shared";
import { lessonTeaching } from "./teach-cards";
import { computeHunts, getHuntScene, scenesByDifficulty } from "./shape-hunt-scenes";

// Level 1 · Week 3 — Take a picture apart into its familiar shapes. Every lesson
// is a Shape Hunt (find and tally each shape family in a picture); the three
// lessons climb by picture busyness: easy/medium → medium/hard → hard.

export function shapeHuntTask(sceneId: string, target: number): PracticeTask {
  const scene = getHuntScene(sceneId);
  const hunts = computeHunts(scene);
  return {
    kind: "starpathShapeHunt",
    prompt: `Find every shape hidden in the ${scene.label.toLowerCase()}.`,
    speakText: `This ${scene.label.toLowerCase()} is made from shapes. Find and tap all the shapes of each kind, one kind at a time.`,
    target,
    sceneId: scene.id,
    hunts,
    feedback: {
      correct: `You found every shape in the ${scene.label.toLowerCase()}.`,
      wrong: "That is a different shape. Check the sides and corners of the shape you are hunting.",
    },
  };
}

/** One shape in a picture with its count hidden: find them all, then type how many. */
export function shapeCountHuntTask(sceneId: string, shapeIndex: number, target: number): PracticeTask {
  const scene = getHuntScene(sceneId);
  const hunts = computeHunts(scene);
  const hunt = hunts[shapeIndex % hunts.length]!;
  const plural = SHAPE_PLURAL[hunt.shape];
  return {
    kind: "starpathShapeHunt",
    prompt: `Find all the ${plural} in the ${scene.label.toLowerCase()}. Then say how many.`,
    speakText: `Tap every ${hunt.shape} in the ${scene.label.toLowerCase()} and count as you go. Then type how many ${plural} you found.`,
    target,
    sceneId: scene.id,
    hunts: [hunt],
    askCount: true,
    feedback: {
      correct: `Yes. There are ${hunt.count} ${plural} in the ${scene.label.toLowerCase()}.`,
      wrong: `Count the ${plural} with a tick: there are ${hunt.count}.`,
    },
  };
}

// A lesson's three activities: two whole-picture hunts and one counting hunt, from the lesson's scenes.
function huntActivities(pool: string[], targetStart: number) {
  return lessonActivities([
    (round, target) => shapeHuntTask(pool[round % pool.length]!, target),
    (round, target) => shapeHuntTask(pool[round % pool.length]!, target),
    (round, target) => shapeCountHuntTask(pool[round % pool.length]!, Math.floor(round / pool.length), target),
  ], targetStart);
}

export function createShapeDetectivesPictureTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w3-l1",
      "levelOneShapes",
      "Picture Shape Hunt",
      "Every picture is made from shapes.",
      "A picture can be taken apart into the shapes that make it. Find and tap all of one shape, then move on to the next kind."
    ),
    activities: huntActivities(scenesByDifficulty("easy", "medium"), 10),
  };
}

export function createHiddenShapeHuntTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w3-l2",
      "levelOneShapes",
      "Hidden Shape Hunt",
      "Busier pictures hide more shapes.",
      "These pictures have more shapes hidden inside. Hunt carefully and count every shape of each kind."
    ),
    activities: huntActivities(scenesByDifficulty("medium", "hard"), 10),
  };
}

export function createMasterDetectiveTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w3-l3",
      "levelOneShapes",
      "Master Detective",
      "Find every shape in the busiest pictures.",
      "This is the big challenge. Take apart the busiest pictures and find every single shape."
    ),
    // The two busiest pictures first, then the medium ones, so the lesson has more than two cases.
    activities: huntActivities([...scenesByDifficulty("hard"), ...scenesByDifficulty("medium")], 10),
  };
}

export const SHAPE_DETECTIVES_PICTURE_CONTENT = {
  missionBrief:
    "Geospin's scanner sees pictures as shapes. Take each picture apart — find and tally every circle, square, triangle and rectangle inside it.",
  successCriteria: ["find one kind of shape at a time", "count every shape you find", "take the whole picture apart"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Shape Detectives", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "hunt-1", title: "Shape Detective", description: "Find and tally every shape in a picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-2", title: "Detective Case", description: "Take apart a new picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-3", title: "Case Closed", description: "Find every shape in a fuller picture.", taskKinds: ["starpathShapeHunt"] },
  ],
  reflection: {
    prompt: "How did you take the picture apart?",
    options: ["I hunted one shape at a time", "I counted each kind of shape", "I found every shape in the picture"],
  },
  practisedSkills: ["Find shapes inside a picture", "Tally shapes by kind", "Decompose a whole picture"],
  nextUpLabel: "Hidden Shape Hunt",
  createTaskSet: createShapeDetectivesPictureTaskSet,
} satisfies StarpathLessonContent;

export const HIDDEN_SHAPE_HUNT_CONTENT = {
  missionBrief:
    "The pictures get busier. Hunt down every hidden circle, square, triangle and rectangle and keep an accurate count.",
  successCriteria: ["search a busier picture", "find every hidden shape", "keep your count correct"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Hidden Shape Hunt", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "hunt-1", title: "Hidden Hunt", description: "Find every shape in a busier picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-2", title: "Deeper Search", description: "Take apart a fuller picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-3", title: "Sharp Eyes", description: "Find every shape carefully.", taskKinds: ["starpathShapeHunt"] },
  ],
  reflection: {
    prompt: "How did you find every shape?",
    options: ["I searched the whole picture", "I hunted one kind at a time", "I checked my count"],
  },
  practisedSkills: ["Search a busy picture", "Find every hidden shape", "Count accurately"],
  nextUpLabel: "Master Detective",
  createTaskSet: createHiddenShapeHuntTaskSet,
} satisfies StarpathLessonContent;

export const MASTER_DETECTIVE_CONTENT = {
  missionBrief:
    "The final case: the busiest pictures of all. Take them completely apart and find every last shape to earn your detective badge.",
  successCriteria: ["take apart a busy picture", "find every shape of every kind", "finish the whole picture"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Master Detective", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "hunt-1", title: "Big Case", description: "Find every shape in a busy picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-2", title: "Master Case", description: "Take apart the busiest picture.", taskKinds: ["starpathShapeHunt"] },
    { key: "hunt-3", title: "Detective Badge", description: "Finish the final picture.", taskKinds: ["starpathShapeHunt"] },
  ],
  reflection: {
    prompt: "You are a Shape Detective! What was your trick?",
    options: ["I hunted one kind at a time", "I looked everywhere in the picture", "I counted carefully"],
  },
  practisedSkills: ["Decompose a busy picture", "Find every shape", "Complete the full hunt"],
  nextUpLabel: "Week 3 Voyage Quiz",
  createTaskSet: createMasterDetectiveTaskSet,
} satisfies StarpathLessonContent;
