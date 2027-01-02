import { rebuildStarpathTask, starpathResponseMode } from "./starpathRebuildTasks";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { GRID_8, commandsTask, errorTask, moveAxisTask, orderTask, readTask, routeTask } from "@/data/activities/starpath/level5/coordinateTasks";
import { buildTask, chooseNetTask, classifyTask, countTask, foldPredictTask, reasonTask, relationTask, selectValidTask } from "@/data/activities/starpath/level5/netTasks";
import { checkTask, compareTask, describeTask, reflectTapTask, rotateTapTask, translateTapTask } from "@/data/activities/starpath/level5/transformTasks";
import type { Question } from "@/data/assessments/posttests";
import {
  createUncalibratedItemStatistics,
  type AssessmentCognitiveCategory,
  type AssessmentItemDifficulty,
  type IndependentAssessmentItem,
} from "@/data/assessments/assessmentItemStandard";

type Descriptor = "AC9M5SP01" | "AC9M5SP02" | "AC9M5SP03";
type Form = "pretest" | "posttest";
type CandidateQuestion = Question & IndependentAssessmentItem;
type AssessmentTask = Extract<PracticeTask, { kind: "starpathNet" | "starpathCoordinate" | "starpathTransform" }> | Extract<PracticeTask, {kind: "starpathIndependentConstruction"}>;
type ResponseMode = "selected_response" | "manipulated_response";
type Misconception =
  | "object-view-consistency"
  | "net-face-count"
  | "net-adjacency-fold"
  | "coordinate-order-scale"
  | "coordinate-movement-change"
  | "route-destination-only"
  | "transformation-invariants"
  | "transformation-reference";

type ItemSpec = {
  descriptor: Descriptor;
  week: number;
  lesson: number;
  difficulty: AssessmentItemDifficulty;
  cognitiveCategory: AssessmentCognitiveCategory;
  responseMode: ResponseMode;
  misconceptionTags: readonly Misconception[];
  misconceptionDiagnosis?: boolean;
  contextKey: string;
  structureKey: string;
  task: AssessmentTask;
};

const CORRECT_TOKEN = "__starpath_task_correct__";
const FEEDBACK = { correct: "Answer recorded.", wrong: "Answer recorded." } as const;

const PRE_DIFFICULTY: AssessmentItemDifficulty[] = [
  "easy", "moderate", "moderate", "challenging", "moderate", "challenging", "moderate",
  "easy", "easy", "moderate", "moderate", "challenging", "moderate",
  "easy", "moderate", "challenging", "moderate", "challenging", "moderate", "easy",
];
const PRE_COGNITIVE: AssessmentCognitiveCategory[] = [
  "recall", "understanding", "understanding", "application", "application", "reasoning", "reasoning",
  "understanding", "understanding", "application", "application", "reasoning", "transfer",
  "understanding", "application", "application", "reasoning", "reasoning", "transfer", "application",
];

function assessmentTask(task: AssessmentTask): AssessmentTask {
  return { ...task, prompt: task.prompt, speakText: task.prompt, feedback: FEEDBACK } as AssessmentTask;
}

function descriptorForIndex(index: number): Descriptor {
  if (index < 7) return "AC9M5SP01";
  if (index < 13) return "AC9M5SP02";
  return "AC9M5SP03";
}

function descriptorSkill(descriptor: Descriptor) {
  if (descriptor === "AC9M5SP01") return { skillId: "space_l5_nets_objects", skillLabel: "Objects and Nets" };
  if (descriptor === "AC9M5SP02") return { skillId: "space_l5_coordinates_movement", skillLabel: "Coordinates and Movement" };
  return { skillId: "space_l5_transformations", skillLabel: "Translations, Reflections and Rotations" };
}

function misconceptionFor(descriptor: Descriptor, index: number): readonly Misconception[] {
  if (descriptor === "AC9M5SP01") return (["net-face-count", "net-adjacency-fold", "object-view-consistency"] as const).slice(index % 3, (index % 3) + 1);
  if (descriptor === "AC9M5SP02") return (["coordinate-order-scale", "coordinate-movement-change", "route-destination-only"] as const).slice(index % 3, (index % 3) + 1);
  return (["transformation-invariants", "transformation-reference", "coordinate-movement-change"] as const).slice(index % 3, (index % 3) + 1);
}

const PRE_TASKS: readonly AssessmentTask[] = [
  assessmentTask(chooseNetTask(91, 1)),
  assessmentTask(foldPredictTask(92, 2)),
  assessmentTask(reasonTask(93, 3)),
  assessmentTask(countTask(94, 4)),
  assessmentTask(relationTask(95, 5)),
  assessmentTask(classifyTask(96, 6)),
  assessmentTask(selectValidTask(97, 7)),
  assessmentTask(orderTask(101, 8)),
  assessmentTask(readTask(102, 9)),
  assessmentTask(errorTask(103, 10)),
  assessmentTask(moveAxisTask(104, 11, GRID_8)),
  assessmentTask(commandsTask(105, 12, GRID_8)),
  assessmentTask(routeTask(106, 13, GRID_8)),
  assessmentTask(describeTask(111, 14)),
  assessmentTask(checkTask(112, 15)),
  assessmentTask(compareTask(113, 16)),
  assessmentTask(translateTapTask(114, 17)),
  assessmentTask(reflectTapTask(115, 18)),
  assessmentTask(rotateTapTask(116, 19)),
  assessmentTask(compareTask(117, 20)),
];

