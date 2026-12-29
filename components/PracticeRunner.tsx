"use client";

import NarratedLessonGuide from "@/components/lesson/NarratedLessonGuide";
import { taskNeedsPagePrompt } from "@/lib/task-prompt";
import LowerLessonGuide, { LessonHelpDialog } from "@/components/lesson/LowerLessonGuide";
import { level1Answer, level1Speech } from "@/lib/level1-answer";
import { Level1LookContext, LessonLevelContext, lessonLevelFromId } from "@/lib/level1-look";
import { skipJumpPlan, skipJumpPrompt } from "@/lib/level1-hands-on";
import SkipJumpChoice from "@/components/level1/hands-on/SkipJumpChoice";
import TouchGroupsChoice from "@/components/level1/hands-on/TouchGroupsChoice";
import PodiumOrder from "@/components/level1/hands-on/PodiumOrder";
import GroupPicture from "@/components/week4/GroupPicture";
import { getLowerLessonGuide, isNativeLessonIntro, lessonNumberFromId } from "@/data/lesson-guides/lower-level";
import { getGroundGuide } from "@/data/lesson-guides/ground";
import GroundLessonGuide from "@/components/lesson/GroundLessonGuide";
import GroundCheer from "@/components/ground/GroundCheer";
import { groundAnswer } from "@/lib/ground-answer";
import { showMeWhy, wrongSheetSpeech, wrongSheetText } from "@/lib/show-me-why";
import { showMeWhyRealmTask } from "@/lib/show-me-why-realms";
import { Volume2 } from "lucide-react";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PracticeTask, Difficulty } from "@/data/activities/year1/practice-task";
import { getDifficultyFromTime } from "@/data/activities/year1/practice-task";
import { TaskRenderer } from "@/components/TaskRenderer";
import { clearIdleLiveEventTimer, scheduleIdleLiveEvent, trackLiveLearningEvent } from "@/lib/live-class-client";
import { speak, useAutoReadSetting, useSpeechInteractionReady } from "@/lib/speak";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { LESSON_HUD_ROW, LESSON_LAYOUT, LessonHUDRail } from "@/components/lesson/LessonHUDRail";
import { LessonWrongSheet } from "@/components/lesson/LessonWrongSheet";
import { getWeeklyQuizTheme } from "@/lib/weekly-quiz-theme";
import { LessonCompleteCard } from "@/components/lesson/LessonCompleteCard";
import LessonReflection from "@/components/lesson/LessonReflection";
import LessonCoachReview from "@/components/lesson/LessonCoachReview";
import LessonMistakesStep from "@/components/lesson/LessonMistakesStep";
import { buildCoachReview } from "@/lib/lesson-coach";
import { answerInSentence, buildIncorrectFeedbackSpeech } from "@/lib/incorrect-feedback";
import LessonResumeGate from "@/components/lesson/LessonResumeGate";
import MistakeReviewPanel, { type MistakeReviewItem } from "@/components/review/MistakeReviewPanel";
import {
  clearLessonResume,
  loadLessonResume,
  lessonResumeHasProgress,
  saveLessonResume,
} from "@/lib/resume-state";
import SurgeAmbience from "@/components/lesson/SurgeAmbience";
import NexusActivation from "@/components/lesson/NexusActivation";
import ComboActivation from "@/components/lesson/ComboActivation";
import BrainBreakStage from "@/components/brain-breaks/BrainBreakStage";
import { pickBrainBreak, type BrainBreakPick, type BreakId } from "@/lib/brain-breaks/catalogue";
import { getBrainBreakSchedule, type BrainBreakFrequency } from "@/lib/brain-break-settings";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import ChanceVisual from "@/components/chance-hollow/ChanceVisual";
import ChanceLineBoard, { ChanceOutcomeHoops } from "@/components/chance-hollow/ChanceLineBoard";
import { chanceLinePlan } from "@/lib/chance-level3-hands-on";
import { diceTapPlan } from "@/lib/chance-level5-hands-on";
import DiceTapGrid from "@/components/chance-hollow/DiceTapGrid";
import ChanceTypedAnswer from "@/components/chance-hollow/ChanceTypedAnswer";
import { chanceTypedKind } from "@/lib/chance-level4-6-hands-on";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MathFormattedText } from "@/components/FractionText";
import type { LessonPerformanceSummary } from "@/components/lesson/Year2LessonEngine";
import { POUR_SAME_ID } from "@/data/activities/prepMeasurelands/pour";

type McqTask = Extract<PracticeTask, { kind: "mcq" }>;
type CountTask = Extract<PracticeTask, { kind: "count" }>;
type OrderTask = Extract<PracticeTask, { kind: "order3" }>;
type AudioPickTask = Extract<PracticeTask, { kind: "audioPick" }>;
type NumberHuntTask = Extract<PracticeTask, { kind: "numberHunt" }>;
type GroupCountVisualTask = Extract<PracticeTask, { kind: "groupCountVisual" }>;

type Scalar = string | number | boolean | null;

const DEFAULT_LESSON_SCORE_TARGET = 10;
const RECENT_TASK_WINDOW = 6;
const NEXT_TASK_REROLLS = 8;

type MeasurelandsLessonStage =
  | "intro"
  | "activity"
  | "feedback_correct"
  | "feedback_incorrect"
  | "transition_error";

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

type MeasureAxis = Extract<PracticeTask, { kind: "measurementCompare" }>["objects"][number]["axis"];

const MEASURE_AXIS_TOPIC: Record<MeasureAxis, string> = {
  length: "Length Explorer",
  height: "Height Explorer",
  mass: "Mass Explorer",
  capacity: "Capacity Explorer",
  duration: "Time Explorer",
  day: "Day Explorer",
  timeofday: "Time of Day",
  calendar: "Calendar Keeper",
};

/** On-screen names for activities whose saved label is a code name ("Split Stepper", "Ppw"). */
const ACTIVITY_BADGE: Partial<Record<PracticeTask["kind"], string>> = {
  groundMatch: "Match It",
  groundCollect: "Collect It",
  groundBuild: "Build It",
  groundFlash: "Quick Look",
  groundCompare: "Compare Groups",
  starpathPositionPicture: "Put It There",
  numberLineTap: "Number Line",
  numberLineJump: "Number Line Jumps",
  chartFill: "Number Chart",
  addDots: "Add the Dots",
  whatHappened: "What Happened?",
  twoStepGrouping: "Two-Step Groups",
  tensOnesMcq: "Tens and Ones",
  targetedRevision: "Choose Your Practice",
  tapGroupsSkipCount: "Skip Count the Groups",
  subtractTakeAway: "Take Away",
  subtractMoveToTaken: "Take Away",
  subtractMissingPart: "Missing Part",
  subtractBar: "Take Away Bar",
  strategyChoice: "Pick a Strategy",
  strategySelect: "Pick a Strategy",
  storyOpChoice: "Add or Take Away?",
  storySolve: "Story Problem",
  splitStepper: "Split the Number",
  shareFair: "Fair Share?",
  shareDrag: "Share It Out",
  shareDeal: "Deal It Out",
  partitionTwoWays: "Split Two Ways",
  ppw: "Part-Part-Whole",
  moneyMakeAmount: "Make the Amount",
  moneyHowMuchMore: "How Much More?",
  moneyEnough: "Enough Money?",
  moneyChangeUp: "Count Up the Change",
  moneyAddPrices: "Add the Prices",
  missingOperation: "Plus or Minus?",
  missingGroupSize: "How Many in Each?",
  missingGroupCount: "How Many Groups?",
  mentalAdd: "Mental Adding",
  mentalSubtract: "Mental Take Away",
  mabTrade: "Trade the Blocks",
  mabBuild: "Build with Blocks",
  howManyGroupsStory: "Group Story",
  howManyGroups: "How Many Groups?",
  groupingEstimate: "Bundle and Count",
  groupGrabBags: "Fill the Bags",
  groupBoxesTap: "Share into Groups",
  groupBoxesInput: "Share into Groups",
  groupBoxes: "Make Groups",
  fillTheJar: "Fill the Jar",
  equalGroupsMcq: "Equal Groups",
  countCircle: "Count and Circle",
  chooseSkipCount: "Which Skip Count?",
  buildStory: "Act Out the Story",
  buildGroupsSkipCount: "Build and Skip Count",
  barGroupModel: "Group Bar Model",
  typeNumber: "Type the Number",
  twoMats: "Story Mats",
  timeSequence: "Before and After",
  routineSequence: "Daily Routine",
  calendarNavigate: "Calendar Explorer",
  calendarEvent: "Calendar Events",
  toolChoice: "Best Tool",
  statisticaGraph: "Graphs",
  statisticaTally: "Tally Marks",
  statisticaTable: "Read the Table",
  statisticaSort: "Sort the Data",
  statisticaCollect: "Collect Data",
  statisticaTapGraph: "Tap the Graph",
  statisticaRank: "Order the Data",
  statisticaGap: "How Many More?",
};

const GROUND_FOUNDATION_BADGE: Record<Extract<PracticeTask, { kind: "groundFoundation" }>["mode"], string> = {
  add_to: "Add More",
  take_away: "Take Away",
  which_change: "What Changed?",
  equal_share: "Share Fairly",
  equal_group: "Equal Groups",
  identify_pattern: "Patterns",
  continue_pattern: "Patterns",
  create_pattern: "Patterns",
};

/** The activity badge on screen: a comparison task is named for what it compares, not always length. */
function formatActivityBadge(task: PracticeTask) {
  if (task.kind === "groundFoundation") return GROUND_FOUNDATION_BADGE[task.mode];
  if (task.kind !== "measurementCompare") return ACTIVITY_BADGE[task.kind] ?? formatPracticeTopicLabel(task.kind);
  const axis = task.objects[0]?.axis ?? task.sequencePrefix?.[0]?.axis ?? task.teachingMoments?.[0]?.left.axis;
  return MEASURE_AXIS_TOPIC[axis ?? "length"];
}

// Option cards report the chosen option's id ("n20", "b"); the child should see its label.
function chosenOptionLabel(task: PracticeTask, answer: string): string {
  const options = (task as { options?: unknown }).options;
  if (!Array.isArray(options)) return answer;
  const match = options.find((option): option is { id: string; label: string } =>
    typeof option === "object" && option !== null && (option as { id?: unknown }).id === answer && typeof (option as { label?: unknown }).label === "string");
  return match?.label ?? answer;
}

