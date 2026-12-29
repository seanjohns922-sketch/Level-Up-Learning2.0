import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import { directionChoiceTask, directionPathTask } from "@/data/activities/starpath/ground/directionTasks";
import { LEVEL_ONE_ARTWORK, lessonActivities } from "./shared";
import { lessonTeaching } from "./teach-cards";
import { belongsTask, reclassifyTask, ruleTask } from "./week2Lessons";
import { shapeHuntTask } from "./week3ShapeHunt";
import { scenesByDifficulty } from "./shape-hunt-scenes";
import { landmarkRouteTask, obstacleRouteTask, routeCompareTask, routeDebugTask, routeRecordTask } from "./route-tasks";
import { seededPick } from "../ground/answer-order";

/** A round whose direction is picked by a seed, so "which way" answers do not walk up, down, left, right. */
const scrambledRound = (round: number) => round * 4 + seededPick([0, 1, 2, 3], `level-one-direction-${round}`);

// Level 1 · Week 8 — Pathfinder Challenge (L1-17). Shape landmarks stand on the map and the rover is
// sent to one by its shape, then routes go around asteroids, and routes are compared and explained.
// Completion unlocks the Level 1 Post-Test.

// L1 — Find the Shape Landmark: send the rover to a landmark named by its shape.
export function createFindLandmarkTaskSet(): RealmLessonTaskSet {
  const scenes = scenesByDifficulty("easy", "medium");
  return {
    teaching: lessonTeaching(
      "y1-space-w8-l1",
      "directions",
      "Find the Shape Landmark",
      "Shapes help you name landmarks.",
      "Landmarks on the map can be named by their shape. Find the landmark by its shape, then plan the rover's route to it."
    ),
    activities: lessonActivities([
      landmarkRouteTask,
      belongsTask,
      landmarkRouteTask,
      (round, target) => shapeHuntTask(scenes[round % scenes.length]!, target),
    ], 10),
  };
}

// L2 — Plan Around Obstacles: build and repair valid pathways.
export function createPlanAroundObstaclesTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w8-l2",
      "directions",
      "Plan Around Obstacles",
      "Plan a route, then check it works.",
      "Asteroids block some squares. Plan a route that goes around them, test it, and fix any step that heads the wrong way."
    ),
    activities: lessonActivities([
      obstacleRouteTask,
      routeDebugTask,
      (round, target) => directionPathTask(round, target, { steps: 4, object: "rover", trail: true }),
    ], 20),
  };
}

// L3 — Explain Your Path: record routes and reason about moves and rules.
export function createExplainYourPathTaskSet(): RealmLessonTaskSet {
  return {
    teaching: lessonTeaching(
      "y1-space-w8-l3",
      "directions",
      "Explain Your Path",
      "Give clear directions and explain your choices.",
      "Finish your Pathfinder training: record a clear route, compare two routes, and describe a move."
    ),
    activities: lessonActivities([
      routeRecordTask,
      routeCompareTask,
      (round, target) => directionChoiceTask(scrambledRound(round), target, "goal", "rover"),
      (round, target) => (round % 2 === 0 ? ruleTask(round, target) : reclassifyTask(round, target)),
    ], 30),
  };
}

export const FIND_LANDMARK_CONTENT = {
  missionBrief:
    "Begin Pathfinder graduation. Find the landmarks on the map by their shapes and send the rover to them.",
  successCriteria: ["name a landmark by its shape", "plan a route to a landmark", "classify a shape"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Find the Shape Landmark", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "landmark-route", title: "Go to the Landmark", description: "Send the rover to the landmark with the shape asked for.", taskKinds: ["starpathRouteBuild"] },
    { key: "landmark-classify", title: "Landmark Family", description: "Classify a landmark shape.", taskKinds: ["starpathShapeClassify"] },
    { key: "landmark-hunt", title: "Landmark Hunt", description: "Find the shapes in a picture.", taskKinds: ["starpathShapeHunt"] },
  ],
  reflection: {
    prompt: "How did you name landmarks?",
    options: ["By their shape", "By where they are on the map", "By planning a route to them"],
  },
  practisedSkills: ["Name landmarks by shape", "Plan a route to a landmark", "Classify shapes"],
  nextUpLabel: "Plan Around Obstacles",
  createTaskSet: createFindLandmarkTaskSet,
} satisfies StarpathLessonContent;

export const PLAN_OBSTACLES_CONTENT = {
  missionBrief:
    "Plan the rover's pathway across the map. Go around the asteroids, repair a broken route, and follow a route to the goal.",
  successCriteria: ["plan a route around obstacles", "repair a broken route", "follow a route"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Plan Around Obstacles", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "plan-build", title: "Around the Asteroids", description: "Plan a route that goes around the blocked squares.", taskKinds: ["starpathRouteBuild"] },
    { key: "plan-repair", title: "Repair the Route", description: "Fix a broken route.", taskKinds: ["starpathRouteDebug"] },
    { key: "plan-follow", title: "Run the Route", description: "Follow a route to the goal.", taskKinds: ["starpathDirectionPath"] },
  ],
  reflection: {
    prompt: "What did planning a route need?",
    options: ["Moves in the right order", "Checking it reaches the goal", "Fixing wrong steps"],
  },
  practisedSkills: ["Plan a pathway", "Repair a route", "Follow a route"],
  nextUpLabel: "Explain Your Path",
  createTaskSet: createPlanAroundObstaclesTaskSet,
} satisfies StarpathLessonContent;

export const EXPLAIN_PATH_CONTENT = {
  missionBrief:
    "Complete Pathfinder graduation. Record a clear route, find the shorter of two routes, and describe a move.",
  successCriteria: ["give a clear route", "compare two routes", "describe a move"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Explain Your Path", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "explain-route", title: "Give the Route", description: "Record a clear route.", taskKinds: ["starpathRouteRecord"] },
    { key: "explain-compare", title: "Which Route Is Shorter?", description: "Compare two routes to the same goal.", taskKinds: ["starpathRouteCompare"] },
    { key: "explain-move", title: "Name the Move", description: "Describe a move to the goal.", taskKinds: ["starpathDirectionChoice"] },
  ],
  reflection: {
    prompt: "You are a Starpath Pathfinder! What did you master?",
    options: ["Comparing and classifying shapes", "Giving and following directions", "Planning and explaining routes"],
  },
  practisedSkills: ["Communicate a route", "Compare routes", "Describe movement"],
  nextUpLabel: "Level 1 Post-Test",
  createTaskSet: createExplainYourPathTaskSet,
} satisfies StarpathLessonContent;
