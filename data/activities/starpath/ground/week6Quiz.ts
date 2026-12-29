import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { GUIDE_THE_ROVER_CONTENT, HELP_GEOSPIN_CONTENT, HIDDEN_TREASURE_CONTENT } from "./week6Lessons";
import { voyageQuizFromLessons } from "./lessonQuiz";
import { buildGroundWeek5VoyageQuiz } from "./week5Quiz";

// Week 6 Voyage Quiz, built from the rebuilt Week 6 lessons: the explorer is the one to find in
// Find the Explorer, Geospin in Help Geospin, and Hidden Treasure follows two linked clues to the
// treasure crystal. No question repeats one from the Week 5 quiz.
export function buildGroundWeek6VoyageQuiz(): PracticeTask[] {
  return voyageQuizFromLessons([GUIDE_THE_ROVER_CONTENT, HELP_GEOSPIN_CONTENT, HIDDEN_TREASURE_CONTENT], buildGroundWeek5VoyageQuiz());
}
