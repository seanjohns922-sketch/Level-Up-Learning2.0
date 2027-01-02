import { RELATION_PHRASE, RELATION_WORD, theObject, type PositionRelation } from "@/data/activities/starpath/ground/position-objects";
import { getBuildObject } from "@/data/activities/starpath/ground/shape-builds";
import { compositeAnswerWords } from "@/data/activities/starpath/level4/composite";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getPracticeTaskCorrectAnswer, readableOptionLabel, reviewAnswerText } from "@/lib/practice-task-answer";
import { isStarpathGridTask, starpathGridAnswer } from "@/lib/starpath-answer-words";
import { starpathUpperAnswer } from "@/lib/starpath-upper-answer-words";

/*
 * "Your answer" and "Correct answer" on a realm weekly quiz's review (Starpath, Statistica and the
 * other realms that use the voyage quiz), in words a child can read: never an option id or a code.
 */

function optionLabel(task: PracticeTask, optionId: string) {
  return readableOptionLabel(task, optionId) ?? optionId;
}

function categoryLabel(task: PracticeTask, categoryId: string) {
  const rows = "categories" in task && Array.isArray(task.categories)
    ? task.categories
    : "rows" in task && Array.isArray(task.rows)
      ? task.rows
      : "landmarks" in task && Array.isArray(task.landmarks)
        ? task.landmarks
        : [];
  const row = rows.find((candidate) => candidate.id === categoryId);
  return row && "label" in row && typeof row.label === "string" ? row.label : categoryId;
}

