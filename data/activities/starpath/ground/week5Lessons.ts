import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import { placeItTask, sayWhereTask, whichPictureTask, whoIsTask } from "./week4Tasks";
import type { PositionObjectId, PositionRelation } from "./position-objects";

const LANDMARKS: PositionObjectId[] = ["rocket", "flag", "planet", "cave"];
const PLANAR: PositionRelation[] = ["above", "below", "beside"];
const POSITION_POOL: PositionRelation[] = ["above", "below", "beside", "in-front", "behind"];
// Lesson 3 places people and objects, so its movers take turns: a person, then an object.
const MISSION_SUBJECTS: PositionObjectId[] = ["explorer", "star", "geospin", "alien", "explorer", "crystal", "geospin", "satellite"];
/**
 * "Put It There" and "Place It" both ask for a place; starting Place It two rounds on means the
 * two never ask for the same place one after the other.
 */
const PLACE_OFFSET = 2;

function intro(target: number, heading: string, prompt: string, speakText: string) {
  return { kind: "starpathShapeIntro" as const, scene: "intro" as const, variant: "positions" as const, heading, prompt, speakText, target };
}

/** Lesson 1, Where Am I?: the explorer every time, against Geospin and the landmarks. */
function whereAmITaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  const people = { anchors: ["geospin", ...LANDMARKS] as PositionObjectId[], subjects: ["explorer"] as PositionObjectId[] };
  return {
    teaching: () => intro(++target, "Where am I?", "Describe where the explorer is.", "Use a position word to tell where the explorer is compared with Geospin or a familiar object."),
    activities: [
      () => sayWhereTask(a++, ++target, PLANAR, POSITION_POOL, people),
      () => whichPictureTask(b++, ++target, PLANAR, people),
      () => placeItTask(PLACE_OFFSET + c++, ++target, people),
    ],
  };
}

/** Lesson 2, Where Are We?: two or more people and one shared reference. */
function whereAreWeTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  return {
    teaching: () => intro(++target, "Where are we?", "Compare where people are.", "Look at one thing everyone shares, like the rocket. Then say who is above it, below it or beside it."),
    activities: [
      () => whoIsTask(a++, ++target, LANDMARKS),
      () => sayWhereTask(b++, ++target, PLANAR, POSITION_POOL, { anchors: ["explorer", ...LANDMARKS], subjects: ["geospin"] }),
      () => placeItTask(PLACE_OFFSET + c++, ++target, { anchors: ["geospin", "explorer", ...LANDMARKS], subjects: ["explorer", "geospin"] }),
    ],
  };
}

/** Lesson 3, Position Mission: place people and objects from clues. */
function positionMissionTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  const mixed = { anchors: LANDMARKS, subjects: MISSION_SUBJECTS };
  return {
    teaching: () => intro(++target, "Position mission", "Place people and objects.", "Read each clue. Find the reference, then put the person or object in the place the clue says."),
    activities: [
      () => sayWhereTask(a++, ++target, PLANAR, POSITION_POOL, mixed),
      () => whichPictureTask(b++, ++target, PLANAR, mixed),
      () => placeItTask(PLACE_OFFSET + c++, ++target, mixed),
    ],
  };
}

export const WHERE_AM_I_CONTENT = {
  missionBrief: "Help the explorer describe where they are compared with familiar objects.",
  successCriteria: ["name the reference object", "choose a position word", "place the explorer correctly"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Where Am I?", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "describe-self", title: "Where Am I?", description: "Describe the explorer's position relative to an object.", taskKinds: ["starpathPositionWord"] },
    { key: "match-position", title: "Put It There", description: "Put the explorer where the clue says.", taskKinds: ["starpathPositionPicture"] },
    { key: "place-explorer", title: "Place the Explorer", description: "Place the explorer relative to a familiar object.", taskKinds: ["starpathPositionPlace"] },
  ],
  reflection: { prompt: "What makes a position description clear?", options: ["A position word", "A reference object", "Both"] },
  practisedSkills: ["Describe their own represented position", "Use a named reference", "Place a person in a stated position"],
  nextUpLabel: "Where Are We?",
  createTaskSet: whereAmITaskSet,
} satisfies StarpathLessonContent;

export const WHERE_ARE_WE_CONTENT = {
  missionBrief: "Compare where the explorer and Geospin are in a familiar space.",
  successCriteria: ["compare two positions", "say who the reference is", "match a position picture"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Where Are We?", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "compare-people", title: "Who Is There?", description: "Find who is above, below or beside a shared reference.", taskKinds: ["starpathPositionFind"] },
    { key: "choose-scene", title: "Where Is Geospin?", description: "Describe where Geospin is compared with the explorer or an object.", taskKinds: ["starpathPositionWord"] },
    { key: "place-person", title: "Place the Person", description: "Place a person using a relative-position clue.", taskKinds: ["starpathPositionPlace"] },
  ],
  reflection: { prompt: "Whose position did you describe?", options: ["The explorer", "Geospin", "Both"] },
  practisedSkills: ["Describe one person relative to another", "Interpret position pictures", "Place a person relative to a reference"],
  nextUpLabel: "Position Mission",
  createTaskSet: whereAreWeTaskSet,
} satisfies StarpathLessonContent;

export const POSITION_MISSION_CONTENT = {
  missionBrief: "Complete a people-and-places mission using clear relative-position language.",
  successCriteria: ["identify the reference", "interpret a position", "create the stated position"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Position Mission", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "say-position", title: "Say the Position", description: "Describe where a person is.", taskKinds: ["starpathPositionWord"] },
    { key: "check-scene", title: "Put It There", description: "Put the person or object where the clue says.", taskKinds: ["starpathPositionPicture"] },
    { key: "build-position", title: "Build the Position", description: "Place a person or an object in the stated position.", taskKinds: ["starpathPositionPlace"] },
  ],
  reflection: { prompt: "What made each clue clear?", options: ["A position word", "A reference", "Both"] },
  practisedSkills: ["Describe people and objects in familiar space", "Use references consistently", "Create a stated relative position"],
  nextUpLabel: "Voyage Quiz",
  createTaskSet: positionMissionTaskSet,
} satisfies StarpathLessonContent;

// Stable exports used by the lesson-content registry.
export const MOVE_IT_THERE_CONTENT = WHERE_AM_I_CONTENT;
export const WHICH_WAY_CONTENT = WHERE_ARE_WE_CONTENT;
export const DIRECTION_MISSION_CONTENT = POSITION_MISSION_CONTENT;
