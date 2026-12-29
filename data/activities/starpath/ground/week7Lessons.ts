import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { StarpathBuildObjectId } from "./shape-builds";
import { finishPictureTask, identifyBuildShapesTask, shapeBuilderTask } from "./week2Tasks";
import { placeItTask, sayWhereTask, whichPictureTask } from "./week4Tasks";
import { RELATION_PHRASE, theObject, type PositionObjectId, type PositionRelation } from "./position-objects";

// Lesson 1 builds planets only: every round shows a different planet made of shapes.
const PLANET_BUILDS: StarpathBuildObjectId[] = ["planet", "flag-planet", "striped-planet", "two-moon-planet"];

/**
 * The Week 7 space scene: a planet in the middle and the three things the child builds and places
 * around it in Lesson 2, in the order Place It asks for them (above, below, beside). Lesson 3 asks
 * about the same scene. It is the same for everyone: lessons keep no saved state between them.
 */
const SCENE_CENTRE: PositionObjectId = "planet";
const SPACE_SCENE: ReadonlyArray<{ object: PositionObjectId & StarpathBuildObjectId; relation: PositionRelation; side?: "left" | "right" }> = [
  { object: "rocket", relation: "above" },
  { object: "satellite", relation: "below" },
  { object: "alien", relation: "beside", side: "right" },
];
const SCENE_RELATIONS = SPACE_SCENE.map((spot) => spot.relation);
const W7_POOL: PositionRelation[] = ["above", "below", "beside", "behind", "in-front"];
const sceneSpot = (round: number) => SPACE_SCENE[round % SPACE_SCENE.length]!;
const inScene = (round: number) => ({ anchors: [SCENE_CENTRE], subjects: [sceneSpot(round).object] });

/** "What is below the planet in your scene?": the whole scene, found by its position word alone. */
function sceneFindTask(round: number, target: number): PracticeTask {
  const asked = sceneSpot(round);
  const where = `${RELATION_PHRASE[asked.relation]} ${theObject(SCENE_CENTRE)}`;
  return {
    kind: "starpathPositionFind",
    prompt: `What is ${where} in your scene?`,
    speakText: `What is ${where} in your scene? Tap it.`,
    target,
    anchorObject: SCENE_CENTRE,
    placements: SPACE_SCENE.map((spot) => ({ id: `scene-${target}-${spot.object}`, object: spot.object, relation: spot.relation, side: spot.side })),
    correctId: `scene-${target}-${asked.object}`,
    feedback: {
      correct: `Yes! ${theObject(asked.object, { capital: true })} is ${where}.`,
      wrong: `Find ${theObject(SCENE_CENTRE)} first, then look ${RELATION_PHRASE[asked.relation]} it.`,
    },
  };
}

// ── Lesson 1 — Build a Planet ────────────────────────────────────────────────
export function createBuildAPlanetTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  return {
    teaching: () => ({
      kind: "starpathShapeIntro",
      scene: "intro",
      variant: "builders",
      heading: "Build a planet",
      prompt: "Combine shapes to build planets.",
      speakText: "Explorers build big things from small shapes. Put circles, rectangles and triangles together to build planets, then find the shapes inside them.",
      target: ++target,
    }),
    activities: [
      () => shapeBuilderTask(PLANET_BUILDS, "guided", a++, ++target),
      () => finishPictureTask(PLANET_BUILDS, 1 + b++, ++target),
      () => identifyBuildShapesTask(PLANET_BUILDS, 2 + c++, ++target),
    ],
  };
}

export const BUILD_A_PLANET_CONTENT = {
  missionBrief: "Open the Starpath workshop. Combine familiar shapes to build planets, then find the shapes inside them.",
  successCriteria: ["build a planet with shapes", "finish a planet", "name the shapes inside"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Build a Planet", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "build-object", title: "Build the Planet", description: "Combine shapes to build a planet.", taskKinds: ["starpathShapeBuilder"] },
    { key: "finish-picture", title: "Finish the Planet", description: "Choose the shape that completes the planet.", taskKinds: ["starpathFinishPicture"] },
    { key: "name-the-shapes", title: "Name the Shapes", description: "Find the familiar shapes inside the planet.", taskKinds: ["starpathBuildShapeIdentify"] },
  ],
  reflection: { prompt: "What did you build with?", options: ["Circles and squares", "Triangles and rectangles", "Lots of shapes"] },
  practisedSkills: ["Combine shapes to build a planet", "Complete a shape picture", "Recognise shapes within a build"],
  nextUpLabel: "Create a Space Scene",
  createTaskSet: createBuildAPlanetTaskSet,
} satisfies StarpathLessonContent;

