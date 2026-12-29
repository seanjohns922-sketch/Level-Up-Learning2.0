import assert from "node:assert/strict";

import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import {
  create3DObjectChallengeTaskSet,
  createFindTheObjectTaskSet,
  createMeetTheObjectsTaskSet,
} from "@/data/activities/starpath/level3/week1";
import {
  createCompareObjectsTaskSet,
  createObjectSortTaskSet,
  createWhichObjectTaskSet,
} from "@/data/activities/starpath/level3/week2";
import {
  createBuildTheRoverTaskSet,
  createChooseBestShapeTaskSet,
  createSpaceEngineeringTaskSet,
} from "@/data/activities/starpath/level3/week3";
import { buildLevelThreeWeek1VoyageQuiz } from "@/data/activities/starpath/level3/week1Quiz";
import { buildLevelThreeWeek2VoyageQuiz } from "@/data/activities/starpath/level3/week2Quiz";
import { buildLevelThreeWeek3VoyageQuiz } from "@/data/activities/starpath/level3/week3Quiz";
import type { PracticeTask, StarpathObjectTask } from "@/data/activities/year1/practice-task";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import { L3_OBJECTS, L3_OBJECT_IDS } from "@/data/activities/starpath/level3/l3-objects";

function generatedTasks(taskSet: RealmLessonTaskSet, count = 18): PracticeTask[] {
  return Array.from({ length: count }, (_, index) => {
    const generator = taskSet.activities[index % taskSet.activities.length];
    assert(generator, `Missing activity generator at index ${index}`);
    return generator();
  });
}

function assertSafe(tasks: readonly PracticeTask[], label: string) {
  tasks.forEach((task, index) => {
    assert.equal(isPracticeTaskSafe(task), true, `${label} generated an unsafe task at position ${index + 1}`);
  });
}

const lessonSets = [
  ["Week 1 Lesson 1", createMeetTheObjectsTaskSet()],
  ["Week 1 Lesson 2", createFindTheObjectTaskSet()],
  ["Week 1 Lesson 3", create3DObjectChallengeTaskSet()],
  ["Week 2 Lesson 1", createWhichObjectTaskSet()],
  ["Week 2 Lesson 2", createCompareObjectsTaskSet()],
  ["Week 2 Lesson 3", createObjectSortTaskSet()],
  ["Week 3 Lesson 1", createBuildTheRoverTaskSet()],
  ["Week 3 Lesson 2", createChooseBestShapeTaskSet()],
  ["Week 3 Lesson 3", createSpaceEngineeringTaskSet()],
] as const;

lessonSets.forEach(([label, taskSet]) => assertSafe(generatedTasks(taskSet), label));

const classificationTasks = generatedTasks(createObjectSortTaskSet(), 12) as StarpathObjectTask[];
classificationTasks.forEach((task) => {
  assert.equal(task.kind, "starpathObject");
  assert.equal(task.mode, "classify", "Week 2 Lesson 3 must classify the complete set");
  if (task.mode !== "classify") return;
  assert.equal(task.scene.length, 6, "Classification should include all six Year 3 object families");
  assert.equal(Object.keys(task.assignments).length, task.scene.length, "Every object needs one classification");
});

const constructionTasks = generatedTasks(createBuildTheRoverTaskSet(), 12) as StarpathObjectTask[];
const THREE_D_SHAPES = new Set(["cone", "cylinder", "cube", "sphere", "prism", "pyramid"]);
constructionTasks.forEach((task) => {
  assert.equal(task.kind, "starpathObject");
  assert.equal(task.mode, "build", "Week 3 Lesson 1 must assemble a complete model");
  if (task.mode !== "build") return;
  assert(task.slots.length >= 3, "A model build must require at least three placed parts");
  // Every part needs a palette piece of the same shape to fill it.
  task.slots.forEach((slot) =>
    assert(task.palette.some((piece) => piece.shape === slot.shape), `A palette piece must match part "${slot.id}"`)
  );
  // The build combines 2D shapes and 3D objects (the Week 3 pedagogy).
  const shapes = task.slots.map((slot) => slot.shape);
  assert(shapes.some((s) => THREE_D_SHAPES.has(s)), "A model must use at least one 3D object");
  assert(shapes.some((s) => !THREE_D_SHAPES.has(s)), "A model must use at least one 2D shape");
});

const quizzes = [
  ["Week 1 quiz", buildLevelThreeWeek1VoyageQuiz()],
  ["Week 2 quiz", buildLevelThreeWeek2VoyageQuiz()],
  ["Week 3 quiz", buildLevelThreeWeek3VoyageQuiz()],
] as const;

quizzes.forEach(([label, questions]) => {
  assert.equal(questions.length, 15, `${label} must contain exactly 15 questions`);
  assertSafe(questions, label);
});

assert.deepEqual(
  [...L3_OBJECT_IDS].sort(),
  ["cone", "cube", "cylinder", "prism", "pyramid", "sphere"],
  "AC9M3SP01 requires prisms, pyramids, cylinders and spheres alongside familiar cubes and cones",
);
L3_OBJECT_IDS.forEach((id) => {
  const object = L3_OBJECTS[id];
  assert(Number.isInteger(object.flatFaces) && object.flatFaces >= 0, `${id} needs a canonical flat-face count`);
  assert(Number.isInteger(object.curvedSurfaces) && object.curvedSurfaces >= 0, `${id} needs a canonical curved-surface count`);
  assert(Number.isInteger(object.edges) && object.edges >= 0, `${id} needs a canonical edge count`);
  assert(Number.isInteger(object.vertices) && object.vertices >= 0, `${id} needs a canonical vertex count`);
  assert(object.faceDescription.trim(), `${id} needs a read-aloud face description`);
});

assert.equal(
  buildLevelThreeWeek3VoyageQuiz().some((task) => task.kind === "starpathObject" && task.mode === "build"),
  false,
  "The weekly quiz must use independent construction decisions, not whole-model lesson interactions"
);

// SP3-07, SP3-12, SP3-13: naming tasks show the picture only; a clue never fits two objects shown.
{
  const meet = createMeetTheObjectsTaskSet();
  const find = createFindTheObjectTaskSet();
  const shown = [
    ...[0, 1, 2].flatMap(() => meet.activities.map((activity) => activity() as PracticeTask)),
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(() => find.activities.map((activity) => activity() as PracticeTask)),
    ...buildLevelThreeWeek1VoyageQuiz(),
    ...buildLevelThreeWeek3VoyageQuiz(),
  ].filter((task): task is StarpathObjectTask => task.kind === "starpathObject");
  for (const task of shown) {
    if (!("scene" in task)) continue;
    if (task.mode === "name" && /^(?:What 3D object is this\?|Name this object)/.test(task.prompt)) assert(task.scene.every((item) => !item.spaceName) && !/faces?\b/.test(task.prompt), `A naming task names the answer: "${task.prompt}" ${JSON.stringify(task.scene.map((item) => item.spaceName))}`);
    const ids = task.scene.map((item) => item.id);
    if (/cargo crate/.test(task.prompt)) assert(!ids.includes("prism"), "The cargo-crate clue shows both the cube and the rectangular prism.");
    if (/ends at one point|narrows to one point/.test(task.prompt)) assert(!/(?:^|\s)a nose piece that ends/.test(task.prompt) || !ids.includes("pyramid"), `"${task.prompt}" fits the cone and the square pyramid.`);
  }
}

console.log("Starpath Level 3 objects audit passed: 9 lessons and 3 weekly quizzes checked.");
