import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { POSITION_MISSION_CONTENT, WHERE_AM_I_CONTENT, WHERE_ARE_WE_CONTENT } from "./week5Lessons";
import { voyageQuizFromLessons } from "./lessonQuiz";

// Week 5 Voyage Quiz, built from the rebuilt Week 5 lessons: the explorer against Geospin and the
// landmarks (Where Am I?), people around one shared reference (Where Are We?), then people and
// objects from clues (Position Mission).
export function buildGroundWeek5VoyageQuiz(): PracticeTask[] {
  return voyageQuizFromLessons([WHERE_AM_I_CONTENT, WHERE_ARE_WE_CONTENT, POSITION_MISSION_CONTENT]);
}