// ── Lesson 2 — Create a Space Scene ──────────────────────────────────────────
// Each round the child builds one scene object, then places that same object around the planet.
// "Put It There" checks the object placed the round before, so it never repeats the placing just done.
export function createSpaceSceneTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let round = 0;
  return {
    teaching: () => ({
      kind: "starpathShapeIntro",
      scene: "intro",
      variant: "positions",
      heading: "Create a space scene",
      prompt: "Build objects, then place them around the planet.",
      speakText: "A space scene needs objects in the right places. Build a rocket, a satellite and an alien, then put each one in its place around the planet.",
      target: ++target,
    }),
    activities: [
      () => shapeBuilderTask([sceneSpot(round).object], "guided", round, ++target),
      () => placeItTask(round, ++target, inScene(round)),
      () => {
        const earlier = round + SPACE_SCENE.length - 1;
        round += 1;
        return whichPictureTask(earlier, ++target, SCENE_RELATIONS, inScene(earlier));
      },
    ],
  };
}

export const SPACE_SCENE_CONTENT = {
  missionBrief: "Make a Starpath scene. Build a rocket, a satellite and an alien, then place each one around the planet.",
  successCriteria: ["build an object", "place it around the planet", "check where it goes"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Create a Space Scene", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "build-for-scene", title: "Build for the Scene", description: "Combine shapes to build the next scene object.", taskKinds: ["starpathShapeBuilder"] },
    { key: "place-in-scene", title: "Place It", description: "Place the object you built above, below or beside the planet.", taskKinds: ["starpathPositionPlace"] },
    { key: "which-scene", title: "Put It There", description: "Put an earlier object back in its place in the scene.", taskKinds: ["starpathPositionPicture"] },
  ],
  reflection: { prompt: "How did you arrange your scene?", options: ["I built the objects", "I placed them in position", "I checked the picture"] },
  practisedSkills: ["Build a scene object from shapes", "Place an object using position words", "Match a described scene to a picture"],
  nextUpLabel: "Describe Your Picture",
  createTaskSet: createSpaceSceneTaskSet,
} satisfies StarpathLessonContent;

// ── Lesson 3 — Describe Your Picture ─────────────────────────────────────────
// Questions about the Lesson 2 scene: where things are, what is in a place, and the shapes they are made of.
export function createDescribePictureTaskSet(): RealmLessonTaskSet {
  let target = 0;
  let a = 0;
  let b = 0;
  let c = 0;
  return {
    teaching: () => ({
      kind: "starpathShapeIntro",
      scene: "intro",
      variant: "positions",
      heading: "Describe your picture",
      prompt: "Say where everything is in your scene.",
      speakText: "Here is your space scene: a rocket, a satellite and an alien around the planet. Say where each one is, and name the shapes in each one.",
      target: ++target,
    }),
    activities: [
      () => {
        const round = a++;
        return sayWhereTask(round, ++target, SCENE_RELATIONS, W7_POOL, inScene(round));
      },
      () => sceneFindTask(1 + b++, ++target),
      () => identifyBuildShapesTask(SPACE_SCENE.map((spot) => spot.object), 2 + c++, ++target),
    ],
  };
}

export const DESCRIBE_PICTURE_CONTENT = {
  missionBrief: "Present your Starpath scene to Geospin. Describe where each object is and name the shapes they are made of.",
  successCriteria: ["say where objects are", "find what is in a place", "name the shapes in the scene"],
  artworkSrc: "/images/starpath-home-bg-ground.png",
  teaching: { title: "Describe Your Picture", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "say-where", title: "Say Where", description: "Choose the word for where an object is in your scene.", taskKinds: ["starpathPositionWord"] },
    { key: "find-in-scene", title: "Find It", description: "Find what is in a named place in your scene.", taskKinds: ["starpathPositionFind"] },
    { key: "scene-reasoning", title: "Scene Shapes", description: "Name the shapes the scene objects are made of.", taskKinds: ["starpathBuildShapeIdentify"] },
  ],
  reflection: { prompt: "What did you describe today?", options: ["Where things are", "Which object is which", "The shapes inside"] },
  practisedSkills: ["Describe an object's position", "Find what is in a named place", "Recognise shapes in a scene"],
  nextUpLabel: "Voyage Quiz",
  createTaskSet: createDescribePictureTaskSet,
} satisfies StarpathLessonContent;