// Saved with each answer for teacher insights, so the labels stay as they are.
function formatPracticeTopicLabel(kind: PracticeTask["kind"]) {
  if (kind === "measurementCompare") return "Length Explorer";
  if (kind === "measurePath") return "Path Measurer";
  if (kind === "measureValidity") return "Measure Check";
  if (kind === "massMeasure") return "Mass Measurer";
  if (kind === "capacityMeasure") return "Cup Counter";
  if (kind === "durationUnit") return "Time Explorer";
  if (kind === "weekCycle") return "Calendar Keeper";
  if (kind === "calendarFind") return "Calendar Quest";
  if (kind === "balanceScale") return "Balance Master";
  if (kind === "analogClock") return "Clock Builder";
  if (kind === "groundMatch") return "Ground Match";
  if (kind === "groundCollect") return "Ground Collect";
  if (kind === "groundBuild") return "Ground Build";
  if (kind === "groundFlash") return "Ground Flash";
  if (kind === "groundGrowingCount") return "Rocket Count";
  if (kind === "groundHunt") return "Number Hunt";
  if (kind === "groundOrderTap") return "Number Path";
  if (kind === "groundSequence") return "Missing Number";
  if (kind === "groundTapCount") return "Tap Count";
  if (kind === "groundMoveCount") return "Move To Count";
  if (kind === "groundFeed") return "Feed Numbot";
  if (kind === "groundSoundCount") return "Sound Count";
  if (kind === "starpathShapeIntro") return "Warm Up";
  if (kind === "starpathShapeMatch") return "Match the Cosmic Shapes";
  if (kind === "starpathShapeCompare") return "Same or Different";
  if (kind === "starpathShapeSort") return "Shape Sorter";
  if (kind === "starpathShapeScene") return "Shapes Hidden in Starpath";
  if (kind === "starpathObjectShape") return "Space Object Match";
  if (kind === "starpathShapeName") return "Name the Shape";
  if (kind === "starpathShapeTapAll") return "Shape Detective Hunt";
  if (kind === "starpathOddOneOut") return "Which One Doesn't Belong?";
  if (kind === "starpathCollectMission") return "Cosmic Shape Mission";
  if (kind === "starpathFinishPicture") return "Finish the Picture";
  if (kind === "starpathShapeBuilder") return "Shape Builder";
  if (kind === "starpathBuildShapeIdentify") return "Name the Build Shapes";
  if (kind === "starpathBuildMatch") return "Match the Build";
  if (kind === "starpathSpaceMuseum") return "Space Museum";
  if (kind === "starpathFamilySort") return "Sorting Station";
  if (kind === "starpathWhatChanged") return "What Changed?";
  if (kind === "starpathShapeDisguise") return "Shape Disguise Lab";
  if (kind === "starpathShapeFaceOff") return "Shape Face-Off";
  if (kind === "starpathMysteryShape") return "Mystery Shape Rescue";
  if (kind === "starpathShapeSprint") return "Shape Sprint";
  if (kind === "starpathPositionFind") return "Find It";
  if (kind === "starpathPositionWord") return "Say Where";
  if (kind === "starpathPositionPlace") return "Place It";
  if (kind === "starpathPositionPicture") return "Put It There";
  if (kind === "starpathPositionSequence") return "Follow the Clues";
  if (kind === "starpathDirectionPath") return "Follow the Directions";
  if (kind === "starpathDirectionChoice") return "Which Way?";
  if (kind === "starpathShapeClassify") return "Shape Families";
  if (kind === "starpathViewpoint") return "Objects and Views";
  if (kind === "starpathTurnMove") return "Direction Words";
  if (kind === "starpathRouteDebug") return "Fix the Route";
  if (kind === "starpathRouteBuild") return "Give the Route";
  if (kind === "starpathRouteRecord") return "Send the Directions";
  if (kind === "starpathShapeHunt") return "Shape Hunt";
  if (kind === "starpathShapeWorkshop") return "Shape Workshop";
  if (kind === "starpathObjectSpotter") return "Shape Spotter";
  if (kind === "starpathObjectCompare") return "Same or Different";
  if (kind === "starpathObjectMatch") return "Shape Match";
  if (kind === "starpathMapLocate") return "Star Map";
  if (kind === "starpathMapCreate") return "Map Creator";
  if (kind === "starpathShapeFeature") return "Shape Features";
  if (kind === "starpathMapRoute") return "Map Route";
  if (kind === "chanceSpinTally") return "Record the Tally";
  if (kind === "chanceAutoTally") return "Run the Experiment";
  if (kind === "chanceBuildFair") return "Fix It, Then Face Chanzia";
  if (kind === "chanceDependentDraw") return "Draw and Decide";
  if (kind === "chanceCompare") return "Compare the Tools";
  if (kind === "chancePredictCount") return "Predict and Spin";
  if (kind === "chanceDiceRace") return "Repair and Race";
  if (kind === "chanceScalePortal") return "Probability Portal";
  if (kind === "chanceFormMatch") return "Match the Forms";
  if (kind === "chanceProbabilityForge") return "Probability Forge";
  if (kind === "chanceSimulationLab") return "Simulation Lab";
  if (kind === "chanceModelDebugger") return "Machine Diagnostic";
  if (kind === "chanceMasterTrial") return "Master Trial";
  if (kind === "mcq") return "Multiple Choice";
  if (kind === "count") return "Number Input";
  if (kind === "order3") return "Ordering";
  if (kind === "audioPick") return "Audio Pick";
  if (kind === "numberHunt") return "Number Hunt";
  if (kind === "groupCountVisual") return "Visual Counting";
  return kind.replace(/([A-Z])/g, " $1").replace(/^./, (v) => v.toUpperCase());
}

function getPracticeTaskPrompt(task: PracticeTask) {
  return "prompt" in task && typeof task.prompt === "string" ? task.prompt : "";
}

function getPracticeTaskSpeechText(task: PracticeTask) {
  if ("speakText" in task && typeof task.speakText === "string" && task.speakText.trim()) {
    return task.speakText;
  }
  return level1Speech(task) || getPracticeTaskPrompt(task).replace(/_{2,}/g, "how many").replace(/\s*\((\w+) → (\w+)\)/, ", $1 to $2");
}

function getPracticeTaskCorrectAnswer(task: PracticeTask) {
  const level1 = level1Answer(task);
  if (level1) return level1;
  if (task.kind === "mcq") return task.answer ?? null;
  if (task.kind === "count") return String(task.count);
  if (task.kind === "order3") return task.direction === "ASC"
    ? [...task.numbers].sort((a, b) => a - b).join(", ")
    : [...task.numbers].sort((a, b) => b - a).join(", ");
  if (task.kind === "audioPick") return String(task.targetNumber);
  if (task.kind === "numberHunt") return String(task.targetNumber);
  if (task.kind === "groupCountVisual") return String(task.answer);
  if (task.kind === "groundMatch") return String(task.targetNumber);
  if (task.kind === "groundCollect") return String(task.targetNumber);
  if (task.kind === "groundBuild") return String(task.targetNumber);
  if (task.kind === "groundFlash") return String(task.targetNumber);
  if (task.kind === "groundGrowingCount") return String(task.targetNumber);
  if (task.kind === "groundHunt") return String(task.targetNumber);
  if (task.kind === "groundOrderTap") return String(task.targetNumber);
  if (task.kind === "groundSequence") return String(task.targetNumber);
  if (task.kind === "groundTapCount") return String(task.targetNumber);
  if (task.kind === "groundMoveCount") return String(task.targetNumber);
  if (task.kind === "groundFeed") return String(task.targetNumber);
  if (task.kind === "groundSoundCount") return String(task.targetNumber);
  if (task.kind === "starpathShapeMatch") return task.targetShape;
  if (task.kind === "starpathShapeCompare") return task.answer;
  if (task.kind === "starpathShapeSort") return `${task.shape} planet`;
  if (task.kind === "starpathShapeScene") return task.correctObjectId;
  if (task.kind === "starpathObjectShape") return task.targetShape;
  if (task.kind === "starpathShapeName") return task.shape;
  if (task.kind === "starpathShapeTapAll") return `every ${task.targetShape}`;
  if (task.kind === "starpathOddOneOut") {
    return task.options.find((option) => option.id === task.oddOptionId)?.shape ?? "the odd shape";
  }
  if (task.kind === "starpathCollectMission") {
    return task.requests.map((request) => `${request.count} ${request.shape}`).join(", ");
  }
  if (task.kind === "starpathFinishPicture") {
    return task.options.find((option) => option.id === task.correctOptionId)?.shape ?? "missing shape";
  }
  if (task.kind === "starpathShapeBuilder") return task.objectId;
  if (task.kind === "starpathBuildShapeIdentify") return task.targetShapes.join(", ");
  if (task.kind === "starpathBuildMatch") {
    return task.options.find((option) => option.id === task.correctOptionId)?.objectId ?? "matching build";
  }
  if (task.kind === "starpathSpaceMuseum") {
    return task.options.find((option) => option.id === task.correctOptionId)?.objectId ?? "museum picture";
  }
  if (task.kind === "starpathShapeDisguise") return task.shape;
  if (task.kind === "starpathShapeFaceOff") {
    return task.options.find((option) => option.id === task.correctOptionId)?.label ?? "comparison";
  }
  if (task.kind === "starpathMysteryShape") {
    const correctOption = task.options.find(
      (option) => option.id === task.correctOptionId
    );
    if (!correctOption) return "mystery shape";
    return task.mode === "label-repair"
      ? `${correctOption.shape} labelled ${correctOption.label}`
      : correctOption.label;
  }
  if (task.kind === "measurementCompare") {
    if (task.correctOptionId === POUR_SAME_ID && task.scene === "pour") return "They hold the same";
    return task.objects.find((item) => item.id === task.correctOptionId)?.label ?? task.correctOptionId;
  }
  if (task.kind === "measurePath") {
    if (task.scene === "estimateLonger") {
      return task.estimatePair?.find((item) => item.id === task.correctItemId)?.label ?? task.correctItemId ?? null;
    }
    if (typeof task.correctAnswer === "number") return `${task.correctAnswer} small blocks`;
    if (task.correctPathId) return task.correctPathId;
  }
  if (task.kind === "toolChoice") {
    if (task.correctToolId) {
      return task.tools?.find((item) => item.id === task.correctToolId)?.label ?? task.correctToolId;
    }
    if (task.correctReason) return task.correctReason;
    if (typeof task.correctCount === "number") return String(task.correctCount);
  }
  if (task.kind === "analogClock") {
    const option = task.options?.find((item) => item.id === task.correctOptionId);
    if (option) return option.label;
    if (task.targetMinute === 0) return `${task.targetHour} o'clock`;
    if (task.targetMinute === 30) return `Half past ${task.targetHour}`;
    if (task.targetMinute === 15) return `Quarter past ${task.targetHour}`;
    return `Quarter to ${task.targetHour === 12 ? 1 : task.targetHour + 1}`;
  }
  // Chance Hollow — reveal the real answer on a wrong attempt, across the realm.
  if (task.kind === "chanceScalePortal") {
    const pct = Math.round(task.targetValue * 100);
    const dec = String(Number(task.targetValue.toFixed(2)));
    return task.displayMode === "percent" ? `${pct}%` : task.displayMode === "decimal" ? dec : `${dec} (${pct}%)`;
  }
  if (task.kind === "chanceFormMatch") {
    const correct = task.options.filter((option) => option.correct).map((option) => option.label);
    return correct.length ? correct.join(" and ") : null;
  }
  if (task.kind === "chanceProbabilityForge") return `${task.targetWinning}/${task.total}`;
  if (task.kind === "chanceSimulationLab") {
    const first = task.stages[0] ?? 0;
    const expected = Math.round((first * task.winning) / task.total);
    return `${expected} ${task.targetName} in ${first} trials`;
  }
  if (task.kind === "chanceModelDebugger") {
    return task.machines.find((machine) => machine.id === task.answerId)?.title ?? null;
  }
  if (task.kind === "chanceMasterTrial") {
    const probability = task.targetWinning / task.total;
    const expected = Math.round(task.trials * probability);
    return `${Math.round(probability * 100)}% chance — about ${expected} wins in ${task.trials} trials`;
  }
  if (task.kind === "chanceDiceRace") {
    return task.choices.find((choice) => choice.id === task.answerId)?.label ?? null;
  }
  if (task.kind === "chancePredictCount") {
    const targetCount = task.wedges.filter((wedge) => wedge === task.targetKey).length;
    const expected = Math.round((task.spins * targetCount) / Math.max(1, task.wedges.length));
    return `about ${expected} of ${task.spins} spins`;
  }
  if (task.kind === "chanceCompare") return task.answer ?? null;
  if (task.kind === "chanceDependentDraw") return task.answer ?? null;
  const genericTask = task as Record<string, unknown>;
  for (const key of ["correctAnswer", "answer", "correctOption", "correctLabel", "correctReason", "targetNumber", "targetDeg"]) {
    const value = genericTask[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return key === "targetDeg" ? `${value}°` : String(value);
    }
  }
  return null;
}

