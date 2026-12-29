import type { PracticeTask } from "@/data/activities/year1/practice-task";
import {
  quizBuildMatchTask,
  quizBuildShapesTask,
  quizPositionFindTask,
  quizPositionPictureTask,
  quizPositionWordTask,
} from "@/data/activities/starpath/ground/quizTasks";
import type { StarpathBuildObjectId } from "@/data/activities/starpath/ground/shape-builds";
import type { PositionRelation } from "@/data/activities/starpath/ground/position-objects";

// Led by the builds the Week 2 quiz never asks about, so Week 7 does not repeat its questions.
const BUILD_OBJECTS: StarpathBuildObjectId[] = [
  "planet",
  "astronaut",
  "space-dog",
  "ufo",
  "satellite",
  "alien",
  "telescope",
  "cat",
  "rocket",
  "house",
  "tree",
  "robot",
  "moon-buggy",
  "space-station",
];
const RELATIONS: PositionRelation[] = ["above", "below", "beside", "behind", "inside"];
const POOL: PositionRelation[] = ["above", "below", "beside", "behind", "in-front", "inside"];

// Ground Level · Week 7 Voyage Quiz — 15 questions, 5 from each lesson, using
// single-answer graded tasks (shape building + reasoning + position).
//   L1 Build a Planet        : finish the picture / name the shapes
//   L2 Create a Space Scene  : which scene / match the build
//   L3 Describe Your Picture : say where / find it / scene reasoning
export function buildGroundWeek7VoyageQuiz(): PracticeTask[] {
  const tasks: PracticeTask[] = [];
  let n = 0;

  for (let i = 0; i < 5; i += 1) {
    n += 1;
    tasks.push(i % 2 === 0 ? quizBuildShapesTask(i, n, BUILD_OBJECTS) : quizBuildMatchTask(i, n, BUILD_OBJECTS));
  }
  for (let i = 0; i < 5; i += 1) {
    n += 1;
    tasks.push(i % 2 === 0 ? quizPositionPictureTask(i, n, RELATIONS, 3) : quizBuildMatchTask(i + 5, n, BUILD_OBJECTS));
  }
  for (let i = 0; i < 5; i += 1) {
    n += 1;
    const step = i % 3;
    tasks.push(
      step === 0
        ? quizPositionWordTask(i, n, POOL, 3)
        : step === 1
          ? quizPositionFindTask(i, n, RELATIONS, 3)
          // Round 4 repeats Lesson 2's "inside the cave" scene; round 8 asks about "behind".
          : quizPositionPictureTask(i + 6, n, RELATIONS, 3)
    );
  }

  return tasks;
}
