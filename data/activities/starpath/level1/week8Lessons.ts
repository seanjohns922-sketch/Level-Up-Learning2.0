import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import { directionChoiceTask, directionPathTask } from "@/data/activities/starpath/ground/directionTasks";
import { LEVEL_ONE_ARTWORK, lessonActivities } from "./shared";
import { lessonTeaching } from "./teach-cards";
import { belongsTask, reclassifyTask, ruleTask } from "./week2Lessons";
import { shapeHuntTask } from "./week3ShapeHunt";
import { scenesByDifficulty } from "./shape-hunt-scenes";
import { compareTask } from "./week4WorldObjects";
import { workshopCompareTask } from "./week5MakeShape";
import { routeBuildTask, routeDebugTask, routeRecordTask } from "./route-tasks";
import { seededPick } from "../ground/answer-order";

/** A round whose direction is picked by a seed, so "which way" answers do not walk up, down, left, right. */
const scrambledRound = (round: number) => round * 4 + seededPick([0, 1, 2, 3], `level-one-direction-${round}`);

// Level 1 · Week 8 — Pathfinder Challenge. Cumulative: shape classification and
// views serve as landmarks, then routes are planned, tested and repaired.
// Completion unlocks the Level 1 Post-Test. Each lesson mixes skills from the
// whole level so nothing feels like a repeat of a single week.

// L1 — Find the Shape Landmark: use shape reasoning to identify landmarks.
export function createFindLandmarkTaskSet(): RealmLessonTaskSet {
  const scenes = scenesByDifficulty("easy", "medium");
  return {
    teaching: lessonTeaching(
      "y1-space-w8-l1",
      "directions",
      "Find the Shape Landmark",
      "Shapes help you name landmarks.",
      "Landmarks on a route can be named by their shape. Use your shape skills to classify, compare and find them."
    ),
    activities: lessonActivities([
      belongsTask,
      (round, target) => compareTask(round, target, "sameDiff"),
      workshopCompareTask,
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
      "Now plan a pathway to the goal. Build a route, test it, and fix any step that heads the wrong way."
    ),
    activities: lessonActivities([
      (round, target) => routeBuildTask(round, target, "build"),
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
      "Finish your Pathfinder training: record a clear route, describe a move, and reason about shapes."
    ),
    activities: lessonActivities([
      routeRecordTask,
      (round, target) => directionChoiceTask(scrambledRound(round), target, "goal", "rover"),
      (round, target) => (round % 2 === 0 ? ruleTask(round, target) : reclassifyTask(round, target)),
    ], 30),
  };
}

export const FIND_LANDMARK_CONTENT = {
  missionBrief:
    "Begin Pathfinder graduation. Use everything you know about shapes and views to name the landmarks on the map.",
  successCriteria: ["classify a shape", "reason about a view", "identify a landmark"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Find the Shape Landmark", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "landmark-classify", title: "Landmark Family", description: "Classify a landmark shape.", taskKinds: ["starpathShapeClassify"] },
    { key: "landmark-view", title: "Landmark View", description: "Reason about a landmark's view.", taskKinds: ["starpathViewpoint"] },
    { key: "landmark-match", title: "Landmark Match", description: "Match a landmark to its picture.", taskKinds: ["starpathViewpoint"] },
  ],
  reflection: {
    prompt: "How did you name landmarks?",
    options: ["By their shape family", "By how they look", "By matching pictures"],
  },
  practisedSkills: ["Classify shapes", "Reason about views", "Identify landmarks"],
  nextUpLabel: "Plan Around Obstacles",
  createTaskSet: createFindLandmarkTaskSet,
} satisfies StarpathLessonContent;

export const PLAN_OBSTACLES_CONTENT = {
  missionBrief:
    "Plan the rover's pathway across the map. Build a route, repair a broken one, and follow a route to the goal.",
  successCriteria: ["build a valid route", "repair a broken route", "follow a route"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Plan Around Obstacles", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "plan-build", title: "Plan the Route", description: "Build a route to the goal.", taskKinds: ["starpathRouteBuild"] },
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
    "Complete Pathfinder graduation. Record a clear route, describe a move precisely, and reason about shapes.",
  successCriteria: ["give a clear route", "describe a move", "reason about shapes"],
  artworkSrc: LEVEL_ONE_ARTWORK,
  teaching: { title: "Explain Your Path", durationMinutes: 1, taskKind: "starpathShapeIntro" },
  activities: [
    { key: "explain-route", title: "Give the Route", description: "Record a clear route.", taskKinds: ["starpathRouteRecord"] },
    { key: "explain-move", title: "Name the Move", description: "Describe a turn or move.", taskKinds: ["starpathTurnMove"] },
    { key: "explain-shape", title: "Shape Reasoning", description: "Reason about a shape rule.", taskKinds: ["starpathShapeClassify"] },
  ],
  reflection: {
    prompt: "You are a Starpath Pathfinder! What did you master?",
    options: ["Comparing and classifying shapes", "Giving and following directions", "Planning and explaining routes"],
  },
  practisedSkills: ["Communicate a route", "Describe movement", "Reason about shapes"],
  nextUpLabel: "Level 1 Post-Test",
  createTaskSet: createExplainYourPathTaskSet,
} satisfies StarpathLessonContent;
