import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { copyImage, moveCopyTask } from "@/lib/starpath-level5-6-hands-on";

// Starpath net, coordinate and transformation answers in words for the wrong-answer sheet and the quiz
// review (SP5-10): choice labels instead of ids such as "b", "opp" or "n4", "(3, 4)" instead of "3,4",
// and "Net 2 of 3" for a picture choice.
// starpathCartesian is Level 6's four-quadrant plane: its "read the star" and "plot" answers are a point too.
type GridTask = Extract<PracticeTask, { kind: "starpathNet" | "starpathCoordinate" | "starpathTransform" | "starpathCartesian" }>;
type Point = { x: number; y: number };

export const isStarpathGridTask = (task: PracticeTask): task is GridTask =>
  task.kind === "starpathNet" || task.kind === "starpathCoordinate" || task.kind === "starpathTransform" || task.kind === "starpathCartesian";

export const pointWords = (point: Point) => `(${point.x}, ${point.y})`;
export const pointsWords = (points: readonly Point[]) => points.map(pointWords).join(", ");

/** A net face by its place in the flat net: "the face in row 2, column 1". */
export const netCellWords = (cellKey: string) => {
  const [r, c] = cellKey.split(":").map(Number);
  return `the face in row ${(r ?? 0) + 1}, column ${(c ?? 0) + 1}`;
};

/** One choice in words: its label, or "Net 2 of 3" for a net picture. */
export function choiceWords(task: GridTask, id: string): string {
  const labelled = [...("textOptions" in task ? task.textOptions ?? [] : []), ...("options" in task ? task.options ?? [] : [])];
  const label = labelled.find((option) => option.id === id)?.label;
  if (label) return label;
  const nets = "netOptions" in task ? task.netOptions ?? [] : [];
  const index = nets.findIndex((option) => option.id === id);
  return index >= 0 ? `Net ${index + 1} of ${nets.length}` : id;
}

export const choicesWords = (task: GridTask, ids: readonly string[]) => ids.map((id) => choiceWords(task, id)).join(" and ");

/** The task's right answer in words, or null when it has none to show (a route is checked as it runs). */
export function starpathGridAnswer(task: GridTask): string | null {
  if (task.correctOptionIds?.length) return choicesWords(task, task.correctOptionIds);
  if (task.kind === "starpathNet") {
    if (task.mode === "trackCell" && task.answerCells?.length) return task.answerCells.map(netCellWords).join(" or ");
    if (task.render === "build") return "A net that folds into a cube";
    return null;
  }
  // A Level 5 slide, flip or turn is marked on every corner of the moved copy, so its answer is the whole image.
  if (task.kind === "starpathTransform" && (task.expectedShape || moveCopyTask(task))) return pointsWords(copyImage(task));
  return task.answer ? pointWords(task.answer) : null;
}
