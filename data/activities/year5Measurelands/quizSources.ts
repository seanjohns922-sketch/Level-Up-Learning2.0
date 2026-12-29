import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { measurelandsQuizRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// Measurelands Level 5 weekly quizzes draw each lesson's questions at random. Two questions can
// read differently yet ask about the same thing: the same object ("Which unit is best for the
// medicine spoon?", then "The medicine spoon holds 5 litres"), the same scenario with two or three
// choices, or the same pair of gardens swapped. The whole week is drawn again until no question
// repeats and no source appears twice. (Levels 2-4 keep the shared per-lesson check.)
const MAX_DRAWS = 400;

type Sourced = { object?: { label?: string }; prompt?: string; compareShapes?: { a: { gridW?: number; gridH?: number }; b: { gridW?: number; gridH?: number } } };

/** What a question is about: its object, its decision scenario, or its pair of shapes. */
export function level5QuizSource(task: PracticeTask): string | null {
  const shown = task as unknown as Sourced;
  if (shown.object?.label) return `object:${shown.object.label.toLowerCase()}`;
  if (task.kind === "toolChoice" && shown.prompt) return `scenario:${shown.prompt}`;
  if (shown.compareShapes) {
    const dims = [shown.compareShapes.a, shown.compareShapes.b].map((s) => [s.gridW, s.gridH].sort().join("x")).sort();
    return `shapes:${dims.join("|")}`;
  }
  return null;
}

export function level5QuizSourceRepeats(quiz: readonly PracticeTask[]): string[] {
  const sources = quiz.map(level5QuizSource).filter((source): source is string => source !== null);
  return sources.filter((source, index) => sources.indexOf(source) !== index);
}

export function drawLevel5MeasurelandsQuiz(build: () => PracticeTask[]): PracticeTask[] {
  let quiz = build();
  for (let draw = 1; draw < MAX_DRAWS && (measurelandsQuizRepeats(quiz).length > 0 || level5QuizSourceRepeats(quiz).length > 0); draw += 1) {
    quiz = build();
  }
  return quiz;
}
