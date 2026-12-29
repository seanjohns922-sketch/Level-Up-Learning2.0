import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import { findItTask, sayWhereTask, treasureHuntTask, whichPictureTask } from "./week4Tasks";
import type { PositionObjectId, PositionRelation } from "./position-objects";

const RELATIONS: PositionRelation[] = ["above", "below", "beside", "behind", "in-front", "inside"];
// Week 4 asked about objects (stars, planets, moons); Week 6 asks about a person in every question.
const LOCATION_ANCHORS: PositionObjectId[] = ["rocket", "planet", "flag", "moon", "star", "satellite"];
// Lesson 3's "Put It There" places the people, so it never repeats a Week 4 question.
const TREASURE_SCENE = { anchors: LOCATION_ANCHORS, subjects: ["explorer", "geospin"] as PositionObjectId[] };

/** The person a Find the Explorer or Help Geospin lesson is about, against the other one and the landmarks. */
function personTaskSet(person: "explorer" | "geospin", heading: string, prompt: string): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  const other: PositionObjectId = person === "explorer" ? "geospin" : "explorer";
  const scene = { anchors: [...LOCATION_ANCHORS, other], subjects: [person] as PositionObjectId[] };
  return {
    teaching: () => ({ kind: "starpathShapeIntro", scene: "intro", variant: "positions", heading, prompt, speakText: prompt, target: ++target }),
    activities: [
      () => findItTask(a++, ++target, RELATIONS, scene),
      () => sayWhereTask(b++, ++target, RELATIONS, RELATIONS, scene),
      () => whichPictureTask(c++ + 1, ++target, RELATIONS, scene),
    ],
  };
}

function treasureTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  const prompt = "Use the clues to find Geospin's hidden treasure.";
  return {
    teaching: () => ({ kind: "starpathShapeIntro", scene: "intro", variant: "positions", heading: "Hidden treasure", prompt, speakText: prompt, target: ++target }),
    activities: [
      () => treasureHuntTask(a++, ++target, "by-planet"),
      () => whichPictureTask(b++ + 1, ++target, RELATIONS, TREASURE_SCENE),
      () => treasureHuntTask(c++, ++target, "inside-cave"),
    ],
  };
}

function locationTaskSet(mode: "find" | "geospin" | "treasure"): RealmLessonTaskSet {
  if (mode === "find") return personTaskSet("explorer", "Find the explorer", "Use position clues to find the explorer.");
  if (mode === "geospin") return personTaskSet("geospin", "Help Geospin", "Use position clues to find Geospin, then say where Geospin is.");
  return treasureTaskSet();
}

function content(title: string, brief: string, mode: "find" | "geospin" | "treasure", nextUpLabel: string): StarpathLessonContent {
  const sequence = mode === "treasure";
  return {
    missionBrief: brief,
    successCriteria: ["use the named reference", "interpret position words", sequence ? "follow several location clues" : "match a clue to a scene"],
    artworkSrc: "/images/starpath-home-bg-ground.png",
    teaching: { title, durationMinutes: 1, taskKind: "starpathShapeIntro" },
    activities: sequence
      ? [
          { key: "clue-one", title: "Follow the Clues", description: "Follow two clues to the treasure hidden by the planet.", taskKinds: ["starpathPositionSequence"] },
          { key: "check-scene", title: "Put It There", description: "Put the person where the location clue says.", taskKinds: ["starpathPositionPicture"] },
          { key: "treasure", title: "Treasure Mission", description: "Follow two clues to the treasure hidden in the cave.", taskKinds: ["starpathPositionSequence"] },
        ]
      : [
          { key: "find", title: "Find It", description: "Find the person from a position clue.", taskKinds: ["starpathPositionFind"] },
          { key: "describe", title: "Say Where", description: "Describe where the person is compared with a reference.", taskKinds: ["starpathPositionWord"] },
          { key: "picture", title: "Put It There", description: "Put the person where the clue says.", taskKinds: ["starpathPositionPicture"] },
        ],
    reflection: { prompt: "What helped you locate the object?", options: ["The position word", "The reference object", "Both"] },
    practisedSkills: ["Locate people and objects in familiar space", "Describe a position relative to a reference", "Interpret one or more location clues"],
    nextUpLabel,
    createTaskSet: () => locationTaskSet(mode),
  };
}

export const GUIDE_THE_ROVER_CONTENT = content("Find the Explorer", "Use relative-position clues to locate the explorer and familiar objects.", "find", "Help Geospin");
export const GUIDE_THE_ROCKET_CONTENT = GUIDE_THE_ROVER_CONTENT;
export const HELP_GEOSPIN_CONTENT = content("Help Geospin", "Help Geospin interpret and describe where people and objects are.", "geospin", "Hidden Treasure");
export const HIDDEN_TREASURE_CONTENT = content("Hidden Treasure", "Use several relative-position clues to locate hidden objects in a familiar space.", "treasure", "Voyage Quiz");