const POST_TASKS: readonly AssessmentTask[] = [
  assessmentTask(foldPredictTask(121, 1)),
  assessmentTask(reasonTask(122, 2)),
  assessmentTask(relationTask(123, 3)),
  assessmentTask(classifyTask(124, 4)),
  assessmentTask(selectValidTask(125, 5)),
  assessmentTask(buildTask(126, 6)),
  assessmentTask(countTask(127, 7)),
  assessmentTask(readTask(131, 8)),
  assessmentTask(errorTask(132, 9)),
  assessmentTask(moveAxisTask(133, 10, GRID_8)),
  assessmentTask(commandsTask(134, 11, GRID_8)),
  assessmentTask(routeTask(135, 12, GRID_8)),
  assessmentTask(errorTask(136, 13, GRID_8)),
  assessmentTask(checkTask(141, 14)),
  assessmentTask(compareTask(142, 15)),
  assessmentTask(describeTask(143, 16)),
  assessmentTask(translateTapTask(144, 17)),
  assessmentTask(reflectTapTask(145, 18)),
  assessmentTask(rotateTapTask(146, 19)),
  assessmentTask(compareTask(147, 20)),
];

function specs(form: Form, tasks: readonly AssessmentTask[]): ItemSpec[] {
  const difficulty = PRE_DIFFICULTY;
  const cognitive = PRE_COGNITIVE;
  return tasks.map((task, index) => {
    const descriptor = descriptorForIndex(index);
    const selected = index === 0 || index === 13;
    return {
      descriptor,
      week: descriptor === "AC9M5SP01" ? Math.min(3, Math.floor(index / 3) + 1) : descriptor === "AC9M5SP02" ? Math.min(5, 4 + Math.floor((index - 7) / 3)) : Math.min(8, 6 + Math.floor((index - 13) / 3)),
      lesson: (index % 3) + 1,
      difficulty: difficulty[index]!,
      cognitiveCategory: cognitive[index]!,
      responseMode: selected ? "selected_response" : "manipulated_response",
      misconceptionTags: misconceptionFor(descriptor, index),
      misconceptionDiagnosis: [0, 3, 7, 10, 13, 17].includes(index),
      contextKey: `y5-${form}-${descriptor.toLowerCase()}-${index + 1}`,
      structureKey: `y5-${form}-${task.kind}-${"mode" in task ? task.mode : "task"}-${index + 1}`,
      task,
    };
  });
}

function candidate(form: Form, index: number, spec: ItemSpec): CandidateQuestion {
  spec = {...spec, task: rebuildStarpathTask(5, form, index, spec.task) as ItemSpec["task"]};
  spec.responseMode = starpathResponseMode(spec.task);
  const shortForm = form === "pretest" ? "pre" : "post";
  const skill = descriptorSkill(spec.descriptor);
  return {
    schemaVersion: 1, id: `y5-starpath-${shortForm}-${String(index + 1).padStart(2, "0")}-v4`, version: "4.0.0",
    realm: "space", level: 5, form, origin: "assessment_authored", sourcePool: form,
    bankId: `starpath-level-5-${form}-v4`, primaryDescriptorCode: spec.descriptor, descriptorCodes: [spec.descriptor],
    curriculumLessonMapping: [{ week: spec.week, lesson: spec.lesson }],
    cognitiveCategory: spec.cognitiveCategory, difficulty: spec.difficulty,
    isTransfer: spec.cognitiveCategory === "transfer",
    requiresReasoning: spec.cognitiveCategory === "reasoning" || spec.cognitiveCategory === "transfer",
    misconceptionDiagnosis: spec.misconceptionDiagnosis ?? false,
    responseMode: spec.responseMode, misconceptionTags: spec.misconceptionTags,
    contextKey: spec.contextKey, structureKey: spec.structureKey,
    prompt: spec.task.prompt, renderer: { type: "starpath_assessment_task", payload: spec.task },
    scoring: { kind: "interaction", correctResponse: CORRECT_TOKEN },
    statistics: createUncalibratedItemStatistics(spec.difficulty),
    type: "starpathTask", correctAnswer: CORRECT_TOKEN, answer: CORRECT_TOKEN,
    ...skill,
    linkedWeeks: [spec.week], linkedLessons: [spec.lesson], strand: "Space", curriculumCodes: [spec.descriptor],
    difficultyBand: "level-5-starpath", visual: { type: "starpath_level5_assessment", taskKind: spec.task.kind }, practiceTask: spec.task,
  };
}

export const LEVEL5_STARPATH_INDEPENDENT_PRETEST_ITEMS = specs("pretest", PRE_TASKS).map((spec, index) => candidate("pretest", index, spec));
export const LEVEL5_STARPATH_INDEPENDENT_POSTTEST_ITEMS = specs("posttest", POST_TASKS).map((spec, index) => candidate("posttest", index, spec));