const GENERIC_WRONG_EXPLANATION = "Look at the clue in the question, then try again.";

function getPracticeTaskWrongExplanation(task: PracticeTask) {
  if ("feedback" in task && task.feedback && typeof task.feedback === "object" && "wrong" in task.feedback) {
    const wrong = task.feedback.wrong;
    if (typeof wrong === "string" && wrong.trim()) return wrong;
  }
  switch (task.kind) {
    case "chanceScalePortal":
      return "Read the chance, then slide the marker to that exact spot on the scale.";
    case "chanceFormMatch":
      return "Two cards name the same chance as the fraction — its decimal and its percentage.";
    case "chanceProbabilityForge":
      return "Add or remove parts until the winning share matches the target chance.";
    case "chanceSimulationLab":
      return "Expected count = chance × number of trials, rounded to a whole number.";
    case "chanceModelDebugger":
      return "A fair model gives every outcome its correct share — check each machine's parts.";
    case "chanceMasterTrial":
      return "Turn the fraction into a percentage, then multiply the chance by the trials for the expected wins.";
    case "chanceDiceRace":
      return "Group the outcomes so each player's rules cover the same total chance.";
    case "chancePredictCount":
      return "Expected wins = the target's chance × the number of spins.";
    case "chanceAutoTally":
      return "Read the tally you built — the answer is whatever the results actually show.";
    case "chanceDependentDraw":
      return "Putting the counter back keeps the chances the same; keeping it changes what is left in the bag.";
    default:
      break;
  }
  return GENERIC_WRONG_EXPLANATION;
}

