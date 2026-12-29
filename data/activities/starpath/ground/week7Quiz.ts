import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { BUILD_A_PLANET_CONTENT, DESCRIBE_PICTURE_CONTENT, SPACE_SCENE_CONTENT } from "./week7Lessons";
import { voyageQuizFromLessons } from "./lessonQuiz";
import { buildGroundWeek5VoyageQuiz } from "./week5Quiz";
import { buildGroundWeek6VoyageQuiz } from "./week6Quiz";

// Week 7 Voyage Quiz, built from the rebuilt Week 7 lessons: build, finish and name the shapes in
// planets (Build a Planet); build the rocket, satellite and alien and put them above, below and
// beside the planet (Create a Space Scene); then describe that one scene (Describe Your Picture).
// No question repeats one from the Week 5 or Week 6 quiz.
export function buildGroundWeek7VoyageQuiz(): PracticeTask[] {
  return voyageQuizFromLessons(
    [BUILD_A_PLANET_CONTENT, SPACE_SCENE_CONTENT, DESCRIBE_PICTURE_CONTENT],
    [...buildGroundWeek5VoyageQuiz(), ...buildGroundWeek6VoyageQuiz()],
  );
}