/* ── Ground Starpath picture questions: the choice described, never its id ("pic-5-0"). ── */

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** "The star above the moon", the way the position cards say it. */
const placed = (subject: string, relation: PositionRelation, anchor: string) => `${theObject(subject, { capital: true })} ${RELATION_PHRASE[relation]} ${theObject(anchor)}`;
const shapeList = (shapes: readonly string[]) => {
  const named = shapes.map((shape) => `a ${shape}`);
  return capitalise(named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}` : named[0] ?? "");
};

/** One Ground Starpath choice (an option or a placed object) in words, or null when the task has no such choice. */
function groundChoiceWords(task: PracticeTask, id: string): string | null {
  switch (task.kind) {
    case "starpathPositionFind":
    case "starpathPositionSequence": {
      const placement = task.placements.find((candidate) => candidate.id === id);
      return placement ? placed(placement.object, placement.relation, task.anchorObject) : null;
    }
    case "starpathPositionPicture": {
      const option = task.options.find((candidate) => candidate.id === id);
      return option ? placed(option.subjectObject, option.relation, option.anchorObject) : null;
    }
    case "starpathPositionWord": {
      const option = task.options.find((candidate) => candidate.id === id);
      return option ? RELATION_WORD[option.relation] : null;
    }
    case "starpathSpaceMuseum": {
      const option = task.options.find((candidate) => candidate.id === id);
      return option ? `The ${getBuildObject(option.objectId).label.toLowerCase()}` : null;
    }
    case "starpathBuildMatch": {
      const index = task.options.findIndex((candidate) => candidate.id === id);
      const option = task.options[index];
      if (!option) return null;
      if (!option.swap) return `Build ${index + 1}: it matches the plan`;
      const planned = getBuildObject(option.objectId).pieces.find((piece) => piece.id === option.swap!.pieceId)?.shape;
      return `Build ${index + 1}: it has a ${option.swap.shape}${planned ? ` where the plan has a ${planned}` : ""}`;
    }
    case "starpathShapeName": {
      const option = task.options.find((candidate) => candidate.id === id);
      return option ? capitalise(option.name) : null;
    }
    // Same or different, and what changed (colour, size or shape), read as the buttons do.
    case "starpathShapeCompare":
    case "starpathWhatChanged":
      return /^[a-z ]+$/.test(id) ? capitalise(id) : null;
    case "starpathShapeScene":
      return (task.objects?.includes(id) ?? /^[a-z]+$/.test(id)) ? theObject(id, { capital: true }) : null;
    case "starpathShapeBuilder":
    case "starpathBuildShapeIdentify":
      return /^(circle|triangle|square|rectangle)$/.test(id) ? capitalise(id) : null;
    default:
      return null;
  }
}

/** The right answer to a Ground Starpath picture question, or a Level 1 route, in words; null for any other task. */
function groundCorrectWords(task: PracticeTask): string | null {
  switch (task.kind) {
    case "starpathPositionFind": return groundChoiceWords(task, task.correctId);
    case "starpathPositionPicture":
    case "starpathPositionWord":
    case "starpathSpaceMuseum":
    case "starpathBuildMatch": return groundChoiceWords(task, task.correctOptionId);
    case "starpathPositionSequence": {
      const words = task.steps.map((step) => groundChoiceWords(task, step.targetId));
      return words.every((word): word is string => word != null) ? words.map((word, index) => (index ? word.charAt(0).toLowerCase() + word.slice(1) : word)).join(", then ") : null;
    }
    case "starpathShapeScene": return groundChoiceWords(task, task.correctObjectId);
    case "starpathShapeName": return groundChoiceWords(task, task.correctOptionId);
    case "starpathShapeCompare":
    case "starpathWhatChanged": return groundChoiceWords(task, task.answer);
    case "starpathBuildShapeIdentify": return shapeList(task.targetShapes);
    case "starpathOddOneOut": {
      const shape = task.options.find((option) => option.id === task.oddOptionId)?.shape;
      return shape ? capitalise(shape) : null;
    }
    // Any route that obeys the rules is right, so the review gives one as an example.
    case "starpathRouteBuild": {
      const route = getPracticeTaskCorrectAnswer(task);
      return route ? `Any route that works, such as ${route}` : null;
    }
    case "starpathShapeBuilder": {
      const shapes = task.requiredPieceIds.map((pieceId) => task.options.find((option) => option.pieceId === pieceId)?.shape);
      return shapes.every((shape): shape is NonNullable<typeof shape> => shape != null) ? shapeList(shapes) : null;
    }
    default:
      return null;
  }
}

/** The child's answer in words: option and category ids become labels, and a raw code is never shown. */
export function studentAnswerForReview(task: PracticeTask, response?: string) {
  return (response ? groundChoiceWords(task, response) ?? steerCommandWords(task, response) : null) ?? reviewAnswerText(response, task) ?? "Incorrect attempt";
}

const STEER_WORDS: Record<string, string> = { left: "Turn left", right: "Turn right", forward: "Go forward" };
/** A rover drive the child ran ("left,forward,forward") in the card's own words: "Turn left, Go forward, Go forward". */
function steerCommandWords(task: PracticeTask, response: string): string | null {
  if (task.kind !== "starpathSteer" || task.mode !== "drive") return null;
  const commands = response.split(",");
  return commands.every((command) => command in STEER_WORDS) ? commands.map((command) => STEER_WORDS[command]).join(", ") : null;
}

/** The real answer to a star-map question: the place to find, the moves to follow, or the step that breaks a route. */
function starMapAnswer(task: PracticeTask): string | null {
  if (task.kind === "starpathMapLocate" && task.correctLandmarkId) return categoryLabel(task, task.correctLandmarkId);
  if (task.kind !== "starpathMapRoute") return null;
  const move = (direction: string) => direction.charAt(0).toUpperCase() + direction.slice(1);
  if (task.mode === "follow" && task.steps?.length) return `${task.steps.map((step) => move(step.direction)).join(", ")} to ${task.goal.label}`;
  if (task.mode === "debug" && task.wrongStepId) {
    const index = task.debugSteps?.findIndex((step) => step.id === task.wrongStepId) ?? -1;
    return index >= 0 ? `Step ${index + 1} (${move(task.debugSteps![index]!.direction)})` : null;
  }
  if (task.mode === "mission") return task.missionRule ?? `Reach ${task.goal.label}`;
  return null;
}

export function correctAnswerForReview(task: PracticeTask) {
  // Level 3-5 answers are already words; a grid reference ("E2") must not be dropped as a code.
  return groundCorrectWords(task) ?? starpathUpperAnswer(task) ?? reviewAnswerText(taskCorrectAnswer(task), task) ?? reviewAnswerText(getPracticeTaskCorrectAnswer(task), task) ?? "See the data model shown in the question";
}

function taskCorrectAnswer(task: PracticeTask): string | null {
  if (isStarpathGridTask(task)) return starpathGridAnswer(task);
  if (task.kind === "starpathComposite") return compositeAnswerWords(task);
  if ("answer" in task && typeof task.answer === "string") return task.answer;
  if ("correctOptionIds" in task && Array.isArray(task.correctOptionIds) && task.correctOptionIds.length > 0) {
    return task.correctOptionIds.map((optionId) => optionLabel(task, optionId)).join(" or ");
  }
  if ("correctOptionId" in task && typeof task.correctOptionId === "string") return optionLabel(task, task.correctOptionId);
  const mapAnswer = starMapAnswer(task);
  if (mapAnswer) return mapAnswer;
  if ("correctCategoryId" in task && typeof task.correctCategoryId === "string") {
    return categoryLabel(task, task.correctCategoryId);
  }
  if ("correctRowId" in task && typeof task.correctRowId === "string") {
    return categoryLabel(task, task.correctRowId);
  }
  if ("answerCount" in task && typeof task.answerCount === "number") return String(task.answerCount);
  if ("difference" in task && typeof task.difference === "number") return String(task.difference);
  if ("correctOrderIds" in task && Array.isArray(task.correctOrderIds)) {
    return task.correctOrderIds.map((categoryId) => categoryLabel(task, categoryId)).join(", ");
  }
  if ("correctDisplay" in task && typeof task.correctDisplay === "string") return `${task.correctDisplay} display`;
  if ("mode" in task && task.mode === "record" && "count" in task && typeof task.count === "number") {
    return String(task.count);
  }
  if ("categories" in task && Array.isArray(task.categories)) {
    const categoryCounts = task.categories.flatMap((category) =>
      "label" in category && "count" in category && typeof category.count === "number"
        ? [`${category.label}: ${category.count}`]
        : []
    );
    if (categoryCounts.length > 0) return categoryCounts.join(", ");
  }
  return null;
}