function normalizeScalar(value: unknown): Scalar | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value === null) return null;
  return undefined;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableSerialize(entry)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries
      .map(([key, entry]) => `${key}:${stableSerialize(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function buildPracticeTaskRepeatKey(task: PracticeTask) {
  const keyData: Record<string, unknown> = { kind: task.kind };
  for (const [key, rawValue] of Object.entries(task as Record<string, unknown>)) {
    if (
      key === "feedback" ||
      key === "introPrompt" ||
      key === "speakText" ||
      key === "difficulty"
    ) {
      continue;
    }
    if (key === "prompt") {
      const promptValue = normalizeScalar(rawValue);
      if (promptValue !== undefined) keyData.prompt = promptValue;
      continue;
    }
    if (key === "config") {
      continue;
    }
    const scalarValue = normalizeScalar(rawValue);
    if (scalarValue !== undefined) {
      keyData[key] = scalarValue;
      continue;
    }
    if (Array.isArray(rawValue)) {
      keyData[key] = rawValue;
      continue;
    }
    if (rawValue && typeof rawValue === "object") {
      keyData[key] = rawValue;
    }
  }
  return stableSerialize(keyData);
}

function buildPracticeTaskTargetKey(task: PracticeTask) {
  const targetFields = [
    "targetNumber",
    "target",
    "count",
    "answer",
    "total",
    "start",
    "shownNumeral",
    "shownQuantity",
  ] as const;
  const parts: string[] = [task.kind];
  const scene = (task as Record<string, unknown>).scene;
  if (typeof scene === "string" && scene.trim()) {
    parts.push(`scene:${scene}`);
  }
  for (const field of targetFields) {
    const value = (task as Record<string, unknown>)[field];
    if (typeof value === "number") {
      parts.push(`${field}:${value}`);
    }
  }
  if (task.kind === "order3") {
    parts.push(`numbers:${[...task.numbers].sort((a, b) => a - b).join("-")}`);
    parts.push(`direction:${task.direction}`);
  }
  if (task.kind === "groundSequence") {
    parts.push(`sequence:${task.sequence.join("-")}`);
  }
  return parts.join("|");
}

type LiveLessonContext = {
  level: string;
  strand: string;
  week: number;
  lessonId: string;
  lessonTitle: string;
};

export type PracticeTaskTransition = {
  key: string;
  eyebrow: string;
  title: string;
  description: string;
};

export type LessonExperienceCopy = {
  reflectionTitle?: string;
  reflectionPrompt?: string;
  reflectionOptions?: string[];
  completionEyebrow?: string;
  completionTitle?: string;
  completionMessage?: string;
  exitLabel?: string;
};

type GroundFeedbackTask = Extract<
  PracticeTask,
  { feedback?: { correct: string; wrong: string } }
>;

function Dots({ count }: { count: number }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-card p-4">
      <div className="flex flex-wrap gap-2 justify-center">
        {Array.from({ length: count }).map((_, i) => (
          <span
            key={i}
            className="inline-block h-6 w-6 rounded-full border border-gray-300 bg-gray-50"
          />
        ))}
      </div>
    </div>
  );
}

export function PracticeRunner({
  minutes = 9,
  getTask,
  onComplete,
  lessonTitle,
  completionMode = "question_or_time",
  scoreCap = DEFAULT_LESSON_SCORE_TARGET,
  renderCompletionCard,
  onPerformanceSummary,
  liveContext,
  realmId,
  levelNumber,
  practisedSkills,
  nextUpLabel,
  brainBreakFrequency = "normal",
  getTaskTransition,
  taskTransitionComponent: TaskTransitionComponent,
  showResultsAfterReflection = false,
  experienceCopy,
  showCoachReview = true,
  showMistakeReview = true,
  activityNoun = "Question",
  lessonHelp,
}: {
  minutes?: number;
  getTask: (ctx?: {
    secondsLeft: number;
    totalSeconds: number;
    elapsedSeconds: number;
    difficulty: Difficulty;
  }) => PracticeTask;
  onComplete: () => void;
  lessonTitle?: string;
  completionMode?: "question_or_time" | "time_only";
  scoreCap?: number;
  renderCompletionCard?: (summary: LessonPerformanceSummary) => ReactNode;
  onPerformanceSummary?: (summary: LessonPerformanceSummary) => void;
  liveContext?: LiveLessonContext;
  realmId?: string;
  levelNumber?: number;
  practisedSkills?: string[];
  nextUpLabel?: string;
  brainBreakFrequency?: BrainBreakFrequency;
  getTaskTransition?: (task: PracticeTask) => PracticeTaskTransition | null;
  taskTransitionComponent?: ComponentType<{
    transition: PracticeTaskTransition;
    onBegin: () => void;
  }>;
  showResultsAfterReflection?: boolean;
  experienceCopy?: LessonExperienceCopy;
  showCoachReview?: boolean;
  showMistakeReview?: boolean;
  activityNoun?: string;
  lessonHelp?: ReactNode;
}) {
  const isMeasurement = realmId === "measurement";
  const isStarpath = realmId === "space";
  const isStatistics = realmId === "statistics";
  const isChance = realmId === "chance";
  const isNumberNexus = !isMeasurement && !isStarpath && !isStatistics && !isChance;
  const isStructuredRealm = isMeasurement || isStarpath || isStatistics || isChance;
  const primaryActionClass = isMeasurement
    ? "bg-[#8a6422] hover:bg-[#a2732e]"
    : isStarpath
      ? "bg-violet-700 hover:bg-violet-600"
      : isStatistics
        ? "bg-[#c74f4b] hover:bg-[#a93f3c]"
        : isChance
          ? "bg-gradient-to-r from-rose-600 via-pink-500 to-amber-400 shadow-[0_12px_28px_rgba(251,113,133,0.24)] hover:brightness-110"
          : "bg-teal-700 hover:bg-teal-600";
  const totalSeconds = minutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const completedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scoredThisTurnRef = useRef(false);
  const advancingTaskRef = useRef(false);

  // ── Brain breaks (teacher-configurable frequency → 0/1/2 mid-lesson breaks) ──
  const [brainBreak, setBrainBreak] = useState<BrainBreakPick | null>(null);
  const [brainBreakKey, setBrainBreakKey] = useState<string | null>(null);
  const brainBreakSchedule = useMemo(
    () => getBrainBreakSchedule(levelNumber, brainBreakFrequency),
    [levelNumber, brainBreakFrequency]
  );
  const nextBreakIdxRef = useRef(0);
  const lastBreakIdRef = useRef<BreakId | null>(null);
  const brainBreakActiveRef = useRef(false);

  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [comboCount, setComboCount] = useState(0);
  const [coachDone, setCoachDone] = useState(false);
  const [reflectionDone, setReflectionDone] = useState(false);
  const [lessonMistakeReviewDone, setLessonMistakeReviewDone] = useState(false);
  const [showLessonMistakeReview, setShowLessonMistakeReview] = useState(false);
  const [lessonMistakes, setLessonMistakes] = useState<MistakeReviewItem[]>([]);
  const [attemptLog, setAttemptLog] = useState<
    Array<{ topicLabel: string; correct: boolean; timeSpentSeconds: number }>
  >([]);
  const questionStartedAtElapsedRef = useRef(0);
  const questionsAnsweredRef = useRef(0);
  const correctAnswersRef = useRef(0);
  const bestChainRef = useRef(0);

  // ── Lesson save & resume ──
  const resumeLessonKey = liveContext?.lessonId ?? null;
  const [showLessonResume, setShowLessonResume] = useState(false);
  const resumeResolvedRef = useRef(false);
  const showLessonResumeRef = useRef(false);

  function makeCtx() {
    const elapsed = totalSeconds - secondsLeft;
    const difficulty = getDifficultyFromTime(elapsed);
    return { secondsLeft, totalSeconds, elapsedSeconds: elapsed, difficulty };
  }

  const recentTaskKeysRef = useRef<string[]>([]);
  const recentTargetKeysRef = useRef<string[]>([]);

  const generateLessonTask = useCallback((ctx: {
    secondsLeft: number;
    totalSeconds: number;
    elapsedSeconds: number;
    difficulty: Difficulty;
  }) => {
    let fallbackTask: PracticeTask | null = null;
    for (let attempt = 0; attempt < NEXT_TASK_REROLLS; attempt += 1) {
      const candidate = getTask(ctx);
      if (!isPracticeTaskSafe(candidate)) {
        continue;
      }
      candidate.difficulty = ctx.difficulty;
      const repeatKey = buildPracticeTaskRepeatKey(candidate);
      const targetKey = buildPracticeTaskTargetKey(candidate);
      if (!fallbackTask) fallbackTask = candidate;
      const repeatedTask = recentTaskKeysRef.current.includes(repeatKey);
      const repeatedTarget = recentTargetKeysRef.current.includes(targetKey);
      if (repeatedTask || repeatedTarget) {
        continue;
      }
      return candidate;
    }
    const emergency = fallbackTask ?? getTask(ctx);
    return isPracticeTaskSafe(emergency) ? emergency : null;
  }, [getTask]);

  // The initializer intentionally seeds the repetition refs before first paint.
  // eslint-disable-next-line react-hooks/refs
  const [task, setTask] = useState<PracticeTask>(() => {
    const ctx = { secondsLeft: totalSeconds, totalSeconds, elapsedSeconds: 0, difficulty: "easy" as Difficulty };
    const initialTask = generateLessonTask(ctx);
    const safeTask = initialTask ?? getTask(ctx);
    safeTask.difficulty = ctx.difficulty;
    return safeTask;
  });
  // Ground runs on levelNumber 1, but Level 1's guides are far too hard for it.
  const isGroundLesson = /^y0-/.test(liveContext?.lessonId ?? "");
  const groundGuide = isGroundLesson ? getGroundGuide(realmId ?? "number", liveContext?.week, lessonNumberFromId(liveContext?.lessonId)) : null;
  // Small children should not have to scroll past the page header to reach each new question.
  const groundStageRef = useRef<HTMLDivElement | null>(null);
  const attachGroundStage = useCallback((node: HTMLDivElement | null) => {
    groundStageRef.current = node;
    if (node && /^y0-/.test(liveContext?.lessonId ?? "")) requestAnimationFrame(() => node.scrollIntoView({ block: "start" }));
  }, [liveContext?.lessonId]);
  const lowerGuide = isGroundLesson ? null : getLowerLessonGuide(realmId ?? "number", levelNumber, liveContext?.week, lessonNumberFromId(liveContext?.lessonId));
  const [nativeGuide] = useState(() => levelNumber && levelNumber >= 1 && levelNumber <= 6 && isNativeLessonIntro(task) ? task : null);
  useEffect(() => {
    if (isGroundLesson) requestAnimationFrame(() => groundStageRef.current?.scrollIntoView({ block: "start" }));
  }, [isGroundLesson, task]);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpOpenRef = useRef(false);
  const closeHelp = () => { helpOpenRef.current = false; setHelpOpen(false); };
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const pauseLessonClockRef = useRef(false);
  const [isAdvancingTask, setIsAdvancingTask] = useState(false);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [pendingTaskTransition, setPendingTaskTransition] = useState<{
    task: PracticeTask;
    transition: PracticeTaskTransition;
  } | null>(null);
  const [awaitingWrongNext, setAwaitingWrongNext] = useState(false);
  // A step inside a multi-step activity: only the finished activity needs Next Question.
  const [softCorrect, setSoftCorrect] = useState(false);
  const [currentWrongFeedback, setCurrentWrongFeedback] = useState<MistakeReviewItem | null>(null);
  // What the child actually picked or built (an option id, a number or a label), for the replay.
  const [wrongPick, setWrongPick] = useState<string | number | null>(null);
  const [typed, setTyped] = useState("");
  const [hasPlayed, setHasPlayed] = useState(false);
  const [taskNonce, setTaskNonce] = useState(0);
  const elapsedSeconds = totalSeconds - secondsLeft;
  const finished = secondsLeft <= 0;
  const { autoReadEnabled } = useAutoReadSetting();
  const speechInteractionReady = useSpeechInteractionReady();
  const lastAutoReadTaskKeyRef = useRef<string | null>(null);
  // Ground students may not read yet, so their questions are always spoken.
  const alwaysSpeak = /^(y0-|ground-space-)/.test(liveContext?.lessonId ?? "");
  const isLevel1Lesson = /^y[12]-/.test(liveContext?.lessonId ?? "");
  // Level 3 Statistics shares the bright graphs; the look is scoped by its own attribute.
  const brightPlots = isLevel1Lesson || (isStatistics && (levelNumber ?? 0) >= 3 && (levelNumber ?? 0) <= 6);
  const autoReadPrompt = getPracticeTaskSpeechText(task);
  const skipJump = skipJumpPlan(task);
  // Level 3 Chance Hollow Weeks 1-2: the event cards go on the chance line before the answer.
  const chanceLine = isChance && task.kind === "mcq" ? chanceLinePlan(liveContext?.lessonId, task) : null;
  const [chanceLineReady, setChanceLineReady] = useState(-1);
  const chanceAsleep = chanceLine?.mode === "place" && chanceLineReady !== taskNonce;
  // Level 5 Week 3 Lesson 1: tap the dice-grid cells that make the total, then type how many.
  const diceTap = isChance && task.kind === "mcq" ? diceTapPlan(liveContext?.lessonId, task as McqTask) : null;
  // Levels 4-5: counts and relative-frequency fractions are typed, not picked.
  const chanceTyped = isChance && task.kind === "mcq" && !chanceLine && !diceTap ? chanceTypedKind(liveContext?.lessonId, task as McqTask) : null;
  const isIntroTask = isStructuredRealm && isNativeLessonIntro(task);
  const lessonStage: MeasurelandsLessonStage = transitionError
    ? "transition_error"
    : isIntroTask
      ? "intro"
      : status === "correct"
        ? "feedback_correct"
        : status === "wrong"
          ? "feedback_incorrect"
          : "activity";

  const safeQuestionsAnswered = Math.max(0, questionsAnswered);
  const safeCorrectAnswers = Math.max(0, correctAnswers);
  const cappedCorrectAnswers = clampNumber(correctAnswers, 0, scoreCap);
  const isTimeOnlySession = completionMode === "time_only";
  const elapsedWholeMinutes = Math.min(minutes, Math.floor(elapsedSeconds / 60));
  const hudXPMode = isTimeOnlySession ? "progress" : "xp";
  const hudXPValue = isTimeOnlySession ? elapsedWholeMinutes : undefined;
  const hudXPMax = isTimeOnlySession ? minutes : undefined;
  const hudXPLabel = isTimeOnlySession ? `${elapsedWholeMinutes} / ${minutes} MIN` : undefined;
  const hudXPRightLabel = isTimeOnlySession
    ? (isMeasurement ? "Explorer Progress" : isStarpath ? "Mission Progress" : isStatistics ? "Investigation Progress" : "Session Progress")
    : undefined;
  const accuracy =
    safeQuestionsAnswered > 0
      ? Math.round((safeCorrectAnswers / safeQuestionsAnswered) * 100)
      : 0;
  const summary = useMemo<LessonPerformanceSummary>(() => {
    const topicMap = new Map<string, { label: string; correct: number; total: number; accuracy: number; timeSpentSeconds: number }>();
    for (const attempt of attemptLog) {
      const current = topicMap.get(attempt.topicLabel) ?? {
        label: attempt.topicLabel,
        correct: 0,
        total: 0,
        accuracy: 0,
        timeSpentSeconds: 0,
      };
      current.total += 1;
      current.timeSpentSeconds += attempt.timeSpentSeconds;
      if (attempt.correct) current.correct += 1;
      current.accuracy = current.total > 0 ? Math.round((current.correct / current.total) * 100) : 0;
      topicMap.set(attempt.topicLabel, current);
    }
    const topicSummaries = Array.from(topicMap.values()).sort((left, right) => right.total - left.total);
    const strengths = [...topicSummaries].filter((item) => item.accuracy >= 75).slice(0, 3);
    const areasToImprove = [...topicSummaries]
      .filter((item) => item.accuracy < 75)
      .sort((left, right) => left.accuracy - right.accuracy)
      .slice(0, 3);
    const struggledQuestionTypes = [...topicSummaries]
      .filter((item) => item.accuracy < 75)
      .map((item) => item.label)
      .slice(0, 4);

    return {
      lessonTitle: lessonTitle ?? "Practice Session",
      questionsAnswered: safeQuestionsAnswered,
      correctAnswers: safeCorrectAnswers,
      accuracy,
      timeSpentSeconds: Math.max(0, totalSeconds - Math.max(0, secondsLeft)),
      bestChain: 0,
      topicSummaries,
      strengths,
      areasToImprove,
      struggledQuestionTypes,
    };
  }, [accuracy, attemptLog, lessonTitle, safeCorrectAnswers, safeQuestionsAnswered, secondsLeft, totalSeconds]);
  const emittedSummaryRef = useRef(false);

  function clearPendingTimeout() {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  useEffect(() => {
    pauseLessonClockRef.current =
      isIntroTask || Boolean(transitionError) || Boolean(pendingTaskTransition);
  }, [isIntroTask, pendingTaskTransition, transitionError]);

  useEffect(() => {
    const t = setInterval(
      () =>
        setSecondsLeft((s) =>
          brainBreakActiveRef.current || showLessonResumeRef.current || helpOpenRef.current || pauseLessonClockRef.current ? s : s - 1
        ),
      1000
    );
    return () => {
      clearInterval(t);
      clearPendingTimeout();
    };
  }, []);

  // Track the best combo chain reached (for the reflection screen).
  useEffect(() => {
    if (comboCount > bestChainRef.current) bestChainRef.current = comboCount;
  }, [comboCount]);

  // ── Resume gate: load a saved snapshot once and offer to continue ──
  useEffect(() => {
    if (!resumeLessonKey) {
      resumeResolvedRef.current = true;
      return;
    }
    const snap = loadLessonResume(resumeLessonKey);
    if (lessonResumeHasProgress(snap)) {
      setShowLessonResume(true);
      showLessonResumeRef.current = true;
    } else {
      resumeResolvedRef.current = true;
    }
  }, [resumeLessonKey]);

  function resumeLesson() {
    const snap = resumeLessonKey ? loadLessonResume(resumeLessonKey) : null;
    if (snap) {
      setSecondsLeft(snap.secondsLeft);
      setQuestionsAnswered(snap.questionsAnswered);
      questionsAnsweredRef.current = snap.questionsAnswered;
      setCorrectAnswers(snap.correctAnswers);
      correctAnswersRef.current = snap.correctAnswers;
      setComboCount(snap.comboCount);
      setLessonMistakes(snap.lessonMistakes ?? []);
      setAttemptLog(snap.attemptLog ?? []);
      bestChainRef.current = Math.max(bestChainRef.current, snap.comboCount);
      // Don't replay brain breaks the student already passed before exiting.
      nextBreakIdxRef.current = brainBreakSchedule.filter((t) => snap.secondsLeft <= t).length;
    }
    setShowLessonResume(false);
    showLessonResumeRef.current = false;
    resumeResolvedRef.current = true;
  }

  function restartLesson() {
    if (resumeLessonKey) clearLessonResume(resumeLessonKey);
    setLessonMistakes([]);
    setAttemptLog([]);
    setLessonMistakeReviewDone(false);
    setShowLessonMistakeReview(false);
    setAwaitingWrongNext(false);
    setCurrentWrongFeedback(null);
    setShowLessonResume(false);
    showLessonResumeRef.current = false;
    resumeResolvedRef.current = true;
  }

  // Auto-save a snapshot as the clock ticks (after the resume gate resolves).
  useEffect(() => {
    if (!resumeLessonKey || !resumeResolvedRef.current || finished) return;
    if (brainBreakActiveRef.current) return;
    saveLessonResume({
      lessonKey: resumeLessonKey,
      secondsLeft,
      questionsAnswered,
      correctAnswers,
      comboCount,
      lessonMistakes,
      attemptLog,
      updatedAt: Date.now(),
    });
  }, [resumeLessonKey, secondsLeft, finished, questionsAnswered, correctAnswers, comboCount, lessonMistakes, attemptLog]);

  // Brain breaks fire at the scheduled seconds-left thresholds (count + timing
  // come from the teacher-set frequency × level). Each pauses the clock and uses
  // a different break from the last.
  useEffect(() => {
    if (finished || brainBreakActiveRef.current) return;
    const idx = nextBreakIdxRef.current;
    if (idx >= brainBreakSchedule.length) return;
    const threshold = brainBreakSchedule[idx]!;
    if (secondsLeft <= threshold && secondsLeft > 0) {
      nextBreakIdxRef.current = idx + 1;
      brainBreakActiveRef.current = true;
      const pick = pickBrainBreak(levelNumber ?? 1, { after: lastBreakIdRef.current });
      lastBreakIdRef.current = pick.id;
      const keyBase = resumeLessonKey ?? (lessonTitle ?? "session").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);
      setBrainBreakKey(`bb:${levelNumber ?? 0}:${keyBase}:${idx}`);
      setBrainBreak(pick);
    }
  }, [secondsLeft, finished, levelNumber, brainBreakSchedule, lessonTitle, resumeLessonKey]);

  useEffect(() => {
    if (!finished || emittedSummaryRef.current) return;
    emittedSummaryRef.current = true;
    onPerformanceSummary?.(summary);
  }, [finished, onPerformanceSummary, summary]);

  useEffect(() => {
    if (finished && !completedRef.current) {
      completedRef.current = true;
      if (resumeLessonKey) clearLessonResume(resumeLessonKey);
      onComplete();
    }
  }, [finished, onComplete, resumeLessonKey]);

  useEffect(() => {
    if (helpOpen || task.kind !== "numberHunt") return;
    if (!speechInteractionReady) return;
    void speak(String(task.targetNumber), undefined, "auto");
  }, [helpOpen, speechInteractionReady, task]);

  const buildProgressMeta = useCallback((questionNumber: number) => {
    if (completionMode === "time_only") {
      return {
        progressPercent: Math.round((elapsedSeconds / totalSeconds) * 100),
        progressLabel: `Mini-game ${questionNumber}`,
      };
    }
    return {
      progressPercent: Math.round((elapsedSeconds / totalSeconds) * 100),
      progressLabel: `${activityNoun} ${questionNumber}`,
    };
  }, [activityNoun, completionMode, elapsedSeconds, totalSeconds]);

  useEffect(() => {
    if (helpOpen || (!autoReadEnabled && !alwaysSpeak) || !speechInteractionReady) return;
    if (!autoReadPrompt) return;

    const currentTaskKey = `${task.kind}:${taskNonce}:${autoReadPrompt}`;
    if (lastAutoReadTaskKeyRef.current === currentTaskKey) return;

    lastAutoReadTaskKeyRef.current = currentTaskKey;
    void speak(autoReadPrompt, undefined, "auto");
  }, [helpOpen, autoReadEnabled, alwaysSpeak, autoReadPrompt, speechInteractionReady, task.kind, taskNonce]);

  const correctOrder = useMemo(() => {
    if (task.kind !== "order3") return [];
    const sorted = [...task.numbers].sort((a: number, b: number) => a - b);
    return task.direction === "ASC" ? sorted : sorted.reverse();
  }, [task]);

  useEffect(() => {
    if (!liveContext) return;
    const prompt = getPracticeTaskPrompt(task);
    const questionNumber = questionsAnsweredRef.current + 1;
    const progressMeta = buildProgressMeta(questionNumber);
    if (questionNumber === 1) {
      void trackLiveLearningEvent({
        eventType: "activity_started",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId: task.kind,
        activityLabel: formatPracticeTopicLabel(task.kind),
        questionId: `${liveContext.lessonId}-q${questionNumber}`,
        questionText: prompt,
        questionType: task.kind,
        progressPercent: progressMeta.progressPercent,
        progressLabel: progressMeta.progressLabel,
        skillTag: task.kind,
      });
    }
    void trackLiveLearningEvent({
      eventType: "question_loaded",
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      activityId: task.kind,
      activityLabel: formatPracticeTopicLabel(task.kind),
      questionId: `${liveContext.lessonId}-q${questionNumber}`,
      questionText: prompt,
      questionType: task.kind,
      progressPercent: progressMeta.progressPercent,
      progressLabel: progressMeta.progressLabel,
      skillTag: task.kind,
    });
    scheduleIdleLiveEvent({
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      activityId: task.kind,
      activityLabel: formatPracticeTopicLabel(task.kind),
      questionId: `${liveContext.lessonId}-q${questionNumber}`,
      questionText: prompt,
      questionType: task.kind,
      progressPercent: progressMeta.progressPercent,
      progressLabel: progressMeta.progressLabel,
      skillTag: task.kind,
    });
    return () => {
      clearIdleLiveEventTimer();
    };
  }, [buildProgressMeta, completionMode, elapsedSeconds, liveContext, task, taskNonce, totalSeconds]);

  function nextTask() {
    if (finished || advancingTaskRef.current) return;
    advancingTaskRef.current = true;
    setIsAdvancingTask(true);
    const currentRepeatKey = buildPracticeTaskRepeatKey(task);
    const currentTargetKey = buildPracticeTaskTargetKey(task);
    recentTaskKeysRef.current = [currentRepeatKey, ...recentTaskKeysRef.current].slice(0, RECENT_TASK_WINDOW);
    recentTargetKeysRef.current = [currentTargetKey, ...recentTargetKeysRef.current].slice(0, RECENT_TASK_WINDOW);

    const ctx = makeCtx();
    const generated = generateLessonTask(ctx);
    if (!generated) {
      console.error("[MeasurelandsLesson] Next challenge generation failed", {
        stage: lessonStage,
        taskKind: task.kind,
        lessonId: liveContext?.lessonId ?? resumeLessonKey,
        level: liveContext?.level,
        week: liveContext?.week,
      });
      setTransitionError("The next challenge did not load. Please try again.");
      advancingTaskRef.current = false;
      setIsAdvancingTask(false);
      return;
    }
    generated.difficulty = ctx.difficulty;
    const currentTransition = getTaskTransition?.(task) ?? null;
    const generatedTransition = getTaskTransition?.(generated) ?? null;
    setTransitionError(null);
    setStatus("idle");
    setAwaitingWrongNext(false);
    setCurrentWrongFeedback(null);
    setTyped("");
    setHasPlayed(false);
    scoredThisTurnRef.current = false;
    if (generatedTransition && generatedTransition.key !== currentTransition?.key) {
      pauseLessonClockRef.current = true;
      setPendingTaskTransition({ task: generated, transition: generatedTransition });
      advancingTaskRef.current = false;
      setIsAdvancingTask(false);
      return;
    }
    setTask(generated);
    setTaskNonce((n) => n + 1);
    questionStartedAtElapsedRef.current = totalSeconds - secondsLeft;
  }

  function beginPendingTask() {
    if (!pendingTaskTransition) return;
    pauseLessonClockRef.current = false;
    setTask(pendingTaskTransition.task);
    setPendingTaskTransition(null);
    setTaskNonce((n) => n + 1);
    questionStartedAtElapsedRef.current = totalSeconds - secondsLeft;
  }

  useEffect(() => {
    advancingTaskRef.current = false;
    setIsAdvancingTask(false);
  }, [taskNonce]);

  function advanceIntro() {
    if (!isIntroTask || status !== "idle" || scoredThisTurnRef.current) return;
    clearPendingTimeout();
    nextTask();
  }

  function continueAfterCorrect() {
    if (status !== "correct") return;
    clearPendingTimeout();
    nextTask();
  }

  function continueAfterWrong() {
    clearPendingTimeout();
    setAwaitingWrongNext(false);
    setCurrentWrongFeedback(null);
    nextTask();
  }

  function bumpSessionCounters(wasCorrect: boolean) {
    const nextQuestionsAnswered = questionsAnsweredRef.current + 1;
    questionsAnsweredRef.current = nextQuestionsAnswered;
    setQuestionsAnswered(nextQuestionsAnswered);

    if (wasCorrect) {
      const nextCorrectAnswers = correctAnswersRef.current + 1;
      correctAnswersRef.current = nextCorrectAnswers;
      setCorrectAnswers(nextCorrectAnswers);
      setComboCount((current) => current + 1);
    }

    return nextQuestionsAnswered;
  }

  function markWrong(studentAnswer?: string | number | null, correctAnswerOverride?: string | null) {
    if (finished || status !== "idle" || scoredThisTurnRef.current) return;
    scoredThisTurnRef.current = true;
    const topicLabel = formatPracticeTopicLabel(task.kind);
    const questionNumber = questionsAnsweredRef.current + 1;
    // Cards whose correct answer only exists at runtime (e.g. a tally built from
    // random rolls) pass it in; otherwise derive it from the task definition.
    const resolvedCorrectAnswer =
      correctAnswerOverride != null && String(correctAnswerOverride).trim()
        ? String(correctAnswerOverride)
        : getPracticeTaskCorrectAnswer(task);
    const mistake: MistakeReviewItem = {
      id: `${resumeLessonKey ?? "lesson"}-mistake-${questionNumber}`,
      questionNumber,
      prompt: getPracticeTaskPrompt(task) || topicLabel,
      studentAnswer:
        studentAnswer === undefined || studentAnswer === null || studentAnswer === ""
          ? "Incorrect attempt"
          : chosenOptionLabel(task, String(studentAnswer)),
      correctAnswer: resolvedCorrectAnswer,
      explanation: getPracticeTaskWrongExplanation(task),
      taskId: `${resumeLessonKey ?? "lesson"}-q${questionNumber}`,
      taskData: task,
      week: liveContext?.week ?? null,
      lessonTitle: liveContext?.lessonTitle ?? lessonTitle ?? null,
      skillLabel: topicLabel,
    };
    setLessonMistakes((current) => [...current, mistake]);
    setCurrentWrongFeedback(mistake);
    setWrongPick(studentAnswer ?? null);
    setAwaitingWrongNext(true);
    setAttemptLog((current) => [
      ...current,
      {
        topicLabel,
        correct: false,
        timeSpentSeconds: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
      },
    ]);
    setStatus("wrong");
    if (liveContext) {
      const progressMeta = buildProgressMeta(questionNumber);
      void trackLiveLearningEvent({
        eventType: "answer_incorrect",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId: task.kind,
        activityLabel: formatPracticeTopicLabel(task.kind),
        questionId: `${liveContext.lessonId}-q${questionNumber}`,
        questionText: getPracticeTaskPrompt(task),
        questionType: task.kind,
        correctAnswer: resolvedCorrectAnswer,
        isCorrect: false,
        timeOnQuestion: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
        attemptNumber: 1,
        progressPercent: progressMeta.progressPercent,
        progressLabel: progressMeta.progressLabel,
        skillTag: task.kind,
      });
    }
    bumpSessionCounters(false);
    setComboCount(0);
    clearPendingTimeout();
  }

  function markCorrect() {
    if (finished || status !== "idle" || scoredThisTurnRef.current) return;
    scoredThisTurnRef.current = true;
    const topicLabel = formatPracticeTopicLabel(task.kind);
    setAttemptLog((current) => [
      ...current,
      {
        topicLabel,
        correct: true,
        timeSpentSeconds: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
      },
    ]);
    setStatus("correct");
    if (liveContext) {
      const questionNumber = questionsAnsweredRef.current + 1;
      const progressMeta = buildProgressMeta(questionNumber);
      void trackLiveLearningEvent({
        eventType: "answer_correct",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId: task.kind,
        activityLabel: formatPracticeTopicLabel(task.kind),
        questionId: `${liveContext.lessonId}-q${questionNumber}`,
        questionText: getPracticeTaskPrompt(task),
        questionType: task.kind,
        correctAnswer: getPracticeTaskCorrectAnswer(task),
        isCorrect: true,
        timeOnQuestion: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
        attemptNumber: 1,
        progressPercent: progressMeta.progressPercent,
        progressLabel: progressMeta.progressLabel,
        skillTag: task.kind,
      });
    }
    bumpSessionCounters(true);
    clearPendingTimeout();
  }

  function markCorrectSoft() {
    if (finished || status !== "idle" || scoredThisTurnRef.current) return;
    setStatus("correct");
    setSoftCorrect(true);
    clearPendingTimeout();
    timeoutRef.current = setTimeout(() => { setSoftCorrect(false); setStatus("idle"); }, 500);
  }

  const callbacks = { markCorrect, markCorrectSoft, markWrong, advanceIntro };

  function check() {
    if (task.kind === "mcq") return;
    if (task.kind === "count") {
      const n = Number(typed);
      if (!Number.isFinite(n)) return markWrong(typed);
      return n === task.count ? markCorrect() : markWrong(typed);
    }
  }

  const isBuiltinKind = taskNeedsPagePrompt(task.kind);

  const hasGroundFeedback =
    task.kind === "measurementCompare" ||
    task.kind === "measurePath" ||
    task.kind === "measureValidity" ||
    task.kind === "massMeasure" ||
    task.kind === "capacityMeasure" ||
    task.kind === "durationUnit" ||
    task.kind === "weekCycle" ||
    task.kind === "calendarFind" ||
    task.kind === "routineSequence" ||
    task.kind === "balanceScale" ||
    task.kind === "analogClock" ||
    task.kind === "groundMatch" ||
    task.kind === "groundCollect" ||
    task.kind === "groundBuild" ||
    task.kind === "groundFlash" ||
    task.kind === "groundGrowingCount" ||
    task.kind === "groundHunt" ||
    task.kind === "groundOrderTap" ||
    task.kind === "groundSequence" ||
    task.kind === "groundTapCount" ||
    task.kind === "groundMoveCount" ||
    task.kind === "groundFeed" ||
    task.kind === "groundSoundCount" ||
    task.kind === "starpathShapeMatch" ||
    task.kind === "starpathShapeCompare" ||
    task.kind === "starpathShapeSort" ||
    task.kind === "starpathShapeScene" ||
    task.kind === "starpathObjectShape" ||
    task.kind === "starpathShapeName" ||
    task.kind === "starpathShapeTapAll" ||
    task.kind === "starpathOddOneOut" ||
    task.kind === "starpathCollectMission" ||
    task.kind === "starpathFinishPicture" ||
    task.kind === "starpathShapeBuilder" ||
    task.kind === "starpathBuildShapeIdentify" ||
    task.kind === "starpathBuildMatch" ||
    task.kind === "starpathSpaceMuseum" ||
    task.kind === "starpathShapeDisguise" ||
    task.kind === "starpathShapeFaceOff" ||
    task.kind === "starpathMysteryShape";
  const hasStatisticaFeedback =
    task.kind === "statisticaSort" ||
    task.kind === "statisticaTally" ||
    task.kind === "statisticaGraph";
  const hint =
    hasStatisticaFeedback
      ? status === "correct"
        ? ((task as GroundFeedbackTask).feedback?.correct ?? null)
        : ((task as GroundFeedbackTask).feedback?.wrong ?? null)
      : hasGroundFeedback
      ? status === "wrong"
        ? ((task as GroundFeedbackTask).feedback?.wrong ?? null)
        : ((task as GroundFeedbackTask).feedback?.correct ?? null)
      : task.kind === "mcq"
        ? status === "wrong"
          ? ((task as McqTask).feedback?.wrong ?? null)
          : ((task as McqTask).feedback?.correct ?? null)
        : null;
  const statusMessage =
    status === "correct"
      ? hint ?? (completionMode === "time_only" ? "✓ Correct! Keep going!" : "✓ Correct! Keep going!")
      : status === "wrong"
        ? hint ?? "✗ Not quite — keep going!"
        : null;

  useEffect(() => {
    if (!finished || !liveContext) return;
    void trackLiveLearningEvent({
      eventType: "lesson_completed",
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      progressPercent: 100,
      progressLabel: `Completed ${safeQuestionsAnswered} questions`,
      questionsAnswered: safeQuestionsAnswered,
      totalQuestions: safeQuestionsAnswered,
      correctCount: correctAnswers,
      correctAnswers,
    });
  }, [completionMode, correctAnswers, finished, liveContext, minutes, safeQuestionsAnswered]);

  // "Show me why" (Ground, Level 1, and the Level 2 and 3 realms): replay the method, then say how and what the answer is.
  const showMeWhyLevel = alwaysSpeak ? "ground" : /^y1-/.test(liveContext?.lessonId ?? "") ? "level1" : /^y[23]-(measurement|space|statistics|chance)-/.test(liveContext?.lessonId ?? "") ? "realm" : null;
  const notQuiteSheet = showMeWhyLevel === "level1" || showMeWhyLevel === "realm";
  const why = useMemo(() => {
    if (!showMeWhyLevel || !awaitingWrongNext) return null;
    const ctx = { picked: wrongPick, correctAnswer: currentWrongFeedback?.correctAnswer };
    return showMeWhyLevel === "realm" ? showMeWhyRealmTask(task, ctx, liveContext?.lessonId) : showMeWhy(task, ctx);
  }, [awaitingWrongNext, currentWrongFeedback?.correctAnswer, liveContext?.lessonId, showMeWhyLevel, task, wrongPick]);
  const groundWrongAnswer = alwaysSpeak ? groundAnswer(task) : null;
  const groundWrongText = wrongSheetText("ground", task, why, groundWrongAnswer?.say) ?? "Have another look.";
  const groundWrongLine = `Good try! ${groundWrongText}`;
  const level1WrongText = notQuiteSheet ? wrongSheetText("level1", task, why) : null;
  // Level 2 keeps its answer-only read-aloud.
  const level2WrongLine = /^y2-/.test(liveContext?.lessonId ?? "") && currentWrongFeedback?.correctAnswer ? `Not quite. The answer is ${answerInSentence(currentWrongFeedback.correctAnswer)}.` : null;
  const level1WrongLine = notQuiteSheet
    ? wrongSheetSpeech(currentWrongFeedback?.correctAnswer, level1WrongText)
    : level2WrongLine;
  useEffect(() => {
    if (alwaysSpeak && awaitingWrongNext && currentWrongFeedback) void speak(groundWrongLine, undefined, "auto");
  }, [alwaysSpeak, awaitingWrongNext, currentWrongFeedback, groundWrongLine]);

  // ── Finished state ──
  if (finished) {
    // Coach Review (performance guidance) shows first for every lesson —
    // including ones with a bespoke completion card (Prep celebration) — then
    // the Reflection (celebration + confidence) or that bespoke card follows.
    if (liveContext && showCoachReview && !coachDone) {
      return (
        <LessonCoachReview
          review={buildCoachReview({
            realmId,
            levelNumber,
            accuracy,
            topicSummaries: summary.topicSummaries,
            strengths: summary.strengths,
            areasToImprove: summary.areasToImprove,
            practisedSkills,
            nextUpLabel,
            lessonId: liveContext.lessonId,
          })}
          levelNumber={levelNumber}
          realmId={realmId}
          onContinue={() => setCoachDone(true)}
        />
      );
    }
    if (showMistakeReview && showLessonMistakeReview) {
      return (
        <MistakeReviewPanel
          mode="lesson"
          realmId={realmId}
          items={lessonMistakes}
          onFinish={() => {
            setShowLessonMistakeReview(false);
            setLessonMistakeReviewDone(true);
          }}
        />
      );
    }
    if (liveContext && showMistakeReview && lessonMistakes.length > 0 && !lessonMistakeReviewDone) {
      return (
        <LessonMistakesStep
          count={lessonMistakes.length}
          realmId={realmId}
          level={liveContext.level}
          junior={(levelNumber ?? 0) <= 2}
          onReview={() => setShowLessonMistakeReview(true)}
          onFinish={() => setLessonMistakeReviewDone(true)}
        />
      );
    }
    if (liveContext && !renderCompletionCard && !reflectionDone) {
      // Completion is terminal, so reading the final accumulated chain is stable.
      // eslint-disable-next-line react-hooks/refs
      const completedBestChain = bestChainRef.current;
      return (
        <LessonReflection
          lessonId={liveContext.lessonId}
          lessonTitle={lessonTitle ?? liveContext.lessonTitle ?? "Practice Session"}
          level={liveContext.level}
          levelNumber={levelNumber}
          week={liveContext.week}
          accuracy={accuracy}
          questionsAnswered={safeQuestionsAnswered}
          correctAnswers={safeCorrectAnswers}
          bestChain={completedBestChain}
          practisedSkills={practisedSkills}
          nextUpLabel={nextUpLabel}
          realmId={realmId}
          copy={experienceCopy}
          onComplete={() => {
            setReflectionDone(true);
            if (!showResultsAfterReflection) {
              onComplete(); // legacy flow returns directly after reflection
            }
          }}
        />
      );
    }

    if (renderCompletionCard) {
      return <>{renderCompletionCard(summary)}</>;
    }

    return (
      <LessonCompleteCard
        lessonTitle={lessonTitle ?? "Practice Session"}
        questionsAnswered={safeQuestionsAnswered}
        correctAnswers={safeCorrectAnswers}
        accuracy={accuracy}
        xpCorrectAnswers={cappedCorrectAnswers}
        realmId={realmId}
        eyebrow={experienceCopy?.completionEyebrow}
        completionTitle={experienceCopy?.completionTitle}
        completionMessage={experienceCopy?.completionMessage}
        exitLabel={experienceCopy?.exitLabel}
        onExit={onComplete}
      />
    );
  }

  // ── Active state ──
  if (pendingTaskTransition) {
    if (TaskTransitionComponent) {
      return <TaskTransitionComponent transition={pendingTaskTransition.transition} onBegin={beginPendingTask} />;
    }
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-lg">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">
          {pendingTaskTransition.transition.eyebrow}
        </div>
        <h2 className="mt-2 text-3xl font-black text-slate-950">{pendingTaskTransition.transition.title}</h2>
        <p className="mt-2 text-slate-600">{pendingTaskTransition.transition.description}</p>
        <button type="button" onClick={beginPendingTask} className="mt-5 rounded-xl bg-teal-700 px-6 py-3 font-black text-white">
          Begin
        </button>
      </div>
    );
  }

  function getComboBorder(count: number) {
    if (isMeasurement) {
      if (count >= 10) return "border-amber-400/60 ring-2 ring-amber-300/40 ring-offset-2 ring-offset-amber-950 nexus-card-glow";
      if (count >= 8)  return "border-orange-300/70 shadow-[0_0_22px_rgba(251,146,60,0.35)]";
      if (count >= 5)  return "border-amber-400/60 shadow-[0_0_22px_rgba(200,160,48,0.35)]";
      if (count >= 3)  return "border-amber-600/40 shadow-[0_0_18px_rgba(180,120,20,0.28)]";
      return "border-amber-800/20";
    }
    if (isStatistics) {
      if (count >= 10) return "border-[#f2bc45] ring-2 ring-[#f06b64]/35 ring-offset-2 ring-offset-[#14231d] shadow-[0_0_30px_rgba(242,188,69,0.42)]";
      if (count >= 8) return "border-[#f06b64]/70 shadow-[0_0_22px_rgba(240,107,100,0.34)]";
      if (count >= 5) return "border-[#f2bc45]/70 shadow-[0_0_22px_rgba(242,188,69,0.32)]";
      if (count >= 3) return "border-[#8fbf7f]/65 shadow-[0_0_18px_rgba(143,191,127,0.28)]";
      return "border-[#b9caaa]/55";
    }
    if (count >= 10) return "border-teal-300 shadow-[0_0_38px_rgba(45,212,191,0.65)] ring-2 ring-emerald-400/40 ring-offset-2 ring-offset-slate-950";
    if (count >= 8) return "border-orange-300/80 shadow-[0_0_22px_rgba(251,146,60,0.4)]";
    if (count >= 5) return "border-yellow-300/80 shadow-[0_0_22px_rgba(253,224,71,0.4)]";
    if (count >= 3) return "border-teal-300/70 shadow-[0_0_22px_rgba(94,234,212,0.35)]";
    return "border-border/50";
  }

  const statusBorder =
    status === "correct"
      ? "border-emerald-300 shadow-emerald-100/50"
      : status === "wrong"
      ? "border-red-300 shadow-red-100/50"
      : getComboBorder(comboCount);

  const feedbackOverlay =
    status === "correct"
      ? "bg-emerald-400/12"
      : status === "wrong"
      ? "bg-red-400/12"
      : "bg-transparent";

  const statusMotion = status === "wrong" ? "animate-[shake_0.35s_ease-in-out]" : "";
  const currentCorrectAnswer = currentWrongFeedback?.correctAnswer ?? getPracticeTaskCorrectAnswer(task);

  const currentWrongExplanation = currentWrongFeedback?.explanation ?? getPracticeTaskWrongExplanation(task);
  const incorrectFeedbackSpeech = buildIncorrectFeedbackSpeech({
    prompt: currentWrongFeedback?.prompt ?? getPracticeTaskPrompt(task),
    studentAnswer: currentWrongFeedback?.studentAnswer,
    correctAnswer: currentCorrectAnswer,
    explanation: currentWrongExplanation,
  });
  const taskSurfaceStyle = isMeasurement
    ? {
        background: "linear-gradient(180deg, #fffdf7 0%, #fff7e6 100%)",
        boxShadow: "0 18px 45px rgba(92,56,10,0.10)",
      }
    : isStarpath
      ? {
          background: "linear-gradient(180deg, #fbfaff 0%, #effcff 100%)",
          boxShadow: "0 18px 45px rgba(76,29,149,0.10)",
        }
      : isStatistics
        ? {
            background: "linear-gradient(180deg, #fffaf0 0%, #f1f5e8 100%)",
            boxShadow: "0 18px 45px rgba(20,35,29,0.16)",
          }
      : {
          background: "#f8fbfc",
          boxShadow: "0 8px 24px rgba(15, 118, 110, 0.08)",
        };

  return (
    <LessonLevelContext.Provider value={lessonLevelFromId(liveContext?.lessonId)}>
    <Level1LookContext.Provider value={brightPlots}>
    <div
      className="relative"
      data-number-nexus-level={isNumberNexus && levelNumber === 1 ? "1" : undefined}
      data-chance-level={isChance && (levelNumber ?? 0) >= 3 && (levelNumber ?? 0) <= 6 ? String(levelNumber) : undefined}
      data-statistica-level={isStatistics && (levelNumber ?? 0) >= 3 && (levelNumber ?? 0) <= 6 ? String(levelNumber) : undefined}
      data-l3-look={(levelNumber ?? 0) >= 3 && (levelNumber ?? 0) <= 6 && (isStarpath || isMeasurement) ? (isStarpath ? "space" : "measurement") : undefined}
      data-level1-look={brightPlots ? (isMeasurement ? "measurement" : isStarpath ? "space" : isStatistics ? "statistics" : "number") : undefined}
    >
      {helpOpen && <LessonHelpDialog onClose={closeHelp}>
        {/* A written lesson guide explains the method, so it comes before a one-line intro scene. */}
        {groundGuide && !lessonHelp ? <GroundLessonGuide guide={groundGuide} title={lessonTitle ?? "Learn the skill"} realm={realmId ?? "number"} review onContinue={closeHelp} /> : lessonHelp || (nativeGuide && !lowerGuide) ? <div className="bg-white p-5 text-slate-900">
          <NarratedLessonGuide title={lessonTitle}>{lessonHelp ?? (nativeGuide && <TaskRenderer task={nativeGuide} taskNonce={-1} callbacks={{markCorrect: closeHelp, markCorrectSoft: () => {}, markWrong: () => {}, advanceIntro: closeHelp}} />)}</NarratedLessonGuide>
          <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={closeHelp} className={`rounded-xl px-5 py-3 font-bold text-white ${primaryActionClass}`}>Back to practice</button><ReadAloudBtn text="Your practice timer is paused. Choose Back to practice when ready." label="Read instructions" /></div>
        </div> : lowerGuide ? <LowerLessonGuide guide={lowerGuide} title={lessonTitle ?? "Learn the skill"} realm={realmId ?? "number"} review onContinue={closeHelp} /> : null}
      </LessonHelpDialog>}
      {showLessonResume && (
        <LessonResumeGate
          lessonTitle={lessonTitle ?? liveContext?.lessonTitle}
          onResume={resumeLesson}
          onRestart={restartLesson}
        />
      )}
      <style jsx>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
      `}</style>
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-40 transition-all duration-500 ${feedbackOverlay} ${
          status === "correct" ? "animate-pulse" : ""
        }`}
      />

      {!isStatistics ? <SurgeAmbience comboCount={comboCount} realmId={realmId} dimmed={status !== "correct"} /> : null}
      <ComboActivation comboCount={comboCount} realmId={realmId} />
      <NexusActivation comboCount={comboCount} realmId={realmId} />
      {brainBreak && (
        <BrainBreakStage
          pick={brainBreak}
          realmId={realmId}
          sourceKey={brainBreakKey ?? undefined}
          onComplete={() => {
            brainBreakActiveRef.current = false;
            setBrainBreak(null);
          }}
        />
      )}

      {/* The slim lesson bar across the top, then the question workspace */}
      <div ref={attachGroundStage} data-ground-lesson={isGroundLesson ? "true" : undefined} className={LESSON_LAYOUT}>
        <aside className={LESSON_HUD_ROW}>
          <LessonHUDRail
            levelNumber={levelNumber}
            correctAnswers={safeCorrectAnswers}
            xpCorrectAnswers={cappedCorrectAnswers}
            accuracy={accuracy}
            secondsLeft={Math.max(0, secondsLeft)}
            totalSeconds={totalSeconds}
            xpTarget={scoreCap}
            xpMode={hudXPMode}
            xpDisplayValue={hudXPValue}
            xpDisplayMax={hudXPMax}
            xpDisplayLabel={hudXPLabel}
            xpDisplayRightLabel={hudXPRightLabel}
            hint={hint}
            comboCount={comboCount}
            realmId={realmId}
            onLearnSkill={groundGuide || lowerGuide || nativeGuide || lessonHelp ? () => { helpOpenRef.current = true; setHelpOpen(true); } : undefined}
          />
        </aside>

        <div data-premium-task style={getWeeklyQuizTheme(realmId ?? "number") as CSSProperties} className="min-w-0 space-y-3">
          {/* Status feedback pill */}
          {status !== "idle" && !awaitingWrongNext && (
            <div
              className={`rounded-xl px-4 py-2.5 text-center text-sm font-extrabold shadow-sm transition-all ${
                status === "correct"
                  ? isMeasurement
                    ? "bg-[#fff7e5] text-[#7c5a20] border border-[#d6b86c]"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {statusMessage}
            </div>
          )}

          {(isGroundLesson || /^ground-space-/.test(liveContext?.lessonId ?? "")) && status === "correct" ? <GroundCheer key={questionsAnswered} kind={task.kind} seed={questionsAnswered} /> : null}

          {transitionError ? (
            <div className="rounded-lg border-2 border-amber-300 bg-amber-50 px-4 py-4 text-center text-amber-950 shadow-sm">
              <p className="font-black">{transitionError}</p>
              <button
                type="button"
                onClick={nextTask}
                disabled={isAdvancingTask}
                className="mt-3 rounded-lg bg-[#8a6422] px-5 py-3 text-base font-black text-white transition hover:bg-[#a2732e] disabled:cursor-wait disabled:opacity-60"
              >
                {isAdvancingTask ? "Loading..." : "Try Again"}
              </button>
            </div>
          ) : null}

          {/* Main task card */}
          <div
            className={`rounded-lg border p-4 shadow-sm transition-all duration-300 sm:p-6 ${statusBorder} ${statusMotion}`}
            style={taskSurfaceStyle}
          >
        {/* Activity type label. Ground and Level 1 Measurelands cards carry their own badge, so they skip this one. */}
        {isMeasurement && (showMeWhyLevel === "ground" || showMeWhyLevel === "level1") && "badgeLabel" in task && typeof task.badgeLabel === "string" ? null : <div className="mb-3">
          <span
            className="inline-block rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
            style={isMeasurement ? {
              background: "rgba(75,40,100,0.08)",
              border: "1px solid rgba(139,92,246,0.3)",
              color: "#5b21b6",
            } : isStatistics ? {
              background: "#fff0df",
              border: "1px solid rgba(240,107,100,0.42)",
              color: "#7d302e",
            } : {
              background: "#f0fdf4",
              color: "#15803d",
            }}
          >
            {`${isStarpath ? activityNoun : "Activity"}: ${diceTap ? "Tap the outcomes" : chanceTyped ? "Typed answer" : formatActivityBadge(task)}`}
          </span>
        </div>}

        {/* Prompt with read-aloud for builtin kinds */}
        {isBuiltinKind && "prompt" in task && task.prompt && (
          <div className="mb-4 flex items-center gap-2">
            <div className="text-xl font-extrabold leading-tight text-foreground md:text-2xl">
              {task.kind === "mcq" ? <MathFormattedText text={skipJump ? skipJumpPrompt(task as McqTask, skipJump) : task.prompt} /> : task.prompt}
            </div>
            <ReadAloudBtn text={autoReadPrompt || task.prompt} />
          </div>
        )}

        {/* ── Builtin task renderers ── */}
        {/* Level 1 skip counting: Numbot jumps, and where he lands is the answer. */}
        {skipJump ? <SkipJumpChoice key={taskNonce} plan={skipJump} onAnswer={(value) => (value === skipJump.answer ? markCorrect() : markWrong(String(value)))} /> : null}
        {task.kind === "mcq" && (task as McqTask).groupPicture && <GroupPicture {...(task as McqTask).groupPicture!} />}
        {task.kind === "mcq" && (task as McqTask).visual && !(chanceLine && chanceLine.mode !== "possible") && !diceTap && (
          <ChanceVisual visual={(task as McqTask).visual!} />
        )}
        {diceTap ? <DiceTapGrid key={taskNonce} plan={diceTap} locked={status !== "idle"} onAnswer={(typed, correct) => (correct ? markCorrect() : markWrong(typed))} /> : null}
        {chanceLine?.mode === "possible" ? (
          <ChanceOutcomeHoops key={taskNonce} plan={chanceLine} icons={(task as McqTask).optionIcons} locked={status !== "idle"}
            onAnswer={(label) => (label === (task as McqTask).answer ? markCorrect() : markWrong(label))} />
        ) : chanceLine ? (
          <ChanceLineBoard key={taskNonce} plan={chanceLine} icons={(task as McqTask).optionIcons} locked={status !== "idle"}
            aside={(task as McqTask).visual && (task as McqTask).visual!.type !== "scale" ? <ChanceVisual visual={(task as McqTask).visual!} /> : undefined}
            onReady={() => setChanceLineReady(taskNonce)}
            onPile={(label) => (label === (task as McqTask).answer ? markCorrect() : markWrong(label))} />
        ) : null}
        {chanceAsleep ? <p className="mb-2 text-center text-[15px] font-bold text-[#4c3d75]">The answers wake up once the cards are on the line.</p> : null}
        {chanceTyped ? (
          <ChanceTypedAnswer key={taskNonce} kind={chanceTyped} options={(task as McqTask).options} locked={status !== "idle"}
            onAnswer={(response) => (response === (task as McqTask).answer ? markCorrect() : markWrong(response))} />
        ) : null}
        {task.kind === "mcq" && !skipJump && !diceTap && !chanceTyped && (!chanceLine || chanceLine.mode === "place") && (
          <div className={`grid gap-3 ${(task as McqTask).optionIcons ? "sm:grid-cols-2" : ""}`}>
            {(task as McqTask).options.map((opt: string, idx: number) => (
              <button
                key={`${opt}-${idx}`}
                disabled={chanceAsleep}
                onClick={() => opt === (task as McqTask).answer ? markCorrect() : markWrong(opt)}
                className={[
                  "w-full text-left px-5 py-4 rounded-lg border transition text-xl font-bold disabled:opacity-50",
                  isChance ? "flex items-center justify-between gap-3" : "",
                  awaitingWrongNext && opt === currentWrongFeedback?.studentAnswer
                    ? "border-red-400 bg-red-50 text-red-800"
                    : awaitingWrongNext && opt === (task as McqTask).answer
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                      : "border-border bg-card hover:bg-muted",
                ].join(" ")}
              >
                {isChance ? (
                  <>
                    {(task as McqTask).optionIcons?.[opt] && <span aria-hidden className="text-4xl leading-none">{(task as McqTask).optionIcons![opt]}</span>}
                    <span className="flex-1"><MathFormattedText text={opt} fractionSize="lg" /></span>
                    <OptionReadAloudButton text={opt} />
                  </>
                ) : (
                  opt
                )}
              </button>
            ))}
          </div>
        )}

        {task.kind === "groupCountVisual" && (() => {
          const t = task as GroupCountVisualTask;
          return <TouchGroupsChoice key={taskNonce} groups={t.groups} perGroup={t.perGroup} options={t.options} onChoose={(opt) => (opt === t.answer ? markCorrect() : markWrong(opt))} />;
        })()}

        {task.kind === "count" && (
          <div className="grid gap-4">
            <Dots count={(task as CountTask).count} />
            <div className="flex items-center gap-3">
              <input value={typed} onChange={(e) => setTyped(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" placeholder="Type your answer" className="flex-1 px-4 py-3 rounded-lg border border-border text-xl font-bold bg-card" />
              <button onClick={check} className={`px-5 py-3 rounded-lg text-white font-extrabold text-xl transition ${primaryActionClass}`}>Check</button>
            </div>
          </div>
        )}

        {task.kind === "order3" && (() => {
          const t = task as OrderTask;
          return (
            <PodiumOrder
              key={taskNonce}
              numbers={t.numbers}
              descending={t.direction === "DESC"}
              onCheck={(built) => (built.every((v, idx) => v === correctOrder[idx]) ? markCorrect() : markWrong(built.join(", ")))}
            />
          );
        })()}

        {task.kind === "audioPick" && (() => {
          const t = task as AudioPickTask;
          return (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => { speak(t.speechText ?? String(t.targetNumber)); setHasPlayed(true); }} className={`px-5 py-3 rounded-lg text-white font-extrabold text-xl transition ${primaryActionClass}`}><span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Listen</span></button>
                <div className="text-sm font-bold text-muted-foreground">{hasPlayed ? "Now tap the number." : "Tap Listen first."}</div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {t.cards.map((n: number) => (
                  <button key={n} type="button" onClick={() => { if (!hasPlayed) return; if (n === t.targetNumber) { markCorrect(); } else { markWrong(n); } }} className="px-4 py-6 rounded-lg border border-border bg-card hover:bg-muted transition text-3xl font-extrabold">{n}</button>
                ))}
              </div>
            </div>
          );
        })()}

        {task.kind === "numberHunt" && (() => {
          const t = task as NumberHuntTask;
          return (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-muted-foreground">Tap the correct number tile.</div>
                <button type="button" onClick={() => speak(String(t.targetNumber))} className={`px-3 py-2 rounded-xl text-white font-bold transition ${primaryActionClass}`}><span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Hear number</span></button>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                {t.tiles.map((n: number) => (
                  <button key={n} type="button" onClick={() => n === t.targetNumber ? markCorrect() : markWrong(n)} className="rounded-lg border border-border bg-card hover:bg-muted transition text-lg sm:text-xl font-extrabold py-4 sm:py-5">{n}</button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Delegate to TaskRenderer for complex component-based task kinds */}
        {!isBuiltinKind && (
          isIntroTask && levelNumber && levelNumber >= 1 && levelNumber <= 6 ? <NarratedLessonGuide title={lessonTitle}><TaskRenderer task={task} taskNonce={taskNonce} callbacks={callbacks} /></NarratedLessonGuide> : <TaskRenderer task={task} taskNonce={taskNonce} callbacks={callbacks} />
        )}
        {awaitingWrongNext && currentWrongFeedback && alwaysSpeak ? (
          <LessonWrongSheet
            realmId={realmId}
            answerLabel="Your answer"
            explanation={groundWrongText}
            speech={{ text: groundWrongLine, speechKey: `incorrect-feedback:${currentWrongFeedback.id}` }}
            nextLabel="Next Question"
            onNext={continueAfterWrong}
            showMeWhy={{
              heading: "Good try!",
              subheading: "Let's see why.",
              replay: why?.plan ?? null,
              fallback: groundWrongAnswer?.pictures ? <div className="flex items-end justify-center gap-4 rounded-xl bg-white/90 p-3">{groundWrongAnswer.pictures.map((picture, index) => <img key={index} src={picture.src} alt={picture.label} className="object-contain" style={{ height: 36 + picture.size * 5 }} />)}</div> : undefined,
              speechLabel: "Hear it again",
            }}
          />
        ) : awaitingWrongNext && currentWrongFeedback ? (
          <LessonWrongSheet
            realmId={realmId}
            answerLabel="Your answer"
            studentAnswer={currentWrongFeedback.studentAnswer && currentWrongFeedback.studentAnswer !== "Incorrect attempt" ? currentWrongFeedback.studentAnswer : undefined}
            correctAnswer={currentCorrectAnswer ? (typeof currentCorrectAnswer === "string" ? <MathFormattedText text={currentCorrectAnswer} /> : currentCorrectAnswer) : undefined}
            explanation={notQuiteSheet ? level1WrongText ?? undefined : level2WrongLine && currentWrongExplanation === GENERIC_WRONG_EXPLANATION ? undefined : currentWrongExplanation}
            speech={{ text: level1WrongLine ?? incorrectFeedbackSpeech, speechKey: `incorrect-feedback:${currentWrongFeedback.id}` }}
            nextLabel="Next Question"
            onNext={continueAfterWrong}
            showMeWhy={notQuiteSheet ? { heading: "Not quite.", subheading: "Keep going!", replay: why?.plan ?? null, speechLabel: "Read feedback" } : undefined}
          />
        ) : awaitingWrongNext ? (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={continueAfterWrong}
              className={`rounded-lg px-5 py-3 text-lg font-black text-white transition ${primaryActionClass}`}
            >
              Next Question
            </button>
          </div>
        ) : null}
        {status === "correct" && !softCorrect && !transitionError ? (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={continueAfterCorrect}
              disabled={isAdvancingTask}
              className={`rounded-lg px-5 py-3 text-lg font-black text-white transition disabled:cursor-wait disabled:opacity-60 ${primaryActionClass}`}
            >
              {isAdvancingTask
                ? "Loading..."
                : "Next Question"}
            </button>
          </div>
        ) : null}
          </div>
        </div>
      </div>
    </div>
    </Level1LookContext.Provider>
    </LessonLevelContext.Provider>
  );
}
